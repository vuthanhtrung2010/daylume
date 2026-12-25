import { redirect } from '@sveltejs/kit';
import { asc, eq, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { googleAccounts, googleCalendars } from '#lib/server/db/schema';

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
