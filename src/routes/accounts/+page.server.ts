import { fail, redirect } from '@sveltejs/kit';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { googleAccounts, googleCalendars } from '#lib/server/db/schema';
import { decryptSecret } from '#lib/server/crypto';
import {
	getValidAccessToken,
	GoogleReconnectError,
	revokeGoogleToken,
	syncAccountCalendars
} from '#lib/server/google';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) {
		redirect(303, '/login');
	}

	const accounts = locals.db
		? await locals.db
				.select({
					id: googleAccounts.id,
					email: googleAccounts.email,
					displayName: googleAccounts.displayName,
					avatarUrl: googleAccounts.avatarUrl,
					needsReconnect: googleAccounts.needsReconnect,
					updatedAt: googleAccounts.updatedAt
				})
				.from(googleAccounts)
				.where(eq(googleAccounts.userId, locals.user.id))
				.orderBy(asc(googleAccounts.createdAt))
		: [];

	const accountIds = accounts.map((a) => a.id);
	const calendars =
		locals.db && accountIds.length > 0
			? await locals.db
					.select()
					.from(googleCalendars)
					.where(inArray(googleCalendars.googleAccountId, accountIds))
					.orderBy(asc(googleCalendars.summary))
			: [];

	const calendarsByAccount = new Map<string, typeof calendars>();
	for (const cal of calendars) {
		const list = calendarsByAccount.get(cal.googleAccountId) ?? [];
		list.push(cal);
		calendarsByAccount.set(cal.googleAccountId, list);
	}

	return {
		accounts: accounts.map((account) => ({
			...account,
			calendars: calendarsByAccount.get(account.id) ?? []
		})),
		welcome: url.searchParams.get('welcome') === '1',
		connected: url.searchParams.get('connected'),
		oauthError: url.searchParams.get('error'),
		oauthConfigured: Boolean(locals.env?.GOOGLE_CLIENT_ID && locals.env?.GOOGLE_CLIENT_SECRET)
	};
};

export const actions: Actions = {
	toggleCalendar: async ({ locals, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}
		if (!locals.db) {
			return fail(500, { error: 'Database binding unavailable' });
		}

		const formData = await request.formData();
		const calendarId = String(formData.get('calendarId') ?? '');
		const isEnabled = formData.get('isEnabled') === 'true';

		if (!calendarId) {
			return fail(400, { error: 'Missing calendar ID' });
		}

		const found = await locals.db
			.select({ id: googleCalendars.id })
			.from(googleCalendars)
			.innerJoin(googleAccounts, eq(googleCalendars.googleAccountId, googleAccounts.id))
			.where(and(eq(googleCalendars.id, calendarId), eq(googleAccounts.userId, locals.user.id)))
			.limit(1);

		if (!found[0]) {
			return fail(404, { error: 'Calendar not found' });
		}

		await locals.db
			.update(googleCalendars)
			.set({ isEnabled, updatedAt: Date.now() })
			.where(eq(googleCalendars.id, calendarId));

		return { id: calendarId, isEnabled };
	},

	syncCalendars: async ({ locals, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}
		if (!locals.db) {
			return fail(500, { error: 'Database binding unavailable' });
		}

		const formData = await request.formData();
		const accountId = String(formData.get('accountId') ?? '');
		if (!accountId) {
			return fail(400, { error: 'Missing account ID' });
		}

		const found = await locals.db
			.select()
			.from(googleAccounts)
			.where(and(eq(googleAccounts.id, accountId), eq(googleAccounts.userId, locals.user.id)))
			.limit(1);

		const account = found[0];
		if (!account) {
			return fail(404, { error: 'Account not found' });
		}

		try {
			const accessToken = await getValidAccessToken(locals.db, account, locals.env);
			await syncAccountCalendars(locals.db, account.id, accessToken);
			return { synced: true };
		} catch (err) {
			if (err instanceof GoogleReconnectError) {
				return fail(401, { error: err.message, needsReconnect: true });
			}
			return fail(502, { error: 'Failed to sync calendars' });
		}
	},

	disconnect: async ({ locals, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}
		if (!locals.db) {
			return fail(500, { error: 'Database binding unavailable' });
		}

		const formData = await request.formData();
		const accountId = String(formData.get('accountId') ?? '');
		if (!accountId) {
			return fail(400, { error: 'Missing account ID' });
		}

		const found = await locals.db
			.select()
			.from(googleAccounts)
			.where(and(eq(googleAccounts.id, accountId), eq(googleAccounts.userId, locals.user.id)))
			.limit(1);

		const account = found[0];
		if (!account) {
			return fail(404, { error: 'Account not found' });
		}

		if (locals.env.TOKEN_ENCRYPTION_KEY) {
			const encryptedToRevoke = account.encryptedRefreshToken ?? account.encryptedAccessToken;
			try {
				const token = await decryptSecret(encryptedToRevoke, locals.env.TOKEN_ENCRYPTION_KEY);
				await revokeGoogleToken(token);
			} catch {
				// Continue with local deletion even if revocation fails
			}
		}

		await locals.db
			.delete(googleAccounts)
			.where(and(eq(googleAccounts.id, account.id), eq(googleAccounts.userId, locals.user.id)));

		return { disconnected: true };
	}
};
