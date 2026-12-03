import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import { PHOTO_BUCKET } from '#lib/photos.js';
import { layoutSchema, type TankLayout } from '#lib/tanks/layout.js';

/** Where a tank's preview picture is kept: in the private photo bucket, under the owner's folder. */
export function previewPath(userId: string, tankId: string): string {
	return `${userId}/tanks/${tankId}`;
}

/** A stored layout, checked, or null when it can't be read. */
export function readLayout(json: unknown): TankLayout | null {
	const result = layoutSchema.safeParse(json);
	return result.success ? (result.data as TankLayout) : null;
}

/** Previews are small pictures; anything bigger isn't one. */
export const MAX_PREVIEW_BYTES = 1_500_000;
const PREVIEW_TYPES = new Set(['image/webp', 'image/png', 'image/jpeg']);

export function isPreview(file: unknown): file is File {
	return file instanceof File && file.size > 0 && file.size <= MAX_PREVIEW_BYTES && PREVIEW_TYPES.has(file.type);
}

export async function savePreview(supabase: SupabaseClient<Database>, userId: string, tankId: string, file: File) {
	const { error } = await supabase.storage
		.from(PHOTO_BUCKET)
		.upload(previewPath(userId, tankId), file, { upsert: true, contentType: file.type, cacheControl: '60' });
	if (error) throw error;
}

export async function removePreview(supabase: SupabaseClient<Database>, userId: string, tankId: string) {
	const { error } = await supabase.storage.from(PHOTO_BUCKET).remove([previewPath(userId, tankId)]);
	if (error) throw error;
}
