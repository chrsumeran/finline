/**
 * The trait library: the one list of allowed trait values. The database stores plain text, so
 * the fish form, the breeding predictor and the photo analysis prompt all take their choices
 * from here. `inheritance` says how a gene is passed on, where the predictor relies on it.
 */

export type Inheritance = 'mendelian' | 'incomplete' | 'polygenic' | 'unstable';

export type TraitOption = {
	readonly value: string;
	readonly label: string;
	readonly inheritance?: Inheritance;
};

export const TAIL_TYPES = [
	{ value: 'halfmoon', label: 'Halfmoon', inheritance: 'polygenic' },
	{ value: 'super_delta', label: 'Super delta', inheritance: 'polygenic' },
	{ value: 'delta', label: 'Delta', inheritance: 'polygenic' },
	{ value: 'veiltail', label: 'Veiltail', inheritance: 'polygenic' },
	{ value: 'crowntail', label: 'Crowntail', inheritance: 'polygenic' },
	{ value: 'rosetail', label: 'Rosetail', inheritance: 'polygenic' },
	{ value: 'round', label: 'Round tail', inheritance: 'polygenic' },
	{ value: 'plakat', label: 'Plakat (traditional)', inheritance: 'polygenic' },
	{ value: 'halfmoon_plakat', label: 'Halfmoon plakat', inheritance: 'polygenic' }
] as const satisfies readonly TraitOption[];

export const FIN_LENGTHS = [
	{ value: 'long', label: 'Long', inheritance: 'incomplete' },
	{ value: 'short', label: 'Short', inheritance: 'incomplete' }
] as const satisfies readonly TraitOption[];

export const COLORS = [
	{ value: 'steel_blue', label: 'Steel blue', inheritance: 'incomplete' },
	{ value: 'royal_blue', label: 'Royal blue', inheritance: 'incomplete' },
	{ value: 'turquoise', label: 'Turquoise', inheritance: 'incomplete' },
	{ value: 'red', label: 'Red' },
	{ value: 'black', label: 'Black' },
	{ value: 'white', label: 'White' },
	{ value: 'yellow', label: 'Yellow' },
	{ value: 'orange', label: 'Orange' },
	{ value: 'cambodian', label: 'Cambodian' },
	{ value: 'copper', label: 'Copper' },
	{ value: 'other', label: 'Other' }
] as const satisfies readonly TraitOption[];

export const PATTERNS = [
	{ value: 'solid', label: 'Solid' },
	{ value: 'bicolor', label: 'Bicolor' },
	{ value: 'butterfly', label: 'Butterfly' },
	{ value: 'marble', label: 'Marble', inheritance: 'unstable' },
	{ value: 'koi', label: 'Koi', inheritance: 'unstable' },
	{ value: 'dragon', label: 'Dragon' },
	{ value: 'mask', label: 'Mask' },
	{ value: 'grizzle', label: 'Grizzle' },
	{ value: 'other', label: 'Other' }
] as const satisfies readonly TraitOption[];

/** Double tail is a yes/no trait. The gene is recessive, so it can also hide in `fish.carries`. */
export const DOUBLE_TAIL = {
	value: 'double_tail',
	label: 'Double tail',
	inheritance: 'mendelian'
} as const satisfies TraitOption;

/** Hidden genes a fish can carry, stored in `fish.carries`. */
export const CARRIED_GENES = [DOUBLE_TAIL] as const;

export const TRAITS = {
	tail_type: { label: 'Tail type', options: TAIL_TYPES },
	fin_length: { label: 'Fin length', options: FIN_LENGTHS },
	color: { label: 'Color', options: COLORS },
	pattern: { label: 'Pattern', options: PATTERNS }
} as const;

export type TraitKind = keyof typeof TRAITS;
export type TraitValue<K extends TraitKind> = (typeof TRAITS)[K]['options'][number]['value'];

export const TRAIT_KINDS = Object.keys(TRAITS) as TraitKind[];

/** A trait's allowed values, as the non-empty list `z.enum` wants. */
export function traitValues<K extends TraitKind>(kind: K): [TraitValue<K>, ...TraitValue<K>[]] {
	const options: readonly TraitOption[] = TRAITS[kind].options;
	return options.map((option) => option.value) as [TraitValue<K>, ...TraitValue<K>[]];
}

export function isTraitValue<K extends TraitKind>(kind: K, value: unknown): value is TraitValue<K> {
	const options: readonly TraitOption[] = TRAITS[kind].options;
	return options.some((option) => option.value === value);
}

/** "Royal blue" for `royal_blue`. A value missing from the library shows as stored. */
export function traitLabel(kind: TraitKind, value: string | null | undefined): string | undefined {
	if (!value) return undefined;
	const options: readonly TraitOption[] = TRAITS[kind].options;
	return options.find((option) => option.value === value)?.label ?? value;
}

export function inheritanceOf(kind: TraitKind, value: string | null | undefined): Inheritance | undefined {
	const options: readonly TraitOption[] = TRAITS[kind].options;
	return options.find((option) => option.value === value)?.inheritance;
}
