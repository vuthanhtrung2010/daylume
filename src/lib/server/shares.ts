import { randomToken } from './crypto';
import type { CountdownEvent } from '#lib/countdown';
import { isGoogleHoliday } from '#lib/countdown';

export type ShareEventFilter = 'all' | 'event' | 'birthday' | 'selected';
export type ShareDefaultMode = 'board' | 'focus' | 'gantt';

export interface PublicCountdownEvent {
	id: string;
	title: string;
	eventType: 'event' | 'birthday';
	isAllDay: boolean;
	start: string;
	end: string | null;
	calendarColor: string;
	location: string | null;
}

export interface ShareConfig {
	id: string;
	slug: string;
	title: string;
	eventFilter: ShareEventFilter;
	selectedKeys: string[];
	hideHolidays: boolean;
	days: number;
	defaultMode: ShareDefaultMode;
	isActive: boolean;
	createdAt: number;
	updatedAt: number;
}

export function generateShareSlug(): string {
	return randomToken(6).toLowerCase().replaceAll('_', '').replaceAll('-', '').slice(0, 8);
}

export function parseSelectedKeys(raw: string | null): string[] {
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw);
		if (Array.isArray(parsed)) {
			return parsed.filter((item): item is string => typeof item === 'string');
		}
	} catch {
		/* Ignore malformed JSON */
	}
	return [];
}

export function sanitizeShareFilter(value: unknown): ShareEventFilter {
	if (value === 'event' || value === 'birthday' || value === 'selected') {
		return value;
	}
	return 'all';
}

export function sanitizeShareMode(value: unknown): ShareDefaultMode {
	return value === 'board' || value === 'gantt' ? value : 'focus';
}

export function sanitizeShareDays(value: unknown): number {
	const num = Number(value);
	if (num === 30 || num === 90 || num === 365) return num;
	if (Number.isFinite(num)) return Math.min(Math.max(Math.round(num), 1), 365);
	return 90;
}

export function filterAndStripPublicEvents(
	events: CountdownEvent[],
	share: {
		eventFilter: ShareEventFilter;
		selectedKeys: string[];
		hideHolidays: boolean;
	}
): PublicCountdownEvent[] {
	const selectedSet = new Set(share.selectedKeys);

	return events
		.filter((ev) => {
			if (share.hideHolidays && isGoogleHoliday(ev)) return false;
			if (share.eventFilter === 'event') return ev.eventType === 'event';
			if (share.eventFilter === 'birthday') return ev.eventType === 'birthday';
			if (share.eventFilter === 'selected') return selectedSet.has(ev.key);
			return true;
		})
		.map((ev) => ({
			id: ev.eventId,
			title: ev.title,
			eventType: ev.eventType,
			isAllDay: ev.isAllDay,
			start: ev.start,
			end: ev.end,
			calendarColor: ev.calendarColor,
			location: ev.location
		}));
}
