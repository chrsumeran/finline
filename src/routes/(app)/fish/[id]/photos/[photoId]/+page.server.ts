import { error, fail, redirect } from '@sveltejs/kit';
import { formatDate } from '#lib/format.js';
import { isUuid } from '#lib/ids.js';
import { PHOTO_BUCKET } from '#lib/photos.js';
import { signPhotos } from '#lib/server/photos.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase, timeZone } }) => {
	if (!isUuid(params.id) || !isUuid(params.photoId)) error(404, 'Photo not found');

	const { data: photo, error: loadError } = await supabase
		.from('photos')
		.select('id, storage_path, taken_at, reviewed, fish(id, name)')
		.eq('id', params.photoId)
		.eq('fish_id', params.id)
		.maybeSingle();
	if (loadError) error(500, 'Could not load this photo.');
	if (!photo?.fish) error(404, 'Photo not found');

	const urls = await signPhotos(supabase, [photo.storage_path]);
	const { fish, storage_path, ...rest } = photo;
	return {
		photo: { ...rest, url: urls.get(storage_path) },
		fish,
		crumbs: [
			{ label: fish.name, href: `/fish/${fish.id}` },
			{ label: formatDate(photo.taken_at, timeZone) }
		]
	};
};

export const actions = {
	delete: async ({ params, locals: { supabase } }) => {
		const { data: photo } = await supabase
			.from('photos')
			.select('storage_path')
			.eq('id', params.photoId)
			.eq('fish_id', params.id)
			.maybeSingle();
		if (!photo) error(404, 'Photo not found');

		const { error: removeError } = await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
		if (removeError) return fail(500, { deleteError: 'Could not delete the photo. Try again.' });
		const { error: deleteError } = await supabase.from('photos').delete().eq('id', params.photoId);
		if (deleteError) return fail(500, { deleteError: 'Could not delete the photo. Try again.' });
		redirect(303, `/fish/${params.id}`);
	}
} satisfies Actions;
