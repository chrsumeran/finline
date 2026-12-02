import { error } from '@sveltejs/kit';
import { byName, type FishListItem } from '#lib/fish.js';
import { signPhotos } from '#lib/server/photos.js';
import type { LayoutServerLoad } from './$types';

// Every fish with its latest photo, for the Fish page and the list beside every page under /fish.
// It doesn't depend on the URL, so going from one fish to the next doesn't load it again.
export const load: LayoutServerLoad = async ({ locals: { supabase } }) => {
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
	const fishList: FishListItem[] = data
		.map(({ photos, ...rest }) => ({ ...rest, photoUrl: photos[0] ? urls.get(photos[0].storage_path) : undefined }))
		.sort((a, b) => byName.compare(a.name, b.name));

	return { fishList };
};
