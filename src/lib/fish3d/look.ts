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

/**
 * How a fin's edge wanders, different for every fish: a few broad lobes, and a finer waviness on
 * top. No two fins are the same.
 */
export type Outline = {
	amount: number;
	count: number;
	phase: number;
	detail: number;
	detailCount: number;
	detailPhase: number;
};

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
	/** How many times each ray splits toward the edge: a show halfmoon's rays split three times. */
	branching: number;
	/** How far the tail hangs down, in radians, as a veiltail's does. */
	droop: number;
	/** Which lobe is longer: positive for the top, negative for the bottom. */
	tilt: number;
	outline: Outline;
	/** Primary rays, before they split. */
	rays: number;
	/** How much webbing a crowntail keeps between its rays, 0 to 1. */
	crown: number;
	/** How deeply a rosetail's edge ruffles, and how many ruffles run along it. */
	ruffle: number;
	ruffles: number;
	/** How unevenly a crowntail's spikes reach out: 0 all alike. */
	jag: number;
	/** A double tail's notch: how deep, how wide, and where, from bottom (0) to top (1). */
	notch: { depth: number; width: number; at: number };
	/** Picks each crowntail spike's own length. */
	shapeSeed: number;
	/** How deeply this fish's fins pleat along their rays: some lie flat, some are deeply folded. */
	pleat: number;
	/** How far the tail bows to one side, -1 to 1. */
	cup: number;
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
	/**
	 * The fin along the back: its height, how far it runs, how far it leans back, how far its back
	 * corner reaches, and how it bows.
	 */
	dorsal: { height: number; length: number; rake: number; rear: number; cup: number; outline: Outline };
	/** The fin along the belly, down to the tail: how deep, how far its back reaches, how it bows. */
	anal: { depth: number; rear: number; cup: number; outline: Outline };
	/** The two thin fins under the chest: how long, and how far they splay. */
	ventral: { length: number; splay: number };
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

/**
 * A tail type, with the range each fish of that type falls in: how far it fans out (a fraction of
 * a half circle), and for some types how straight, pointed or drooping it is.
 */
type Tail = {
	spread: [number, number];
	length: number;
	straight: number | [number, number];
	point: number | [number, number];
	droop: number | [number, number];
	branching: number;
	round?: number;
	edge?: FinEdge;
	plakat?: boolean;
	/** Positive: the top lobe tends to be longer; negative: the bottom. */
	lean?: number;
};

const π = Math.PI;
const TAILS: Record<string, Tail> = {
	// A halfmoon spreads to about a half circle; a few go past it.
	halfmoon: { spread: [0.9, 1.1], length: 1.05, straight: 0, point: 0, droop: 0, branching: 3 },
	super_delta: { spread: [0.68, 0.92], length: 1, straight: [0, 0.5], point: 0, droop: 0, branching: 2 },
	delta: { spread: [0.42, 0.65], length: 1.1, straight: [0.55, 1], point: 0, droop: 0, branching: 2 },
	veiltail: {
		spread: [0.4, 0.7],
		length: 1.25,
		straight: 0,
		point: [0.35, 0.85],
		droop: [0.25, 0.7],
		round: 0.9,
		branching: 1,
		lean: -1
	},
	// A crowntail's rays run out past the webbing mostly unsplit.
	crowntail: { spread: [0.7, 1.05], length: 1.05, straight: 0, point: 0, droop: 0, edge: 'crown', branching: 1 },
	// A rosetail's rays split so often that its edge ruffles.
	rosetail: { spread: [1, 1.18], length: 1.05, straight: 0, point: 0, droop: 0, edge: 'rose', branching: 3 },
	round: { spread: [0.45, 0.75], length: 0.8, straight: 0, point: [0, 0.25], droop: 0, round: 0.6, branching: 1 },
	plakat: {
		spread: [0.38, 0.65],
		length: 0.55,
		straight: 0,
		point: [0.05, 0.45],
		droop: 0,
		round: 0.7,
		plakat: true,
		branching: 1
	},
	halfmoon_plakat: { spread: [0.88, 1.08], length: 0.5, straight: 0, point: 0, droop: 0, plakat: true, branching: 2 }
};

