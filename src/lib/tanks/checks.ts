/**
 * Whether a planned tank suits a betta: warmth, gentle flow, a lid, air at the surface, places to
 * rest and hide, and nothing that tears long fins. Also the shopping list for building it.
 */

import { CATALOG, CATEGORIES, spec, type Category, type ItemKind } from './catalog.js';
import {
	formatGallons,
	formatLiters,
	gallons,
	innerSize,
	LITERS_PER_GALLON,
	MIN_GALLONS,
	PRESETS,
	SUBSTRATES,
	substrateLiters,
	waterLevel,
	waterLiters,
	type TankLayout
} from './layout.js';

/** The fish that will live there, if one is picked. */
export type Resident = { name: string; tail_type?: string | null; fin_length?: string | null };

export type CheckStatus = 'good' | 'tip' | 'warn';

export type Check = { id: string; status: CheckStatus; title: string; detail: string };

/** Floating plants may cover this much of the surface before the betta struggles to reach air. */
export const MAX_COVER = 0.6;
/** More than this share of the water taken up by wood, stone and plants leaves too little to swim in. */
const MAX_CROWDING = 0.45;

const SHORT_TAILS = new Set(['plakat', 'halfmoon_plakat']);

/** Long fins tear more easily: any betta but a plakat or one recorded as short finned. */
export function hasLongFins(resident: Resident): boolean {
	if (resident.fin_length === 'short') return false;
	if (resident.fin_length === 'long') return true;
	return !SHORT_TAILS.has(resident.tail_type ?? '');
}

export function bettaChecks(layout: TankLayout, resident?: Resident): Check[] {
	const checks: Check[] = [];
	const kinds = new Set(layout.items.map((item) => item.kind));
	const has = (test: (kind: ItemKind) => boolean) => [...kinds].filter(test);
	const names = (list: ItemKind[]) => joinNames(list.map((kind) => lower(CATALOG[kind].name)));
	const size = gallons(layout.size);
	const water = waterLevel(layout.size);
	// A standard tank by the name it's sold under: a 20 long holds 18.7 gallons.
	const named = PRESETS.find((preset) => preset.id === layout.preset)?.label ?? formatGallons(size);

	// Size.
	if (size < MIN_GALLONS) {
		checks.push({
			id: 'size',
			status: 'warn',
			title: 'Too small',
			detail: `Bettas need at least ${MIN_GALLONS} gallons. This tank holds ${formatGallons(size)}.`
		});
	} else if (size < 10) {
		checks.push({
			id: 'size',
			status: 'good',
			title: `${named}, enough for one betta`,
			detail: '10 gallons or more leaves extra room for plants and wood.'
		});
	} else {
		checks.push({ id: 'size', status: 'good', title: `${named}, plenty of room`, detail: 'Room to swim, plant and explore.' });
	}

	// Warmth.
	checks.push(
		kinds.has('heater')
			? { id: 'heater', status: 'good', title: 'Heater', detail: 'Keep the water at 76–82 °F (25–28 °C) all year.' }
			: {
					id: 'heater',
					status: 'warn',
					title: 'No heater',
					detail: 'Bettas need 76–82 °F (25–28 °C) all year. Add an adjustable heater.'
				}
	);

	// Flow.
	checks.push(
		kinds.has('sponge_filter')
			? { id: 'filter', status: 'good', title: 'Gentle filter', detail: "A sponge filter's soft flow doesn't push long fins around." }
			: {
					id: 'filter',
					status: 'warn',
					title: 'No filter',
					detail: 'A sponge filter keeps the water clean with a flow gentle enough for long fins.'
				}
	);

	// Jumping.
	checks.push(
		layout.lid
			? { id: 'lid', status: 'good', title: 'Lid', detail: 'Bettas jump. The lid keeps them in, with an inch of air below it.' }
			: { id: 'lid', status: 'warn', title: 'No lid', detail: 'Bettas jump. Cover the tank and leave an inch of air under the cover.' }
	);

	// Air at the surface.
	const inner = innerSize(layout.size);
	const cover = layout.items
		.filter((item) => CATALOG[item.kind].surface === 'water')
		.reduce((sum, item) => {
			const { w, d } = CATALOG[item.kind].dims;
			return sum + (Math.PI / 4) * w * d * item.size ** 2;
		}, 0);
	const share = Math.min(1, cover / (inner.width * inner.depth));
	if (share > MAX_COVER) {
		checks.push({
			id: 'air',
			status: 'warn',
			title: `Floating plants cover ${Math.round(share * 100)}% of the surface`,
			detail: 'Bettas breathe air at the surface. Thin them out to leave open water.'
		});
	} else if (share > 0) {
		checks.push({
			id: 'air',
			status: 'good',
			title: 'Open water at the surface',
			detail: `Floating plants cover about ${Math.round(share * 100)}%, leaving room to breathe at the top.`
		});
	}

	// Resting near the surface.
	const resting = has((kind) => {
		if (!spec(kind).betta?.rests) return false;
		if (CATALOG[kind].surface === 'water' || CATALOG[kind].surface === 'glass') return true;
		return layout.items.some((item) => item.kind === kind && item.y + CATALOG[kind].dims.h * item.size >= water - 8);
	});
	checks.push(
		resting.length > 0
			? { id: 'rest', status: 'good', title: 'Resting spots up top', detail: `${capitalize(names(resting))} near the surface.` }
			: {
					id: 'rest',
					status: 'tip',
					title: 'Nowhere to rest up top',
					detail: 'Bettas rest near the surface. Add a leaf hammock, floating plants or tall, broad leaves.'
				}
	);

	// Hiding.
	const hiding = has((kind) => spec(kind).betta?.hides === true);
	checks.push(
		hiding.length > 0
			? { id: 'hide', status: 'good', title: 'Places to hide', detail: `${capitalize(names(hiding))}.` }
			: { id: 'hide', status: 'tip', title: 'Nowhere to hide', detail: 'Add a hideout: driftwood, a coconut cave or dense plants.' }
	);

	// Fins.
	const sharp = has((kind) => spec(kind).betta?.sharp === true);
	if (sharp.length > 0) {
		const long = resident && hasLongFins(resident);
		checks.push({
			id: 'fins',
			status: long ? 'warn' : 'tip',
			title: long ? `Sharp edges for ${resident.name}'s long fins` : 'Check stone for sharp edges',
			detail: `Run a pair of tights over the ${names(sharp)}, and sand any spot that snags.`
		});
	}

	// Water chemistry.
	if (kinds.has('seiryu_stone')) {
		checks.push({
			id: 'hardness',
			status: 'tip',
			title: 'Seiryu stone hardens the water',
			detail: 'It raises hardness and pH a little. Bettas prefer soft, slightly acidic water, so test it.'
		});
	}
	const tannins = has((kind) => spec(kind).betta?.tannins === true);
	if (tannins.length > 0) {
		checks.push({
			id: 'tannins',
			status: 'good',
			title: 'Tannins',
			detail: `${capitalize(names(tannins))} tint the water amber and soften it, as bettas like.`
		});
	}

	// Plants.
	const demanding = has((kind) => spec(kind).betta?.demanding === true);
	if (demanding.length > 0) {
		checks.push({
			id: 'carpet',
			status: 'tip',
			title: `${capitalize(names(demanding))} ${demanding.length > 1 ? 'need' : 'needs'} CO2`,
			detail: 'Carpets like these need strong light and CO2. Pygmy chain sword is an easier carpet.'
		});
	}
	const plants = layout.items.filter((item) => isPlant(CATALOG[item.kind].category)).length;
	if (plants === 0) {
		checks.push({
			id: 'plants',
			status: 'tip',
			title: 'No live plants',
			detail: 'Live plants help keep the water clean and give the betta places to rest.'
		});
	} else {
		checks.push({
			id: 'plants',
			status: 'good',
			title: plants === 1 ? '1 live plant' : `${plants} live plants`,
			detail: 'They help keep the water clean.'
		});
	}

	// Room to swim.
	const taken = layout.items.reduce((sum, item) => {
		const { w, h, d } = CATALOG[item.kind].dims;
		const category = CATALOG[item.kind].category;
		// Plants are mostly water between their leaves; wood and stone are solid.
		const solid = category === 'wood' ? 0.35 : category === 'stone' ? 0.55 : category === 'floating' ? 0 : 0.2;
		return sum + w * h * d * item.size ** 3 * solid;
	}, 0);
	const room = waterLiters(layout) * 1000;
	if (room > 0 && taken / room > MAX_CROWDING) {
		checks.push({ id: 'space', status: 'warn', title: 'Crowded', detail: 'Leave more open water for the betta to swim in.' });
	}

	const order: Record<CheckStatus, number> = { warn: 0, tip: 1, good: 2 };
	return checks.sort((a, b) => order[a.status] - order[b.status]);
}

