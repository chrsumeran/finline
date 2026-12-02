import { z } from 'zod';
import type { Fish } from './fish.js';
import { TRAIT_KINDS, TRAITS, traitLabel, traitValues, type TraitKind } from './traits.js';

/**
 * Tags suggested from a photo. `/api/analyze` asks the model for this shape, checks it here and
 * stores it in `photos.ai_tags`. Nothing reaches `fish` until the breeder reviews it.
 */

export const UNSURE = 'unsure';

export const CONFIDENCES = ['high', 'medium', 'low'] as const;
export type Confidence = (typeof CONFIDENCES)[number];

const confidence = z.enum(CONFIDENCES);
const valueOrUnsure = <K extends TraitKind>(kind: K) => z.enum([...traitValues(kind), UNSURE]);
const hexColor = z.string().describe('A hex color such as #1f4fa8');

/**
 * What the model answers with. It has no transforms or length limits, so it converts cleanly to
 * the JSON schema that structured output holds the model to.
 */
export const suggestionSchema = z.object({
	tail_type: z.object({ value: valueOrUnsure('tail_type'), confidence }),
	fin_length: z.object({ value: valueOrUnsure('fin_length'), confidence }),
	double_tail: z.object({ value: z.union([z.boolean(), z.literal(UNSURE)]), confidence }),
	color: z.object({
		value: valueOrUnsure('color'),
		alternatives: z.array(z.enum(traitValues('color'))),
		confidence
	}),
	pattern: z.object({ value: valueOrUnsure('pattern'), confidence }),
	palette: z.object({ body: hexColor, fins: hexColor, accent: hexColor, iridescence: hexColor }),
	notes: z.string()
});

