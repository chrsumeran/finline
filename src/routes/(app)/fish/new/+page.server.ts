import { fail, redirect } from '@sveltejs/kit';
import { fishFormValues, fishRow, readFishForm } from '#lib/fish.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	return { values: fishFormValues(), crumbs: [{ label: 'Add fish' }] };
};

export const actions = {
	default: async ({ request, locals: { supabase } }) => {
		const result = readFishForm(await request.formData());
		if ('errors' in result) return fail(400, { values: result.values, errors: result.errors });

		const { data: fish, error } = await supabase.from('fish').insert(fishRow(result.data)).select('id').single();
		if (error) {
			console.error('Could not add fish', error);
			return fail(500, { values: result.values, errors: {}, failed: true });
		}
		redirect(303, `/fish/${fish.id}`);
	}
} satisfies Actions;
