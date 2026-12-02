import type { Fish } from './fish.js';
import { DOUBLE_TAIL } from './traits.js';

/**
 * Family trees from spawns: a bred fish's parents are its spawn's sire and dam. Bought fish
 * have no spawn, so their line stops there. Pure, so the pair planner can run it in the browser.
 */

export const GENERATIONS = 3;

export type LineageFish = { id: string; name: string; spawn_id: string | null };
export type LineageSpawn = { id: string; sire_id: string; dam_id: string };
export type Lineage = { fish: ReadonlyMap<string, LineageFish>; spawns: ReadonlyMap<string, LineageSpawn> };

export function lineage(fish: LineageFish[], spawns: LineageSpawn[]): Lineage {
	return {
		fish: new Map(fish.map((f) => [f.id, f])),
		spawns: new Map(spawns.map((spawn) => [spawn.id, spawn]))
	};
}

export function parentsOf(id: string, family: Lineage): { sire: LineageFish; dam: LineageFish } | undefined {
	const spawnId = family.fish.get(id)?.spawn_id;
	const spawn = spawnId ? family.spawns.get(spawnId) : undefined;
	const sire = spawn && family.fish.get(spawn.sire_id);
	const dam = spawn && family.fish.get(spawn.dam_id);
	return sire && dam ? { sire, dam } : undefined;
}

export type PedigreeNode = { fish: LineageFish; sire?: PedigreeNode; dam?: PedigreeNode };

/** The fish and its ancestors, `generations` deep (1 is the parents). */
export function pedigree(id: string, family: Lineage, generations = GENERATIONS): PedigreeNode | undefined {
	const fish = family.fish.get(id);
	if (!fish) return undefined;
	const parents = generations > 0 ? parentsOf(id, family) : undefined;
	if (!parents) return { fish };
	return {
		fish,
		sire: pedigree(parents.sire.id, family, generations - 1),
		dam: pedigree(parents.dam.id, family, generations - 1)
	};
}

/** Each ancestor within `generations`, with how far back it is (1 is a parent). The nearest line counts. */
export function ancestors(id: string, family: Lineage, generations = GENERATIONS): Map<string, number> {
	const found = new Map<string, number>();
	let current = [id];
	for (let generation = 1; generation <= generations; generation++) {
		const next: string[] = [];
		for (const fishId of current) {
			const parents = parentsOf(fishId, family);
			if (!parents) continue;
			for (const parent of [parents.sire, parents.dam]) {
				if (!found.has(parent.id)) found.set(parent.id, generation);
				next.push(parent.id);
			}
		}
		current = next;
	}
	return found;
}

export type Kinship = {
	relationship: string;
	/** The nearest ancestors the two share, or the ancestor itself when one descends from the other. */
	shared: LineageFish[];
};

const DIRECT = ['', 'parent–child', 'grandparent–grandchild', 'great-grandparent–great-grandchild'];

/** Named by how many generations back each fish meets the shared ancestor. */
const SHARED: Record<string, string> = {
	'1,2': 'aunt or uncle and niece or nephew',
	'1,3': 'great-aunt or great-uncle and grandniece or grandnephew',
	'2,2': 'cousins',
	'2,3': 'cousins once removed',
	'3,3': 'second cousins'
};

/** How two fish are related within three generations, or null if no shared ancestor turns up. */
export function kinship(a: string, b: string, family: Lineage): Kinship | null {
	if (a === b) return null;
	const ofA = ancestors(a, family);
	const ofB = ancestors(b, family);

	const direct = ofB.get(a) ?? ofA.get(b);
	if (direct !== undefined) {
		const ancestor = family.fish.get(ofB.has(a) ? a : b);
		return { relationship: DIRECT[direct], shared: ancestor ? [ancestor] : [] };
	}

	// The nearest shared ancestors, by the total number of generations between the two fish.
	let nearest = Infinity;
	let shared: { id: string; up: [number, number] }[] = [];
	for (const [id, fromA] of ofA) {
		const fromB = ofB.get(id);
		if (fromB === undefined) continue;
		const distance = fromA + fromB;
		if (distance < nearest) {
			nearest = distance;
			shared = [];
		}
		if (distance === nearest) shared.push({ id, up: [fromA, fromB] });
	}
	if (shared.length === 0) return null;

	const sharedFish = shared.map(({ id }) => family.fish.get(id)).filter((fish) => fish !== undefined);
	const [fromA, fromB] = shared[0].up;
	if (fromA === 1 && fromB === 1) {
		return { relationship: shared.length >= 2 ? 'full siblings' : 'half siblings', shared: sharedFish };
	}
	const key = [fromA, fromB].sort((x, y) => x - y).join(',');
	return { relationship: SHARED[key] ?? 'related', shared: sharedFish };
}

const ANCESTOR_ROLE: Record<string, string> = {
	'parent–child': 'parent',
	'grandparent–grandchild': 'grandparent',
	'great-grandparent–great-grandchild': 'great-grandparent'
};

const and = new Intl.ListFormat('en', { type: 'conjunction' });

type Named = { id: string; name: string };

/** Who links the pair: "Sapphire is Coral's parent." or "Both descend from Ruby and Onyx." */
export function kinshipDetail(found: Kinship, pair: [Named, Named]): string {
	const role = ANCESTOR_ROLE[found.relationship];
	const [ancestor] = found.shared;
	const descendant = pair.find((fish) => fish.id !== ancestor?.id);
	if (role && ancestor && descendant) return `${ancestor.name} is ${descendant.name}'s ${role}.`;
	return `Both descend from ${and.format(found.shared.map((fish) => fish.name))}.`;
}

// ---------- Double tail carriers ----------

type GeneFish = Pick<Fish, 'double_tail' | 'carries'>;

/** A double tail fish bred here, and its parents not yet marked as carrying the gene. */
export type CarrierCheck = { fish: { id: string; name: string }; parents: { id: string; name: string }[] };

/** A double tail fish's parents must both carry the gene: these are the ones not marked yet. */
export function parentsToMarkAsCarriers<T extends GeneFish>(parents: T[]): T[] {
	return parents.filter((parent) => !parent.double_tail && !parent.carries.includes(DOUBLE_TAIL.value));
}

/** Genes every single tail fry of this pair is sure to carry: a double tail parent always passes its gene on. */
export function fryCarries(sire: GeneFish, dam: GeneFish): string[] {
	return sire.double_tail || dam.double_tail ? [DOUBLE_TAIL.value] : [];
}
