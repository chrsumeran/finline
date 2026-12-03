import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import { isShareToken, sharedFishSchema, type SharedFish } from '#lib/share.js';
import { signPhotos } from './photos.js';

/**
 * The fish behind a share link, with signed URLs for its photos (newest first), or null when the
 * token is unknown or sharing was turned off. Works signed out: the database function and the
 * storage policy only ever hand out a shared fish.
 */
export async function loadSharedFish(
	supabase: SupabaseClient<Database>,
	token: string
): Promise<{ fish: SharedFish; photos: string[] } | null> {
	if (!isShareToken(token)) return null;
	const { data, error } = await supabase.rpc('shared_fish', { share_token: token });
	if (error) throw error;
	if (data === null) return null;
	const fish = sharedFishSchema.parse(data);
	const urls = await signPhotos(supabase, fish.photos);
	return { fish, photos: fish.photos.flatMap((path) => urls.get(path) ?? []) };
}
