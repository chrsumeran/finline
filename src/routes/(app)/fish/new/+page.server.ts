import { error, fail, redirect } from '@sveltejs/kit';
import { fishFormValues, fishRow, readFishForm } from '#lib/fish.js';
import { carrierCheck, spawnOptions, spawnParents, withFryCarries } from '#lib/server/lineage.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const spawns = await spawnOptions(supabase).catch(() => error(500, 'Could not load your spawns.'));
	return { values: fishFormValues(), spawns, crumbs: [{ label: 'Add fish' }] };
};

export const actions = {
	default: async ({ request, locals: { supabase } }) => {
		const result = readFishForm(await request.formData());
		if ('errors' in result) return fail(400, { values: result.values, errors: result.errors });
		const row = fishRow(result.data);

		if (result.data.spawn_id) {
			const parents = await spawnParents(supabase, result.data.spawn_id);
			if (!parents) {
				return fail(400, { values: result.values, errors: { spawn_id: 'Choose a spawn from the list.' } });
			}
			// Fry of a double tail parent carry the gene.
			row.carries = withFryCarries(row.carries, parents, row.double_tail);
		}

		const { data: fish, error: saveError } = await supabase.from('fish').insert(row).select('id, name').single();
		if (saveError) {
			console.error('Could not add fish', saveError);
			return fail(500, { values: result.values, errors: {}, failed: true });
		}

		// A double tail fish bred here shows both its parents carry the gene.
		if (row.double_tail && row.spawn_id) {
			const check = await carrierCheck(supabase, fish);
			if (check) return { carrierCheck: check };
		}
		redirect(303, `/fish/${fish.id}`);
	}
} satisfies Actions;
