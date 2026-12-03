/**
 * Starting points for a new tank, laid out for whatever size it is: a planted tank, stone and
 * moss, a spider wood jungle, or nothing but substrate.
 */

import type { ItemKind } from './catalog.js';
import {
	heightAt,
	innerSize,
	newItemId,
	newSeed,
	shapeSubstrate,
	waterLevel,
	type PlacedItem,
	type PresetId,
	type SubstrateShape,
	type TankLayout,
	type TankSize
} from './layout.js';
import { heaterSize, onPane, scaleFor } from './placement.js';

export type TemplateId = 'planted' | 'stone' | 'jungle' | 'empty';

export const TEMPLATES: readonly { value: TemplateId; label: string; note: string }[] = [
	{ value: 'planted', label: 'Planted', note: 'Driftwood with anubias and java fern, crypts, frogbit and a leaf hammock.' },
	{ value: 'jungle', label: 'Spider wood jungle', note: 'Spider wood under tall vallisneria and stems, with a coconut cave.' },
	{ value: 'stone', label: 'Stone and moss', note: 'Dragon stone with java moss over a grassy carpet.' },
	{ value: 'empty', label: 'Empty', note: 'Just the substrate, to build from scratch.' }
];

export function isTemplate(value: unknown): value is TemplateId {
	return TEMPLATES.some((template) => template.value === value);
}

/**
 * Where a piece goes: across the tank from left (-0.5) to right (0.5), from the back (-0.5) to the
 * front (0.5), its size, and how it's turned. `on` ties it to an earlier piece by its place in
 * the list. Glass pieces name their pane; `wide` pieces only go in tanks 70 cm or longer.
 */
type Piece = {
	kind: ItemKind;
	u: number;
	v: number;
	size?: number;
	turn?: number;
	on?: number;
	pane?: 'left' | 'right' | 'back';
	/** For glass pieces: how far below the water's surface, in cm. */
	below?: number;
	wide?: boolean;
};

const GEAR: Piece[] = [
	{ kind: 'heater', pane: 'left', u: -0.5, v: -0.22 },
	{ kind: 'sponge_filter', u: 0.42, v: -0.36 }
];

const PIECES: Record<TemplateId, { shape: SubstrateShape; pieces: Piece[] }> = {
	planted: {
		shape: 'slope',
		pieces: [
			{ kind: 'malaysian_driftwood', u: -0.1, v: -0.05, turn: 0.25 },
			{ kind: 'anubias_nana', u: -0.14, v: 0.0, on: 0, size: 0.8 },
			{ kind: 'java_fern', u: -0.2, v: -0.12, on: 0, size: 0.85 },
			{ kind: 'amazon_sword', u: 0.24, v: -0.3, size: 0.85 },
			{ kind: 'vallisneria', u: -0.38, v: -0.36 },
			{ kind: 'vallisneria', u: -0.3, v: -0.38, size: 0.9, wide: true },
			{ kind: 'crypt_wendtii', u: 0.22, v: 0.05, size: 0.8 },
			{ kind: 'crypt_wendtii', u: -0.36, v: 0.06, size: 0.7 },
			{ kind: 'pygmy_chain_sword', u: 0.06, v: 0.3, size: 1.1 },
			{ kind: 'pygmy_chain_sword', u: 0.32, v: 0.3, size: 0.9, wide: true },
			{ kind: 'river_stone', u: 0.12, v: 0.16, size: 0.9, turn: 0.6 },
			{ kind: 'almond_leaf', u: -0.3, v: 0.3, turn: 0.4 },
			{ kind: 'frogbit', u: 0.18, v: -0.1 },
			{ kind: 'leaf_hammock', pane: 'back', u: -0.3, v: -0.5, below: 2.5 },
			...GEAR
		]
	},
	jungle: {
		shape: 'mound',
		pieces: [
			{ kind: 'spider_wood', u: -0.06, v: -0.06, turn: 0.4 },
			{ kind: 'java_fern', u: -0.08, v: 0.0, on: 0, size: 0.8 },
			{ kind: 'anubias_nana', u: 0.04, v: 0.06, on: 0, size: 0.7 },
			{ kind: 'vallisneria', u: -0.38, v: -0.36 },
			{ kind: 'vallisneria', u: -0.26, v: -0.4, size: 0.95 },
			{ kind: 'ludwigia', u: 0.3, v: -0.34 },
			{ kind: 'rotala', u: 0.38, v: -0.24, size: 0.9 },
			{ kind: 'rotala', u: 0.16, v: -0.38, size: 0.85, wide: true },
			{ kind: 'crypt_wendtii', u: 0.24, v: 0.08, size: 0.85 },
			{ kind: 'java_moss', u: -0.32, v: 0.22 },
			{ kind: 'coconut_cave', u: 0.2, v: 0.22, turn: -0.5 },
			{ kind: 'salvinia', u: -0.14, v: -0.08 },
			{ kind: 'leaf_hammock', pane: 'back', u: 0.12, v: -0.5, below: 2.5 },
			...GEAR
		]
	},
	stone: {
		shape: 'mound',
		pieces: [
			{ kind: 'dragon_stone', u: -0.14, v: -0.08, size: 1.25, turn: 0.3 },
			{ kind: 'dragon_stone', u: 0.08, v: -0.02, size: 0.85, turn: -0.6 },
			{ kind: 'dragon_stone', u: -0.3, v: 0.08, size: 0.65, turn: 1.4 },
			{ kind: 'dragon_stone', u: 0.24, v: 0.12, size: 0.55, turn: 2.2, wide: true },
			{ kind: 'java_moss', u: -0.12, v: -0.04, on: 0, size: 0.8 },
			{ kind: 'dwarf_hairgrass', u: 0.02, v: 0.28, size: 1.2 },
			{ kind: 'dwarf_hairgrass', u: -0.28, v: 0.3 },
			{ kind: 'dwarf_hairgrass', u: 0.3, v: 0.3, wide: true },
			{ kind: 'rotala', u: 0.36, v: -0.36 },
			{ kind: 'rotala', u: 0.24, v: -0.4, size: 0.85 },
			{ kind: 'marimo', u: 0.16, v: 0.24 },
			{ kind: 'red_root_floaters', u: 0.2, v: -0.12 },
			...GEAR
		]
	},
	empty: { shape: 'slope', pieces: [] }
};

