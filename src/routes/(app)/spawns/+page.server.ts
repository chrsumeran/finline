import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const { data: spawns, error: loadError } = await supabase
		.from('spawns')
		.select(
			'id, status, spawned_on, hatched_on, free_swimming_on, sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name)'
		)
		.order('created_at', { ascending: false });
	if (loadError) error(500, 'Could not load your spawns.');
	return { spawns };
};
