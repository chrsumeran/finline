import { z } from 'zod';
import type { Tables } from './database.types.js';
import { DOUBLE_TAIL, traitLabel, traitValues, type TraitKind } from './traits.js';

export type Fish = Tables<'fish'>;

export const SEXES = [
	{ value: 'male', label: 'Male' },
	{ value: 'female', label: 'Female' },
	{ value: 'unknown', label: 'Unknown' }
] as const;
export type Sex = (typeof SEXES)[number]['value'];

export const STATUSES = [
	{ value: 'active', label: 'Active' },
	{ value: 'sold', label: 'Sold' },
	{ value: 'deceased', label: 'Deceased' },
	{ value: 'culled', label: 'Culled' }
] as const;
export type Status = (typeof STATUSES)[number]['value'];

export function sexLabel(sex: string): string {
	return SEXES.find((option) => option.value === sex)?.label ?? 'Unknown';
}

export function statusLabel(status: string): string {
	return STATUSES.find((option) => option.value === status)?.label ?? status;
}

/** "Double tail · Halfmoon · Royal blue · Butterfly", from the traits that are set. */
export function traitSummary(fish: Pick<Fish, 'tail_type' | 'color' | 'pattern' | 'double_tail'>): string {
	return [
		fish.double_tail ? DOUBLE_TAIL.label : undefined,
		traitLabel('tail_type', fish.tail_type),
		traitLabel('color', fish.color),
		traitLabel('pattern', fish.pattern)
	]
		.filter(Boolean)
		.join(' · ');
}

export function carriesDoubleTail(fish: Pick<Fish, 'carries'>): boolean {
	return fish.carries.includes(DOUBLE_TAIL.value);
}

/** What matters for a pairing: "Halfmoon · Long fins · Royal blue · Solid · Carries double tail". */
export function breedingSummary(
	fish: Pick<Fish, 'tail_type' | 'fin_length' | 'color' | 'pattern' | 'double_tail' | 'carries'>
): string {
	const fins = traitLabel('fin_length', fish.fin_length);
	return (
		[
			fish.double_tail ? DOUBLE_TAIL.label : undefined,
			traitLabel('tail_type', fish.tail_type),
			fins ? `${fins} fins` : undefined,
			traitLabel('color', fish.color),
			traitLabel('pattern', fish.pattern),
			!fish.double_tail && carriesDoubleTail(fish) ? 'Carries double tail' : undefined
		]
			.filter(Boolean)
			.join(' · ') || 'No traits set'
	);
}

/** Sorts names the way people read them: "Fry 2" before "Fry 10". */
export const byName = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** A fish in a list: what its summary and card need, and its latest photo. */
export type FishListItem = Pick<
	Fish,
	| 'id'
	| 'name'
	| 'sex'
	| 'status'
	| 'tail_type'
	| 'color'
	| 'pattern'
	| 'double_tail'
	| 'carries'
	| 'birth_date'
	| 'source'
> & {
	photoUrl?: string;
	/** The pair it was bred from, "Ember × Nova", when it came from one of your spawns. */
	from?: string;
};

// ---------- The add/edit form ----------

const blankToNull = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? null : value);
const trait = <K extends TraitKind>(kind: K) => z.preprocess(blankToNull, z.enum(traitValues(kind)).nullable());
const optionalText = (max: number) =>
	z.preprocess(
		blankToNull,
		z
			.string()
			.trim()
			.max(max, `Use ${max.toLocaleString('en-US')} characters or fewer.`)
			.nullable()
	);

export const fishFormSchema = z.object({
	name: z.string().trim().min(1, 'Enter a name.').max(80, 'Use 80 characters or fewer.'),
	sex: z.enum(['male', 'female', 'unknown'], { error: 'Choose male, female or unknown.' }),
	status: z.enum(['active', 'sold', 'deceased', 'culled'], { error: 'Choose a status.' }),
	tail_type: trait('tail_type'),
	fin_length: trait('fin_length'),
	color: trait('color'),
	pattern: trait('pattern'),
	double_tail: z.boolean(),
	carries_double_tail: z.boolean(),
	spawn_id: z.preprocess(blankToNull, z.uuid().nullable()),
	source: optionalText(120),
	birth_date: z.preprocess(blankToNull, z.iso.date('Enter a valid date.').nullable()),
	notes: optionalText(2000)
});

export type FishFormData = z.infer<typeof fishFormSchema>;

/** What the form shows: strings for text fields and selects, booleans for checkboxes. */
export type FishFormValues = {
	[K in keyof FishFormData]: FishFormData[K] extends boolean ? boolean : string;
};
export type FishFormErrors = Partial<Record<keyof FishFormData, string>>;

export function fishFormValues(fish?: Partial<Fish>): FishFormValues {
	return {
		name: fish?.name ?? '',
		sex: fish?.sex ?? 'unknown',
		status: fish?.status ?? 'active',
		tail_type: fish?.tail_type ?? '',
		fin_length: fish?.fin_length ?? '',
		color: fish?.color ?? '',
		pattern: fish?.pattern ?? '',
		double_tail: fish?.double_tail ?? false,
		carries_double_tail: fish?.carries ? carriesDoubleTail({ carries: fish.carries }) : false,
		spawn_id: fish?.spawn_id ?? '',
		source: fish?.source ?? '',
		birth_date: fish?.birth_date ?? '',
		notes: fish?.notes ?? ''
	};
}

export function readFishForm(
	formData: FormData
): { data: FishFormData; values: FishFormValues } | { values: FishFormValues; errors: FishFormErrors } {
	const text = (name: string) => {
		const value = formData.get(name);
		return typeof value === 'string' ? value : '';
	};
	const values: FishFormValues = {
		name: text('name'),
		sex: text('sex') || 'unknown',
		status: text('status') || 'active',
		tail_type: text('tail_type'),
		fin_length: text('fin_length'),
		color: text('color'),
		pattern: text('pattern'),
		double_tail: formData.get('double_tail') === 'on',
		carries_double_tail: formData.get('carries_double_tail') === 'on',
		spawn_id: text('spawn_id'),
		source: text('source'),
		birth_date: text('birth_date'),
		notes: text('notes')
	};

	const result = fishFormSchema.safeParse(values);
	if (result.success) return { data: result.data, values };

	const errors: FishFormErrors = {};
	for (const issue of result.error.issues) {
		const key = issue.path[0] as keyof FishFormData;
		errors[key] ??= issue.message;
	}
	return { values, errors };
}

/**
 * The row to save. `carries` keeps any other hidden genes already on the fish. A double tail
 * fish always passes the gene on, so it isn't also marked as a carrier.
 */
export function fishRow(data: FishFormData, existingCarries: string[] = []) {
	const { carries_double_tail, ...fields } = data;
	const carries = existingCarries.filter((gene) => gene !== DOUBLE_TAIL.value);
	if (carries_double_tail && !data.double_tail) carries.push(DOUBLE_TAIL.value);
	return { ...fields, carries };
}
