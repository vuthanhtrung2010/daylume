import { redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { googleAccounts } from '#lib/server/db/schema';
import { encryptSecret } from '#lib/server/crypto';
import {
	exchangeCodeForTokens,
	fetchGoogleUserInfo,
	GOOGLE_OAUTH_STATE_COOKIE,
	syncAccountCalendars
} from '#lib/server/google';

export const GET: RequestHandler = async ({ locals, cookies, url }) => {
	if (!locals.user) {
		redirect(303, '/login');
	}

	const oauthError = url.searchParams.get('error');
	if (oauthError) {
		redirect(303, `/accounts?error=${encodeURIComponent(oauthError)}`);
	}

	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const storedState = cookies.get(GOOGLE_OAUTH_STATE_COOKIE);

	cookies.delete(GOOGLE_OAUTH_STATE_COOKIE, { path: '/' });

	if (!code || !state || !storedState || state !== storedState) {
		redirect(303, '/accounts?error=invalid_oauth_state');
	}

	const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, TOKEN_ENCRYPTION_KEY } = locals.env;

	if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !TOKEN_ENCRYPTION_KEY) {
		redirect(303, '/accounts?error=missing_oauth_config');
	}

	let connectedEmail: string | null = null;
	try {
		const tokens = await exchangeCodeForTokens({
			code,
			clientId: GOOGLE_CLIENT_ID,
			clientSecret: GOOGLE_CLIENT_SECRET,
			redirectUri: `${url.origin}/auth/google/callback`
		});

		const userInfo = await fetchGoogleUserInfo(tokens.access_token);
		const now = Date.now();
		const tokenExpiresAt = now + tokens.expires_in * 1000;
		const encryptedAccessToken = await encryptSecret(tokens.access_token, TOKEN_ENCRYPTION_KEY);
		const encryptedRefreshToken = tokens.refresh_token
			? await encryptSecret(tokens.refresh_token, TOKEN_ENCRYPTION_KEY)
			: null;

		const existing = await locals.db
			.select()
			.from(googleAccounts)
			.where(
				and(
					eq(googleAccounts.userId, locals.user.id),
					eq(googleAccounts.googleSub, userInfo.sub)
				)
			)
			.limit(1);

		let accountId: string;
		if (existing[0]) {
			accountId = existing[0].id;
			await locals.db
				.update(googleAccounts)
				.set({
					email: userInfo.email,
					displayName: userInfo.name ?? existing[0].displayName,
					avatarUrl: userInfo.picture ?? existing[0].avatarUrl,
					encryptedAccessToken,
					encryptedRefreshToken: encryptedRefreshToken ?? existing[0].encryptedRefreshToken,
					tokenExpiresAt,
					scope: tokens.scope ?? existing[0].scope,
					needsReconnect: false,
					updatedAt: now
				})
				.where(eq(googleAccounts.id, accountId));
		} else {
			accountId = crypto.randomUUID();
			await locals.db.insert(googleAccounts).values({
				id: accountId,
				userId: locals.user.id,
				googleSub: userInfo.sub,
				email: userInfo.email,
				displayName: userInfo.name ?? null,
				avatarUrl: userInfo.picture ?? null,
				encryptedAccessToken,
				encryptedRefreshToken,
				tokenExpiresAt,
				scope: tokens.scope ?? null,
				needsReconnect: false,
				createdAt: now,
				updatedAt: now
			});
		}

		await syncAccountCalendars(locals.db, accountId, tokens.access_token);
		connectedEmail = userInfo.email;
	} catch (err) {
		console.error('Google OAuth callback failed:', err);
	}

	if (connectedEmail) {
		redirect(303, `/accounts?connected=${encodeURIComponent(connectedEmail)}`);
	}
	redirect(303, '/accounts?error=oauth_exchange_failed');
};