export function starterLayout(template: TemplateId, preset: PresetId, size: TankSize): TankLayout {
	const { shape, pieces } = PIECES[template];
	const layout: TankLayout = {
		version: 1,
		preset,
		size,
		substrate: shapeSubstrate(size, shape),
		backdrop: 'frosted',
		lid: true,
		items: []
	};
	const inner = innerSize(size);
	const water = waterLevel(size);
	const scale = scaleFor(size);
	const wide = inner.width >= 70;
	const placed: (PlacedItem | undefined)[] = [];

	for (const piece of pieces) {
		if (piece.wide && !wide) {
			placed.push(undefined);
			continue;
		}
		const x = piece.u * inner.width;
		const z = piece.v * inner.depth;
		let item: PlacedItem = {
			id: newItemId(),
			kind: piece.kind,
			seed: newSeed(),
			x,
			y: heightAt(layout, x, z),
			z,
			turn: piece.turn ?? 0,
			size: (piece.size ?? 1) * scale
		};
		if (piece.on !== undefined) {
			const support = placed[piece.on];
			// Settled onto its support once the editor has its shape.
			if (support) item = { ...item, y: -1, on: support.id };
		}
		if (piece.pane) item = onGlass(item, piece.pane, layout, piece.below);
		if (piece.kind === 'frogbit' || piece.kind === 'salvinia' || piece.kind === 'red_root_floaters') {
			item.y = water;
		}
		placed.push(item);
		layout.items.push(item);
	}
	return layout;
}

/** A piece stuck to the inside of a pane, facing into the tank: a heater as high as it goes. */
function onGlass(item: PlacedItem, pane: NonNullable<Piece['pane']>, layout: TankLayout, below = 3): PlacedItem {
	const inner = innerSize(layout.size);
	const along = pane === 'back' ? item.x : item.z;
	if (item.kind === 'heater') {
		const x = pane === 'left' ? -inner.width / 2 : pane === 'right' ? inner.width / 2 : item.x;
		const z = pane === 'back' ? -inner.depth / 2 : item.z;
		return onPane(layout, { ...item, size: heaterSize(layout, x, z) }, pane, along, Infinity);
	}
	return onPane(layout, item, pane, along, waterLevel(layout.size) - below);
}
