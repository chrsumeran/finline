/**
 * Everything that can go in a tank: wood, stone, plants and betta gear, with their real sizes and
 * care notes. Kept free of three.js, so the server, the checks and the parts list can read it.
 */

export type Category = 'wood' | 'stone' | 'plant' | 'carpet' | 'floating' | 'gear';

export const CATEGORIES: readonly { value: Category; label: string }[] = [
	{ value: 'wood', label: 'Wood' },
	{ value: 'stone', label: 'Stone' },
	{ value: 'plant', label: 'Plants' },
	{ value: 'carpet', label: 'Carpets and moss' },
	{ value: 'floating', label: 'Floating plants' },
	{ value: 'gear', label: 'Betta gear' }
];

/**
 * Where an item can sit: on the substrate only (rooted plants), on the substrate or on wood and
 * stone (hardscape, epiphytes), on the water's surface, or against the glass.
 */
export type Surface = 'substrate' | 'any' | 'water' | 'glass';

export type Light = 'low' | 'medium' | 'high';

export type ItemSpec = {
	name: string;
	category: Category;
	surface: Surface;
	/** Other things can rest on it: wood and stone. */
	support?: boolean;
	/** Its size in cm at 100%: across, tall and deep. Floating plants spread over `w` by `d`. */
	dims: { w: number; h: number; d: number };
	/** How tall it grows, as a hobbyist would say it. */
	height?: string;
	light?: Light;
	note: string;
	/** Grows toward the surface: its leaves bend over when they reach the water line. */
	reachesSurface?: boolean;
	betta?: {
		/** A place to hide. */
		hides?: boolean;
		/** A place to rest near the surface. */
		rests?: boolean;
		/** Can have edges sharp enough to tear long fins. */
		sharp?: boolean;
		/** Raises the water's hardness and pH. */
		hardens?: boolean;
		/** Releases tannins that tint and soften the water. */
		tannins?: boolean;
		/** Needs strong light and CO2. */
		demanding?: boolean;
		heater?: boolean;
		filter?: boolean;
	};
};

