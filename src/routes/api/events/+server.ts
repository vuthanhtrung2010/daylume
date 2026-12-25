import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getMergedUserEvents } from '#lib/server/events';
import type { CalendarEventType } from '#lib/countdown';

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	if (!locals.db) {
		return json({ error: 'Database binding unavailable' }, { status: 500 });
	}

	const rawDays = Number(url.searchParams.get('days') ?? '90');
	const days = Number.isFinite(rawDays) ? Math.min(Math.max(Math.round(rawDays), 1), 365) : 90;
	const rawType = url.searchParams.get('type') ?? 'all';
	const typeFilter: 'all' | CalendarEventType =
		rawType === 'event' || rawType === 'birthday' ? rawType : 'all';
	const bypassCache = url.searchParams.get('refresh') === '1';

	const result = await getMergedUserEvents({
		db: locals.db,
		userId: locals.user.id,
		env: locals.env,
		days,
		typeFilter
	});

	return json(result, {
		headers: {
			'Cache-Control': bypassCache ? 'no-store' : 'private, max-age=60'
		}
	});
};
