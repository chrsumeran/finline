import { error, fail, redirect } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, TablesUpdate } from '#lib/database.types.js';
import { byName } from '#lib/fish.js';
import { dayKey } from '#lib/format.js';
import { isUuid } from '#lib/ids.js';
import { fryCarries } from '#lib/pedigree.js';
import { stageReminders, stageReminderTitles } from '#lib/reminders.js';
import {
	addFrySchema,
	earliestDay,
	hasFry,
	isInProgress,
	nextFryNumber,
	nextStage,
	pairName,
	previousStage,
	spawnDetailsSchema,
	stageDaySchema,
	stageIndex,
	STAGES
} from '#lib/spawns.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
	if (!isUuid(params.id)) error(404, 'Spawn not found');

	const [spawnResult, fryResult] = await Promise.all([
		supabase
			.from('spawns')
			.select(
				'*, sire:fish!spawns_sire_id_fkey(id, name, tail_type, fin_length, color, pattern, double_tail, carries), dam:fish!spawns_dam_id_fkey(id, name, tail_type, fin_length, color, pattern, double_tail, carries)'
			)
			.eq('id', params.id)
			.maybeSingle(),
		supabase.from('fish').select('id, name, sex, status').eq('spawn_id', params.id)
	]);
	if (spawnResult.error || fryResult.error) error(500, 'Could not load this spawn.');
	const spawn = spawnResult.data;
	if (!spawn) error(404, 'Spawn not found');

	return {
		spawn,
		fry: fryResult.data.sort((a, b) => byName.compare(a.name, b.name)),
		crumbs: [{ label: pairName(spawn.sire, spawn.dam) }]
	};
};

type Client = SupabaseClient<Database>;

async function currentSpawn(supabase: Client, id: string) {
	const { data, error: loadError } = await supabase
		.from('spawns')
		.select('status, conditioning_on, spawned_on, hatched_on, free_swimming_on, growing_out_on')
		.eq('id', id)
		.maybeSingle();
	if (loadError) error(500, 'Could not load this spawn.');
	if (!data) error(404, 'Spawn not found');
	return data;
}

/** A stage's reminders for this spawn that aren't done yet. */
function openStageReminders(supabase: Client, spawnId: string, stage: string) {
	return {
		update: (values: TablesUpdate<'reminders'>) =>
			supabase
				.from('reminders')
				.update(values)
				.eq('spawn_id', spawnId)
				.is('done_at', null)
				.in('title', stageReminderTitles(stage)),
		delete: () =>
			supabase
				.from('reminders')
				.delete()
				.eq('spawn_id', spawnId)
				.is('done_at', null)
				.in('title', stageReminderTitles(stage))
	};
}

/** Each stage button says which stage it moves on from, so a double tap or a stale tab can't skip one. */
const STALE = 'This spawn changed in another window. Check its stage and try again.';
const NOT_SAVED = "The stage wasn't saved. Try again.";

