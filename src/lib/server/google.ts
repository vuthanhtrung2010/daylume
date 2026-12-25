import { eq } from 'drizzle-orm';
import type { Database } from './db';
import { googleAccounts, googleCalendars, type GoogleAccountRow } from './db/schema';
import { decryptSecret, encryptSecret } from './crypto';

export const GOOGLE_OAUTH_SCOPES = [
	'openid',
	'email',
	'profile',
	'https://www.googleapis.com/auth/calendar.readonly'
].join(' ');

export const GOOGLE_OAUTH_STATE_COOKIE = 'daylume_oauth_state';

export interface GoogleTokenResponse {
	access_token: string;
	expires_in: number;
	refresh_token?: string;
	scope?: string;
	token_type: string;
}

export interface GoogleUserInfo {
	sub: string;
	email: string;
	name?: string;
	picture?: string;
}

export interface GoogleCalendarListItem {
	id: string;
	summary: string;
	backgroundColor?: string;
	timeZone?: string;
	primary?: boolean;
	accessRole?: string;
}

export interface GoogleCalendarEventItem {
	id: string;
	summary?: string;
	description?: string;
	location?: string;
	htmlLink?: string;
	status?: string;
	eventType?: string;
	start?: {
		date?: string;
		dateTime?: string;
		timeZone?: string;
	};
	end?: {
		date?: string;
		dateTime?: string;
		timeZone?: string;
	};
}

export class GoogleReconnectError extends Error {
	constructor(message = 'Google account needs to be reconnected') {
		super(message);
		this.name = 'GoogleReconnectError';
	}
}

export function buildGoogleAuthUrl(params: {
	clientId: string;
	redirectUri: string;
	state: string;
	loginHint?: string;
}): string {
	const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
	url.searchParams.set('client_id', params.clientId);
	url.searchParams.set('redirect_uri', params.redirectUri);
	url.searchParams.set('response_type', 'code');
	url.searchParams.set('scope', GOOGLE_OAUTH_SCOPES);
	url.searchParams.set('access_type', 'offline');
	url.searchParams.set('prompt', 'consent');
	url.searchParams.set('include_granted_scopes', 'true');
	url.searchParams.set('state', params.state);
	if (params.loginHint) {
		url.searchParams.set('login_hint', params.loginHint);
	}
	return url.toString();
}

export async function exchangeCodeForTokens(params: {
	code: string;
	clientId: string;
	clientSecret: string;
	redirectUri: string;
}): Promise<GoogleTokenResponse> {
	const res = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			code: params.code,
			client_id: params.clientId,
			client_secret: params.clientSecret,
			redirect_uri: params.redirectUri,
			grant_type: 'authorization_code'
		})
	});

	if (!res.ok) {
		const errText = await res.text();
		throw new Error(`Google token exchange failed (${res.status}): ${errText}`);
	}
	return (await res.json()) as GoogleTokenResponse;
}

export async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleUserInfo> {
	const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
		headers: { Authorization: `Bearer ${accessToken}` }
	});
	if (!res.ok) {
		throw new Error(`Failed to fetch Google user profile (${res.status})`);
	}
	return (await res.json()) as GoogleUserInfo;
}

export async function revokeGoogleToken(token: string): Promise<void> {
	try {
		await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
			method: 'POST'
		});
	} catch {
		// Best-effort revocation; local deletion still proceeds.
	}
}

export async function getValidAccessToken(
	db: Database,
	account: GoogleAccountRow,
	env: Pick<App.Env, 'GOOGLE_CLIENT_ID' | 'GOOGLE_CLIENT_SECRET' | 'TOKEN_ENCRYPTION_KEY'>
): Promise<string> {
	const now = Date.now();
	if (!account.needsReconnect && account.tokenExpiresAt > now + 60_000) {
		return decryptSecret(account.encryptedAccessToken, env.TOKEN_ENCRYPTION_KEY);
	}

	if (!account.encryptedRefreshToken) {
		await db
			.update(googleAccounts)
			.set({ needsReconnect: true, updatedAt: now })
			.where(eq(googleAccounts.id, account.id));
		throw new GoogleReconnectError(`Please reconnect ${account.email}`);
	}

	const refreshToken = await decryptSecret(account.encryptedRefreshToken, env.TOKEN_ENCRYPTION_KEY);
	const res = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			client_id: env.GOOGLE_CLIENT_ID,
			client_secret: env.GOOGLE_CLIENT_SECRET,
			refresh_token: refreshToken,
			grant_type: 'refresh_token'
		})
	});

	if (!res.ok) {
		const errBody = await res.text();
		if (res.status === 400 || res.status === 401 || errBody.includes('invalid_grant')) {
			await db
				.update(googleAccounts)
				.set({ needsReconnect: true, updatedAt: now })
				.where(eq(googleAccounts.id, account.id));
			throw new GoogleReconnectError(`Authorization expired for ${account.email}`);
		}
		throw new Error(`Google token refresh failed (${res.status})`);
	}

	const data = (await res.json()) as GoogleTokenResponse;
	const encryptedAccessToken = await encryptSecret(data.access_token, env.TOKEN_ENCRYPTION_KEY);
	const encryptedRefreshToken = data.refresh_token
		? await encryptSecret(data.refresh_token, env.TOKEN_ENCRYPTION_KEY)
		: account.encryptedRefreshToken;
	const tokenExpiresAt = now + data.expires_in * 1000;

	await db
		.update(googleAccounts)
		.set({
			encryptedAccessToken,
			encryptedRefreshToken,
			tokenExpiresAt,
			scope: data.scope ?? account.scope,
			needsReconnect: false,
			updatedAt: now
		})
		.where(eq(googleAccounts.id, account.id));

	return data.access_token;
}

