import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { googleAccounts, googleCalendars } from '#lib/server/db/schema';

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: { isEnabled?: boolean };
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON body' }, { status: 400 });
	}

	if (typeof body.isEnabled !== 'boolean') {
		return json({ error: 'isEnabled must be a boolean' }, { status: 400 });
	}

	const found = await locals.db
		.select({ id: googleCalendars.id })
		.from(googleCalendars)
		.innerJoin(googleAccounts, eq(googleCalendars.googleAccountId, googleAccounts.id))
		.where(and(eq(googleCalendars.id, params.id), eq(googleAccounts.userId, locals.user.id)))
		.limit(1);

	if (!found[0]) {
		return json({ error: 'Calendar not found' }, { status: 404 });
	}

	await locals.db
		.update(googleCalendars)
		.set({ isEnabled: body.isEnabled, updatedAt: Date.now() })
		.where(eq(googleCalendars.id, params.id));

	return json({ id: params.id, isEnabled: body.isEnabled });
};
