import { describe, expect, it } from 'vitest';
import { formatProbability, predict, type Outcome, type Parent } from './predictor.js';

function fish(name: string, traits: Partial<Parent> = {}): Parent {
	return {
		name,
		tail_type: null,
		fin_length: null,
		color: null,
		pattern: null,
		double_tail: false,
		carries: [],
		...traits
	};
}

const dt = (name: string) => fish(name, { double_tail: true });
const carrier = (name: string) => fish(name, { carries: ['double_tail'] });

/** Calculated outcomes for one trait, as { result: probability }. */
function shares(outcomes: Outcome[], trait: string) {
	return Object.fromEntries(
		outcomes.filter((outcome) => outcome.trait === trait).map((outcome) => [outcome.result, outcome.probability])
	);
}

describe('blue', () => {
	it('steel blue × turquoise gives all royal blue', () => {
		expect(shares(predict(fish('Steel', { color: 'steel_blue' }), fish('Teal', { color: 'turquoise' })), 'Color')).toEqual({
			'Royal blue': 1
		});
	});

	it('royal blue × royal blue gives 25% steel, 50% royal, 25% turquoise', () => {
		const outcomes = predict(fish('A', { color: 'royal_blue' }), fish('B', { color: 'royal_blue' }));
		expect(shares(outcomes, 'Color')).toEqual({ 'Steel blue': 0.25, 'Royal blue': 0.5, Turquoise: 0.25 });
		expect(outcomes.filter((outcome) => outcome.trait === 'Color').every((o) => o.confidence === 'calculated')).toBe(true);
	});

	it('is skipped when a parent is not one of the three blues', () => {
		const outcomes = predict(fish('A', { color: 'royal_blue' }), fish('B', { color: 'red' }));
		expect(outcomes.filter((outcome) => outcome.trait === 'Color')).toEqual([
			expect.objectContaining({ result: 'A mix of royal blue and red', confidence: 'estimate' })
		]);
		expect(predict(fish('A', { color: 'royal_blue' }), fish('B')).some((o) => o.trait === 'Color')).toBe(false);
	});

	it('writes traits as they read mid-sentence, and guesses nothing from "other"', () => {
		const color = (a: string, b: string) =>
			predict(fish('A', { color: a }), fish('B', { color: b })).find((o) => o.trait === 'Color')?.result;
		expect(color('red', 'cambodian')).toBe('A mix of red and Cambodian');
		expect(color('red', 'other')).toBeUndefined();
		const pattern = predict(fish('A', { pattern: 'solid' }), fish('B', { pattern: 'solid' })).find(
			(o) => o.trait === 'Pattern'
		);
		expect(pattern?.result).toBe('Mostly solid');
	});
});

describe('double tail', () => {
	it('double tail × non-carrier gives 0% double tail and 100% carriers', () => {
		const outcomes = predict(dt('Sire'), fish('Dam'));
		expect(shares(outcomes, 'Double tail')).toEqual({ 'Double tail': 0, 'Single tail, carrying double tail': 1 });
	});

	it('double tail × carrier gives 50% double tail', () => {
		expect(shares(predict(dt('Sire'), carrier('Dam')), 'Double tail')).toEqual({
			'Double tail': 0.5,
			'Single tail, carrying double tail': 0.5
		});
	});

	it('carrier × carrier gives 25% double tail', () => {
		expect(shares(predict(carrier('Sire'), carrier('Dam')), 'Double tail')).toEqual({
			'Double tail': 0.25,
			'Single tail, carrying double tail': 0.5
		});
	});

	it('names the parents assumed to have no hidden gene', () => {
		const [doubleTail] = predict(dt('Sapphire'), fish('Coral'));
		expect(doubleTail.note).toContain('Coral counts as single tail, assuming no hidden double tail gene');
		expect(predict(carrier('A'), carrier('B'))[0].note).not.toContain('assuming');
	});
});

describe('marble and koi', () => {
	it('flags a marble parent as unpredictable', () => {
		const outcomes = predict(fish('Opal', { pattern: 'marble' }), fish('Ruby', { pattern: 'solid' }));
		const flagged = outcomes.find((outcome) => outcome.confidence === 'unpredictable');
		expect(flagged?.result).toBe("Can't be predicted");
		expect(flagged?.probability).toBeUndefined();
		expect(flagged?.note).toContain("colors may change over the fish's life; outcomes can't be predicted");
		// No pattern estimate next to the flag.
		expect(outcomes.some((outcome) => outcome.trait === 'Pattern')).toBe(false);
	});

	it('flags koi too', () => {
		expect(predict(fish('A', { pattern: 'koi' }), fish('B')).some((o) => o.confidence === 'unpredictable')).toBe(true);
	});
});

describe('estimates', () => {
	it('long × short: mostly short to medium fins carrying long fin', () => {
		const outcomes = predict(fish('A', { fin_length: 'long' }), fish('B', { fin_length: 'short' }));
		expect(outcomes.find((outcome) => outcome.trait === 'Fin length')).toMatchObject({
			result: 'Mostly short to medium fins, carrying long fin',
			confidence: 'estimate'
		});
	});

	it('describes tail shape without numbers', () => {
		const outcomes = predict(fish('A', { tail_type: 'halfmoon' }), fish('B', { tail_type: 'delta' }));
		expect(outcomes.find((outcome) => outcome.trait === 'Tail type')).toMatchObject({
			result: 'A mix of delta and super delta, some halfmoon',
			confidence: 'estimate'
		});
	});

	it('never gives an estimate a percentage', () => {
		const full = (name: string, traits: Partial<Parent>) =>
			fish(name, { tail_type: 'halfmoon', fin_length: 'long', color: 'red', pattern: 'butterfly', ...traits });
		for (const [a, b] of [
			[full('A', {}), full('B', { tail_type: 'crowntail', fin_length: 'short', color: 'black', pattern: 'marble' })],
			[full('A', { tail_type: 'veiltail' }), full('B', { tail_type: 'rosetail' })],
			[full('A', { color: 'steel_blue' }), full('B', { color: 'turquoise', pattern: 'koi' })]
		]) {
			for (const outcome of predict(a, b)) {
				expect(outcome.probability === undefined, `${outcome.trait}: ${outcome.result}`).toBe(
					outcome.confidence !== 'calculated'
				);
			}
		}
	});
});

it('formats a share of the fry as a whole percent', () => {
	expect(formatProbability(0.25)).toBe('25%');
	expect(formatProbability(1)).toBe('100%');
	expect(formatProbability(0)).toBe('0%');
});
