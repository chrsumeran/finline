import { describe, expect, it } from 'vitest';
import { breedingSummary, fishFormValues, fishRow, readFishForm, traitSummary, type FishFormData } from './fish.js';

function formData(fields: Record<string, string>) {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) data.set(name, value);
	return data;
}

// What the add form posts for a fish with a few traits set; unticked checkboxes aren't sent.
const posted = {
	name: '  Sapphire ',
	sex: 'male',
	status: 'active',
	tail_type: 'halfmoon',
	fin_length: 'long',
	color: 'royal_blue',
	pattern: '',
	spawn_id: '',
	source: '',
	birth_date: '2026-06-15',
	notes: ''
};

function parsed(fields: Record<string, string>): FishFormData {
	const result = readFishForm(formData(fields));
	if (!('data' in result)) throw new Error(JSON.stringify(result.errors));
	return result.data;
}

describe('readFishForm', () => {
	it('trims text and saves blank fields as empty', () => {
		expect(parsed(posted)).toEqual({
			name: 'Sapphire',
			sex: 'male',
			status: 'active',
			tail_type: 'halfmoon',
			fin_length: 'long',
			color: 'royal_blue',
			pattern: null,
			double_tail: false,
			carries_double_tail: false,
			spawn_id: null,
			source: null,
			birth_date: '2026-06-15',
			notes: null
		});
	});

	it('reads ticked checkboxes', () => {
		expect(parsed({ ...posted, double_tail: 'on', carries_double_tail: 'on' })).toMatchObject({
			double_tail: true,
			carries_double_tail: true
		});
	});

	it('names each field that is wrong and keeps what was typed', () => {
		const result = readFishForm(formData({ ...posted, name: '   ', color: 'purple', birth_date: '2026-13-40' }));
		expect('errors' in result && result.errors).toEqual({
			name: 'Enter a name.',
			color: expect.any(String),
			birth_date: 'Enter a valid date.'
		});
		expect(result.values).toMatchObject({ name: '   ', color: 'purple', birth_date: '2026-13-40' });
	});

	it('fills the form back in from a saved fish', () => {
		const values = fishFormValues({ ...parsed(posted), double_tail: false, carries: ['double_tail'] });
		expect(values).toMatchObject({ name: 'Sapphire', pattern: '', carries_double_tail: true });
	});
});

describe('fishRow', () => {
	it('marks a single tail fish as a carrier', () => {
		expect(fishRow(parsed({ ...posted, carries_double_tail: 'on' })).carries).toEqual(['double_tail']);
	});

	it('never marks a double tail fish as a carrier, since it always passes the gene on', () => {
		const row = fishRow(parsed({ ...posted, double_tail: 'on', carries_double_tail: 'on' }), ['double_tail']);
		expect(row.carries).toEqual([]);
		expect(row.double_tail).toBe(true);
	});

	it('keeps the other hidden genes already on the fish', () => {
		expect(fishRow(parsed(posted), ['opaque', 'double_tail']).carries).toEqual(['opaque']);
	});

	it('has no form-only fields', () => {
		expect(fishRow(parsed(posted))).not.toHaveProperty('carries_double_tail');
	});
});

describe('traitSummary', () => {
	it('lists the traits that are set', () => {
		expect(traitSummary({ tail_type: 'halfmoon', color: 'royal_blue', pattern: null, double_tail: true })).toBe(
			'Double tail · Halfmoon · Royal blue'
		);
		expect(traitSummary({ tail_type: null, color: null, pattern: null, double_tail: false })).toBe('');
	});
});

describe('breedingSummary', () => {
	it('lists the traits and hidden genes that matter for a pairing', () => {
		const fish = { tail_type: 'halfmoon', fin_length: 'long', color: 'royal_blue', pattern: null, double_tail: false };
		expect(breedingSummary({ ...fish, carries: ['double_tail'] })).toBe(
			'Halfmoon · Long fins · Royal blue · Carries double tail'
		);
		expect(breedingSummary({ ...fish, double_tail: true, carries: [] })).toBe('Double tail · Halfmoon · Long fins · Royal blue');
		expect(
			breedingSummary({ tail_type: null, fin_length: null, color: null, pattern: null, double_tail: false, carries: [] })
		).toBe('No traits set');
	});
});
