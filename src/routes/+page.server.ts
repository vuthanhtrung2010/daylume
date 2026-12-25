import { fail, redirect } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { googleAccounts, pinnedEvents, sharedCountdowns } from '#lib/server/db/schema';
import { getMergedUserEvents } from '#lib/server/events';
import {
	generateShareSlug,
	parseSelectedKeys,
	sanitizeShareDays,
	sanitizeShareFilter,
	sanitizeShareMode
} from '#lib/server/shares';

function serializeShare(row: typeof sharedCountdowns.$inferSelect) {
	return {
		id: row.id,
		slug: row.slug,
		title: row.title,
		eventFilter: sanitizeShareFilter(row.eventFilter),
		selectedKeys: parseSelectedKeys(row.selectedKeys),
		hideHolidays: row.hideHolidays,
		days: row.days,
		defaultMode: sanitizeShareMode(row.defaultMode),
		isActive: row.isActive,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt
	};
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) {
		redirect(303, '/login');
	}

	const rawDays = Number(url.searchParams.get('days') ?? '90');
	const days = Number.isFinite(rawDays) ? Math.min(Math.max(Math.round(rawDays), 1), 365) : 90;

	if (!locals.db) {
		return {
			accountCount: 0,
			days,
			events: [],
			warnings: [],
			shares: [],
			fetchedAt: Date.now(),
			dbMissing: true
		};
	}

	const [accounts, shareRows] = await Promise.all([
		locals.db
			.select({ id: googleAccounts.id })
			.from(googleAccounts)
			.where(eq(googleAccounts.userId, locals.user.id)),
		locals.db
			.select()
			.from(sharedCountdowns)
			.where(eq(sharedCountdowns.userId, locals.user.id))
			.orderBy(desc(sharedCountdowns.createdAt))
	]);

	const shares = shareRows.map(serializeShare);

	if (accounts.length === 0) {
		return {
			accountCount: 0,
			days,
			events: [],
			warnings: [],
			shares,
			fetchedAt: Date.now(),
			dbMissing: false
		};
	}

	const result = await getMergedUserEvents({
		db: locals.db,
		userId: locals.user.id,
		env: locals.env,
		days,
		typeFilter: 'all'
	});

	return {
		accountCount: accounts.length,
		days,
		events: result.events,
		warnings: result.warnings,
		shares,
		fetchedAt: result.fetchedAt,
		dbMissing: false
	};
};

export const actions: Actions = {
	pin: async ({ locals, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}
		if (!locals.db) {
			return fail(500, { error: 'Database binding unavailable' });
		}

		const formData = await request.formData();
		const googleAccountId = String(formData.get('googleAccountId') ?? '');
		const calendarId = String(formData.get('calendarId') ?? '');
		const eventId = String(formData.get('eventId') ?? '');

		if (!googleAccountId || !calendarId || !eventId) {
			return fail(400, { error: 'Missing required fields' });
		}

		const account = await locals.db
			.select({ id: googleAccounts.id })
			.from(googleAccounts)
			.where(and(eq(googleAccounts.id, googleAccountId), eq(googleAccounts.userId, locals.user.id)))
			.limit(1);

		if (!account[0]) {
			return fail(404, { error: 'Account not found' });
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
			return { pinned: false };
		}

		await locals.db.insert(pinnedEvents).values({
			userId: locals.user.id,
			googleAccountId,
			calendarId,
			eventId,
			createdAt: Date.now()
		});

		return { pinned: true };
	},

	createShare: async ({ locals, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}
		if (!locals.db) {
			return fail(500, { error: 'Database binding unavailable' });
		}

		const formData = await request.formData();
		const eventFilter = sanitizeShareFilter(String(formData.get('eventFilter') ?? 'all'));
		const defaultMode = sanitizeShareMode(String(formData.get('defaultMode') ?? 'focus'));
		const days = sanitizeShareDays(formData.get('days'));
		const hideHolidays = formData.get('hideHolidays') === 'true';
		const selectedKeys = parseSelectedKeys(String(formData.get('selectedKeys') ?? '[]')).slice(
			0,
			100
		);

		if (eventFilter === 'selected' && selectedKeys.length === 0) {
			return fail(400, { error: 'Select at least one event to share.' });
		}

		const defaultTitle =
			eventFilter === 'birthday'
				? 'Upcoming Birthdays'
				: eventFilter === 'event'
					? 'Upcoming Events'
					: eventFilter === 'selected'
						? 'Featured Countdown'
						: 'My Countdowns';

		const rawTitle = String(formData.get('title') ?? '').trim();
		const title = (rawTitle || defaultTitle).slice(0, 80);
		const now = Date.now();

		const row = {
			id: crypto.randomUUID(),
			userId: locals.user.id,
			slug: generateShareSlug(),
			title,
			eventFilter,
			selectedKeys: eventFilter === 'selected' ? JSON.stringify(selectedKeys) : null,
			hideHolidays,
			days,
			defaultMode,
			isActive: true,
			createdAt: now,
			updatedAt: now
		};

		await locals.db.insert(sharedCountdowns).values(row);

		return { share: serializeShare(row) };
	},

	toggleShare: async ({ locals, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}
		if (!locals.db) {
			return fail(500, { error: 'Database binding unavailable' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const isActive = formData.get('isActive') === 'true';

		if (!id) {
			return fail(400, { error: 'Missing share ID' });
		}

		const existingRows = await locals.db
			.select()
			.from(sharedCountdowns)
			.where(and(eq(sharedCountdowns.id, id), eq(sharedCountdowns.userId, locals.user.id)))
			.limit(1);

		if (!existingRows[0]) {
			return fail(404, { error: 'Share link not found' });
		}

		const updated = { isActive, updatedAt: Date.now() };
		await locals.db
			.update(sharedCountdowns)
			.set(updated)
			.where(and(eq(sharedCountdowns.id, id), eq(sharedCountdowns.userId, locals.user.id)));

		return { share: serializeShare({ ...existingRows[0], ...updated }) };
	},

	deleteShare: async ({ locals, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}
		if (!locals.db) {
			return fail(500, { error: 'Database binding unavailable' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');

		if (!id) {
			return fail(400, { error: 'Missing share ID' });
		}

		await locals.db
			.delete(sharedCountdowns)
			.where(and(eq(sharedCountdowns.id, id), eq(sharedCountdowns.userId, locals.user.id)));

		return { deleted: true, id };
	}
};
