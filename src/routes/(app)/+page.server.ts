import { error } from '@sveltejs/kit';
import { byName } from '#lib/fish.js';
import { signPhotos } from '#lib/server/photos.js';
import { IN_PROGRESS } from '#lib/spawns.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const [{ data, error: fishError }, spawnsResult] = await Promise.all([
		supabase
			.from('fish')
			.select('id, name, photos(storage_path, taken_at)')
			.eq('status', 'active')
			.order('taken_at', { referencedTable: 'photos', ascending: false })
			.limit(1, { referencedTable: 'photos' }),
		supabase
			.from('spawns')
			.select(
				'id, status, spawned_on, hatched_on, free_swimming_on, sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name)'
			)
			.in('status', [...IN_PROGRESS])
			.order('created_at', { ascending: false })
	]);
	if (fishError || spawnsResult.error) error(500, 'Could not load your fish.');

	const urls = await signPhotos(
		supabase,
		data.flatMap((fish) => fish.photos.map((photo) => photo.storage_path))
	);
	const fish = data
		.map(({ photos, ...rest }) => ({ ...rest, photoUrl: photos[0] ? urls.get(photos[0].storage_path) : undefined }))
		.sort((a, b) => byName.compare(a.name, b.name));

	return { fish, spawns: spawnsResult.data };
};
