import { error, fail } from '@sveltejs/kit';
import { byName } from '#lib/fish.js';
import { dayKey } from '#lib/format.js';
import { isUuid } from '#lib/ids.js';
import { dueLabel, groupReminders } from '#lib/reminders.js';
import { signPhotos } from '#lib/server/photos.js';
import { IN_PROGRESS, pairName } from '#lib/spawns.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase, timeZone } }) => {
	const [{ data, error: fishError }, spawnsResult, remindersResult] = await Promise.all([
		supabase
			.from('fish')
			.select('id, name, photos(storage_path, taken_at)')
			.eq('status', 'active')
			.order('taken_at', { referencedTable: 'photos', ascending: false })
			.limit(1, { referencedTable: 'photos' }),
		supabase
			.from('spawns')
			.select(
				'id, status, spawned_on, hatched_on, free_swimming_on, sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name)'
			)
			.in('status', [...IN_PROGRESS])
			.order('created_at', { ascending: false }),
		// Open reminders, soonest first. Each spawn has one or two open at a time.
		supabase
			.from('reminders')
			.select(
				'id, title, due_at, spawn:spawns!reminders_spawn_id_fkey(id, sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name))'
			)
			.is('done_at', null)
			.order('due_at')
			.limit(50)
	]);
	if (fishError || spawnsResult.error || remindersResult.error) error(500, 'Could not load your fish.');

	// The card shows six fish: the newest photos first, so it follows the fish you're photographing
	// now, then any without a photo, by name.
	const taken = (photo: { taken_at: string } | undefined) => (photo ? Date.parse(photo.taken_at) : -Infinity);
	const shown = data
		.map(({ photos, ...rest }) => ({ ...rest, photo: photos.at(0) }))
		.sort((a, b) => taken(b.photo) - taken(a.photo) || byName.compare(a.name, b.name))
		.slice(0, 6);
	const urls = await signPhotos(
		supabase,
		shown.flatMap((fish) => (fish.photo ? [fish.photo.storage_path] : []))
	);
	const fish = shown.map(({ photo, ...rest }) => ({
		...rest,
		photoUrl: photo ? urls.get(photo.storage_path) : undefined
	}));

	const today = dayKey(new Date(), timeZone);
	const reminders = remindersResult.data.map(({ spawn, ...reminder }) => ({
		...reminder,
		due: dueLabel(reminder.due_at, today, timeZone),
		overdue: dayKey(reminder.due_at, timeZone) < today,
		spawn: spawn && { id: spawn.id, name: pairName(spawn.sire, spawn.dam) }
	}));

	return {
		fish,
		activeFish: data.length,
		spawns: spawnsResult.data,
		reminders: groupReminders(reminders, today, timeZone)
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
	}
} satisfies Actions;
