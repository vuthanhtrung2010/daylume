import { describe, expect, it } from 'bun:test';
import {
	formatCompactCountdown,
	formatCountdownParts,
	parseEventTimeMs
} from './countdown';

describe('countdown utilities', () => {
	it('parses date-only strings as local midnight without UTC day shift', () => {
		const ms = parseEventTimeMs('2026-12-25', true);
		const d = new Date(ms);
		expect(d.getFullYear()).toBe(2026);
		expect(d.getMonth()).toBe(11);
		expect(d.getDate()).toBe(25);
		expect(d.getHours()).toBe(0);
		expect(d.getMinutes()).toBe(0);
	});

	it('computes future countdown parts accurately', () => {
		const start = '2026-12-25T12:00:00Z';
		const now = Date.parse('2026-12-23T10:29:15Z');
		const parts = formatCountdownParts(start, null, false, now);

		expect(parts.isPast).toBe(false);
		expect(parts.isOngoing).toBe(false);
		expect(parts.days).toBe(2);
		expect(parts.hours).toBe(1);
		expect(parts.minutes).toBe(30);
		expect(parts.seconds).toBe(45);
		expect(formatCompactCountdown(parts)).toBe('2d 1h 30m');
	});

	it('marks ongoing and past events correctly', () => {
		const ongoing = formatCountdownParts(
			'2026-12-22T09:00:00Z',
			'2026-12-22T11:00:00Z',
			false,
			Date.parse('2026-12-22T10:00:00Z')
		);
		expect(ongoing.isOngoing).toBe(true);
		expect(ongoing.isPast).toBe(false);
		expect(formatCompactCountdown(ongoing)).toBe('Happening now');

		const past = formatCountdownParts(
			'2026-12-22T09:00:00Z',
			'2026-12-22T11:00:00Z',
			false,
			Date.parse('2026-12-22T12:00:00Z')
		);
		expect(past.isOngoing).toBe(false);
		expect(past.isPast).toBe(true);
		expect(formatCompactCountdown(past)).toBe('Started');
	});
});
