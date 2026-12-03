import { z } from 'zod';
import type { Tables } from './database.types.js';
import { dayKey, formatDay, inSentence, relativeDay } from './format.js';

export type Spawn = Tables<'spawns'>;

/** The pair's latest photos, sire first. Either may be missing. */
export type PairPhotos = [string | undefined, string | undefined];

/** The day each stage began, from conditioning to growing out. */
type DateColumn = 'conditioning_on' | 'spawned_on' | 'hatched_on' | 'free_swimming_on' | 'growing_out_on';

/** A spawn in the list beside the Spawns pages: its pair, their photos, its stage and dates. */
export type SpawnListItem = Pick<Spawn, 'id' | 'status' | 'created_at' | DateColumn> & {
	sire: { name: string } | null;
	dam: { name: string } | null;
	photos: PairPhotos;
};

/** The stages a spawn moves through in order, the button that moves it on, and the date each stage records. */
export const STAGES = [
	{ value: 'planned', label: 'Planned', action: 'Plan', date: null },
	{ value: 'conditioning', label: 'Conditioning', action: 'Start conditioning', date: 'conditioning_on' },
	{ value: 'spawned', label: 'Spawned', action: 'Mark as spawned', date: 'spawned_on' },
	{ value: 'hatched', label: 'Hatched', action: 'Mark as hatched', date: 'hatched_on' },
	{ value: 'free_swimming', label: 'Free-swimming', action: 'Mark as free-swimming', date: 'free_swimming_on' },
	{ value: 'growing_out', label: 'Growing out', action: 'Start growing out', date: 'growing_out_on' },
	{ value: 'done', label: 'Done', action: 'Mark as done', date: null }
] as const satisfies readonly { value: string; label: string; action: string; date: DateColumn | null }[];

export type Stage = (typeof STAGES)[number];
export type SpawnStatus = Stage['value'] | 'failed';

/** Between conditioning and growing out: the pair or the fry need looking after. */
export const IN_PROGRESS = ['conditioning', 'spawned', 'hatched', 'free_swimming', 'growing_out'] as const;

/** From hatching on, a spawn has fry that can be added as fish. */
export const HAS_FRY = ['hatched', 'free_swimming', 'growing_out', 'done'] as const;

const DATE_COLUMNS = [
	'conditioning_on',
	'spawned_on',
	'hatched_on',
	'free_swimming_on',
	'growing_out_on'
] as const satisfies readonly DateColumn[];

/** What the date field asks for, for the stages that record a day. */
export const DATE_LABELS: Record<DateColumn, string> = {
	conditioning_on: 'Conditioning from',
	spawned_on: 'Spawned on',
	hatched_on: 'Hatched on',
	free_swimming_on: 'Free-swimming on',
	growing_out_on: 'Growing out from'
};

export function stageIndex(status: string): number {
	return STAGES.findIndex((stage) => stage.value === status);
}

export function stageLabel(status: string): string {
	if (status === 'failed') return 'Failed';
	return STAGES[stageIndex(status)]?.label ?? status;
}

/** The stage a spawn moves to next, or undefined once it's done or failed. */
export function nextStage(status: string): Stage | undefined {
	const index = stageIndex(status);
	return index >= 0 ? STAGES[index + 1] : undefined;
}

/** The stage before, for undoing a mistaken step. Planned has none, and failed can't be undone. */
export function previousStage(status: string): Stage | undefined {
	const index = stageIndex(status);
	return index > 0 ? STAGES[index - 1] : undefined;
}

export function isInProgress(status: string): boolean {
	return (IN_PROGRESS as readonly string[]).includes(status);
}

export function hasFry(status: string): boolean {
	return (HAS_FRY as readonly string[]).includes(status);
}

/** The day a stage can't be before: the latest day recorded for an earlier stage. */
export function earliestDay(spawn: Pick<Spawn, DateColumn>, column: DateColumn): string | undefined {
	return DATE_COLUMNS.slice(0, DATE_COLUMNS.indexOf(column))
		.map((earlier) => spawn[earlier])
		.filter((day) => day !== null)
		.sort()
		.at(-1);
}

/** "Sapphire × Coral". */
export function pairName(sire: { name: string } | null, dam: { name: string } | null): string {
	return `${sire?.name ?? 'Unknown'} × ${dam?.name ?? 'Unknown'}`;
}

/** "Sapphire × Coral, hatched Dec 3, 2026", to pick the spawn a fish came from. */
export function spawnLabel(spawn: Pick<Spawn, 'hatched_on'> & { sire: { name: string } | null; dam: { name: string } | null }) {
	const pair = pairName(spawn.sire, spawn.dam);
	return spawn.hatched_on ? `${pair}, hatched ${formatDay(spawn.hatched_on)}` : pair;
}

