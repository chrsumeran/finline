import { describe, expect, it } from 'vitest';
import { isShareToken, newShareToken, shareDescription, type SharedFish } from './share.js';

const fish = (overrides: Partial<SharedFish> = {}): SharedFish => ({
	id: 'a',
	name: 'Atlas',
	sex: 'male',
	tail_type: 'halfmoon',
	fin_length: 'long',
	double_tail: false,
	color: 'royal_blue',
	pattern: 'solid',
	birth_date: null,
	parents: null,
	photos: [],
	...overrides
});

describe('share tokens', () => {
	it('makes URL-safe tokens of 22 characters, a new one each time', () => {
		const tokens = new Set(Array.from({ length: 50 }, newShareToken));
		expect(tokens.size).toBe(50);
		for (const token of tokens) {
			expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
			expect(isShareToken(token)).toBe(true);
		}
	});

	it('turns away anything that could not be a token', () => {
		expect(isShareToken('short')).toBe(false);
		expect(isShareToken('has spaces in it, twenty two+')).toBe(false);
		expect(isShareToken('../../../../etc/passwd/xx')).toBe(false);
		expect(isShareToken(undefined)).toBe(false);
	});
});

describe('shareDescription', () => {
	it('names the sex and traits, and the parents of a fish bred here', () => {
		expect(shareDescription(fish())).toBe('Male · Halfmoon · Royal blue · Solid.');
		const parent = { tail_type: null, color: null, pattern: null };
		expect(
			shareDescription(fish({ parents: { sire: { name: 'Sapphire', ...parent }, dam: { name: 'Coral', ...parent } } }))
		).toBe('Male · Halfmoon · Royal blue · Solid. Bred from Sapphire × Coral.');
	});

	it('leaves out what isn’t known', () => {
		expect(shareDescription(fish({ sex: 'unknown', tail_type: null, color: null, pattern: null }))).toBe('A betta.');
	});
});
