import { error, fail, redirect } from '@sveltejs/kit';
import { byName } from '#lib/fish.js';
import { signPhotos } from '#lib/server/photos.js';
import { previewPath, readLayout } from '#lib/server/tanks.js';
import { newTankFormValues, readNewTankForm } from '#lib/tanks/form.js';
import { compactLayout, formatGallons, formatInches, gallons, sizeLabel } from '#lib/tanks/layout.js';
import { starterLayout } from '#lib/tanks/templates.js';
import type { Actions, PageServerLoad } from './$types';

// The Tanks page: each tank with its preview, size and resident, newest edits first, and the fish
// that could live in a new one.
export const load: PageServerLoad = async ({ locals: { supabase, user } }) => {
	const [tanksResult, fishResult] = await Promise.all([
		supabase.from('tanks').select('id, name, layout, updated_at, fish(id, name)').order('updated_at', { ascending: false }),
		supabase.from('fish').select('id, name').eq('status', 'active')
	]);
	if (tanksResult.error || fishResult.error) error(500, 'Could not load your tanks.');

	const userId = user?.id ?? '';
	const urls = await signPhotos(
		supabase,
		tanksResult.data.map((tank) => previewPath(userId, tank.id))
	);
	const tanks = tanksResult.data.map((tank) => {
		const layout = readLayout(tank.layout);
		return {
			id: tank.id,
			name: tank.name,
			size: layout ? sizeLabel(layout) : undefined,
			dimensions: layout ? formatInches(layout.size) : undefined,
			gallons: layout ? formatGallons(gallons(layout.size)) : undefined,
			pieces: layout?.items.length ?? 0,
			fish: tank.fish ? { id: tank.fish.id, name: tank.fish.name } : null,
			updatedAt: tank.updated_at,
			previewUrl: urls.get(previewPath(userId, tank.id))
		};
	});
	const fish = fishResult.data.sort((a, b) => byName.compare(a.name, b.name));
	return { tanks, fish };
};

export const actions = {
	create: async ({ request, locals: { supabase } }) => {
		const form = await request.formData();
		const result = readNewTankForm(form);
		if ('errors' in result) return fail(400, { values: result.values, errors: result.errors, failed: false });
		const { name, preset, size, template, fish_id } = result.data;
		const layout = compactLayout(starterLayout(template, preset, size));
		const { data: tank, error: saveError } = await supabase
			.from('tanks')
			.insert({ name, fish_id, layout })
			.select('id')
			.single();
		if (saveError) {
			console.error('Could not add tank', saveError);
			return fail(500, { values: newTankFormValues(form), errors: {}, failed: true });
		}
		redirect(303, `/tanks/${tank.id}`);
	}
} satisfies Actions;
