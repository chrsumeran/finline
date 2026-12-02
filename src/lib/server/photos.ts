import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import { PHOTO_BUCKET } from '#lib/photos.js';

/** Signed links last an hour; every page load signs new ones. */
const SIGNED_URL_SECONDS = 60 * 60;

/** Signed URLs for private photos, keyed by storage path. Files that are missing are left out. */
export async function signPhotos(supabase: SupabaseClient<Database>, paths: string[]): Promise<Map<string, string>> {
	const unique = [...new Set(paths)];
	if (unique.length === 0) return new Map();

	const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(unique, SIGNED_URL_SECONDS);
	if (error) {
		console.error('Could not sign photo URLs', error);
		return new Map();
	}
	return new Map(data.flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])));
}

/** Deletes every stored photo of a fish, including uploads whose row was never saved. */
export async function removeFishPhotos(supabase: SupabaseClient<Database>, userId: string, fishId: string) {
	const folder = `${userId}/${fishId}`;
	const { data: files, error } = await supabase.storage.from(PHOTO_BUCKET).list(folder, { limit: 1000 });
	if (error) throw error;
	if (files.length === 0) return;
	const { error: removeError } = await supabase.storage
		.from(PHOTO_BUCKET)
		.remove(files.map((file) => `${folder}/${file.name}`));
	if (removeError) throw removeError;
}
