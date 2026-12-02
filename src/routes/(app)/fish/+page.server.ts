import { error } from '@sveltejs/kit';
import { byName } from '#lib/fish.js';
import { signPhotos } from '#lib/server/photos.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const { data, error: loadError } = await supabase
		.from('fish')
		.select('id, name, sex, status, tail_type, color, pattern, double_tail, carries, photos(storage_path, taken_at)')
		.order('taken_at', { referencedTable: 'photos', ascending: false })
		.limit(1, { referencedTable: 'photos' });
	if (loadError) error(500, 'Could not load your fish.');

	const urls = await signPhotos(
		supabase,
		data.flatMap((fish) => fish.photos.map((photo) => photo.storage_path))
	);
	const fish = data
		.map(({ photos, ...rest }) => ({ ...rest, photoUrl: photos[0] ? urls.get(photos[0].storage_path) : undefined }))
		.sort((a, b) => byName.compare(a.name, b.name));

	return { fish };
};
