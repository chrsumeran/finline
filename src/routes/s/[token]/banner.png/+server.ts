import { error } from '@sveltejs/kit';
import { renderBanner } from '#lib/server/banner.js';
import { loadSharedFish } from '#lib/server/share.js';
import { dayKey } from '#lib/format.js';
import type { RequestHandler } from './$types';

/** The picture a chat or feed shows for a share link. Gone with the link once sharing is off. */
export const GET: RequestHandler = async ({ params, locals: { supabase }, url, fetch }) => {
	const shared = await loadSharedFish(supabase, params.token);
	if (!shared) error(404, 'Not found');

	// The latest photo, inlined: the banner is drawn here, not in a browser.
	let photo: string | undefined;
	if (shared.photos[0]) {
		const response = await fetch(shared.photos[0]).catch(() => undefined);
		if (response?.ok) {
			const bytes = new Uint8Array(await response.arrayBuffer());
			let binary = '';
			for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
			photo = `data:${response.headers.get('content-type') ?? 'image/jpeg'};base64,${btoa(binary)}`;
		}
	}

	const png = await renderBanner(shared.fish, photo, url.host, dayKey(new Date(), 'UTC'));
	return new Response(png, {
		headers: {
			'content-type': 'image/png',
			// Chats fetch it once and keep their copy; a short life here lets edits show up.
			'cache-control': 'public, max-age=600'
		}
	});
};
