import { describe, expect, it } from 'vitest';
import { isTheme, parseTheme, themeClass } from './theme.js';

describe('parseTheme', () => {
	it('keeps a pinned theme', () => {
		expect(parseTheme('light')).toBe('light');
		expect(parseTheme('dark')).toBe('dark');
		expect(parseTheme('system')).toBe('system');
	});

	it('matches the device when the cookie is missing or unexpected', () => {
		expect(parseTheme(undefined)).toBe('system');
		expect(parseTheme(null)).toBe('system');
		expect(parseTheme('')).toBe('system');
		expect(parseTheme('Dark')).toBe('system');
		expect(parseTheme('dark; path=/')).toBe('system');
	});
});

describe('isTheme', () => {
	it('accepts only the three choices', () => {
		expect(isTheme('dark')).toBe(true);
		expect(isTheme('night')).toBe(false);
		expect(isTheme(1)).toBe(false);
		expect(isTheme(null)).toBe(false);
	});
});

describe('themeClass', () => {
	it('leaves <html> unclassed when following the device', () => {
		expect(themeClass('system')).toBe('');
		expect(themeClass('light')).toBe('light');
		expect(themeClass('dark')).toBe('dark');
	});
});
