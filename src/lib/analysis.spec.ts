import { describe, expect, it } from 'vitest';
import { KEEP, parseAnalysis, readAiTags, reviewChanges, reviewRows, type AiTags, type ReviewedFish } from './analysis.js';

// The example answer from the build prompt.
const answer = {
	tail_type: { value: 'halfmoon', confidence: 'high' },
	fin_length: { value: 'long', confidence: 'high' },
	double_tail: { value: false, confidence: 'high' },
	color: { value: 'royal_blue', alternatives: ['steel_blue'], confidence: 'medium' },
	pattern: { value: 'solid', confidence: 'high' },
	palette: { body: '#1f4fa8', fins: '#2a5fc4', accent: '#c43a2a', iridescence: '#7fd3ff' },
	notes: 'Blue tone varies with lighting; steel vs royal uncertain.'
};

function tags(overrides: Partial<Record<keyof typeof answer, unknown>> = {}): AiTags {
	const parsed = parseAnalysis(JSON.stringify({ ...answer, ...overrides }));
	if (!parsed) throw new Error('The test answer did not parse.');
	return parsed;
}

const unset: ReviewedFish = { tail_type: null, fin_length: null, color: null, pattern: null, double_tail: false };

describe('parseAnalysis', () => {
	it('reads the answer the prompt asks for', () => {
		expect(parseAnalysis(JSON.stringify(answer))).toEqual(answer);
	});

	it('reads JSON in a code fence', () => {
		expect(parseAnalysis('```json\n' + JSON.stringify(answer) + '\n```')).toEqual(answer);
		expect(parseAnalysis('```\n' + JSON.stringify(answer) + '\n```')).toEqual(answer);
	});

	it('accepts "unsure" for any trait', () => {
		const result = tags({ tail_type: { value: 'unsure', confidence: 'low' }, double_tail: { value: 'unsure', confidence: 'low' } });
		expect(result.tail_type.value).toBe('unsure');
		expect(result.double_tail.value).toBe('unsure');
	});

	it('rejects anything outside the trait library', () => {
		expect(parseAnalysis(JSON.stringify({ ...answer, color: { ...answer.color, value: 'purple' } }))).toBeNull();
		expect(parseAnalysis(JSON.stringify({ ...answer, pattern: { value: 'solid', confidence: 'certain' } }))).toBeNull();
		expect(parseAnalysis(JSON.stringify({ ...answer, notes: undefined }))).toBeNull();
	});

	it('rejects text that is not JSON', () => {
		expect(parseAnalysis('')).toBeNull();
		expect(parseAnalysis('I cannot see a fish in this photo.')).toBeNull();
	});

	it('keeps alternatives to other colors, each once', () => {
		const result = tags({
			color: {
				value: 'royal_blue',
				alternatives: ['steel_blue', 'royal_blue', 'steel_blue', 'turquoise', 'black', 'red'],
				confidence: 'medium'
			}
		});
		expect(result.color.alternatives).toEqual(['steel_blue', 'turquoise', 'black']);
	});

	it('stores palette colors as #rrggbb, or null when unreadable', () => {
		const result = tags({ palette: { body: '#1F4FA8', fins: 'abc', accent: 'teal', iridescence: '' } });
		expect(result.palette).toEqual({ body: '#1f4fa8', fins: '#aabbcc', accent: null, iridescence: null });
	});
});

describe('readAiTags', () => {
	it('reads stored tags back', () => {
		expect(readAiTags(tags())).toEqual(answer);
	});

	it('ignores missing or malformed tags', () => {
		expect(readAiTags(null)).toBeNull();
		expect(readAiTags({ tail_type: 'halfmoon' })).toBeNull();
	});
});

describe('reviewRows', () => {
	const initial = (rowTags: AiTags, fish: ReviewedFish) =>
		Object.fromEntries(reviewRows(rowTags, fish).map((row) => [row.kind, row.initial]));

	it('starts on each suggestion for a fish with nothing saved', () => {
		expect(initial(tags(), unset)).toEqual({
			tail_type: 'halfmoon',
			fin_length: 'long',
			color: 'royal_blue',
			pattern: 'solid',
			double_tail: KEEP // single tail is already what's saved
		});
	});

	it('keeps what is saved when the model is unsure', () => {
		const rows = reviewRows(tags({ pattern: { value: 'unsure', confidence: 'low' } }), unset);
		expect(rows.find((row) => row.kind === 'pattern')).toMatchObject({
			suggested: null,
			suggestedLabel: null,
			initial: KEEP,
			keepLabel: 'Leave unset'
		});
	});

	it("doesn't let a low-confidence guess replace a saved value", () => {
		const lowColor = tags({ color: { value: 'turquoise', alternatives: [], confidence: 'low' } });
		expect(initial(lowColor, { ...unset, color: 'royal_blue' }).color).toBe(KEEP);
		expect(initial(lowColor, unset).color).toBe('turquoise');
	});

	it('suggests a confident change to a saved value', () => {
		const row = reviewRows(tags(), { ...unset, tail_type: 'delta' }).find((r) => r.kind === 'tail_type');
		expect(row).toMatchObject({ initial: 'halfmoon', current: 'delta', keepLabel: 'Keep Delta' });
	});

	it('labels the alternatives and the double tail choice', () => {
		const rows = reviewRows(tags({ double_tail: { value: true, confidence: 'medium' } }), unset);
		expect(rows.find((row) => row.kind === 'color')?.alternatives).toEqual(['Steel blue']);
		expect(rows.at(-1)).toMatchObject({
			kind: 'double_tail',
			suggested: 'true',
			suggestedLabel: 'Double tail',
			initial: 'true',
			keepLabel: 'Keep single tail'
		});
	});
});

describe('reviewChanges', () => {
	function submitted(fields: Record<string, string>) {
		const formData = new FormData();
		for (const [name, value] of Object.entries(fields)) formData.set(name, value);
		return formData;
	}

	it('changes only what the breeder chose', () => {
		expect(
			reviewChanges(submitted({ tail_type: 'halfmoon', fin_length: '', color: 'steel_blue', pattern: '', double_tail: 'true' }))
		).toEqual({ tail_type: 'halfmoon', color: 'steel_blue', double_tail: true });
	});

	it('changes nothing when every trait is kept', () => {
		expect(reviewChanges(submitted({}))).toEqual({});
	});

	it('rejects values outside the trait library', () => {
		expect(reviewChanges(submitted({ color: 'purple' }))).toBeNull();
		expect(reviewChanges(submitted({ double_tail: 'yes' }))).toBeNull();
	});
});
