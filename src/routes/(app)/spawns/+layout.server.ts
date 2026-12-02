import { error } from '@sveltejs/kit';
import type { SpawnListItem } from '#lib/spawns.js';
import type { LayoutServerLoad } from './$types';

// Every spawn, newest first, for the Spawns page and the list beside every page under /spawns.
export const load: LayoutServerLoad = async ({ locals: { supabase } }) => {
	const { data, error: loadError } = await supabase
		.from('spawns')
		.select(
			'id, status, spawned_on, hatched_on, free_swimming_on, sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name)'
		)
		.order('created_at', { ascending: false });
	if (loadError) error(500, 'Could not load your spawns.');

	const spawnList: SpawnListItem[] = data;
	return { spawnList };
};
