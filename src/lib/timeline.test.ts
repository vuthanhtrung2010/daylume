import { expect, it } from 'bun:test';
import { calendarDay, span } from './timeline';
import { sanitizeShareMode } from './server/shares';
const tet = {
	title: 'Tet Holiday',
	start: '2027-02-07',
	end: '2027-02-11',
	isAllDay: true,
	eventType: 'event'
} as const;
const first = calendarDay(new Date(2027, 1, 6).getTime());
it('places all-day events with exclusive ends and clips both edges', () => {
	expect(span(tet, first, 10)).toEqual({ left: 10, width: 40 });
	expect(span(tet, first + 2, 2)).toEqual({ left: 0, width: 100 });
	expect(span(tet, first + 5, 7)).toBeNull();
});
it('shows both dates of an overnight appointment', () => {
	expect(
		span({ ...tet, isAllDay: false, start: '2027-02-06T23:00', end: '2027-02-07T01:00' }, first, 10)
	).toEqual({ left: 0, width: 20 });
});
it('supports new and existing share views', () => {
	for (const view of ['gantt', 'board', 'focus'] as const)
		expect(sanitizeShareMode(view)).toBe(view);
	expect(sanitizeShareMode('other')).toBe('focus');
});
