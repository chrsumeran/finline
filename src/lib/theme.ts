/**
 * Appearance: follow the device's light or dark mode, or keep the Day or Night tank on this
 * device. The choice lives in a cookie, so the server can render the right theme before the
 * first paint.
 */
export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

/** Holds a pinned theme; no cookie means matching the device. */
export const THEME_COOKIE = 'theme';

/** Each theme's page background, for the browser's `theme-color`. */
export const THEME_COLORS = { light: '#f4f1e9', dark: '#0a1a20' } as const;

export function isTheme(value: unknown): value is Theme {
	return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

/** Reads the cookie; anything unexpected falls back to matching the device. */
export function parseTheme(value: string | null | undefined): Theme {
	return isTheme(value) ? value : 'system';
}

/** The class `<html>` carries: none to follow the device, `light` or `dark` to pin one. */
export function themeClass(theme: Theme): string {
	return theme === 'system' ? '' : theme;
}

/** Switches the open page at once, without waiting for the server. */
export function applyTheme(theme: Theme): void {
	const root = document.documentElement;
	root.classList.toggle('light', theme === 'light');
	root.classList.toggle('dark', theme === 'dark');
}
