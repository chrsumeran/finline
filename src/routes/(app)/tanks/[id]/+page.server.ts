import { error, fail, redirect } from '@sveltejs/kit';
import { byName } from '#lib/fish.js';
import { isUuid } from '#lib/ids.js';
import { readLayout, removePreview } from '#lib/server/tanks.js';
import type { Actions, PageServerLoad } from './$types';

// A tank in the 3D editor, with the fish that could live in it: the active ones, and whichever
// lives there now.
export const load: PageServerLoad = async ({ params, depends, locals: { supabase } }) => {
	if (!isUuid(params.id)) error(404, 'Tank not found');
	// Renaming the tank in the editor reloads this, for the breadcrumb.
	depends('app:tank');
	const [tankResult, fishResult] = await Promise.all([
		supabase.from('tanks').select('id, name, fish_id, layout, updated_at').eq('id', params.id).maybeSingle(),
		supabase.from('fish').select('id, name, status, sex, tail_type, fin_length, color, pattern, double_tail')
	]);
	if (tankResult.error || fishResult.error) error(500, 'Could not load this tank.');
	const tank = tankResult.data;
	if (!tank) error(404, 'Tank not found');
	const layout = readLayout(tank.layout);
	if (!layout) error(500, "This tank's layout couldn't be read.");

	const fish = fishResult.data
		.filter((one) => one.status === 'active' || one.id === tank.fish_id)
		.sort((a, b) => byName.compare(a.name, b.name));

	return {
		tank: { id: tank.id, name: tank.name, fish_id: tank.fish_id, layout, updatedAt: tank.updated_at },
		fish,
		crumbs: [{ label: tank.name }],
		workspace: true
	};
};

export const actions = {
	delete: async ({ params, locals: { supabase, user } }) => {
		if (!isUuid(params.id) || !user) error(404, 'Tank not found');
		const { data, error: deleteError } = await supabase.from('tanks').delete().eq('id', params.id).select('id');
		if (deleteError) {
			console.error('Could not delete tank', deleteError);
			return fail(500, { deleteError: 'Something went wrong on our side. Try again.' });
		}
		if (data.length === 0) error(404, 'Tank not found');
		await removePreview(supabase, user.id, params.id).catch((cause) => {
			// The tank is gone either way; a leftover picture is only a few KB.
			console.error('Could not remove tank preview', cause);
		});
		redirect(303, '/tanks');
	}
} satisfies Actions;
