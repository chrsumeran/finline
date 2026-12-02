import { error, fail } from '@sveltejs/kit';
import { careLogSchema } from '#lib/care.js';
import { byName } from '#lib/fish.js';
import { addDays, atLocalHour, dayKey } from '#lib/format.js';
import { isUuid } from '#lib/ids.js';
import { ACTIVITY_DAYS, careActivity, historyPage, historySize } from '#lib/logs.js';
import { signPhotos } from '#lib/server/photos.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals: { supabase, timeZone } }) => {
	const size = historySize(url.searchParams.get('show'));
	const today = dayKey(new Date(), timeZone);
	const since = atLocalHour(addDays(today, -(ACTIVITY_DAYS - 1)), 0, timeZone).toISOString();

	const [historyResult, recentResult, fishResult] = await Promise.all([
		// One more than the page, to tell whether there's more and where the oldest day ends.
		supabase
			.from('care_logs')
			.select('id, kind, note, logged_at, fish(id, name, photos(storage_path, taken_at))')
			.order('logged_at', { ascending: false })
			.order('taken_at', { referencedTable: 'fish.photos', ascending: false })
			.limit(1, { referencedTable: 'fish.photos' })
			.limit(size + 1),
		supabase
			.from('care_logs')
			.select('kind, note, logged_at, fish(name)')
			.gte('logged_at', since)
			.order('logged_at')
			.limit(1000),
		supabase.from('fish').select('id, name').eq('status', 'active')
	]);
	if (historyResult.error || recentResult.error || fishResult.error) error(500, 'Could not load your care log.');

	const { logs, more } = historyPage(historyResult.data, size, timeZone);
	const urls = await signPhotos(
		supabase,
		logs.flatMap((log) => (log.fish?.photos[0] ? [log.fish.photos[0].storage_path] : []))
	);

	const fish = fishResult.data.sort((a, b) => byName.compare(a.name, b.name));
	// "Log care" on a fish's page opens this form with that fish chosen.
	const preselected = url.searchParams.get('fish');
	return {
		logs: logs.map(({ fish, ...log }) => ({
			...log,
			fish: fish && {
				id: fish.id,
				name: fish.name,
				photoUrl: fish.photos[0] ? urls.get(fish.photos[0].storage_path) : undefined
			}
		})),
		more,
		size,
		activity: careActivity(recentResult.data, today, timeZone),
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

		const { data, error: insertError } = await supabase.from('care_logs').insert(result.data).select('id').single();
		if (insertError) return fail(500, { values, errors: {}, failed: true });
		// The form stays on the same kind and fish for the next entry.
		return { added: data.id, kind: result.data.kind, fishId: result.data.fish_id };
	},

	delete: async ({ request, locals: { supabase } }) => {
		const id = (await request.formData()).get('id');
		if (!isUuid(id)) return fail(400);
		const { error: deleteError } = await supabase.from('care_logs').delete().eq('id', id);
		if (deleteError) return fail(500, { deleteFailed: true });
	}
} satisfies Actions;
