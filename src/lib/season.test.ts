import { expect, it } from 'bun:test';
import { season } from './season';

it('switches the local winter theme at month boundaries', () => {
	expect(season(new Date(2026, 10, 30))).toBe('default');
	expect(season(new Date(2026, 11, 1))).toBe('christmas');
	expect(season(new Date(2028, 1, 29))).toBe('christmas');
	expect(season(new Date(2027, 2, 1))).toBe('default');
});
it('uses the Vietnamese lunar new year each year, taking priority over winter', () => {
	expect(season(new Date(2027, 0, 29))).toBe('christmas');
	expect(season(new Date(2027, 0, 30))).toBe('tet');
	expect(season(new Date(2027, 1, 12))).toBe('tet');
	expect(season(new Date(2027, 1, 13))).toBe('christmas');
	expect(season(new Date(2026, 1, 17))).toBe('tet');
});
