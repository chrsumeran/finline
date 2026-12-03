import { describe, expect, it } from 'vitest';
import { loggedWhen, spawnProgress, waterSummary } from './home.js';

const today = '2026-12-02';

describe('spawnProgress', () => {
	const spawn = {
		status: 'conditioning',
		created_at: '2026-11-30T18:00:00Z',
		conditioning_on: null,
		spawned_on: null,
		hatched_on: null,
		fry_count: null
	};

	it('says how long a pair has been conditioning', () => {
		expect(spawnProgress({ ...spawn, conditioning_on: today }, today, 'UTC')).toBe('Conditioning from today');
		expect(spawnProgress({ ...spawn, conditioning_on: '2026-12-01' }, today, 'UTC')).toBe('Conditioning for 1 day');
		expect(spawnProgress({ ...spawn, conditioning_on: '2026-11-27' }, today, 'UTC')).toBe('Conditioning for 5 days');
		expect(spawnProgress({ ...spawn, conditioning_on: '2026-11-04' }, today, 'UTC')).toBe('Conditioning for 4 weeks');
		// Without a day of its own, only the day the pair was planned.
		expect(spawnProgress(spawn, today, 'UTC')).toBe('Planned Mon, Nov 30');
	});

	it('says where each stage is', () => {
		expect(spawnProgress({ ...spawn, status: 'spawned', spawned_on: '2026-12-01' }, today, 'UTC')).toBe(
			'Eggs laid yesterday'
		);
		expect(spawnProgress({ ...spawn, status: 'hatched', hatched_on: '2026-11-29' }, today, 'UTC')).toBe(
			'Fry 3 days old'
		);
		expect(spawnProgress({ ...spawn, status: 'hatched', hatched_on: today }, today, 'UTC')).toBe('Hatched today');
		expect(
			spawnProgress({ ...spawn, status: 'growing_out', hatched_on: '2026-10-07', fry_count: 38 }, today, 'UTC')
		).toBe('38 fry, 8 weeks old');
		expect(spawnProgress({ ...spawn, status: 'growing_out', hatched_on: '2026-10-07' }, today, 'UTC')).toBe(
			'Fry 8 weeks old'
		);
	});

	it('says nothing when the stage has no date', () => {
		expect(spawnProgress({ ...spawn, status: 'spawned' }, today, 'UTC')).toBeUndefined();
		expect(spawnProgress({ ...spawn, status: 'free_swimming' }, today, 'UTC')).toBeUndefined();
	});
});

describe('loggedWhen', () => {
	it('gives the time today and the day before that', () => {
		expect(loggedWhen('2026-12-02T20:24:00Z', today, 'UTC')).toBe('8:24 PM');
		expect(loggedWhen('2026-12-01T20:24:00Z', today, 'UTC')).toBe('Yesterday');
		expect(loggedWhen('2026-11-30T20:24:00Z', today, 'UTC')).toBe('Mon, Nov 30');
	});
});

describe('waterSummary', () => {
	const changes = [
		{ logged_at: '2026-12-02T20:24:00Z', note: '30% on all tanks.' },
		{ logged_at: '2026-12-02T08:00:00Z', note: 'Earlier the same day.' },
		{ logged_at: '2026-11-29T19:00:00Z', note: '25%, topped up with aged water.' },
		{ logged_at: '2026-11-25T19:00:00Z', note: null },
		{ logged_at: '2026-11-22T19:00:00Z', note: null }
	];

	it('marks the days with a change, oldest first, keeping the last change of a day', () => {
		const { days } = waterSummary(changes, today, 'UTC');
		expect(days).toHaveLength(14);
		expect(days[0].day).toBe('2026-11-19');
		expect(days[13]).toEqual({ day: today, change: { label: 'Today, 8:24 PM', note: '30% on all tanks.' } });
		expect(days.filter((day) => day.change).map((day) => day.day)).toEqual([
			'2026-11-22',
			'2026-11-25',
			'2026-11-29',
			today
		]);
		expect(days[10].change?.label).toBe('Sun, Nov 29');
	});

	it('works out the usual gap and the next change from it', () => {
		const summary = waterSummary(changes, today, 'UTC');
		expect(summary.last).toEqual({ day: 'Today', time: '8:24 PM' });
		// Gaps of 3, 4 and 3 days: the middle one, 3, puts the next on Saturday.
		expect(summary.rhythm).toBe('Every 3 to 4 days lately · next around Sat, Dec 5');
		expect(summary.summary).toBe('Water changed on Nov 22, Nov 25, Nov 29, and today, in the last 14 days.');
	});

	it('says a change is due once the usual gap has passed', () => {
		const old = [{ logged_at: '2026-11-25T19:00:00Z', note: null }, { logged_at: '2026-11-22T19:00:00Z', note: null }];
		expect(waterSummary(old, today, 'UTC').rhythm).toBe('Every 3 days lately · a change is due');
	});

	it('needs two changes for a rhythm', () => {
		const one = waterSummary([changes[0]], today, 'UTC');
		expect(one.rhythm).toBeUndefined();
		expect(one.last).toEqual({ day: 'Today', time: '8:24 PM' });
		const none = waterSummary([], today, 'UTC');
		expect(none.last).toBeUndefined();
		expect(none.summary).toBe('No water changes in the last 14 days.');
	});
});
