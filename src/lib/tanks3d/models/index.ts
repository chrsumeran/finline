import { CATALOG, type ItemKind } from '#lib/tanks/catalog.js';
import { buildCarpet, type CarpetKind } from './carpets.js';
import { buildFloating, type FloatingKind } from './floating.js';
import { buildGear, type GearKind } from './gear.js';
import type { BuildContext, Model } from './model.js';
import { buildPlant, type PlantKind } from './plants.js';
import { buildStone, type StoneKind } from './stones.js';
import { buildWood, type WoodKind } from './woods.js';

export type { BuildContext, Model, Place } from './model.js';

/** Builds any piece in the catalog, its own shape picked by its seed. */
export function buildModel(kind: ItemKind, seed: number, context: BuildContext): Model {
	switch (CATALOG[kind].category) {
		case 'wood':
			return buildWood(kind as WoodKind, seed, context);
		case 'stone':
			return buildStone(kind as StoneKind, seed, context);
		case 'plant':
			return buildPlant(kind as PlantKind, seed, context);
		case 'carpet':
			return buildCarpet(kind as CarpetKind, seed, context);
		case 'floating':
			return buildFloating(kind as FloatingKind, seed, context);
		case 'gear':
			return buildGear(kind as GearKind, seed, context);
	}
}
