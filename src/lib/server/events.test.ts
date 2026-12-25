import { describe, expect, it } from 'bun:test';
import { mergeAndSortEvents, normalizeGoogleEvent } from './events';

describe('event normalization and merging', () => {
	const meta = {
		googleAccountId: 'acc-1',
		accountEmail: 'alex@gmail.com',
		calendarId: 'primary',
		calendarSummary: 'Personal',
		calendarColor: '#2563eb',
		pinnedKeys: new Set(['acc-1:primary:bday-1'])
	};

	it('normalizes default and birthday Google Calendar events and skips cancelled ones', () => {
		const regular = normalizeGoogleEvent(
			{
				id: 'evt-1',
				summary: 'Product Launch',
				eventType: 'default',
				start: { dateTime: '2026-12-30T15:00:00Z' },
				end: { dateTime: '2026-12-30T16:00:00Z' }
			},
			meta
		);

		const birthday = normalizeGoogleEvent(
			{
				id: 'bday-1',
				summary: "Maya's Birthday",
				eventType: 'birthday',
				start: { date: '2026-12-28' },
				end: { date: '2026-12-29' }
			},
			meta
		);

		const cancelled = normalizeGoogleEvent(
			{
				id: 'evt-2',
				summary: 'Cancelled Meeting',
				status: 'cancelled',
				start: { dateTime: '2026-12-29T10:00:00Z' }
			},
			meta
		);

		expect(cancelled).toBeNull();
		expect(regular?.eventType).toBe('event');
		expect(regular?.isAllDay).toBe(false);
		expect(regular?.isPinned).toBe(false);

		expect(birthday?.eventType).toBe('birthday');
		expect(birthday?.isAllDay).toBe(true);
		expect(birthday?.isPinned).toBe(true);

		const merged = mergeAndSortEvents([regular!, birthday!], 'all');
		expect(merged.map((e) => e.eventId)).toEqual(['bday-1', 'evt-1']);

		const onlyBirthdays = mergeAndSortEvents([regular!, birthday!], 'birthday');
		expect(onlyBirthdays.map((e) => e.eventId)).toEqual(['bday-1']);

		const onlyEvents = mergeAndSortEvents([regular!, birthday!], 'event');
		expect(onlyEvents.map((e) => e.eventId)).toEqual(['evt-1']);
	});
});

it('groups adjacent Google holidays across intervening events and preserves pins and gaps', () => {
	const day = (d: number, calendarId = 'en.vietnamese#holiday@group.v.calendar.google.com') =>
		normalizeGoogleEvent(
			{
				id: String(d),
				summary: 'Tet Holiday',
				start: { date: `2027-02-${String(d).padStart(2, '0')}` },
				end: { date: `2027-02-${String(d + 1).padStart(2, '0')}` }
			},
			{
				calendarId,
				calendarSummary: 'Vietnam',
				calendarColor: '#fff',
				googleAccountId: 'a',
				accountEmail: 'me',
				pinnedKeys: new Set([`a:${calendarId}:9`])
			}
		)!;
	const first = day(7);
	const result = mergeAndSortEvents([
		day(10),
		first,
		day(8, 'primary'),
		day(9, 'primary'),
		day(8),
		day(9),
		day(12)
	]);
	expect(result).toHaveLength(4);
	expect(result[0]).toMatchObject({
		start: '2027-02-07',
		end: '2027-02-11',
		isPinned: true,
		eventId: '9'
	});
	expect(first.end).toBe('2027-02-08');
});
