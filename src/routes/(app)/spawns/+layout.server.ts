import { error } from '@sveltejs/kit';
import { signPhotos } from '#lib/server/photos.js';
import type { SpawnListItem } from '#lib/spawns.js';
import type { LayoutServerLoad } from './$types';

// Every spawn, newest first, with the pair's latest photos, for the Spawns page and the list
// beside every page under /spawns.
export const load: LayoutServerLoad = async ({ locals: { supabase } }) => {
	const { data, error: loadError } = await supabase
		.from('spawns')
		.select(
			'id, status, created_at, conditioning_on, spawned_on, hatched_on, free_swimming_on, growing_out_on, sire:fish!spawns_sire_id_fkey(name, photos(storage_path, taken_at)), dam:fish!spawns_dam_id_fkey(name, photos(storage_path, taken_at))'
		)
		.order('created_at', { ascending: false })
		.order('taken_at', { referencedTable: 'sire.photos', ascending: false })
		.limit(1, { referencedTable: 'sire.photos' })
		.order('taken_at', { referencedTable: 'dam.photos', ascending: false })
		.limit(1, { referencedTable: 'dam.photos' });
	if (loadError) error(500, 'Could not load your spawns.');

	const latest = (parent: { photos: { storage_path: string }[] } | null) => parent?.photos[0]?.storage_path;
	const urls = await signPhotos(
		supabase,
		data.flatMap((spawn) => [latest(spawn.sire), latest(spawn.dam)].filter((path) => path !== undefined))
	);
	const url = (path: string | undefined) => (path ? urls.get(path) : undefined);

	const spawnList: SpawnListItem[] = data.map(({ sire, dam, ...spawn }) => ({
		...spawn,
		sire: sire && { name: sire.name },
		dam: dam && { name: dam.name },
		photos: [url(latest(sire)), url(latest(dam))]
	}));
	return { spawnList };
};
