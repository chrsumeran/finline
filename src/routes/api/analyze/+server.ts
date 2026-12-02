import { readAiTags } from '#lib/analysis.js';
import { isUuid } from '#lib/ids.js';
import { PHOTO_BUCKET } from '#lib/photos.js';
import { analysisConfigured, analyzePhoto } from '#lib/server/analyze.js';
import type { RequestHandler } from './$types';

/**
 * Suggests tags for one of the signed-in user's photos and stores them in `photos.ai_tags`.
 * It never changes the fish: the breeder reviews the suggestion on the photo page first.
 */
export const POST: RequestHandler = async ({ request, locals: { supabase } }) => {
	const body: unknown = await request.json().catch(() => null);
	const photoId = typeof body === 'object' && body !== null && 'photoId' in body ? body.photoId : undefined;
	if (!isUuid(photoId)) return Response.json({ message: 'Send the id of a photo.' }, { status: 400 });

	// Row level security only finds the signed-in user's own photos.
	const { data: photo, error: loadError } = await supabase
		.from('photos')
		.select('id, storage_path, ai_tags, ai_model')
		.eq('id', photoId)
		.maybeSingle();
	if (loadError) return Response.json({ message: 'Could not load the photo.' }, { status: 500 });
	if (!photo) return Response.json({ message: 'Photo not found.' }, { status: 404 });

	// Each analysis is a paid request, so a photo keeps the suggestion it already has.
	const existing = readAiTags(photo.ai_tags);
	if (existing) return Response.json({ tags: existing, model: photo.ai_model });

	if (!analysisConfigured()) {
		return Response.json({ message: "Tag suggestions aren't set up on this server." }, { status: 503 });
	}

	const { data: file, error: downloadError } = await supabase.storage.from(PHOTO_BUCKET).download(photo.storage_path);
	if (downloadError) return Response.json({ message: 'Could not open the photo.' }, { status: 500 });

	const result = await analyzePhoto(file);
	if (!result.ok) return Response.json({ message: result.message }, { status: result.status });

	const { error: saveError } = await supabase
		.from('photos')
		.update({ ai_tags: result.tags, ai_model: result.model, reviewed: false })
		.eq('id', photo.id);
	if (saveError) return Response.json({ message: 'Could not save the suggested tags.' }, { status: 500 });
	return Response.json({ tags: result.tags, model: result.model });
};
