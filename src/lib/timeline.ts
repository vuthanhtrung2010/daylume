import { parseEventTimeMs, type CountdownEvent } from './countdown';

export type TimelineEvent = Pick<
	CountdownEvent,
	'title' | 'start' | 'end' | 'isAllDay' | 'eventType'
>;

// Project local calendar dates onto evenly spaced columns, including across DST changes.
export function calendarDay(ms: number) {
	const d = new Date(ms);
	return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}

export function span(event: TimelineEvent, first: number, days: number) {
	const start = parseEventTimeMs(event.start, event.isAllDay);
	const from = calendarDay(start);
	const until = event.end
		? calendarDay(parseEventTimeMs(event.end, event.isAllDay) - 1) + 1
		: from + 1;
	const left = Math.max(from, first);
	const right = Math.min(Math.max(until, from + 1), first + days);
	if (right <= left) return null;
	return { left: (100 * (left - first)) / days, width: (100 * (right - left)) / days };
}
