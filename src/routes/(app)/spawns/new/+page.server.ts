import { error, fail, redirect } from '@sveltejs/kit';
import { byName } from '#lib/fish.js';
import { loadLineage } from '#lib/server/lineage.js';
import { readPairForm, type PairErrors, type PairValues } from '#lib/spawns.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals: { supabase } }) => {
	const [fishResult, family] = await Promise.all([
		supabase
			.from('fish')
			.select('id, name, sex, tail_type, fin_length, color, pattern, double_tail, carries')
			.eq('status', 'active'),
		loadLineage(supabase).catch(() => null)
	]);
	if (fishResult.error || !family) error(500, 'Could not load your fish.');
	const fish = fishResult.data.sort((a, b) => byName.compare(a.name, b.name));

	// "Plan a pairing" on a fish's page brings it along as ?sire= or ?dam=.
	const pick = (id: string | null, sex: string) =>
		fish.some((candidate) => candidate.id === id && candidate.sex !== sex) ? (id ?? '') : '';
	const values: PairValues = {
		sire_id: pick(url.searchParams.get('sire'), 'female'),
		dam_id: pick(url.searchParams.get('dam'), 'male'),
		notes: ''
	};

	return { fish, family, values, crumbs: [{ label: 'Plan a pairing' }] };
};

export const actions = {
	default: async ({ request, locals: { supabase } }) => {
		const result = readPairForm(await request.formData());
		if ('errors' in result) return fail(400, { values: result.values, errors: result.errors });
		const { sire_id, dam_id, notes } = result.data;

		// The ids must be the user's own fish (RLS hides the rest), and of the right sex.
		const { data: pair, error: pairError } = await supabase.from('fish').select('id, sex').in('id', [sire_id, dam_id]);
		if (pairError) return fail(500, { values: result.values, errors: {}, failed: true });
		const sire = pair.find((fish) => fish.id === sire_id);
		const dam = pair.find((fish) => fish.id === dam_id);
		const errors: PairErrors = {};
		if (!sire || sire.sex === 'female') errors.sire_id = 'Choose the male from the list.';
		if (!dam || dam.sex === 'male') errors.dam_id = 'Choose the female from the list.';
		if (errors.sire_id || errors.dam_id) return fail(400, { values: result.values, errors });

		const { data: spawn, error: saveError } = await supabase
			.from('spawns')
			.insert({ sire_id, dam_id, notes })
			.select('id')
			.single();
		if (saveError) {
			console.error('Could not save the pairing', saveError);
			return fail(500, { values: result.values, errors: {}, failed: true });
		}
		redirect(303, `/spawns/${spawn.id}`);
	}
} satisfies Actions;
