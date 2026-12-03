/**
 * How a fish's traits look in 3D: its colors, pattern and fin shapes. Kept free of three.js so the
 * form and the fish page can work it out without loading the 3D code, and so it can be tested.
 */

export type BettaTraits = {
	sex?: string | null;
	tail_type?: string | null;
	fin_length?: string | null;
	color?: string | null;
	pattern?: string | null;
	double_tail?: boolean | null;
};

export type Pattern = 'solid' | 'bicolor' | 'butterfly' | 'marble' | 'koi' | 'dragon' | 'mask' | 'grizzle';

/** The outline of a fin's outer edge. */
export type FinEdge = 'smooth' | 'crown' | 'rose';

export type TailShape = {
	/** How far the tail fans out, in radians: π is a halfmoon's half circle. */
	spread: number;
	/** Ray length, in body lengths (the body is 2 long). */
	length: number;
	/** 0 is a rounded edge, 1 a straight one, as on a delta. Only for tails narrower than a half circle. */
	straight: number;
	/** Extra length in the middle, for a pointed or spade tail. */
	point: number;
	/** 0 keeps the top and bottom rays full length; 1 tapers them, for a rounded or pointed tail. */
	round: number;
	/** How far the tail hangs down, in radians, as a veiltail's does. */
	droop: number;
	edge: FinEdge;
	/** Double tail: two lobes with a notch between them. */
	split: boolean;
};

export type BettaLook = {
	seed: number;
	colors: {
		body: string;
		fins: string;
		/** The light color of butterfly bands, marble and koi skin, grizzle speckles. */
		pale: string;
		/** Koi patches and a darker face. */
		dark: string;
		/** Koi's colored patches. */
		patch: string;
	};
	pattern: Pattern;
	/** Iridescence, 0 to 1: the blues shimmer most. */
	shimmer: number;
	/** Metalness, 0 to 1: copper and dragon scales. */
	metal: number;
	tail: TailShape;
	/** The fin along the back: its height and how far it runs. */
	dorsal: { height: number; length: number };
	/** The fin along the belly, down to the tail. */
	anal: { depth: number };
	/** The two thin fins under the chest. */
	ventral: { length: number };
};

type Palette = { body: string; fins: string; shimmer: number; metal: number };

const COLORS: Record<string, Palette> = {
	steel_blue: { body: '#58778f', fins: '#7593ab', shimmer: 0.8, metal: 0.15 },
	royal_blue: { body: '#1d3ba8', fins: '#2a50c4', shimmer: 0.85, metal: 0.1 },
	turquoise: { body: '#139c94', fins: '#25b6a8', shimmer: 0.85, metal: 0.1 },
	red: { body: '#a8101c', fins: '#c11726', shimmer: 0.25, metal: 0 },
	black: { body: '#141418', fins: '#1c1c23', shimmer: 0.35, metal: 0 },
	white: { body: '#e6e2da', fins: '#f1eee8', shimmer: 0.2, metal: 0 },
	yellow: { body: '#eabb2a', fins: '#f2cf4a', shimmer: 0.15, metal: 0 },
	orange: { body: '#e06a17', fins: '#ee8429', shimmer: 0.15, metal: 0 },
	// A pale, flesh-colored body with red fins.
	cambodian: { body: '#e3bfa2', fins: '#bf1826', shimmer: 0.15, metal: 0 },
	copper: { body: '#9a582a', fins: '#7f5436', shimmer: 0.5, metal: 0.55 }
};

/** Unset or "other": a quiet grey fish, so it reads as a stand-in rather than a color. */
const NEUTRAL: Palette = { body: '#8b8f98', fins: '#a3a7af', shimmer: 0.2, metal: 0 };

const PALE = '#f2eee6';
const DARK = '#17171c';
const KOI_PATCH = '#dc4f1d';

type Tail = Omit<TailShape, 'split' | 'edge' | 'round'> & { edge?: FinEdge; round?: number; plakat?: boolean };

