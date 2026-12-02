import type { Fish } from './fish.js';
import { DOUBLE_TAIL, inheritanceOf, traitLabel, type TraitKind } from './traits.js';

/**
 * Potential breeding outcomes for a pair. Only simple single-gene traits are calculated; the
 * rest are plain-language estimates, and nothing here is an exact result. Pure and offline.
 */

export type PredictionConfidence = 'calculated' | 'estimate' | 'unpredictable';

export type Outcome = {
	trait: string;
	/** e.g. "Double tail", "Royal blue". */
	result: string;
	/** A share of the fry from 0 to 1, only for calculated outcomes. */
	probability?: number;
	confidence: PredictionConfidence;
	/** A plain-language explanation. */
	note: string;
};

export type Parent = Pick<Fish, 'name' | 'tail_type' | 'fin_length' | 'color' | 'pattern' | 'double_tail' | 'carries'>;

const and = new Intl.ListFormat('en', { type: 'conjunction' });

/** A trait as it reads mid-sentence: "Mostly solid", but "Cambodian" keeps its capital. */
function inSentence(kind: TraitKind, value: string): string {
	const label = traitLabel(kind, value) ?? value;
	return value === 'cambodian' ? label : label.charAt(0).toLowerCase() + label.slice(1);
}

/** "25%". */
export function formatProbability(probability: number): string {
	return `${Math.round(probability * 100)}%`;
}

// ---------- Double tail: recessive, calculated ----------

/** How many double tail genes a fish has: 2 if it is double tail, 1 if it carries the gene. */
function doubleTailGenes(fish: Parent): 0 | 1 | 2 {
	if (fish.double_tail) return 2;
	return fish.carries.includes(DOUBLE_TAIL.value) ? 1 : 0;
}

function doubleTail(sire: Parent, dam: Parent): Outcome[] {
	// The chance each parent passes the gene on.
	const fromSire = doubleTailGenes(sire) / 2;
	const fromDam = doubleTailGenes(dam) / 2;
	const assumed = [sire, dam].filter((fish) => doubleTailGenes(fish) === 0).map((fish) => fish.name);
	const assumption =
		assumed.length > 0
			? ` ${and.format(assumed)} ${assumed.length === 1 ? 'counts' : 'count'} as single tail, assuming no hidden double tail gene.`
			: '';

	return [
		{
			trait: 'Double tail',
			result: 'Double tail',
			probability: fromSire * fromDam,
			confidence: 'calculated',
			note: `Double tail is recessive, so a fry needs the gene from both parents.${assumption}`
		},
		{
			trait: 'Double tail',
			result: 'Single tail, carrying double tail',
			probability: fromSire * (1 - fromDam) + (1 - fromSire) * fromDam,
			confidence: 'calculated',
			note: 'These fry look single tail but can pass double tail on.'
		}
	];
}

// ---------- Blue: incomplete dominance, calculated ----------

/** Steel blue genes: steel blue is BB, royal blue Bb and turquoise bb. */
const STEEL_GENES = new Map([
	['steel_blue', 2],
	['royal_blue', 1],
	['turquoise', 0]
]);

function blue(sire: Parent, dam: Parent): Outcome[] {
	const sireGenes = sire.color ? STEEL_GENES.get(sire.color) : undefined;
	const damGenes = dam.color ? STEEL_GENES.get(dam.color) : undefined;
	if (sireGenes === undefined || damGenes === undefined) return [];

	const fromSire = sireGenes / 2;
	const fromDam = damGenes / 2;
	const shares: [string, number][] = [
		['steel_blue', fromSire * fromDam],
		['royal_blue', fromSire * (1 - fromDam) + (1 - fromSire) * fromDam],
		['turquoise', (1 - fromSire) * (1 - fromDam)]
	];
	return shares
		.filter(([, probability]) => probability > 0)
		.map(([color, probability]) => ({
			trait: 'Color',
			result: traitLabel('color', color) ?? color,
			probability,
			confidence: 'calculated',
			note: 'The blues blend: royal blue is one steel blue gene and one turquoise gene.'
		}));
}

/** Colors outside the three blues depend on several genes, so they're only described. */
function otherColors(sire: Parent, dam: Parent): Outcome | undefined {
	// "Other" says nothing a guess could build on.
	if (!sire.color || !dam.color || sire.color === 'other' || dam.color === 'other') return undefined;
	if (STEEL_GENES.has(sire.color) && STEEL_GENES.has(dam.color)) return undefined;
	const note = 'Only steel blue, royal blue and turquoise can be calculated. Other colors depend on several genes.';
	if (sire.color === dam.color) {
		return { trait: 'Color', result: `Mostly ${inSentence('color', sire.color)}`, confidence: 'estimate', note };
	}
	return {
		trait: 'Color',
		result: `A mix of ${inSentence('color', sire.color)} and ${inSentence('color', dam.color)}`,
		confidence: 'estimate',
		note
	};
}

