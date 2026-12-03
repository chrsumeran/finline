import { describe, expect, it } from 'vitest';
import { isPublicPath, safeRedirectPath } from './auth.js';

describe('safeRedirectPath', () => {
	it('keeps same-origin paths, including query and hash', () => {
		expect(safeRedirectPath('/fish')).toBe('/fish');
		expect(safeRedirectPath('/spawns/abc?tab=fry#top')).toBe('/spawns/abc?tab=fry#top');
	});

	it('falls back for empty values', () => {
		expect(safeRedirectPath(null)).toBe('/');
		expect(safeRedirectPath(undefined)).toBe('/');
		expect(safeRedirectPath('')).toBe('/');
		expect(safeRedirectPath('', '/settings')).toBe('/settings');
	});

	it('rejects anything that could leave the site', () => {
		for (const value of [
			'https://evil.example',
			'//evil.example/path',
			'/\\evil.example',
			'/\t/evil.example',
			'javascript:alert(1)',
			'fish'
		]) {
			expect(safeRedirectPath(value), value).toBe('/');
		}
	});
});

describe('isPublicPath', () => {
	it('allows only the sign-in routes and share links without a session', () => {
		expect(isPublicPath('/login')).toBe(true);
		expect(isPublicPath('/auth/confirm')).toBe(true);
		expect(isPublicPath('/s/abcdefghijklmnopqrstuv')).toBe(true);
		expect(isPublicPath('/s/abcdefghijklmnopqrstuv/banner.png')).toBe(true);
		expect(isPublicPath('/settings')).toBe(false);
		expect(isPublicPath('/')).toBe(false);
		expect(isPublicPath('/fish')).toBe(false);
		expect(isPublicPath('/api/analyze')).toBe(false);
		expect(isPublicPath('/login-help')).toBe(false);
		expect(isPublicPath('/authors')).toBe(false);
	});
});