export const CATALOG = {
	// ---------- Wood ----------
	malaysian_driftwood: {
		name: 'Malaysian driftwood',
		category: 'wood',
		surface: 'any',
		support: true,
		dims: { w: 26, h: 12, d: 12 },
		note: 'Dark, dense and sinks right away. Releases plenty of tannins, which tint the water amber and soften it, as bettas like.',
		betta: { hides: true, tannins: true }
	},
	mopani_wood: {
		name: 'Mopani wood',
		category: 'wood',
		surface: 'any',
		support: true,
		dims: { w: 18, h: 11, d: 12 },
		note: 'Two-toned and heavy, so it sinks. Releases tannins: soak it first if you want clear water.',
		betta: { hides: true, tannins: true }
	},
	spider_wood: {
		name: 'Spider wood',
		category: 'wood',
		surface: 'any',
		support: true,
		dims: { w: 24, h: 20, d: 18 },
		note: 'Branching azalea roots. Floats at first, so soak it or weigh it down. Releases some tannins.',
		betta: { hides: true, tannins: true }
	},
	manzanita: {
		name: 'Manzanita',
		category: 'wood',
		surface: 'any',
		support: true,
		dims: { w: 20, h: 24, d: 16 },
		note: 'Branches like a little tree. Low in tannins and pH neutral.',
		betta: { hides: true }
	},
	cholla_wood: {
		name: 'Cholla wood',
		category: 'wood',
		surface: 'any',
		support: true,
		dims: { w: 16, h: 4, d: 4 },
		note: 'A hollow cactus skeleton full of holes. Soft, so it breaks down over the months.',
		betta: { hides: true, tannins: true }
	},

	// ---------- Stone ----------
	dragon_stone: {
		name: 'Dragon stone',
		category: 'stone',
		surface: 'any',
		support: true,
		dims: { w: 11, h: 9, d: 9 },
		note: "Clay-colored and full of holes. Mostly inert. It's brittle, so knock off any sharp points.",
		betta: { sharp: true }
	},
	seiryu_stone: {
		name: 'Seiryu stone',
		category: 'stone',
		surface: 'any',
		support: true,
		dims: { w: 10, h: 10, d: 8 },
		note: 'Blue-grey with white veins. Raises hardness and pH a little, so test your water. Sand any sharp edges.',
		betta: { sharp: true, hardens: true }
	},
	lava_rock: {
		name: 'Lava rock',
		category: 'stone',
		surface: 'any',
		support: true,
		dims: { w: 8, h: 6, d: 7 },
		note: 'Light and porous. Can be sharp: buff the edges before a long-finned betta swims past.',
		betta: { sharp: true }
	},
	river_stone: {
		name: 'River stone',
		category: 'stone',
		surface: 'any',
		support: true,
		dims: { w: 7, h: 4, d: 5.5 },
		note: 'Smooth and rounded: the safest stone for long fins.'
	},

	// ---------- Plants ----------
	anubias_nana: {
		name: 'Anubias nana',
		category: 'plant',
		surface: 'any',
		dims: { w: 12, h: 9, d: 11 },
		height: '10–15 cm (4–6 in)',
		light: 'low',
		note: 'Tie or glue it to wood or stone: a buried rhizome rots. Its sturdy leaves make resting spots.',
		betta: { rests: true }
	},
	java_fern: {
		name: 'Java fern',
		category: 'plant',
		surface: 'any',
		dims: { w: 16, h: 20, d: 14 },
		height: '15–30 cm (6–12 in)',
		light: 'low',
		note: 'Tie it to wood or stone, never into the substrate. Hardy in low light.',
		betta: { hides: true }
	},
	crypt_wendtii: {
		name: 'Cryptocoryne wendtii',
		category: 'plant',
		surface: 'substrate',
		dims: { w: 14, h: 14, d: 14 },
		height: '10–20 cm (4–8 in)',
		light: 'low',
		note: 'Plant it in the substrate. Its leaves may melt after planting, then grow back.',
		betta: { hides: true }
	},
	amazon_sword: {
		name: 'Amazon sword',
		category: 'plant',
		surface: 'substrate',
		dims: { w: 30, h: 36, d: 30 },
		height: '30–50 cm (12–20 in)',
		light: 'medium',
		reachesSurface: true,
		note: 'A big rosette for the back. Feeds through its roots, so give it root tabs.',
		betta: { hides: true, rests: true }
	},
	vallisneria: {
		name: 'Vallisneria',
		category: 'plant',
		surface: 'substrate',
		dims: { w: 14, h: 40, d: 10 },
		height: '20–50 cm (8–20 in)',
		light: 'low',
		reachesSurface: true,
		note: 'Ribbon leaves that reach the surface and spread by runners.',
		betta: { rests: true }
	},
	rotala: {
		name: 'Rotala rotundifolia',
		category: 'plant',
		surface: 'substrate',
		dims: { w: 10, h: 26, d: 10 },
		height: '15–30 cm (6–12 in)',
		light: 'medium',
		reachesSurface: true,
		note: 'A stem plant with pink tips in bright light. Trim the tops and replant them.'
	},
	ludwigia: {
		name: 'Ludwigia repens',
		category: 'plant',
		surface: 'substrate',
		dims: { w: 12, h: 30, d: 12 },
		height: '30–50 cm (12–20 in)',
		light: 'medium',
		reachesSurface: true,
		note: 'Red-tinted stems. Trim it to keep it bushy.'
	},

	// ---------- Carpets and moss ----------
	monte_carlo: {
		name: 'Monte Carlo',
		category: 'carpet',
		surface: 'substrate',
		dims: { w: 14, h: 2.5, d: 14 },
		height: '2–5 cm (1–2 in)',
		light: 'high',
		note: 'A bright green carpet of tiny round leaves. Needs strong light and CO2.',
		betta: { demanding: true }
	},
	dwarf_hairgrass: {
		name: 'Dwarf hairgrass',
		category: 'carpet',
		surface: 'substrate',
		dims: { w: 14, h: 6, d: 14 },
		height: '5–10 cm (2–4 in)',
		light: 'high',
		note: 'A grassy carpet. Spreads fastest with strong light and CO2.',
		betta: { demanding: true }
	},
	pygmy_chain_sword: {
		name: 'Pygmy chain sword',
		category: 'carpet',
		surface: 'substrate',
		dims: { w: 14, h: 7, d: 14 },
		height: '5–10 cm (2–4 in)',
		light: 'medium',
		note: 'An easier carpet that spreads by runners under the substrate.'
	},
	java_moss: {
		name: 'Java moss',
		category: 'carpet',
		surface: 'any',
		dims: { w: 10, h: 3.5, d: 9 },
		height: '2–5 cm (1–2 in)',
		light: 'low',
		note: 'Grows on wood, stone or the substrate. Bettas anchor bubble nests in it.'
	},
	marimo: {
		name: 'Marimo moss ball',
		category: 'carpet',
		surface: 'any',
		dims: { w: 5, h: 5, d: 5 },
		height: '3–8 cm (1–3 in) across',
		light: 'low',
		note: 'A slow-growing ball of algae. Roll it now and then so it stays round.'
	},

	// ---------- Floating plants ----------
	frogbit: {
		name: 'Amazon frogbit',
		category: 'floating',
		surface: 'water',
		dims: { w: 16, h: 1, d: 16 },
		light: 'low',
		note: 'Round leaves with long roots. Bettas anchor bubble nests to it. Leave open water for air.',
		betta: { rests: true }
	},
	red_root_floaters: {
		name: 'Red root floaters',
		category: 'floating',
		surface: 'water',
		dims: { w: 14, h: 1, d: 14 },
		light: 'medium',
		note: 'Small leaves that blush red in bright light. Soaks up nitrates. Thin it out often.',
		betta: { rests: true }
	},
	salvinia: {
		name: 'Salvinia',
		category: 'floating',
		surface: 'water',
		dims: { w: 14, h: 1, d: 14 },
		light: 'low',
		note: 'Fuzzy oval leaves in pairs. Grows fast, so thin it out.',
		betta: { rests: true }
	},

	// ---------- Betta gear ----------
	leaf_hammock: {
		name: 'Betta leaf hammock',
		category: 'gear',
		surface: 'glass',
		dims: { w: 10, h: 2, d: 7 },
		note: 'A leaf on a suction cup, just under the surface, where bettas like to rest.',
		betta: { rests: true }
	},
	almond_leaf: {
		name: 'Indian almond leaf',
		category: 'gear',
		surface: 'any',
		dims: { w: 14, h: 1.5, d: 7 },
		note: 'A dried catappa leaf. Releases tannins as it breaks down, and bettas hide under it.',
		betta: { hides: true, tannins: true }
	},
	coconut_cave: {
		name: 'Coconut cave',
		category: 'gear',
		surface: 'substrate',
		dims: { w: 10, h: 6.5, d: 10 },
		note: 'Half a coconut shell with a doorway. A favorite hideout.',
		betta: { hides: true }
	},
	heater: {
		name: 'Heater',
		category: 'gear',
		surface: 'glass',
		dims: { w: 3.2, h: 20, d: 3.6 },
		note: 'Bettas need warm water all year, 76–82 °F (25–28 °C). Use an adjustable heater.',
		betta: { heater: true }
	},
	sponge_filter: {
		name: 'Sponge filter',
		category: 'gear',
		surface: 'substrate',
		dims: { w: 7, h: 16, d: 7 },
		note: "Gentle flow that doesn't push long fins around.",
		betta: { filter: true }
	}
} as const satisfies Record<string, ItemSpec>;

export type ItemKind = keyof typeof CATALOG;

export const ITEM_KINDS = Object.keys(CATALOG) as ItemKind[];

export function isItemKind(value: unknown): value is ItemKind {
	return typeof value === 'string' && Object.hasOwn(CATALOG, value);
}

export function spec(kind: ItemKind): ItemSpec {
	return CATALOG[kind];
}

/** The kinds in one category, in catalog order. */
export function kindsIn(category: Category): ItemKind[] {
	return ITEM_KINDS.filter((kind) => CATALOG[kind].category === category);
}

export const LIGHT_LABELS: Record<Light, string> = { low: 'Low light', medium: 'Medium light', high: 'High light' };
