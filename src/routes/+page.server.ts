import { redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { googleAccounts } from '#lib/server/db/schema';
import { getMergedUserEvents } from '#lib/server/events';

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
			fetchedAt: Date.now(),
			dbMissing: true
		};
	}

	const accounts = await locals.db
		.select({ id: googleAccounts.id })
		.from(googleAccounts)
		.where(eq(googleAccounts.userId, locals.user.id));

	if (accounts.length === 0) {
		return {
			accountCount: 0,
			days,
			events: [],
			warnings: [],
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
		fetchedAt: result.fetchedAt,
		dbMissing: false
	};
};