/** The number for the next fry named `prefix`: 3 when "Fry 1" and "Fry 2" exist. */
export function nextFryNumber(names: string[], prefix: string): number {
	const numbered = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} (\\d+)$`, 'i');
	let highest = 0;
	for (const name of names) {
		const match = numbered.exec(name.trim());
		if (match) highest = Math.max(highest, Number(match[1]));
	}
	return highest + 1;
}

/** The last stage a spawn recorded a day for, and that day. */
function latestStageDay(spawn: Pick<Spawn, DateColumn>): { label: string; day: string } | undefined {
	for (let index = STAGES.length - 1; index >= 0; index--) {
		const { label, date } = STAGES[index];
		const day = date && spawn[date];
		if (day) return { label, day };
	}
	return undefined;
}

/** The date that says the most about where a spawn is: "Hatched Dec 4, 2026". */
export function keyDate(spawn: Pick<Spawn, DateColumn>): string | undefined {
	const latest = latestStageDay(spawn);
	return latest && `${latest.label} ${formatDay(latest.day)}`;
}

/**
 * The latest day a spawn recorded, or the day it was added: "Hatched Sun, Nov 29",
 * "Spawned yesterday", "Added Tue, Dec 1".
 */
export function spawnDateLine(spawn: Pick<Spawn, 'created_at' | DateColumn>, today: string, timeZone: string): string {
	const latest = latestStageDay(spawn);
	const day = (value: string) => inSentence(relativeDay(value, today));
	return latest ? `${latest.label} ${day(latest.day)}` : `Added ${day(dayKey(spawn.created_at, timeZone))}`;
}

/** "Added Tue, Dec 1 · waiting on Onyx": when a planned pair was added, and which of them still has a spawn on. */
export function plannedLine(created: string, busy: string[], today: string, timeZone: string): string {
	const added = `Added ${inSentence(relativeDay(dayKey(created, timeZone), today))}`;
	return busy.length > 0 ? `${added} · waiting on ${busy.join(' and ')}` : added;
}

/**
 * A finished spawn in a line: "64 fry · hatched Wed, May 13 · kept 4", or for a failed one, when
 * it got to and the first line of its notes: "Spawned Thu, Jul 30 · The eggs turned white."
 */
export function finishedLine(
	spawn: Pick<Spawn, 'status' | 'created_at' | 'conditioning_on' | 'spawned_on' | 'hatched_on' | 'fry_count' | 'notes'>,
	fish: { kept: number; total: number },
	today: string,
	timeZone: string
): string {
	const day = (value: string) => inSentence(relativeDay(value, today));
	const added = `added ${day(dayKey(spawn.created_at, timeZone))}`;
	const parts: string[] = [];
	if (spawn.status === 'failed') {
		if (spawn.spawned_on) parts.push(`spawned ${day(spawn.spawned_on)}`);
		else parts.push(spawn.conditioning_on ? `started conditioning ${day(spawn.conditioning_on)}` : added);
		const note = spawn.notes?.trim().split('\n')[0].trim();
		if (note) parts.push(note);
	} else {
		if (spawn.fry_count !== null) parts.push(`${spawn.fry_count} fry`);
		if (spawn.hatched_on) parts.push(`hatched ${day(spawn.hatched_on)}`);
		if (fish.total > 0) parts.push(fish.kept > 0 ? `kept ${fish.kept}` : 'none kept');
		if (parts.length === 0) parts.push(added);
	}
	const line = parts.join(' · ');
	return `${line[0].toUpperCase()}${line.slice(1)}`;
}

/** A day picked for a stage: a real calendar day, not after today or before the stage before it. */
export function stageDaySchema(today: string, earliest?: string) {
	return z.iso
		.date('Enter a valid date.')
		.refine((day) => day <= today, "That's in the future.")
		.refine((day) => !earliest || day >= earliest, `Pick ${earliest ? formatDay(earliest) : 'a later day'} or later.`);
}

export const spawnDetailsSchema = z.object({
	fry_count: z.preprocess(
		(value) => (typeof value === 'string' && value.trim() === '' ? null : value),
		z.coerce
			.number({ error: 'Enter a number.' })
			.int('Enter a whole number.')
			.min(0, 'Enter 0 or more.')
			.max(5000, 'Enter 5,000 or fewer.')
			.nullable()
	),
	notes: z.preprocess(
		(value) => (typeof value === 'string' && value.trim() === '' ? null : value),
		z.string().trim().max(2000, 'Use 2,000 characters or fewer.').nullable()
	)
});

const pairSchema = z
	.object({
		sire_id: z.uuid('Choose the male.'),
		dam_id: z.uuid('Choose the female.'),
		notes: spawnDetailsSchema.shape.notes
	})
	.refine((pair) => pair.sire_id !== pair.dam_id, { path: ['dam_id'], message: 'Choose two different fish.' });

export type PairValues = { sire_id: string; dam_id: string; notes: string };
export type PairErrors = Partial<Record<keyof PairValues, string>>;

/** The pair planner's form: two different fish and optional notes. */
export function readPairForm(
	formData: FormData
): { data: z.infer<typeof pairSchema>; values: PairValues } | { values: PairValues; errors: PairErrors } {
	const text = (name: string) => {
		const value = formData.get(name);
		return typeof value === 'string' ? value : '';
	};
	const values: PairValues = { sire_id: text('sire_id'), dam_id: text('dam_id'), notes: text('notes') };
	const result = pairSchema.safeParse(values);
	if (result.success) return { data: result.data, values };

	const errors: PairErrors = {};
	for (const issue of result.error.issues) errors[issue.path[0] as keyof PairValues] ??= issue.message;
	return { values, errors };
}

export const addFrySchema = z.object({
	count: z.coerce
		.number({ error: 'Enter how many fry to add.' })
		.int('Enter a whole number.')
		.min(1, 'Add at least 1.')
		.max(100, 'Add up to 100 at a time.'),
	prefix: z.string().trim().min(1, 'Enter a name for the batch.').max(60, 'Use 60 characters or fewer.')
});
