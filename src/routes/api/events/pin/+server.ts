import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { googleAccounts, pinnedEvents } from '#lib/server/db/schema';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: { googleAccountId?: string; calendarId?: string; eventId?: string };
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON body' }, { status: 400 });
	}

	const { googleAccountId, calendarId, eventId } = body;
	if (!googleAccountId || !calendarId || !eventId) {
		return json({ error: 'Missing required fields' }, { status: 400 });
	}

	// Ensure account belongs to current user
	const account = await locals.db
		.select({ id: googleAccounts.id })
		.from(googleAccounts)
		.where(
			and(eq(googleAccounts.id, googleAccountId), eq(googleAccounts.userId, locals.user.id))
		)
		.limit(1);

	if (!account[0]) {
		return json({ error: 'Account not found' }, { status: 404 });
	}

	const existing = await locals.db
		.select({ id: pinnedEvents.id })
		.from(pinnedEvents)
		.where(
			and(
				eq(pinnedEvents.userId, locals.user.id),
				eq(pinnedEvents.googleAccountId, googleAccountId),
				eq(pinnedEvents.calendarId, calendarId),
				eq(pinnedEvents.eventId, eventId)
			)
		)
		.limit(1);

	if (existing[0]) {
		await locals.db.delete(pinnedEvents).where(eq(pinnedEvents.id, existing[0].id));
		return json({ pinned: false });
	}

	await locals.db.insert(pinnedEvents).values({
		userId: locals.user.id,
		googleAccountId,
		calendarId,
		eventId,
		createdAt: Date.now()
	});

	return json({ pinned: true });
};