export async function fetchCalendarList(accessToken: string): Promise<GoogleCalendarListItem[]> {
	const items: GoogleCalendarListItem[] = [];
	let pageToken: string | undefined;

	do {
		const url = new URL('https://www.googleapis.com/calendar/v3/users/me/calendarList');
		url.searchParams.set('maxResults', '250');
		if (pageToken) url.searchParams.set('pageToken', pageToken);

		const res = await fetch(url.toString(), {
			headers: { Authorization: `Bearer ${accessToken}` }
		});
		if (!res.ok) {
			throw new Error(`Failed to fetch Google Calendar list (${res.status})`);
		}

		const data = (await res.json()) as {
			items?: GoogleCalendarListItem[];
			nextPageToken?: string;
		};
		if (data.items) items.push(...data.items);
		pageToken = data.nextPageToken;
	} while (pageToken);

	return items;
}

export async function syncAccountCalendars(
	db: Database,
	googleAccountId: string,
	accessToken: string
): Promise<void> {
	const calendars = await fetchCalendarList(accessToken);
	const existing = await db
		.select()
		.from(googleCalendars)
		.where(eq(googleCalendars.googleAccountId, googleAccountId));

	const existingByCalendarId = new Map(existing.map((c) => [c.calendarId, c]));
	const now = Date.now();

	for (const cal of calendars) {
		const prev = existingByCalendarId.get(cal.id);
		if (prev) {
			await db
				.update(googleCalendars)
				.set({
					summary: cal.summary || cal.id,
					backgroundColor: cal.backgroundColor ?? prev.backgroundColor,
					timeZone: cal.timeZone ?? prev.timeZone,
					isPrimary: Boolean(cal.primary),
					updatedAt: now
				})
				.where(eq(googleCalendars.id, prev.id));
		} else {
			await db.insert(googleCalendars).values({
				googleAccountId,
				calendarId: cal.id,
				summary: cal.summary || cal.id,
				backgroundColor: cal.backgroundColor ?? '#3b82f6',
				timeZone: cal.timeZone ?? null,
				isPrimary: Boolean(cal.primary),
				isEnabled: true,
				updatedAt: now
			});
		}
	}
}

export async function fetchCalendarEvents(params: {
	accessToken: string;
	calendarId: string;
	timeMin: string;
	timeMax: string;
}): Promise<GoogleCalendarEventItem[]> {
	const items: GoogleCalendarEventItem[] = [];
	let pageToken: string | undefined;

	do {
		const url = new URL(
			`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(params.calendarId)}/events`
		);
		url.searchParams.set('singleEvents', 'true');
		url.searchParams.set('orderBy', 'startTime');
		url.searchParams.set('timeMin', params.timeMin);
		url.searchParams.set('timeMax', params.timeMax);
		url.searchParams.set('maxResults', '100');
		url.searchParams.append('eventTypes', 'default');
		url.searchParams.append('eventTypes', 'birthday');
		if (pageToken) url.searchParams.set('pageToken', pageToken);

		const res = await fetch(url.toString(), {
			headers: { Authorization: `Bearer ${params.accessToken}` }
		});
		if (!res.ok) {
			const text = await res.text();
			// Some Google accounts / calendars don't support birthday eventTypes filter on certain
			// shared calendars; fall back cleanly to default events if rejected.
			if (res.status === 400 && text.includes('eventTypes')) {
				const fallbackUrl = new URL(url.toString());
				fallbackUrl.searchParams.delete('eventTypes');
				const fallbackRes = await fetch(fallbackUrl.toString(), {
					headers: { Authorization: `Bearer ${params.accessToken}` }
				});
				if (!fallbackRes.ok) {
					throw new Error(`Failed to fetch events for ${params.calendarId} (${fallbackRes.status})`);
				}
				const data = (await fallbackRes.json()) as {
					items?: GoogleCalendarEventItem[];
					nextPageToken?: string;
				};
				if (data.items) items.push(...data.items);
				pageToken = data.nextPageToken;
				continue;
			}
			throw new Error(`Failed to fetch events for ${params.calendarId} (${res.status})`);
		}

		const data = (await res.json()) as {
			items?: GoogleCalendarEventItem[];
			nextPageToken?: string;
		};
		if (data.items) items.push(...data.items);
		pageToken = data.nextPageToken;
	} while (pageToken);

	return items;
}
