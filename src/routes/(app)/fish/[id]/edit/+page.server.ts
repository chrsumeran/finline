import { error, fail, redirect } from '@sveltejs/kit';
import { fishFormValues, fishRow, readFishForm } from '#lib/fish.js';
import { isUuid } from '#lib/ids.js';
import { carrierCheck, spawnOptions, spawnParents, withFryCarries } from '#lib/server/lineage.js';
import { removeFishPhotos } from '#lib/server/photos.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
	if (!isUuid(params.id)) error(404, 'Fish not found');

	const [{ data: fish, error: fishError }, { count: photoCount }] = await Promise.all([
		supabase.from('fish').select('*').eq('id', params.id).maybeSingle(),
		supabase.from('photos').select('id', { count: 'exact', head: true }).eq('fish_id', params.id)
	]);
	if (fishError) error(500, 'Could not load this fish.');
	if (!fish) error(404, 'Fish not found');
	const spawns = await spawnOptions(supabase, fish).catch(() => error(500, 'Could not load your spawns.'));

	return {
		fish: { id: fish.id, name: fish.name },
		photoCount: photoCount ?? 0,
		values: fishFormValues(fish),
		spawns,
		crumbs: [{ label: fish.name, href: `/fish/${fish.id}` }, { label: 'Edit' }]
	};
};

export const actions = {
	save: async ({ request, params, locals: { supabase } }) => {
		const result = readFishForm(await request.formData());
		if ('errors' in result) return fail(400, { values: result.values, errors: result.errors });

		const { data: existing } = await supabase
			.from('fish')
			.select('carries, double_tail, spawn_id')
			.eq('id', params.id)
			.maybeSingle();
		if (!existing) error(404, 'Fish not found');
		const row = fishRow(result.data, existing.carries);

		const spawnChanged = row.spawn_id !== existing.spawn_id;
		if (row.spawn_id && spawnChanged) {
			const parents = await spawnParents(supabase, row.spawn_id);
			if (!parents || parents.sire.id === params.id || parents.dam.id === params.id) {
				return fail(400, { values: result.values, errors: { spawn_id: 'Choose a spawn from the list.' } });
			}
			// Fry of a double tail parent carry the gene.
			row.carries = withFryCarries(row.carries, parents, row.double_tail);
		}

		const { error: saveError } = await supabase.from('fish').update(row).eq('id', params.id);
		if (saveError) {
			console.error('Could not save fish', saveError);
			return fail(500, { values: result.values, errors: {}, failed: true });
		}

		// Turning out double tail shows both parents carry the gene.
		if (row.double_tail && row.spawn_id && (!existing.double_tail || spawnChanged)) {
			const check = await carrierCheck(supabase, { id: params.id, name: row.name });
			if (check) return { carrierCheck: check };
		}
		redirect(303, `/fish/${params.id}`);
	},

	delete: async ({ params, locals: { supabase, user } }) => {
		if (!user) error(401, 'Not signed in');

		// Spawns keep their parents: a fish that was paired stays, and its status records what happened.
		const { count, error: countError } = await supabase
			.from('spawns')
			.select('id', { count: 'exact', head: true })
			.or(`sire_id.eq.${params.id},dam_id.eq.${params.id}`);
		if (countError) return fail(500, { deleteError: 'Could not check its spawns. Try again.' });
		if (count) {
			return fail(409, {
				deleteError: 'This fish is a parent in a spawn, so it stays in your records. Change its status instead.'
			});
		}

		try {
			await removeFishPhotos(supabase, user.id, params.id);
		} catch (removeError) {
			console.error('Could not delete fish photos', removeError);
			return fail(500, { deleteError: 'Could not delete its photos. Try again.' });
		}
		// Photo rows and care logs go with the fish (on delete cascade).
		const { error: deleteError } = await supabase.from('fish').delete().eq('id', params.id);
		if (deleteError) return fail(500, { deleteError: 'Could not delete the fish. Try again.' });
		redirect(303, '/fish');
	}
} satisfies Actions;
