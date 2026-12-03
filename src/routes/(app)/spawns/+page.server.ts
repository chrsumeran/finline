import { error } from '@sveltejs/kit';
import { addDays, dayKey } from '#lib/format.js';
import { finishedLine, isInProgress, pairName, plannedLine, stageIndex } from '#lib/spawns.js';
import { TIMELINE_DAYS_BEFORE } from '#lib/timeline.js';
import type { PageServerLoad } from './$types';

// The Spawns page: the spawns in progress on a timeline with their reminders, then the planned
// and the finished ones. The pair names and photos come from the list beside the page.
export const load: PageServerLoad = async ({ parent, locals: { supabase, timeZone } }) => {
	const [{ spawnList }, details] = await Promise.all([
		parent(),
		supabase
			.from('spawns')
			.select(
				'id, sire_id, dam_id, fry_count, notes, reminders(id, title, due_at, done_at), fry:fish!fish_spawn_fk(status)'
			)
	]);
	if (details.error) error(500, 'Could not load your spawns.');
	const extra = new Map(details.data.map((row) => [row.id, row]));
	const spawns = spawnList.flatMap((spawn) => {
		const more = extra.get(spawn.id);
		return more ? [{ ...spawn, ...more, name: pairName(spawn.sire, spawn.dam) }] : [];
	});

	const now = new Date().toISOString();
	const today = dayKey(now, timeZone);
	const first = addDays(today, -TIMELINE_DAYS_BEFORE);
	const last = addDays(today, TIMELINE_DAYS_BEFORE);
	const shown = (dueAt: string) => {
		const day = dayKey(dueAt, timeZone);
		return day >= first && day <= last;
	};

	const inProgress = spawns
		.filter((spawn) => isInProgress(spawn.status))
		.sort((a, b) => stageIndex(a.status) - stageIndex(b.status) || b.created_at.localeCompare(a.created_at))
		.map((spawn) => ({
			id: spawn.id,
			name: spawn.name,
			photos: spawn.photos,
			status: spawn.status,
			created_at: spawn.created_at,
			conditioning_on: spawn.conditioning_on,
			spawned_on: spawn.spawned_on,
			hatched_on: spawn.hatched_on,
			free_swimming_on: spawn.free_swimming_on,
			growing_out_on: spawn.growing_out_on,
			fry_count: spawn.fry_count,
			// Open reminders whenever they're due, for what's next; done ones only where the timeline shows them.
			reminders: spawn.reminders.filter((reminder) => !reminder.done_at || shown(reminder.due_at))
		}));

	// A parent with a spawn on can't start another one yet.
	const busy = new Set(inProgress.flatMap(({ id }) => [extra.get(id)?.sire_id, extra.get(id)?.dam_id]));
	const planned = spawns
		.filter((spawn) => spawn.status === 'planned')
		.map((spawn) => ({
			id: spawn.id,
			name: spawn.name,
			photos: spawn.photos,
			line: plannedLine(
				spawn.created_at,
				[busy.has(spawn.sire_id) ? spawn.sire?.name : undefined, busy.has(spawn.dam_id) ? spawn.dam?.name : undefined].filter(
					(name) => name !== undefined
				),
				today,
				timeZone
			),
			notes: spawn.notes?.trim() || undefined
		}));

	const finished = spawns
		.filter((spawn) => spawn.status === 'done' || spawn.status === 'failed')
		.map((spawn) => ({
			id: spawn.id,
			name: spawn.name,
			photos: spawn.photos,
			failed: spawn.status === 'failed',
			line: finishedLine(
				spawn,
				{ kept: spawn.fry.filter((fish) => fish.status === 'active').length, total: spawn.fry.length },
				today,
				timeZone
			)
		}));

	return { now, inProgress, planned, finished };
};
