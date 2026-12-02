import { describe, expect, it } from 'vitest';
import {
	addFrySchema,
	earliestDay,
	finishedLine,
	hasFry,
	keyDate,
	nextFryNumber,
	nextStage,
	pairName,
	plannedLine,
	previousStage,
	readPairForm,
	spawnDateLine,
	spawnDetailsSchema,
	spawnLabel,
	stageDaySchema,
	stageLabel
} from './spawns.js';

describe('stages', () => {
	it('moves through the stages in order and stops when done', () => {
		const order: string[] = [];
		for (let stage = nextStage('planned'); stage; stage = nextStage(stage.value)) order.push(stage.value);
		expect(order).toEqual(['conditioning', 'spawned', 'hatched', 'free_swimming', 'growing_out', 'done']);
		expect(nextStage('failed')).toBeUndefined();
	});

	it('records a date only where the spawn has a column for it', () => {
		expect(nextStage('conditioning')?.date).toBe('spawned_on');
		expect(nextStage('spawned')?.date).toBe('hatched_on');
		expect(nextStage('hatched')?.date).toBe('free_swimming_on');
		expect(nextStage('free_swimming')?.date).toBeNull();
	});

	it('steps back one stage, but not from planned or failed', () => {
		expect(previousStage('hatched')?.value).toBe('spawned');
		expect(previousStage('planned')).toBeUndefined();
		expect(previousStage('failed')).toBeUndefined();
	});

	it('labels every status', () => {
		expect(stageLabel('free_swimming')).toBe('Free-swimming');
		expect(stageLabel('failed')).toBe('Failed');
	});
});

it('names a pair sire first', () => {
	expect(pairName({ name: 'Sapphire' }, { name: 'Coral' })).toBe('Sapphire × Coral');
});

it('keeps stage days in order', () => {
	const spawn = { spawned_on: '2026-12-01', hatched_on: '2026-12-03', free_swimming_on: null };
	expect(earliestDay(spawn, 'spawned_on')).toBeUndefined();
	expect(earliestDay(spawn, 'free_swimming_on')).toBe('2026-12-03');
	const schema = stageDaySchema('2026-12-10', earliestDay(spawn, 'free_swimming_on'));
	expect(schema.safeParse('2026-12-03').success).toBe(true);
	expect(schema.safeParse('2026-12-02').error?.issues[0].message).toBe('Pick Dec 3, 2026 or later.');
});

it('names a spawn after its pair and hatch day', () => {
	const pair = { sire: { name: 'Sapphire' }, dam: { name: 'Coral' } };
	expect(spawnLabel({ ...pair, hatched_on: '2026-12-03' })).toBe('Sapphire × Coral, hatched Dec 3, 2026');
	expect(spawnLabel({ ...pair, hatched_on: null })).toBe('Sapphire × Coral');
});

it('numbers new fry after the ones already named', () => {
	expect(nextFryNumber([], 'Fry')).toBe(1);
	expect(nextFryNumber(['Fry 1', 'fry 2', 'Fry 10', 'Fryer 40', 'Big Fry 50'], 'Fry')).toBe(11);
	expect(nextFryNumber(['S × C (A) 3'], 'S × C (A)')).toBe(4);
	expect(hasFry('spawned')).toBe(false);
	expect(hasFry('hatched')).toBe(true);
});

it('picks the latest stage date', () => {
	expect(keyDate({ spawned_on: '2026-12-01', hatched_on: '2026-12-03', free_swimming_on: null })).toBe('Hatched Dec 3, 2026');
	expect(keyDate({ spawned_on: null, hatched_on: null, free_swimming_on: null })).toBeUndefined();
});

