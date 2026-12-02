import { error, fail } from '@sveltejs/kit';
import { careLogSchema } from '#lib/care.js';
import { byName } from '#lib/fish.js';
import { isUuid } from '#lib/ids.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals: { supabase } }) => {
	const [logsResult, fishResult] = await Promise.all([
		supabase
			.from('care_logs')
			.select('id, kind, note, logged_at, fish(id, name)')
			.order('logged_at', { ascending: false })
			.limit(100),
		supabase.from('fish').select('id, name').eq('status', 'active')
	]);
	if (logsResult.error || fishResult.error) error(500, 'Could not load your care log.');

	const fish = fishResult.data.sort((a, b) => byName.compare(a.name, b.name));
	// "Log care" on a fish's page opens this form with that fish chosen.
	const preselected = url.searchParams.get('fish');
	return {
		logs: logsResult.data,
		fish,
		fishId: isUuid(preselected) && fish.some((f) => f.id === preselected) ? preselected : ''
	};
};

export const actions = {
	add: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const values = {
			kind: String(formData.get('kind') ?? ''),
			fish_id: String(formData.get('fish_id') ?? ''),
			note: String(formData.get('note') ?? '')
		};
		const result = careLogSchema.safeParse(values);
		if (!result.success) {
			const errors: Partial<Record<keyof typeof values, string>> = {};
			for (const issue of result.error.issues) errors[issue.path[0] as keyof typeof values] ??= issue.message;
			return fail(400, { values, errors });
		}

		const { error: insertError } = await supabase.from('care_logs').insert(result.data);
		if (insertError) return fail(500, { values, errors: {}, failed: true });
		return { added: true, fishId: result.data.fish_id };
	},

	delete: async ({ request, locals: { supabase } }) => {
		const id = (await request.formData()).get('id');
		if (!isUuid(id)) return fail(400);
		const { error: deleteError } = await supabase.from('care_logs').delete().eq('id', id);
		if (deleteError) return fail(500, { deleteFailed: true });
	}
} satisfies Actions;
