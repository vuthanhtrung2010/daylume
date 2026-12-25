export type CalendarEventType = 'event' | 'birthday';

export interface CountdownEvent {
	key: string;
	eventId: string;
	calendarId: string;
	calendarSummary: string;
	calendarColor: string;
	googleAccountId: string;
	accountEmail: string;
	title: string;
	description: string | null;
	location: string | null;
	htmlLink: string | null;
	eventType: CalendarEventType;
	isAllDay: boolean;
	start: string;
	end: string | null;
	sortMs: number;
	isPinned: boolean;
}

export interface CalendarWarning {
	googleAccountId: string;
	accountEmail: string;
	reason: 'needs_reconnect' | 'fetch_failed';
	message: string;
}

export interface CountdownParts {
	days: number;
	hours: number;
	minutes: number;
	seconds: number;
	totalMs: number;
	isPast: boolean;
	isOngoing: boolean;
}

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parse a Google Calendar start/end value into epoch milliseconds.
 * Date-only values (YYYY-MM-DD) are interpreted as local midnight so all-day
 * events and birthdays never shift by a day due to UTC conversion.
 */
export function parseEventTimeMs(value: string, isAllDay: boolean): number {
	if (isAllDay) {
		const match = DATE_ONLY_REGEX.exec(value);
		if (match) {
			const year = Number(match[1]);
			const month = Number(match[2]) - 1;
			const day = Number(match[3]);
			return new Date(year, month, day, 0, 0, 0, 0).getTime();
		}
	}
	return Date.parse(value);
}

export function formatCountdownParts(
	startValue: string,
	endValue: string | null,
	isAllDay: boolean,
	nowMs: number
): CountdownParts {
	const startMs = parseEventTimeMs(startValue, isAllDay);
	const endMs = endValue ? parseEventTimeMs(endValue, isAllDay) : null;
	const diff = startMs - nowMs;

	if (diff <= 0) {
		const isOngoing = endMs !== null && nowMs < endMs;
		return {
			days: 0,
			hours: 0,
			minutes: 0,
			seconds: 0,
			totalMs: diff,
			isPast: !isOngoing,
			isOngoing
		};
	}

	const totalSeconds = Math.floor(diff / 1000);
	const days = Math.floor(totalSeconds / 86400);
	const hours = Math.floor((totalSeconds % 86400) / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;

	return {
		days,
		hours,
		minutes,
		seconds,
		totalMs: diff,
		isPast: false,
		isOngoing: false
	};
}

export function formatCompactCountdown(parts: CountdownParts): string {
	if (parts.isOngoing) return 'Happening now';
	if (parts.isPast) return 'Started';
	if (parts.days > 0) {
		return `${parts.days}d ${parts.hours}h ${parts.minutes}m`;
	}
	if (parts.hours > 0) {
		return `${parts.hours}h ${parts.minutes}m ${parts.seconds}s`;
	}
	return `${parts.minutes}m ${parts.seconds}s`;
}

export function formatEventDate(
	startValue: string,
	endValue: string | null,
	isAllDay: boolean
): string {
	const startMs = parseEventTimeMs(startValue, isAllDay);
	const startDate = new Date(startMs);

	if (isAllDay) {
		const formatter = new Intl.DateTimeFormat(undefined, {
			weekday: 'short',
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
		if (endValue) {
			// Google's all-day end date is exclusive.
			const last = new Date(parseEventTimeMs(endValue, true) - 1);
			if (last > startDate) return formatter.formatRange(startDate, last);
		}
		return formatter.format(startDate);
	}

	const dateLabel = new Intl.DateTimeFormat(undefined, {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	}).format(startDate);

	if (!endValue) return dateLabel;
	const endDate = new Date(parseEventTimeMs(endValue, false));
	const timeOnly = new Intl.DateTimeFormat(undefined, {
		hour: 'numeric',
		minute: '2-digit'
	}).format(endDate);
	return `${dateLabel} – ${timeOnly}`;
}

export function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

export function isGoogleHoliday(event: CountdownEvent) {
	return (
		event.eventType === 'event' &&
		/#holiday@group\.(v\.)?calendar\.google\.com$/i.test(event.calendarId)
	);
}
