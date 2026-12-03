import { describe, expect, it } from 'vitest';
import { checkSize, fromCentimeters, readNewTankForm, toCentimeters } from './form.js';
import { gallons, presetSize } from './layout.js';

const form = (entries: Record<string, string>) => {
	const data = new FormData();
	for (const [key, value] of Object.entries(entries)) data.set(key, value);
	return data;
};

describe('the new tank form', () => {
	it('takes a standard size', () => {
		const result = readNewTankForm(form({ name: ' Ember’s tank ', preset: '20', template: 'jungle' }));
		expect('data' in result && result.data).toEqual({
			name: 'Ember’s tank',
			preset: '20',
			size: presetSize('20'),
			template: 'jungle',
			fish_id: null
		});
	});

	it('takes a custom size in inches or cm', () => {
		const inches = readNewTankForm(form({ name: 'Cube', preset: 'custom', unit: 'in', width: '16', depth: '16', height: '16' }));
		expect('data' in inches && Math.round(inches.data.size.width * 100) / 100).toBe(40.64);
		const cm = readNewTankForm(form({ name: 'Rimless', preset: 'custom', unit: 'cm', width: '45', depth: '27', height: '30' }));
		expect('data' in cm && cm.data.size).toEqual({ width: 45, depth: 27, height: 30 });
	});

	it('turns down a tank under 5 gallons', () => {
		const result = readNewTankForm(form({ name: 'Bowl', preset: 'custom', unit: 'in', width: '12', depth: '8', height: '8' }));
		expect('errors' in result && result.errors.size).toMatch(/at least 5 gallons/);
	});

	it('asks for a name and a known template', () => {
		const result = readNewTankForm(form({ name: '  ', preset: '10', template: 'castle' }));
		expect('errors' in result && result.errors).toMatchObject({ name: 'Name your tank.', template: 'Choose how to start.' });
	});

	it('checks each side is in range', () => {
		expect(checkSize({ width: '', depth: '10', height: '10' }, 'in').error).toBe('Enter the length, depth and height.');
		expect(checkSize({ width: '100', depth: '12', height: '12' }, 'in').error).toMatch(/^Length should be/);
		const ok = checkSize({ width: '20', depth: '10', height: '12' }, 'in');
		expect(ok.size && gallons(ok.size)).toBeCloseTo(10.4, 1);
	});

	it('converts between inches and cm', () => {
		expect(toCentimeters(10, 'in')).toBeCloseTo(25.4);
		expect(fromCentimeters(25.4, 'in')).toBe(10);
		expect(fromCentimeters(40.7, 'cm')).toBe(41);
	});
});
