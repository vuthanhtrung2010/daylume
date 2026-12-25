export const UI_THEME_STORAGE_KEY = 'daylume.uiTheme';

export const uiThemes = [
	{
		id: 'classic',
		label: 'Classic',
		description: 'Soft, rounded & seasonal',
		swatches: ['#f8fafc', '#1e293b', '#395d8e']
	},
	{
		id: 'neobrutalism',
		label: 'Neobrutalism',
		description: 'Bold borders & hard shadows',
		swatches: ['#fffdf5', '#ffe14d', '#111111']
	},
	{
		id: 'terminal',
		label: 'Terminal',
		description: 'Obsidian dark & phosphor mono',
		swatches: ['#0a0f0d', '#4ade80', '#16251f']
	},
	{
		id: 'editorial',
		label: 'Editorial',
		description: 'Warm paper, serif & hairlines',
		swatches: ['#faf7f2', '#b91c1c', '#1c1917']
	}
] as const;

export type UiThemeId = (typeof uiThemes)[number]['id'];

export const DEFAULT_UI_THEME: UiThemeId = 'classic';

const VALID_IDS = new Set<string>(uiThemes.map((t) => t.id));

export function parseUiTheme(value: string | null | undefined): UiThemeId {
	if (value && VALID_IDS.has(value)) return value as UiThemeId;
	return DEFAULT_UI_THEME;
}

export function getUiThemeMeta(id: UiThemeId) {
	return uiThemes.find((t) => t.id === id) ?? uiThemes[0];
}

export function readUiTheme(): UiThemeId {
	if (typeof window === 'undefined') return DEFAULT_UI_THEME;
	try {
		return parseUiTheme(window.localStorage.getItem(UI_THEME_STORAGE_KEY));
	} catch {
		return DEFAULT_UI_THEME;
	}
}

export function applyUiTheme(id: UiThemeId) {
	if (typeof document !== 'undefined') {
		document.documentElement.dataset.ui = id;
	}
	if (typeof window !== 'undefined') {
		try {
			window.localStorage.setItem(UI_THEME_STORAGE_KEY, id);
		} catch {
			/* Storage unavailable */
		}
	}
}
