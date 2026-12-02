import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import {
	fryCarries,
	parentsToMarkAsCarriers,
	type CarrierCheck,
	type LineageFish,
	type LineageSpawn
} from '#lib/pedigree.js';
import { hasFry, spawnLabel } from '#lib/spawns.js';
import { DOUBLE_TAIL } from '#lib/traits.js';

type Client = SupabaseClient<Database>;

/** Every fish and spawn the user has, as plain lists the browser can build a family tree from. */
export async function loadLineage(supabase: Client): Promise<{ fish: LineageFish[]; spawns: LineageSpawn[] }> {
	const [fish, spawns] = await Promise.all([
		supabase.from('fish').select('id, name, spawn_id'),
		supabase.from('spawns').select('id, sire_id, dam_id')
	]);
	if (fish.error || spawns.error) throw new Error('Could not load the family tree', { cause: fish.error ?? spawns.error });
	return { fish: fish.data, spawns: spawns.data };
}

/** The spawns a fish can say it came from: any with fry, except ones it is a parent in. */
export async function spawnOptions(supabase: Client, fish?: { id: string; spawn_id: string | null }) {
	const { data, error } = await supabase
		.from('spawns')
		.select(
			'id, status, sire_id, dam_id, hatched_on, sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name)'
		)
		.order('hatched_on', { ascending: false, nullsFirst: false })
		.order('created_at', { ascending: false });
	if (error) throw new Error('Could not load spawns', { cause: error });
	return data
		.filter(
			(spawn) =>
				spawn.id === fish?.spawn_id || (hasFry(spawn.status) && spawn.sire_id !== fish?.id && spawn.dam_id !== fish?.id)
		)
		.map((spawn) => ({ id: spawn.id, label: spawnLabel(spawn) }));
}

/** A spawn's parents with their genes, or null when the spawn isn't the user's. */
export async function spawnParents(supabase: Client, spawnId: string) {
	const { data } = await supabase
		.from('spawns')
		.select(
			'sire:fish!spawns_sire_id_fkey(id, double_tail, carries), dam:fish!spawns_dam_id_fkey(id, double_tail, carries)'
		)
		.eq('id', spawnId)
		.maybeSingle();
	return data;
}

/**
 * Genes a fish from this spawn is sure to carry, added to the ones it already has. A double
 * tail fish shows the gene, so it isn't listed as a carrier.
 */
export function withFryCarries(
	carries: string[],
	parents: NonNullable<Awaited<ReturnType<typeof spawnParents>>>,
	doubleTail: boolean
): string[] {
	if (doubleTail) return carries;
	return [...new Set([...carries, ...fryCarries(parents.sire, parents.dam)])];
}

/** When a fish bred here is double tail, the parents not yet marked as carriers; null if there are none. */
export async function carrierCheck(supabase: Client, fish: { id: string; name: string }): Promise<CarrierCheck | null> {
	const parents = await carriersToMark(supabase, fish.id);
	return parents.length > 0 ? { fish, parents: parents.map(({ id, name }) => ({ id, name })) } : null;
}

/**
 * The parents to mark as double tail carriers after a fish turned out double tail: it got the
 * gene from both. Empty when the fish isn't double tail, isn't bred here, or the parents are marked.
 */
export async function carriersToMark(supabase: Client, fishId: string) {
	const { data, error } = await supabase
		.from('fish')
		.select(
			'double_tail, spawn:spawns!fish_spawn_fk(sire:fish!spawns_sire_id_fkey(id, name, double_tail, carries), dam:fish!spawns_dam_id_fkey(id, name, double_tail, carries))'
		)
		.eq('id', fishId)
		.maybeSingle();
	if (error) {
		console.error('Could not check the parents for carriers', error);
		return [];
	}
	if (!data?.double_tail || !data.spawn) return [];
	return parentsToMarkAsCarriers([data.spawn.sire, data.spawn.dam]);
}

/** Adds double tail to `carries` for each parent that must carry it. */
export async function markParentsAsCarriers(supabase: Client, fishId: string): Promise<boolean> {
	for (const parent of await carriersToMark(supabase, fishId)) {
		const { error } = await supabase
			.from('fish')
			.update({ carries: [...parent.carries, DOUBLE_TAIL.value] })
			.eq('id', parent.id);
		if (error) {
			console.error('Could not mark a parent as a carrier', error);
			return false;
		}
	}
	return true;
}