/** No tail type set: something between a delta and a round tail. */
const PLAIN_TAIL: Tail = { spread: [0.45, 0.75], length: 0.85, straight: 0.2, point: 0.1, droop: 0, branching: 2 };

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

	// Each fish's fins are its own, within what its tail type allows. Always drawn in the same
	// order, so the same fish always gets the same fins.
	const number = hash(seed);
	const random = randomFrom(number);
	const within = (range: number | [number, number]) =>
		typeof range === 'number' ? range : range[0] + (range[1] - range[0]) * random();
	const around = (value: number, by: number) => value * (1 + by * (2 * random() - 1));
	const between = (low: number, high: number) => low + (high - low) * random();
	const outline = (most: number): Outline => ({
		amount: between(0.2, 1) * most,
		count: 2 + Math.floor(random() * 4),
		phase: random() * 2 * π,
		detail: between(0, 0.04),
		detailCount: 7 + Math.floor(random() * 7),
		detailPhase: random() * 2 * π
	});
	const spread = within(tail.spread) * π;
	// Which lobe is longer, and by how much: often clearly.
	const tilt = between(-0.16, 0.16) + 0.06 * (tail.lean ?? 0);
	// Crisp corners or rounded ones, and a flat, bulging or slightly dipped edge.
	const corners = tail.edge === 'crown' ? 0 : 0.45 * random() ** 1.5;

	return {
		seed: number,
		colors: { body: palette.body, fins: finColor, pale: PALE, dark: DARK, patch: KOI_PATCH },
		pattern,
		shimmer: palette.shimmer,
		metal: pattern === 'dragon' ? Math.max(palette.metal, 0.35) : palette.metal,
		tail: {
			// A double tail fans wider, as its two lobes spread apart.
			spread: split ? Math.min(spread * 1.12, 1.15 * π) : spread,
			length: Math.max(0.42, around(tail.length, 0.15) * finScale),
			straight: within(tail.straight),
			point: within(tail.point) + between(-0.12, 0.2),
			// Tails without a droop of their own are still held a little up or down.
			droop: typeof tail.droop === 'number' ? tail.droop + 0.05 * (2 * random() - 1) : within(tail.droop),
			round: Math.min(1, (tail.round ?? 0) + corners),
			tilt,
			outline: outline(0.12),
			rays: Math.round((14 * spread) / π) + Math.floor(random() * 3) - 1,
			crown: between(0.4, 0.75),
			ruffle: between(0.02, 0.06),
			ruffles: 20 + Math.floor(random() * 13),
			jag: between(0.15, 0.5),
			notch: { depth: between(0.35, 0.75), width: between(0.05, 0.1), at: between(0.42, 0.58) },
			shapeSeed: random() * 1000,
			pleat: between(0.5, 1.9),
			cup: between(-1, 1),
			branching: tail.branching,
			edge: tail.edge ?? 'smooth',
			split
		},
		// A double tail's dorsal is as broad as its anal fin.
		dorsal: {
			height: around(0.62 * fins * (split ? 1.15 : 1), 0.25),
			length: (split ? 0.95 : 0.6) + between(-0.12, 0.12),
			rake: between(-0.25, 0.25),
			rear: between(0.8, 1.35),
			cup: between(-1, 1),
			outline: outline(0.12)
		},
		anal: { depth: around(0.6 * fins, 0.22), rear: between(0.75, 1.35), cup: between(-1, 1), outline: outline(0.12) },
		ventral: { length: around(0.62 * fins, 0.3), splay: between(0.06, 0.2) }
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

/** Mulberry32: a small, fast random number generator that gives the same numbers for a seed. */
function randomFrom(seed: number): () => number {
	let state = seed || 1;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** The same fish always gets the same marble patches and fins: FNV-1a of its id. */
function hash(text: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}
