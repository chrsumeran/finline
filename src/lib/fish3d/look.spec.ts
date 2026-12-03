import { describe, expect, it } from 'vitest';
import { bettaLook } from './look.js';

describe('bettaLook', () => {
	it('fans a halfmoon tail out to about a half circle, whichever fish it is', () => {
		for (const seed of ['a', 'b', 'c', 'd', 'e']) {
			const { spread } = bettaLook({ tail_type: 'halfmoon' }, seed).tail;
			expect(spread).toBeGreaterThanOrEqual(0.9 * Math.PI);
			expect(spread).toBeLessThanOrEqual(1.1 * Math.PI);
		}
	});

	it('gives each fish its own fins, the same every time', () => {
		const one = bettaLook({ tail_type: 'delta' }, 'one');
		expect(bettaLook({ tail_type: 'delta' }, 'one')).toEqual(one);
		expect(bettaLook({ tail_type: 'delta' }, 'two').tail).not.toEqual(one.tail);
	});

	it('gives every tail type its own variety', () => {
		for (const tail_type of ['halfmoon', 'super_delta', 'delta', 'veiltail', 'crowntail', 'rosetail', 'round', 'plakat']) {
			const shapes = new Set(['a', 'b', 'c'].map((seed) => JSON.stringify(bettaLook({ tail_type }, seed).tail)));
			expect(shapes.size).toBe(3);
		}
	});

	it('keeps every delta narrower than every halfmoon', () => {
		for (const seed of ['a', 'b', 'c', 'd', 'e']) {
			expect(bettaLook({ tail_type: 'delta' }, seed).tail.spread).toBeLessThan(
				bettaLook({ tail_type: 'halfmoon' }, seed).tail.spread
			);
		}
	});

	it('gives plakats short fins, whatever the fin length says', () => {
		const halfmoon = bettaLook({ tail_type: 'halfmoon', fin_length: 'long' }, 'x');
		const plakat = bettaLook({ tail_type: 'halfmoon_plakat', fin_length: 'long' }, 'x');
		expect(plakat.tail.length).toBeLessThan(halfmoon.tail.length);
		expect(plakat.dorsal.height).toBeLessThan(halfmoon.dorsal.height);
	});

	it('shortens the fins of short-finned fish, and of females unless set long', () => {
		const long = bettaLook({ tail_type: 'veiltail', fin_length: 'long', sex: 'female' }, 'x');
		expect(bettaLook({ tail_type: 'veiltail', fin_length: 'short' }, 'x').tail.length).toBeLessThan(long.tail.length);
		expect(bettaLook({ tail_type: 'veiltail', sex: 'female' }, 'x').tail.length).toBeLessThan(long.tail.length);
	});

	it('splits a double tail and broadens its dorsal', () => {
		const single = bettaLook({ tail_type: 'delta' }, 'x');
		const double = bettaLook({ tail_type: 'delta', double_tail: true }, 'x');
		expect(double.tail.split).toBe(true);
		expect(double.dorsal.length).toBeGreaterThan(single.dorsal.length);
	});

	it('splits a halfmoon\'s rays more than a veiltail\'s', () => {
		expect(bettaLook({ tail_type: 'halfmoon' }).tail.branching).toBeGreaterThan(
			bettaLook({ tail_type: 'veiltail' }).tail.branching
		);
	});

	it('gives a crowntail spiky edges and a rosetail ruffled ones', () => {
		expect(bettaLook({ tail_type: 'crowntail' }).tail.edge).toBe('crown');
		expect(bettaLook({ tail_type: 'rosetail' }).tail.edge).toBe('rose');
	});

	it('paints a cambodian pale with red fins', () => {
		const { colors } = bettaLook({ color: 'cambodian' });
		expect(colors.body).not.toBe(colors.fins);
	});

	it('lightens the fins of a dark bicolor and darkens those of a light one', () => {
		const black = bettaLook({ color: 'black', pattern: 'bicolor' });
		const white = bettaLook({ color: 'white', pattern: 'bicolor' });
		const brightness = (hex: string) => parseInt(hex.slice(1, 3), 16);
		expect(brightness(black.colors.fins)).toBeGreaterThan(brightness(black.colors.body));
		expect(brightness(white.colors.fins)).toBeLessThan(brightness(white.colors.body));
	});

	it('makes the blues shimmer most', () => {
		expect(bettaLook({ color: 'royal_blue' }).shimmer).toBeGreaterThan(bettaLook({ color: 'red' }).shimmer);
	});

	it('falls back to a plain grey fish when nothing is set', () => {
		const look = bettaLook({});
		expect(look.pattern).toBe('solid');
		expect(look.colors.body).toBe(bettaLook({ color: 'other', pattern: 'other' }).colors.body);
	});

	it('keeps the same patches for the same fish', () => {
		expect(bettaLook({}, 'a').seed).toBe(bettaLook({}, 'a').seed);
		expect(bettaLook({}, 'a').seed).not.toBe(bettaLook({}, 'b').seed);
	});
});
