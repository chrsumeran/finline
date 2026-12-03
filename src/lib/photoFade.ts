import type { Attachment } from 'svelte/attachments';

/**
 * Fades a picture with the `photo-fade` class in over its frame once it has loaded, so a grid
 * filling in doesn't flicker. Without JavaScript, or when it's already cached, it simply shows.
 */
export const fadeIn: Attachment<HTMLImageElement> = (img) => {
	if (img.complete) return;
	img.dataset.loading = '';
	const show = () => delete img.dataset.loading;
	img.addEventListener('load', show, { once: true });
	img.addEventListener('error', show, { once: true });
	return () => {
		img.removeEventListener('load', show);
		img.removeEventListener('error', show);
	};
};
