/** Fish photos live in a private bucket at `{user_id}/{fish_id}/{uuid}.jpg`. */
export const PHOTO_BUCKET = 'fish-photos';

/** A new storage path for a photo of a fish. */
export function newPhotoPath(userId: string, fishId: string): string {
	return `${userId}/${fishId}/${crypto.randomUUID()}.jpg`;
}

/** Tips shown before taking a photo, so the analysis and the timeline compare like with like. */
export const PHOTO_TIPS = [
	'Plain background',
	'Even light, flash off',
	'Side profile with the whole fish in frame'
] as const;

/**
 * Shrinks a photo in the browser to at most 1024px on its longest side and re-encodes it as
 * JPEG, so uploads stay small on a phone connection. Browser only.
 */
export async function resizePhoto(
	file: Blob,
	{ maxSide = 1024, quality = 0.85 } = {}
): Promise<{ blob: Blob; width: number; height: number }> {
	const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
	const width = Math.round(bitmap.width * scale);
	const height = Math.round(bitmap.height * scale);

	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('This browser cannot resize photos.');
	// JPEG has no transparency: put see-through parts of a PNG on white rather than black.
	context.fillStyle = '#ffffff';
	context.fillRect(0, 0, width, height);
	context.imageSmoothingQuality = 'high';
	context.drawImage(bitmap, 0, 0, width, height);
	bitmap.close();

	const blob = await new Promise<Blob>((resolve, reject) =>
		canvas.toBlob(
			(result) => (result ? resolve(result) : reject(new Error('This browser cannot save JPEG photos.'))),
			'image/jpeg',
			quality
		)
	);
	return { blob, width, height };
}

/** `2026-12-02` for a moment, in the browser's time zone, as a date input wants it. */
export function toDateInput(date: Date): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * When a photo was taken, from the day picked in the form: now for today, otherwise noon of
 * that day in the browser's time zone, so it stays on the right day wherever it's viewed.
 */
export function takenAtFromDay(day: string, now = new Date()): string {
	if (day === toDateInput(now)) return now.toISOString();
	return new Date(`${day}T12:00:00`).toISOString();
}