const π = Math.PI;
const TAILS: Record<string, Tail> = {
	halfmoon: { spread: π, length: 1.05, straight: 0, point: 0, droop: 0 },
	super_delta: { spread: 0.8 * π, length: 1, straight: 0, point: 0, droop: 0 },
	delta: { spread: 0.55 * π, length: 1.1, straight: 0.85, point: 0, droop: 0 },
	veiltail: { spread: 0.55 * π, length: 1.25, straight: 0, point: 0.6, droop: 0.45, round: 0.9 },
	crowntail: { spread: 0.85 * π, length: 1.05, straight: 0, point: 0, droop: 0, edge: 'crown' },
	rosetail: { spread: 1.08 * π, length: 1.05, straight: 0, point: 0, droop: 0, edge: 'rose' },
	round: { spread: 0.6 * π, length: 0.8, straight: 0, point: 0, droop: 0, round: 0.6 },
	plakat: { spread: 0.5 * π, length: 0.55, straight: 0, point: 0.25, droop: 0, round: 0.7, plakat: true },
	halfmoon_plakat: { spread: π, length: 0.5, straight: 0, point: 0, droop: 0, plakat: true }
};

/** No tail type set: something between a delta and a round tail. */
const PLAIN_TAIL: Tail = { spread: 0.6 * π, length: 0.85, straight: 0.2, point: 0.1, droop: 0 };

const PATTERNS: readonly Pattern[] = ['solid', 'bicolor', 'butterfly', 'marble', 'koi', 'dragon', 'mask', 'grizzle'];

export function bettaLook(traits: BettaTraits, seed = ''): BettaLook {
	const palette = (traits.color && COLORS[traits.color]) || NEUTRAL;
	const pattern = PATTERNS.find((value) => value === traits.pattern) ?? 'solid';
	const tail = (traits.tail_type && TAILS[traits.tail_type]) || PLAIN_TAIL;
	const split = traits.double_tail === true;

	// Plakats are short finned by type. Otherwise fin length decides, and a female with no fin
	// length set gets the shorter fins most females have.
	const finScale = tail.plakat
		? 1
		: traits.fin_length === 'short'
			? 0.55
			: traits.fin_length === 'long'
				? 1
				: traits.sex === 'female'
					? 0.6
					: 1;
	const fins = tail.plakat ? 0.5 : finScale;

	let finColor = palette.fins;
	if (pattern === 'bicolor') finColor = contrast(palette.body);

	return {
		seed: hash(seed),
		colors: { body: palette.body, fins: finColor, pale: PALE, dark: DARK, patch: KOI_PATCH },
		pattern,
		shimmer: palette.shimmer,
		metal: pattern === 'dragon' ? Math.max(palette.metal, 0.35) : palette.metal,
		tail: {
			// A double tail fans wider, as its two lobes spread apart.
			spread: split ? Math.min(tail.spread * 1.12, 1.15 * π) : tail.spread,
			length: Math.max(0.42, tail.length * finScale),
			straight: tail.straight,
			point: tail.point,
			droop: tail.droop,
			round: tail.round ?? 0,
			edge: tail.edge ?? 'smooth',
			split
		},
		// A double tail's dorsal is as broad as its anal fin.
		dorsal: { height: 0.62 * fins * (split ? 1.15 : 1), length: split ? 1 : 0.62 },
		anal: { depth: 0.6 * fins },
		ventral: { length: 0.62 * fins }
	};
}

/** Bicolor fins: lighter than a dark body, darker than a light one. */
function contrast(hex: string): string {
	const [r, g, b] = rgb(hex);
	const light = 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
	const mix = (c: number) => Math.round(light ? c * 0.45 : c + (255 - c) * 0.65);
	return '#' + [r, g, b].map((c) => mix(c).toString(16).padStart(2, '0')).join('');
}

function rgb(hex: string): [number, number, number] {
	const n = parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The same fish always gets the same marble patches: FNV-1a of its id. */
function hash(text: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}
