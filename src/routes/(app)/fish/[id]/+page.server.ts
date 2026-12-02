import { error } from '@sveltejs/kit';
import { isUuid } from '#lib/ids.js';
import { signPhotos } from '#lib/server/photos.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
	if (!isUuid(params.id)) error(404, 'Fish not found');

	const [fishResult, photosResult, logsResult] = await Promise.all([
		supabase.from('fish').select('*').eq('id', params.id).maybeSingle(),
		supabase
			.from('photos')
			.select('id, storage_path, taken_at, reviewed, ai_tags')
			.eq('fish_id', params.id)
			.order('taken_at', { ascending: false }),
		supabase
			.from('care_logs')
			.select('id, kind, note, logged_at')
			.eq('fish_id', params.id)
			.order('logged_at', { ascending: false })
			.limit(5)
	]);
	if (fishResult.error || photosResult.error || logsResult.error) error(500, 'Could not load this fish.');
	const fish = fishResult.data;
	if (!fish) error(404, 'Fish not found');

	const urls = await signPhotos(
		supabase,
		photosResult.data.map((photo) => photo.storage_path)
	);
	const photos = photosResult.data.map((photo) => ({
		id: photo.id,
		takenAt: photo.taken_at,
		toReview: photo.ai_tags !== null && !photo.reviewed,
		url: urls.get(photo.storage_path)
	}));

	return { fish, photos, logs: logsResult.data, crumbs: [{ label: fish.name }] };
};
