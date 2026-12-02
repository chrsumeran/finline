import { error } from '@sveltejs/kit';
import { isUuid } from '#lib/ids.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase, user } }) => {
	if (!user) error(401, 'Not signed in');
	if (!isUuid(params.id)) error(404, 'Fish not found');

	const { data: fish, error: fishError } = await supabase
		.from('fish')
		.select('id, name')
		.eq('id', params.id)
		.maybeSingle();
	if (fishError) error(500, 'Could not load this fish.');
	if (!fish) error(404, 'Fish not found');

	// The browser uploads straight to Storage, into this user's folder.
	return {
		fish,
		userId: user.id,
		crumbs: [{ label: fish.name, href: `/fish/${fish.id}` }, { label: 'Add photo' }]
	};
};