export const actions = {
	advance: async ({ request, params, locals: { supabase, timeZone } }) => {
		const formData = await request.formData();
		const spawn = await currentSpawn(supabase, params.id);
		if (formData.get('from') !== spawn.status) return fail(409, { stageError: STALE });
		const next = nextStage(spawn.status);
		if (!next) return fail(400, { stageError: 'This spawn is finished.' });

		const update: TablesUpdate<'spawns'> = { status: next.value };
		if (next.date) {
			const today = dayKey(new Date(), timeZone);
			// A step sent without a day, like Start conditioning on the Spawns page, is taken today.
			const day = formData.get('day') ?? today;
			const result = stageDaySchema(today, earliestDay(spawn, next.date)).safeParse(day);
			if (!result.success) {
				return fail(400, { dayError: result.error.issues[0].message, day: typeof day === 'string' ? day : '' });
			}
			update[next.date] = result.data;
		}

		const { error: saveError } = await supabase
			.from('spawns')
			.update(update)
			.eq('id', params.id)
			.eq('status', spawn.status);
		if (saveError) return fail(500, { stageError: NOT_SAVED });

		// Moving on settles the last stage's reminders, and the new stage brings its own.
		const day = (next.date && update[next.date]) || dayKey(new Date(), timeZone);
		const reminders = stageReminders(params.id, next.value, day, timeZone);
		const [settled, added] = await Promise.all([
			openStageReminders(supabase, params.id, spawn.status).update({ done_at: new Date().toISOString() }),
			reminders.length > 0 ? supabase.from('reminders').insert(reminders) : { error: null }
		]);
		if (settled.error || added.error) console.error('Could not update reminders', settled.error ?? added.error);
		return { advanced: next.value };
	},

	/** Steps back one stage, for a tap by mistake, and clears the day that stage recorded. */
	undo: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const spawn = await currentSpawn(supabase, params.id);
		if (formData.get('from') !== spawn.status) return fail(409, { stageError: STALE });
		const current = STAGES[stageIndex(spawn.status)];
		const previous = previousStage(spawn.status);
		if (!current || !previous) return fail(400, { stageError: "This step can't be undone." });

		const update: TablesUpdate<'spawns'> = { status: previous.value };
		if (current.date) update[current.date] = null;
		// Before spawning there's no nest to take the male from.
		if (current.value === 'spawned') update.male_removed_on = null;

		const { error: saveError } = await supabase
			.from('spawns')
			.update(update)
			.eq('id', params.id)
			.eq('status', spawn.status);
		if (saveError) return fail(500, { stageError: NOT_SAVED });

		// The undone stage's reminders go with it. An undo straight after a step also says which
		// reminders that step closed, so they're open again.
		const reopen = formData.getAll('reopen').filter((value): value is string => typeof value === 'string' && isUuid(value));
		const [removed, reopened] = await Promise.all([
			openStageReminders(supabase, params.id, current.value).delete(),
			reopen.length > 0
				? supabase
						.from('reminders')
						.update({ done_at: null })
						.eq('spawn_id', params.id)
						.in('id', reopen)
						.in('title', stageReminderTitles(previous.value))
				: { error: null }
		]);
		if (removed.error || reopened.error) console.error('Could not update reminders', removed.error ?? reopened.error);
		return { undone: current.value };
	},

	markFailed: async ({ params, locals: { supabase } }) => {
		const spawn = await currentSpawn(supabase, params.id);
		if (!isInProgress(spawn.status)) return fail(400, { stageError: 'Only a spawn in progress can fail.' });
		const { error: saveError } = await supabase.from('spawns').update({ status: 'failed' }).eq('id', params.id);
		if (saveError) return fail(500, { stageError: NOT_SAVED });

		// Nothing left to look after.
		const { error: reminderError } = await supabase
			.from('reminders')
			.delete()
			.eq('spawn_id', params.id)
			.is('done_at', null);
		if (reminderError) console.error('Could not remove reminders', reminderError);
		return { failed: true };
	},

	maleRemoved: async ({ request, params, locals: { supabase, timeZone } }) => {
		const formData = await request.formData();
		const value = formData.get('day');
		const maleDay = typeof value === 'string' ? value : '';
		const spawn = await currentSpawn(supabase, params.id);
		if (!spawn.spawned_on) return fail(400, { maleError: 'Mark the spawn as spawned first.', maleDay });

		let day: string | null = null;
		if (formData.get('clear') !== 'true') {
			const result = stageDaySchema(dayKey(new Date(), timeZone), spawn.spawned_on).safeParse(value);
			if (!result.success) return fail(400, { maleError: result.error.issues[0].message, maleDay });
			day = result.data;
		}

		const { error: saveError } = await supabase.from('spawns').update({ male_removed_on: day }).eq('id', params.id);
		if (saveError) return fail(500, { maleError: "That wasn't saved. Try again.", maleDay });
		return { maleSaved: true };
	},

	/** Adds a batch of fry as fish, numbered after any fish already named with the prefix. */
	addFry: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const fryValues = { count: String(formData.get('count') ?? ''), prefix: String(formData.get('prefix') ?? '') };
		const parsed = addFrySchema.safeParse(fryValues);
		if (!parsed.success) {
			const fryErrors: Partial<Record<'count' | 'prefix', string>> = {};
			for (const issue of parsed.error.issues) fryErrors[issue.path[0] as 'count' | 'prefix'] ??= issue.message;
			return fail(400, { fryValues, fryErrors });
		}
		const { count, prefix } = parsed.data;

		const [spawnResult, namesResult] = await Promise.all([
			supabase
				.from('spawns')
				.select(
					'status, spawned_on, hatched_on, sire:fish!spawns_sire_id_fkey(double_tail, carries), dam:fish!spawns_dam_id_fkey(double_tail, carries)'
				)
				.eq('id', params.id)
				.maybeSingle(),
			supabase.from('fish').select('name')
		]);
		if (spawnResult.error || namesResult.error) return fail(500, { fryValues, fryError: "The fry weren't added. Try again." });
		const spawn = spawnResult.data;
		if (!spawn) error(404, 'Spawn not found');
		if (!hasFry(spawn.status)) return fail(400, { fryValues, fryError: 'Add fry once the eggs have hatched.' });

		const first = nextFryNumber(
			namesResult.data.map((fish) => fish.name),
			prefix
		);
		const rows = Array.from({ length: count }, (_, index) => ({
			name: `${prefix} ${first + index}`,
			spawn_id: params.id,
			birth_date: spawn.hatched_on ?? spawn.spawned_on,
			// A double tail parent always passes the gene on, so its single tail fry carry it.
			carries: fryCarries(spawn.sire, spawn.dam)
		}));
		const { error: insertError } = await supabase.from('fish').insert(rows);
		if (insertError) {
			console.error('Could not add fry', insertError);
			return fail(500, { fryValues, fryError: "The fry weren't added. Try again." });
		}
		return { fryAdded: count };
	},

	details: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const detailsValues = { fry_count: String(formData.get('fry_count') ?? ''), notes: String(formData.get('notes') ?? '') };
		const parsed = spawnDetailsSchema.safeParse(detailsValues);
		if (!parsed.success) {
			const detailsErrors: Partial<Record<'fry_count' | 'notes', string>> = {};
			for (const issue of parsed.error.issues) detailsErrors[issue.path[0] as 'fry_count' | 'notes'] ??= issue.message;
			return fail(400, { detailsValues, detailsErrors });
		}
		const { error: saveError } = await supabase.from('spawns').update(parsed.data).eq('id', params.id);
		if (saveError) return fail(500, { detailsValues, detailsError: "The details weren't saved. Try again." });
		return { detailsSaved: true };
	},

	delete: async ({ params, locals: { supabase } }) => {
		// Fish keep their parents through the spawn, so a spawn with fry stays.
		const { count, error: countError } = await supabase
			.from('fish')
			.select('id', { count: 'exact', head: true })
			.eq('spawn_id', params.id);
		if (countError) return fail(500, { deleteError: 'Could not check its fry. Try again.' });
		if (count) {
			return fail(409, {
				deleteError: 'Fish came from this spawn, so it stays in your records. Mark it as done or failed instead.'
			});
		}
		// Its reminders go with it (on delete cascade).
		const { error: deleteError } = await supabase.from('spawns').delete().eq('id', params.id);
		if (deleteError) return fail(500, { deleteError: 'Could not delete the spawn. Try again.' });
		redirect(303, '/spawns');
	}
} satisfies Actions;
