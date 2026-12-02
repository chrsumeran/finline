import { error, fail, redirect } from '@sveltejs/kit';
import { readAiTags, reviewChanges } from '#lib/analysis.js';
import { formatDate } from '#lib/format.js';
import { isUuid } from '#lib/ids.js';
import { PHOTO_BUCKET } from '#lib/photos.js';
import { analysisConfigured } from '#lib/server/analyze.js';
import { carrierCheck } from '#lib/server/lineage.js';
import { signPhotos } from '#lib/server/photos.js';
import { DOUBLE_TAIL } from '#lib/traits.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase, timeZone } }) => {
	if (!isUuid(params.id) || !isUuid(params.photoId)) error(404, 'Photo not found');

	const { data: photo, error: loadError } = await supabase
		.from('photos')
		.select(
			'id, storage_path, taken_at, reviewed, ai_tags, fish(id, name, tail_type, fin_length, color, pattern, double_tail)'
		)
		.eq('id', params.photoId)
		.eq('fish_id', params.id)
		.maybeSingle();
	if (loadError) error(500, 'Could not load this photo.');
	if (!photo?.fish) error(404, 'Photo not found');

	const urls = await signPhotos(supabase, [photo.storage_path]);
	const { fish, storage_path, ai_tags, ...rest } = photo;
	return {
		photo: { ...rest, url: urls.get(storage_path) },
		tags: readAiTags(ai_tags),
		fish,
		analysisAvailable: analysisConfigured(),
		crumbs: [
			{ label: fish.name, href: `/fish/${fish.id}` },
			{ label: formatDate(photo.taken_at, timeZone) }
		]
	};
};

export const actions = {
	/** Saves the suggestions the breeder accepted or edited to the fish, and marks the photo reviewed. */
	review: async ({ request, params, locals: { supabase } }) => {
		const changes = reviewChanges(await request.formData());
		if (!changes) return fail(400, { reviewError: 'Choose each trait from its list.' });

		const { data: photo } = await supabase
			.from('photos')
			.select('id, fish(name, carries, double_tail, spawn_id)')
			.eq('id', params.photoId)
			.eq('fish_id', params.id)
			.maybeSingle();
		if (!photo?.fish) error(404, 'Photo not found');

		if (Object.keys(changes).length > 0) {
			// A double tail fish always passes the gene on, so it isn't also listed as a carrier.
			const update = changes.double_tail
				? { ...changes, carries: photo.fish.carries.filter((gene) => gene !== DOUBLE_TAIL.value) }
				: changes;
			const { error: fishError } = await supabase.from('fish').update(update).eq('id', params.id);
			if (fishError) return fail(500, { reviewError: "The tags weren't saved. Try again." });
		}

		const { error: photoError } = await supabase.from('photos').update({ reviewed: true }).eq('id', params.photoId);
		if (photoError) return fail(500, { reviewError: "The tags weren't saved. Try again." });

		// Turning out double tail shows both parents carry the gene.
		if (changes.double_tail && !photo.fish.double_tail && photo.fish.spawn_id) {
			const check = await carrierCheck(supabase, { id: params.id, name: photo.fish.name });
			if (check) return { carrierCheck: check };
		}
		redirect(303, `/fish/${params.id}`);
	},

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