export type PartLine = { kind: ItemKind; name: string; count: number };
export type PartGroup = { category: Category; label: string; lines: PartLine[] };

/** What to buy: each kind of wood, stone and plant with how many, the substrate, and the water. */
export function partsList(layout: TankLayout): {
	groups: PartGroup[];
	substrate: { label: string; amount: string };
	water: string;
} {
	const counts = new Map<ItemKind, number>();
	for (const item of layout.items) counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1);
	const groups = CATEGORIES.flatMap(({ value, label }) => {
		const lines = [...counts]
			.filter(([kind]) => spec(kind).category === value)
			.map(([kind, count]) => ({ kind, name: spec(kind).name, count }))
			.sort((a, b) => a.name.localeCompare(b.name));
		return lines.length > 0 ? [{ category: value, label, lines }] : [];
	});
	const substrate = SUBSTRATES.find((s) => s.value === layout.substrate.kind) ?? SUBSTRATES[0];
	const soil = substrateLiters(layout);
	const water = waterLiters(layout);
	return {
		groups,
		substrate: { label: substrate.label, amount: `${formatLiters(soil)} (${formatGallons(soil / LITERS_PER_GALLON)})` },
		water: `${formatGallons(water / LITERS_PER_GALLON)} (${formatLiters(water)})`
	};
}

function isPlant(category: Category): boolean {
	return category === 'plant' || category === 'carpet' || category === 'floating';
}

/** "a, b and c". */
function joinNames(list: string[]): string {
	if (list.length <= 1) return list.join('');
	return `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
}

/** Lowercase, except proper names: "Malaysian driftwood", "Amazon frogbit", "Java fern". */
function lower(name: string): string {
	const first = name.split(' ')[0];
	return ['Malaysian', 'Amazon', 'Java', 'Indian', 'Monte', 'Seiryu', 'Mopani', 'Cryptocoryne', 'Anubias', 'Ludwigia', 'Rotala', 'Betta', 'Vallisneria', 'Manzanita', 'Salvinia', 'Marimo'].includes(first)
		? name
		: name.charAt(0).toLowerCase() + name.slice(1);
}

function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}