// As stored, palette colors are `#rrggbb`, or null where the model's color didn't read as one.
const storedHex = z
	.string()
	.regex(/^#[0-9a-f]{6}$/)
	.nullable();
const storedSchema = suggestionSchema.extend({
	palette: z.object({ body: storedHex, fins: storedHex, accent: storedHex, iridescence: storedHex })
});

/** Suggested tags as stored in `photos.ai_tags`. The palette is kept for a future aquarium view. */
export type AiTags = z.infer<typeof storedSchema>;

function toHex(color: string): string | null {
	const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
	if (!match) return null;
	const digits = match[1].toLowerCase();
	return `#${digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits}`;
}

/**
 * Reads the model's answer: bare JSON, or JSON in a code fence. Returns null when it doesn't fit
 * the shape, so a bad answer is never stored.
 */
export function parseAnalysis(text: string): AiTags | null {
	const body = text
		.trim()
		.replace(/^```(?:json)?\s*/i, '')
		.replace(/\s*```$/, '');
	let json: unknown;
	try {
		json = JSON.parse(body);
	} catch {
		return null;
	}
	const result = suggestionSchema.safeParse(json);
	if (!result.success) return null;

	const { color, palette, notes, ...traits } = result.data;
	return {
		...traits,
		color: {
			...color,
			// Other colors only: never the suggestion itself, each once, the three likeliest.
			alternatives: [...new Set(color.alternatives)].filter((value) => value !== color.value).slice(0, 3)
		},
		palette: {
			body: toHex(palette.body),
			fins: toHex(palette.fins),
			accent: toHex(palette.accent),
			iridescence: toHex(palette.iridescence)
		},
		notes: notes.trim().slice(0, 500)
	};
}

/** Suggested tags from `photos.ai_tags`, or null when there are none or they don't fit the shape. */
export function readAiTags(json: unknown): AiTags | null {
	const result = storedSchema.safeParse(json);
	return result.success ? result.data : null;
}

// ---------- Reviewing the suggestions ----------

/** The form value for "don't change this trait". */
export const KEEP = '';

export type ReviewedFish = Pick<Fish, TraitKind | 'double_tail'>;
export type ReviewKind = TraitKind | 'double_tail';

export type ReviewRow = {
	kind: ReviewKind;
	label: string;
	/** The suggested value as a form value, or null when the model was unsure. */
	suggested: string | null;
	suggestedLabel: string | null;
	confidence: Confidence;
	/** Labels of other likely values (only colors have them). */
	alternatives: string[];
	/** The fish's saved value as a form value, or null when it isn't set. */
	current: string | null;
	keepLabel: string;
	options: { value: string; label: string }[];
	/** What the form starts on: the suggestion, or keeping what's saved. */
	initial: string;
};

const DOUBLE_TAIL_OPTIONS = [
	{ value: 'true', label: 'Double tail' },
	{ value: 'false', label: 'Single tail' }
];

function initialChoice(suggested: string | null, confidence: Confidence, current: string | null): string {
	if (suggested === null || suggested === current) return KEEP;
	// A low-confidence guess doesn't replace a value the breeder already saved.
	if (confidence === 'low' && current !== null) return KEEP;
	return suggested;
}

/** One row per trait for the review form, in the same order as the fish form. */
export function reviewRows(tags: AiTags, fish: ReviewedFish): ReviewRow[] {
	const rows: ReviewRow[] = TRAIT_KINDS.map((kind) => {
		const tag = tags[kind];
		const suggested = tag.value === UNSURE ? null : tag.value;
		const current = fish[kind];
		return {
			kind,
			label: TRAITS[kind].label,
			suggested,
			suggestedLabel: traitLabel(kind, suggested) ?? null,
			confidence: tag.confidence,
			alternatives: kind === 'color' ? tags.color.alternatives.map((value) => traitLabel('color', value) ?? value) : [],
			current,
			keepLabel: current ? `Keep ${traitLabel(kind, current)}` : 'Leave unset',
			options: TRAITS[kind].options.map(({ value, label }) => ({ value, label })),
			initial: initialChoice(suggested, tag.confidence, current)
		};
	});

	const doubleTail = tags.double_tail;
	const suggested = doubleTail.value === UNSURE ? null : String(doubleTail.value);
	const current = String(fish.double_tail);
	rows.push({
		kind: 'double_tail',
		label: 'Double tail',
		suggested,
		suggestedLabel: DOUBLE_TAIL_OPTIONS.find((option) => option.value === suggested)?.label ?? null,
		confidence: doubleTail.confidence,
		alternatives: [],
		current,
		keepLabel: fish.double_tail ? 'Keep double tail' : 'Keep single tail',
		options: DOUBLE_TAIL_OPTIONS,
		initial: initialChoice(suggested, doubleTail.confidence, current)
	});
	return rows;
}

const choice = <K extends TraitKind>(kind: K) => z.union([z.literal(KEEP), z.enum(traitValues(kind))]);

const reviewFormSchema = z.object({
	tail_type: choice('tail_type'),
	fin_length: choice('fin_length'),
	color: choice('color'),
	pattern: choice('pattern'),
	double_tail: z.enum([KEEP, 'true', 'false'])
});

/** The fish fields a submitted review changes; "keep" leaves a field out. Null when the form was tampered with. */
export function reviewChanges(formData: FormData): Partial<ReviewedFish> | null {
	const read = (name: string) => {
		const value = formData.get(name);
		return typeof value === 'string' ? value : KEEP;
	};
	const result = reviewFormSchema.safeParse({
		tail_type: read('tail_type'),
		fin_length: read('fin_length'),
		color: read('color'),
		pattern: read('pattern'),
		double_tail: read('double_tail')
	});
	if (!result.success) return null;

	const changes: Partial<ReviewedFish> = {};
	for (const kind of TRAIT_KINDS) {
		const value = result.data[kind];
		if (value !== KEEP) changes[kind] = value;
	}
	if (result.data.double_tail !== KEEP) changes.double_tail = result.data.double_tail === 'true';
	return changes;
}