// ---------- Fin length: estimate ----------

function finLength(sire: Parent, dam: Parent): Outcome | undefined {
	if (!sire.fin_length || !dam.fin_length) return undefined;
	if (sire.fin_length !== dam.fin_length) {
		return {
			trait: 'Fin length',
			result: 'Mostly short to medium fins, carrying long fin',
			confidence: 'estimate',
			note: 'Long × short: the first generation mostly has short to medium fins. Long fins come back in the next generation.'
		};
	}
	return sire.fin_length === 'long'
		? { trait: 'Fin length', result: 'Long fins', confidence: 'estimate', note: 'Both parents have long fins.' }
		: {
				trait: 'Fin length',
				result: 'Short fins',
				confidence: 'estimate',
				note: 'Both parents have short fins. Long fins can still appear if both carry long fin.'
			};
}

// ---------- Tail shape and spread: polygenic, estimate ----------

const SPREAD_TAILS = new Set(['halfmoon', 'super_delta', 'delta', 'halfmoon_plakat']);

function tailShape(sire: Parent, dam: Parent): Outcome | undefined {
	const a = sire.tail_type;
	const b = dam.tail_type;
	if (!a || !b) return undefined;
	const tails = new Set([a, b]);
	const estimate = (result: string, note: string): Outcome => ({ trait: 'Tail type', result, confidence: 'estimate', note });

	if (tails.has('veiltail')) {
		return estimate(
			'Mostly veiltail-like tails',
			'Veiltail tends to show strongly in the first generation and lowers the spread.'
		);
	}
	if (tails.has('crowntail') && a !== b) {
		return estimate(
			'Mostly tails with slightly reduced webbing',
			'Crowntail rays rarely show fully in the first generation; expect combtail-like fins.'
		);
	}
	if (tails.has('rosetail')) {
		return estimate(
			'Some fry with heavy fin branching',
			'Rosetail branching passes on, and heavily branched fins can be prone to damage.'
		);
	}
	if (a === b) {
		if (a === 'halfmoon') {
			return estimate('Mostly halfmoon and super delta', 'Good spread is likely from two halfmoon parents.');
		}
		return estimate(`Mostly ${inSentence('tail_type', a)}`, 'Both parents have this tail type.');
	}
	if (SPREAD_TAILS.has(a) && SPREAD_TAILS.has(b)) {
		return estimate(
			'A mix of delta and super delta, some halfmoon',
			'Spread is polygenic: most fry land between the parents.'
		);
	}
	return estimate(
		`A mix of ${inSentence('tail_type', a)} and ${inSentence('tail_type', b)} shapes`,
		'Tail shape is polygenic, so expect a range between the parents.'
	);
}

// ---------- Pattern: marble and koi are unpredictable ----------

function pattern(sire: Parent, dam: Parent): Outcome | undefined {
	const unstable = [sire, dam].filter((fish) => fish.pattern && inheritanceOf('pattern', fish.pattern) === 'unstable');
	if (unstable.length > 0) {
		const who = unstable
			.map((fish) => `${fish.name} is ${traitLabel('pattern', fish.pattern)?.toLowerCase()}`)
			.join(' and ');
		return {
			trait: 'Color and pattern',
			result: "Can't be predicted",
			confidence: 'unpredictable',
			note: `${who}: colors may change over the fish's life; outcomes can't be predicted.`
		};
	}
	if (!sire.pattern || !dam.pattern || sire.pattern === 'other' || dam.pattern === 'other') return undefined;
	if (sire.pattern === dam.pattern) {
		return {
			trait: 'Pattern',
			result: `Mostly ${inSentence('pattern', sire.pattern)}`,
			confidence: 'estimate',
			note: 'Both parents have this pattern.'
		};
	}
	return {
		trait: 'Pattern',
		result: `A mix of ${inSentence('pattern', sire.pattern)} and ${inSentence('pattern', dam.pattern)}`,
		confidence: 'estimate',
		note: 'Patterns depend on several genes, so expect a mix.'
	};
}

/** Every outcome the pair's traits allow, calculated first. Traits a parent lacks are left out. */
export function predict(sire: Parent, dam: Parent): Outcome[] {
	return [
		...doubleTail(sire, dam),
		...blue(sire, dam),
		otherColors(sire, dam),
		finLength(sire, dam),
		tailShape(sire, dam),
		pattern(sire, dam)
	].filter((outcome) => outcome !== undefined);
}
