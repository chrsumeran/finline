import { error } from '@sveltejs/kit';
import { loadSharedFish } from '#lib/server/share.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase }, setHeaders }) => {
	const shared = await loadSharedFish(supabase, params.token).catch((cause) => {
		console.error('Could not load a shared fish', cause);
		error(500, 'Could not load this fish.');
	});
	if (!shared) error(404, 'This link was turned off, or never existed.');
	// Signed photo links last an hour, so the page mustn't be kept longer than that anywhere.
	setHeaders({ 'cache-control': 'private, max-age=0, must-revalidate' });
	return { ...shared, token: params.token };
};
