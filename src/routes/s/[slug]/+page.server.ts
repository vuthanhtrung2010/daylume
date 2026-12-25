import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { sharedCountdowns } from '#lib/server/db/schema';
import { getMergedUserEvents } from '#lib/server/events';
import {
	filterAndStripPublicEvents,
	parseSelectedKeys,
	sanitizeShareFilter,
	sanitizeShareMode
} from '#lib/server/shares';

export const load: PageServerLoad = async ({ locals, params, setHeaders }) => {
	if (!locals.db) {
		error(500, 'Database binding unavailable');
	}

	const rows = await locals.db
		.select()
		.from(sharedCountdowns)
		.where(eq(sharedCountdowns.slug, params.slug))
		.limit(1);

	const share = rows[0];
	if (!share || !share.isActive) {
		error(404, 'This shared countdown link does not exist or has been disabled.');
	}

	const eventFilter = sanitizeShareFilter(share.eventFilter);
	const defaultMode = sanitizeShareMode(share.defaultMode);
	const selectedKeys = parseSelectedKeys(share.selectedKeys);

	const merged = await getMergedUserEvents({
		db: locals.db,
		userId: share.userId,
		env: locals.env,
		days: share.days,
		typeFilter: 'all'
	});

	const publicEvents = filterAndStripPublicEvents(merged.events, {
		eventFilter,
		selectedKeys,
		hideHolidays: share.hideHolidays
	});

	setHeaders({
		'Cache-Control': 'public, max-age=60, s-maxage=60'
	});

	return {
		share: {
			title: share.title,
			eventFilter,
			defaultMode,
			days: share.days,
			slug: share.slug
		},
		events: publicEvents
	};
};
