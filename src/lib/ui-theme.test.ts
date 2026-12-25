import { expect, it } from 'bun:test';
import { DEFAULT_UI_THEME, getUiThemeMeta, parseUiTheme, uiThemes } from './ui-theme';

it('returns valid UI theme ids and falls back to classic', () => {
	expect(parseUiTheme('neobrutalism')).toBe('neobrutalism');
	expect(parseUiTheme('terminal')).toBe('terminal');
	expect(parseUiTheme('editorial')).toBe('editorial');
	expect(parseUiTheme('classic')).toBe('classic');
	expect(parseUiTheme('unknown')).toBe(DEFAULT_UI_THEME);
	expect(parseUiTheme(null)).toBe(DEFAULT_UI_THEME);
	expect(parseUiTheme(undefined)).toBe(DEFAULT_UI_THEME);
});

it('exposes unique theme metadata with 3 preview swatches', () => {
	const ids = new Set(uiThemes.map((t) => t.id));
	expect(ids.size).toBe(uiThemes.length);
	for (const theme of uiThemes) {
		expect(theme.swatches.length).toBe(3);
		expect(getUiThemeMeta(theme.id).id).toBe(theme.id);
	}
});
