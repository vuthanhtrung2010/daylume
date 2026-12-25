import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { googleAccounts, googleCalendars } from '#lib/server/db/schema';
import {
	getValidAccessToken,
	GoogleReconnectError,
	syncAccountCalendars
} from '#lib/server/google';

export const POST: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const found = await locals.db
		.select()
		.from(googleAccounts)
		.where(and(eq(googleAccounts.id, params.id), eq(googleAccounts.userId, locals.user.id)))
		.limit(1);

	const account = found[0];
	if (!account) {
		return json({ error: 'Account not found' }, { status: 404 });
	}

	try {
		const accessToken = await getValidAccessToken(locals.db, account, locals.env);
		await syncAccountCalendars(locals.db, account.id, accessToken);
		const calendars = await locals.db
			.select()
			.from(googleCalendars)
			.where(eq(googleCalendars.googleAccountId, account.id));
		return json({ calendars });
	} catch (err) {
		if (err instanceof GoogleReconnectError) {
			return json({ error: err.message, needsReconnect: true }, { status: 401 });
		}
		return json({ error: 'Failed to sync calendars' }, { status: 502 });
	}
};
