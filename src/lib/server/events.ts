import { and, eq } from 'drizzle-orm';
import type { Database } from './db';
import { googleAccounts, googleCalendars, pinnedEvents } from './db/schema';
import {
	fetchCalendarEvents,
	getValidAccessToken,
	GoogleReconnectError,
	type GoogleCalendarEventItem
} from './google';
import {
	isGoogleHoliday,
	type CalendarEventType,
	type CalendarWarning,
	type CountdownEvent
} from '#lib/countdown';

export function buildEventKey(
	googleAccountId: string,
	calendarId: string,
	eventId: string
): string {
	return `${googleAccountId}:${calendarId}:${eventId}`;
}

export function normalizeGoogleEvent(
	item: GoogleCalendarEventItem,
	meta: {
		googleAccountId: string;
		accountEmail: string;
		calendarId: string;
		calendarSummary: string;
		calendarColor: string;
		pinnedKeys: Set<string>;
	}
): CountdownEvent | null {
	if (item.status === 'cancelled') return null;
	if (!item.start) return null;

	const startValue = item.start.dateTime ?? item.start.date;
	if (!startValue) return null;

	const isAllDay = !item.start.dateTime && Boolean(item.start.date);
	const endValue = item.end?.dateTime ?? item.end?.date ?? null;
	const eventType: CalendarEventType = item.eventType === 'birthday' ? 'birthday' : 'event';
	const key = buildEventKey(meta.googleAccountId, meta.calendarId, item.id);
	const sortMs = Date.parse(isAllDay ? `${startValue}T00:00:00Z` : startValue);

	return {
		key,
		eventId: item.id,
		calendarId: meta.calendarId,
		calendarSummary: meta.calendarSummary,
		calendarColor: meta.calendarColor,
		googleAccountId: meta.googleAccountId,
		accountEmail: meta.accountEmail,
		title: item.summary?.trim() || (eventType === 'birthday' ? 'Birthday' : 'Untitled event'),
		description: item.description ?? null,
		location: item.location ?? null,
		htmlLink: item.htmlLink ?? null,
		eventType,
		isAllDay,
		start: startValue,
		end: endValue,
		sortMs: Number.isNaN(sortMs) ? Number.MAX_SAFE_INTEGER : sortMs,
		isPinned: meta.pinnedKeys.has(key)
	};
}

export function mergeAndSortEvents(
	events: CountdownEvent[],
	typeFilter: 'all' | CalendarEventType = 'all'
): CountdownEvent[] {
	const filtered =
		typeFilter === 'all' ? events : events.filter((event) => event.eventType === typeFilter);
	const sorted = [...filtered].sort((a, b) => {
		if (a.sortMs !== b.sortMs) return a.sortMs - b.sortMs;
		return a.title.localeCompare(b.title);
	});
	const ranges = new Map<string, CountdownEvent>();
	const result: CountdownEvent[] = [];
	for (const event of sorted) {
		if (
			!isGoogleHoliday(event) ||
			!event.isAllDay ||
			!event.end ||
			event.title === 'Untitled event'
		) {
			result.push(event);
			continue;
		}
		const id = JSON.stringify([event.googleAccountId, event.calendarId, event.title]);
		const previous = ranges.get(id);
		if (previous?.end && previous.end >= event.start) {
			if (event.end > previous.end) previous.end = event.end;
			// Keep the original pin addressable even if it was on a later day.
			if (event.isPinned && !previous.isPinned) {
				previous.key = event.key;
				previous.eventId = event.eventId;
				previous.isPinned = true;
			}
		} else {
			const range = { ...event };
			ranges.set(id, range);
			result.push(range);
		}
	}
	return result;
}

export async function getMergedUserEvents(params: {
	db: Database;
	userId: string;
	env: Pick<App.Env, 'GOOGLE_CLIENT_ID' | 'GOOGLE_CLIENT_SECRET' | 'TOKEN_ENCRYPTION_KEY'>;
	days: number;
	typeFilter?: 'all' | CalendarEventType;
}): Promise<{ events: CountdownEvent[]; warnings: CalendarWarning[]; fetchedAt: number }> {
	const { db, userId, env, days, typeFilter = 'all' } = params;
	const accounts = await db.select().from(googleAccounts).where(eq(googleAccounts.userId, userId));

	if (accounts.length === 0) {
		return { events: [], warnings: [], fetchedAt: Date.now() };
	}

	const pins = await db.select().from(pinnedEvents).where(eq(pinnedEvents.userId, userId));
	const pinnedKeys = new Set(
		pins.map((p) => buildEventKey(p.googleAccountId, p.calendarId, p.eventId))
	);

	const now = new Date();
	// Start 1 day earlier so ongoing all-day birthdays in ahead timezones are included
	const timeMinDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
	const timeMaxDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
	const timeMin = timeMinDate.toISOString();
	const timeMax = timeMaxDate.toISOString();

	const warnings: CalendarWarning[] = [];
	const allEvents: CountdownEvent[] = [];

	await Promise.allSettled(
		accounts.map(async (account) => {
			if (account.needsReconnect) {
				warnings.push({
					googleAccountId: account.id,
					accountEmail: account.email,
					reason: 'needs_reconnect',
					message: `Reconnect ${account.email} to resume syncing its calendars.`
				});
				return;
			}

			const enabledCalendars = await db
				.select()
				.from(googleCalendars)
				.where(
					and(eq(googleCalendars.googleAccountId, account.id), eq(googleCalendars.isEnabled, true))
				);

			if (enabledCalendars.length === 0) return;

			let accessToken: string;
			try {
				accessToken = await getValidAccessToken(db, account, env);
			} catch (err) {
				warnings.push({
					googleAccountId: account.id,
					accountEmail: account.email,
					reason: err instanceof GoogleReconnectError ? 'needs_reconnect' : 'fetch_failed',
					message:
						err instanceof Error ? err.message : `Unable to refresh token for ${account.email}.`
				});
				return;
			}

			const calResults = await Promise.allSettled(
				enabledCalendars.map(async (cal) => {
					const items = await fetchCalendarEvents({
						accessToken,
						calendarId: cal.calendarId,
						timeMin,
						timeMax
					});
					return items
						.map((item) =>
							normalizeGoogleEvent(item, {
								googleAccountId: account.id,
								accountEmail: account.email,
								calendarId: cal.calendarId,
								calendarSummary: cal.summary,
								calendarColor: cal.backgroundColor ?? '#3b82f6',
								pinnedKeys
							})
						)
						.filter((e): e is CountdownEvent => e !== null);
				})
			);

			let failedCount = 0;
			for (const res of calResults) {
				if (res.status === 'fulfilled') {
					allEvents.push(...res.value);
				} else {
					failedCount += 1;
				}
			}

			if (failedCount > 0) {
				warnings.push({
					googleAccountId: account.id,
					accountEmail: account.email,
					reason: 'fetch_failed',
					message: `Could not load ${failedCount} calendar(s) from ${account.email}.`
				});
			}
		})
	);

	return {
		events: mergeAndSortEvents(allEvents, typeFilter),
		warnings,
		fetchedAt: Date.now()
	};
}
