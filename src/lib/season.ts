import { LunarDate } from '@nghiavuive/lunar_date_vi';

export function season(date: Date) {
	const year = date.getFullYear();
	const month = date.getMonth();
	if (month === 11) return 'christmas';
	if (month > 1) return 'default';
	const newYear = new LunarDate({ year, month: 1, day: 1 });
	newYear.init();
	const tet = newYear.toSolarDate().get();
	// Compare calendar days independently of daylight saving changes.
	const offset =
		(Date.UTC(year, month, date.getDate()) - Date.UTC(year, tet.month - 1, tet.day)) / 86400000;
	return offset >= -7 && offset < 7 ? 'tet' : 'christmas';
}

export const shareThemes = {
	auto: 'Seasonal',
	default: 'Dusk',
	christmas: 'Winter',
	tet: 'Tết'
} as const;
export type ShareTheme = keyof typeof shareThemes;
export function shareTheme(value: string | null): ShareTheme {
	return value === 'default' || value === 'christmas' || value === 'tet' ? value : 'auto';
}