describe('forms', () => {
	it('takes a stage day up to today', () => {
		const schema = stageDaySchema('2026-12-02');
		expect(schema.safeParse('2026-12-02').success).toBe(true);
		expect(schema.safeParse('2026-12-03').success).toBe(false);
		expect(schema.safeParse('2026-02-30').success).toBe(false);
	});

	it('reads the fry count and notes, blank as empty', () => {
		expect(spawnDetailsSchema.parse({ fry_count: '40', notes: ' Good nest ' })).toEqual({ fry_count: 40, notes: 'Good nest' });
		expect(spawnDetailsSchema.parse({ fry_count: '', notes: '' })).toEqual({ fry_count: null, notes: null });
		expect(spawnDetailsSchema.safeParse({ fry_count: '2.5', notes: '' }).success).toBe(false);
	});

	it('needs two different fish for a pair', () => {
		const form = (entries: Record<string, string>) => {
			const data = new FormData();
			for (const [name, value] of Object.entries(entries)) data.set(name, value);
			return readPairForm(data);
		};
		const sire = '6a1f2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
		const dam = '7b2a3d4e-5f6a-4b7c-9d8e-0f1a2b3c4d5e';
		expect(form({ sire_id: sire, dam_id: dam, notes: ' ' })).toMatchObject({ data: { notes: null } });
		expect(form({ sire_id: '', dam_id: dam })).toMatchObject({ errors: { sire_id: 'Choose the male.' } });
		expect(form({ sire_id: sire, dam_id: sire })).toMatchObject({ errors: { dam_id: 'Choose two different fish.' } });
	});

	it('adds between 1 and 100 fry at a time', () => {
		expect(addFrySchema.parse({ count: '12', prefix: ' Fry ' })).toEqual({ count: 12, prefix: 'Fry' });
		expect(addFrySchema.safeParse({ count: '0', prefix: 'Fry' }).success).toBe(false);
		expect(addFrySchema.safeParse({ count: '101', prefix: 'Fry' }).success).toBe(false);
		expect(addFrySchema.safeParse({ count: '5', prefix: '' }).success).toBe(false);
	});
});

describe('spawn lines', () => {
	const today = '2026-12-02';
	const spawn = {
		status: 'done',
		created_at: '2026-04-20T18:00:00Z',
		spawned_on: '2026-05-10',
		hatched_on: '2026-05-13',
		free_swimming_on: '2026-05-16',
		fry_count: 64,
		notes: null
	};

	it('dates a spawn by the last day it recorded, or the day it was added', () => {
		expect(spawnDateLine(spawn, today, 'UTC')).toBe('Free-swimming Sat, May 16');
		expect(spawnDateLine({ ...spawn, free_swimming_on: null, hatched_on: '2026-12-01' }, today, 'UTC')).toBe(
			'Hatched yesterday'
		);
		expect(
			spawnDateLine(
				{ ...spawn, created_at: '2026-12-01T09:00:00Z', spawned_on: null, hatched_on: null, free_swimming_on: null },
				today,
				'UTC'
			)
		).toBe('Added yesterday');
	});

	it('says which of a planned pair still has a spawn on', () => {
		expect(plannedLine('2026-12-01T09:00:00Z', ['Onyx'], today, 'UTC')).toBe('Added yesterday · waiting on Onyx');
		expect(plannedLine('2026-11-30T09:00:00Z', [], today, 'UTC')).toBe('Added Mon, Nov 30');
	});

	it('sums up a finished spawn', () => {
		expect(finishedLine(spawn, { kept: 4, total: 9 }, today, 'UTC')).toBe('64 fry · hatched Wed, May 13 · kept 4');
		expect(finishedLine({ ...spawn, fry_count: null }, { kept: 0, total: 3 }, today, 'UTC')).toBe(
			'Hatched Wed, May 13 · none kept'
		);
		expect(
			finishedLine(
				{ ...spawn, status: 'failed', spawned_on: '2026-07-30', notes: 'The eggs turned white.\nTry again in spring.' },
				{ kept: 0, total: 0 },
				today,
				'UTC'
			)
		).toBe('Spawned Thu, Jul 30 · The eggs turned white.');
		expect(
			finishedLine({ ...spawn, status: 'failed', spawned_on: null, notes: null }, { kept: 0, total: 0 }, today, 'UTC')
		).toBe('Added Mon, Apr 20');
	});
});
