import { error, fail } from '@sveltejs/kit';
import { byName } from '#lib/fish.js';
import { dayKey } from '#lib/format.js';
import { loggedWhen, spawnProgress, waterSummary, type HomeReminder, type HomeSpawn, type PairPhotos } from '#lib/home.js';
import { isUuid } from '#lib/ids.js';
import { reminderTiming } from '#lib/reminders.js';
import { signPhotos } from '#lib/server/photos.js';
import { IN_PROGRESS, pairName, stageIndex } from '#lib/spawns.js';
import type { Actions, PageServerLoad } from './$types';

/** A parent fish with its photos cut down to the latest one by the query. */
type Parent = { name: string; photos: { storage_path: string }[] } | null;

export const load: PageServerLoad = async ({ locals: { supabase, timeZone } }) => {
	const [fishResult, spawnsResult, remindersResult, waterResult, careResult] = await Promise.all([
		supabase
			.from('fish')
			.select('id, name, photos(storage_path, taken_at)')
			.eq('status', 'active')
			.order('taken_at', { referencedTable: 'photos', ascending: false })
			.limit(1, { referencedTable: 'photos' }),
		// Each parent comes with its latest photo, for the pair's faces.
		supabase
			.from('spawns')
			.select(
				'id, status, created_at, conditioning_on, spawned_on, hatched_on, fry_count, sire:fish!spawns_sire_id_fkey(name, photos(storage_path, taken_at)), dam:fish!spawns_dam_id_fkey(name, photos(storage_path, taken_at))'
			)
			.in('status', [...IN_PROGRESS])
			.order('created_at', { ascending: false })
			.order('taken_at', { referencedTable: 'sire.photos', ascending: false })
			.limit(1, { referencedTable: 'sire.photos' })
			.order('taken_at', { referencedTable: 'dam.photos', ascending: false })
			.limit(1, { referencedTable: 'dam.photos' }),
		// Open reminders, soonest first. Each spawn has one or two open at a time.
		supabase
			.from('reminders')
			.select(
				'id, title, due_at, spawn:spawns!reminders_spawn_id_fkey(id, sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name))'
			)
			.is('done_at', null)
			.order('due_at')
			.limit(50),
		// Enough water changes for the last two weeks and the usual gap between them.
		supabase
			.from('care_logs')
			.select('logged_at, note')
			.eq('kind', 'water_change')
			.order('logged_at', { ascending: false })
			.limit(40),
		supabase
			.from('care_logs')
			.select('id, kind, note, logged_at, fish(id, name)')
			.order('logged_at', { ascending: false })
			.limit(3)
	]);
	if (fishResult.error || spawnsResult.error || remindersResult.error || waterResult.error || careResult.error) {
		error(500, 'Could not load Home.');
	}

	// The card shows six fish: the newest photos first, so it follows the fish you're photographing
	// now, then any without a photo, by name.
	const taken = (photo: { taken_at: string } | undefined) => (photo ? Date.parse(photo.taken_at) : -Infinity);
	const shown = fishResult.data
		.map(({ photos, ...rest }) => ({ ...rest, photo: photos.at(0) }))
		.sort((a, b) => taken(b.photo) - taken(a.photo) || byName.compare(a.name, b.name))
		.slice(0, 6);

	const parentPhoto = (parent: Parent) => parent?.photos.at(0)?.storage_path;
	const urls = await signPhotos(supabase, [
		...shown.flatMap((fish) => (fish.photo ? [fish.photo.storage_path] : [])),
		...spawnsResult.data.flatMap((spawn) =>
			[parentPhoto(spawn.sire), parentPhoto(spawn.dam)].filter((path) => path !== undefined)
		)
	]);
	const photoUrl = (path: string | undefined) => (path ? urls.get(path) : undefined);

	const fish = shown.map(({ photo, ...rest }) => ({ ...rest, photoUrl: photoUrl(photo?.storage_path) }));

	const today = dayKey(new Date(), timeZone);

	// In stage order, like a pipeline; the newest first within a stage.
	const spawns: HomeSpawn[] = spawnsResult.data
		.map((spawn) => ({
			id: spawn.id,
			status: spawn.status,
			name: pairName(spawn.sire, spawn.dam),
			progress: spawnProgress(spawn, today, timeZone),
			photos: [photoUrl(parentPhoto(spawn.sire)), photoUrl(parentPhoto(spawn.dam))] satisfies PairPhotos
		}))
		.sort((a, b) => stageIndex(a.status) - stageIndex(b.status));

	const spawnById = new Map(spawns.map((spawn) => [spawn.id, spawn]));
	const reminders: HomeReminder[] = remindersResult.data.map(({ spawn, ...reminder }) => {
		const known = spawn ? spawnById.get(spawn.id) : undefined;
		return {
			id: reminder.id,
			title: reminder.title,
			...reminderTiming(reminder.due_at, today, timeZone),
			spawn: spawn
				? {
						id: spawn.id,
						name: pairName(spawn.sire, spawn.dam),
						progress: known?.progress,
						photos: known?.photos ?? [undefined, undefined]
					}
				: undefined
		};
	});

	return {
		fish,
		activeFish: fishResult.data.length,
		spawns,
		reminders,
		water: waterSummary(waterResult.data, today, timeZone),
		care: careResult.data.map((log) => ({ ...log, when: loggedWhen(log.logged_at, today, timeZone) }))
	};
};

export const actions = {
	/** Marks a reminder done, so it leaves Home and is never pushed. */
	completeReminder: async ({ request, locals: { supabase } }) => {
		const id = (await request.formData()).get('id');
		if (!isUuid(id)) return fail(400, { reminderError: 'That reminder no longer exists.' });

		const { error: updateError } = await supabase
			.from('reminders')
			.update({ done_at: new Date().toISOString() })
			.eq('id', id)
			.is('done_at', null);
		if (updateError) return fail(500, { reminderError: "The reminder wasn't marked done. Try again." });
		return { completed: id };
	},

	/** Undo for the above: the reminder is open again. */
	reopenReminder: async ({ request, locals: { supabase } }) => {
		const id = (await request.formData()).get('id');
		if (!isUuid(id)) return fail(400, { reminderError: 'That reminder no longer exists.' });

		const { error: updateError } = await supabase.from('reminders').update({ done_at: null }).eq('id', id);
		if (updateError) return fail(500, { reminderError: "The reminder wasn't put back. Try again." });
		return { reopened: id };
	}
} satisfies Actions;
