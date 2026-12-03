import { error, fail, redirect } from '@sveltejs/kit';
import { isUuid } from '#lib/ids.js';
import { lineage, pedigree } from '#lib/pedigree.js';
import { carriersToMark, loadLineage, markParentsAsCarriers } from '#lib/server/lineage.js';
import { signPhotos } from '#lib/server/photos.js';
import { newShareToken } from '#lib/share.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
	if (!isUuid(params.id)) error(404, 'Fish not found');

	const [fishResult, photosResult, logsResult, spawnsResult, shareResult] = await Promise.all([
		supabase.from('fish').select('*').eq('id', params.id).maybeSingle(),
		supabase
			.from('photos')
			.select('id, storage_path, taken_at, reviewed, ai_tags')
			.eq('fish_id', params.id)
			.order('taken_at', { ascending: false }),
		supabase
			.from('care_logs')
			.select('id, kind, note, logged_at')
			.eq('fish_id', params.id)
			.order('logged_at', { ascending: false })
			.limit(5),
		// The spawns this fish is a parent in.
		supabase
			.from('spawns')
			.select(
				'id, status, conditioning_on, spawned_on, hatched_on, free_swimming_on, growing_out_on, sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name)'
			)
			.or(`sire_id.eq.${params.id},dam_id.eq.${params.id}`)
			.order('created_at', { ascending: false }),
		// Its share link, while it's shared.
		supabase.from('fish_shares').select('token').eq('fish_id', params.id).maybeSingle()
	]);
	if (fishResult.error || photosResult.error || logsResult.error || spawnsResult.error || shareResult.error) {
		error(500, 'Could not load this fish.');
	}
	const fish = fishResult.data;
	if (!fish) error(404, 'Fish not found');

	const [urls, family, unmarkedParents] = await Promise.all([
		signPhotos(
			supabase,
			photosResult.data.map((photo) => photo.storage_path)
		),
		// Only a fish bred here has a family tree.
		fish.spawn_id ? loadLineage(supabase).catch(() => null) : null,
		fish.double_tail && fish.spawn_id ? carriersToMark(supabase, fish.id) : []
	]);
	const photos = photosResult.data.map((photo) => ({
		id: photo.id,
		takenAt: photo.taken_at,
		toReview: photo.ai_tags !== null && !photo.reviewed,
		url: urls.get(photo.storage_path)
	}));

	return {
		fish,
		photos,
		logs: logsResult.data,
		spawns: spawnsResult.data,
		pedigree: family ? pedigree(fish.id, lineage(family.fish, family.spawns)) : undefined,
		unmarkedParents: unmarkedParents.map(({ id, name }) => ({ id, name })),
		shareToken: shareResult.data?.token ?? null,
		crumbs: [{ label: fish.name }]
	};
};

export const actions = {
	/** Marks a double tail fish's parents as carriers. Works out which ones here, not from the form. */
	markCarriers: async ({ params, locals: { supabase } }) => {
		if (!isUuid(params.id)) error(404, 'Fish not found');
		if (!(await markParentsAsCarriers(supabase, params.id))) {
			return fail(500, { carrierError: "The parents weren't marked. Try again." });
		}
		redirect(303, `/fish/${params.id}`);
	},

	/** Makes a share link for this fish. RLS lets only its owner do so. */
	share: async ({ params, locals: { supabase } }) => {
		if (!isUuid(params.id)) error(404, 'Fish not found');
		const { error: insertError } = await supabase
			.from('fish_shares')
			.upsert({ fish_id: params.id, token: newShareToken() }, { onConflict: 'fish_id', ignoreDuplicates: true });
		if (insertError) return fail(500, { shareError: "The link wasn't made. Try again." });
		return { shared: true };
	},

	/** Turns the link off for good: sharing again makes a new one. */
	unshare: async ({ params, locals: { supabase } }) => {
		if (!isUuid(params.id)) error(404, 'Fish not found');
		const { error: deleteError } = await supabase.from('fish_shares').delete().eq('fish_id', params.id);
		if (deleteError) return fail(500, { shareError: "The link wasn't turned off. Try again." });
		return { shared: false };
	}
} satisfies Actions;
