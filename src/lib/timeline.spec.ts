import { describe, expect, it } from 'vitest';
import {
	advanced,
	reminderKey,
	settledBy,
	steppedBack,
	timelineRow,
	timelineWindow,
	type TimelineSpawn
} from './timeline.js';

// The redesign board's evening: Wednesday, Dec 2 at 10:54 PM.
const clock = { today: '2026-12-02', now: '2026-12-02T22:54:00Z', timeZone: 'UTC' };
const window = timelineWindow(clock);

const spawn: TimelineSpawn = {
	id: 'spawn',
	status: 'conditioning',
	created_at: '2026-11-30T18:00:00Z',
	conditioning_on: null,
	spawned_on: null,
	hatched_on: null,
	free_swimming_on: null,
	growing_out_on: null,
	fry_count: null,
	reminders: []
};

describe('timelineWindow', () => {
	it('shows two weeks either side of today, with a line each week', () => {
		expect(window.first).toBe('2026-11-18');
		expect(window.last).toBe('2026-12-16');
		expect(window.ticks.map((tick) => tick.label)).toEqual(['Nov 18', 'Nov 25', 'Dec 9', 'Dec 16']);
		expect(window.ticks.map((tick) => tick.at)).toEqual([
			0,
			expect.closeTo(24.138, 3),
			expect.closeTo(72.414, 3),
			expect.closeTo(96.552, 3)
		]);
		expect(window.now).toBeCloseTo(51.566, 3);
	});
});

describe('timelineRow', () => {
	it('runs conditioning from the day it began', () => {
		const row = timelineRow({ ...spawn, conditioning_on: '2026-11-28' }, window, clock);
		expect(row.segments).toEqual([
			expect.objectContaining({ stage: 'conditioning', step: 1, open: false, ended: false, detail: 'Since Sat, Nov 28' })
		]);
		expect(row.segments[0].left).toBeCloseTo(34.483, 3);
		expect(row.segments[0].width).toBeCloseTo(17.083, 3);
		expect(row.note).toBe('for 4 days');
		expect(row.idle).toBe('Spawn when she’s ready');
		expect(row.summary).toBe('Conditioning since Sat, Nov 28. Nothing due.');

		const started = timelineRow({ ...spawn, conditioning_on: clock.today }, window, clock);
		expect(started.segments[0].detail).toBe('Today');
		expect(started.note).toBe('from today');
	});

	it('runs conditioning from the day the pair was added when it has no day of its own', () => {
		const row = timelineRow(spawn, window, clock);
		expect(row.segments).toEqual([
			expect.objectContaining({ stage: 'conditioning', step: 1, open: false, ended: false, detail: 'Added Mon, Nov 30' })
		]);
		expect(row.segments[0].left).toBeCloseTo(41.379, 3);
		expect(row.segments[0].width).toBeCloseTo(10.187, 3);
		expect(row.note).toBe('added Mon');
		expect(row.next).toBeUndefined();
		expect(row.idle).toBe('Spawn when she’s ready');
		expect(row.summary).toBe('Conditioning, added Mon, Nov 30. Nothing due.');
	});

	it('ends each stage where the next began, and offers the next step once its check is due', () => {
		const row = timelineRow(
			{
				...spawn,
				status: 'hatched',
				spawned_on: '2026-11-27',
				hatched_on: '2026-11-29',
				reminders: [
					{ id: 'a', title: 'Check for hatching', due_at: '2026-11-29T09:00:00Z', done_at: '2026-11-29T10:00:00Z' },
					{
						id: 'b',
						title: 'Fry should be free-swimming — remove the male',
						due_at: '2026-12-02T09:00:00Z',
						done_at: null
					}
				]
			},
			window,
			clock
		);
		expect(row.segments.map(({ stage, ended, detail }) => ({ stage, ended, detail }))).toEqual([
			{ stage: 'spawned', ended: true, detail: 'Fri, Nov 27 – Sun, Nov 29' },
			{ stage: 'hatched', ended: false, detail: 'Since Sun, Nov 29' }
		]);
		expect(row.segments[0].left).toBeCloseTo(31.034, 3);
		expect(row.segments[0].width).toBeCloseTo(6.897, 3);
		expect(row.segments[1].width).toBeCloseTo(13.635, 3);
		expect(row.markers.map(({ state, detail }) => ({ state, detail }))).toEqual([
			{ state: 'done', detail: 'Done · Sun, Nov 29, 9:00 AM' },
			{ state: 'today', detail: 'Today, 9:00 AM' }
		]);
		expect(row.markers[1].at).toBeCloseTo(49.569, 3);
		expect(row.note).toBe('fry 3 days');
		expect(row.next).toEqual({ title: 'Remove the male', state: 'today', when: 'Today' });
		expect(row.advance).toEqual({ to: 'free_swimming', label: 'Mark free-swimming' });
		expect(row.summary).toBe(
			'Spawned Fri, Nov 27, hatched Sun, Nov 29. Next: Remove the male, due today.'
		);
	});

	it('draws the conditioning that came before spawning', () => {
		const row = timelineRow(
			{ ...spawn, status: 'spawned', conditioning_on: '2026-11-20', spawned_on: '2026-11-30' },
			window,
			clock
		);
		expect(row.segments.map(({ stage, step, ended, detail }) => ({ stage, step, ended, detail }))).toEqual([
			{ stage: 'conditioning', step: 1, ended: true, detail: 'Fri, Nov 20 – Mon, Nov 30' },
			{ stage: 'spawned', step: 2, ended: false, detail: 'Since Mon, Nov 30' }
		]);
		expect(row.note).toBe('eggs 2 days');
		expect(row.summary).toBe('Conditioning from Fri, Nov 20, spawned Mon, Nov 30. Nothing due.');
	});

	it('says how long a reminder is overdue, and offers no step its reminder doesn’t check for', () => {
		const row = timelineRow(
			{
				...spawn,
				status: 'free_swimming',
				spawned_on: '2026-11-23',
				hatched_on: '2026-11-25',
				free_swimming_on: '2026-11-29',
				reminders: [{ id: 'c', title: 'Start live/small foods', due_at: '2026-12-01T09:00:00Z', done_at: null }]
			},
			window,
			clock
		);
		expect(row.next).toEqual({ title: 'Start live/small foods', state: 'overdue', when: 'Overdue since yesterday' });
		expect(row.markers[0]).toMatchObject({ state: 'overdue', detail: 'Overdue since yesterday, 9:00 AM' });
		expect(row.advance).toBeUndefined();
		expect(row.summary).toBe(
			'Spawned Mon, Nov 23, hatched Wed, Nov 25, free-swimming since Sun, Nov 29. Next: Start live/small foods, overdue since yesterday.'
		);
	});

	it('runs a stage that began before the weeks shown off the left edge', () => {
		const row = timelineRow(
			{
				...spawn,
				status: 'growing_out',
				spawned_on: '2026-10-02',
				hatched_on: '2026-10-05',
				free_swimming_on: '2026-10-08',
				fry_count: 38,
				reminders: [{ id: 'd', title: 'Check fry for jarring males', due_at: '2026-12-13T09:00:00Z', done_at: null }]
			},
			window,
			clock
		);
		expect(row.segments).toEqual([
			expect.objectContaining({ stage: 'growing_out', step: 5, left: 0, open: true, detail: 'Fry hatched Mon, Oct 5' })
		]);
		expect(row.segments[0].width).toBeCloseTo(51.566, 3);
		expect(row.markers[0]).toMatchObject({ state: 'later', detail: 'Sun, Dec 13, 9:00 AM' });
		expect(row.markers[0].at).toBeCloseTo(87.5, 3);
		expect(row.note).toBe('38 fry · 8 wk');
		expect(row.next).toEqual({ title: 'Check for jarring males', state: 'later', when: 'Sun, Dec 13' });
		expect(row.summary).toBe(
			'Growing out. 38 fry hatched Mon, Oct 5. Next: Check for jarring males, due Sun, Dec 13.'
		);
	});

	it('runs growing out from the day it began', () => {
		const row = timelineRow(
			{
				...spawn,
				status: 'growing_out',
				spawned_on: '2026-10-02',
				hatched_on: '2026-10-05',
				free_swimming_on: '2026-10-08',
				growing_out_on: '2026-11-25',
				fry_count: 38,
				reminders: [{ id: 'd', title: 'Check fry for jarring males', due_at: '2027-01-20T09:00:00Z', done_at: null }]
			},
			window,
			clock
		);
		expect(row.segments.map(({ stage, open, ended, detail }) => ({ stage, open, ended, detail }))).toEqual([
			{ stage: 'free_swimming', open: true, ended: true, detail: 'Thu, Oct 8 – Wed, Nov 25' },
			{ stage: 'growing_out', open: false, ended: false, detail: 'Since Wed, Nov 25' }
		]);
		expect(row.segments[1].left).toBeCloseTo(24.138, 3);
		expect(row.note).toBe('38 fry · 8 wk');
		expect(row.summary).toBe(
			'Growing out since Wed, Nov 25. 38 fry hatched Mon, Oct 5. Next: Check for jarring males, due Wed, Jan 20, 2027.'
		);
	});

	it('leaves out reminders outside the weeks shown', () => {
		const row = timelineRow(
			{
				...spawn,
				status: 'growing_out',
				hatched_on: '2026-11-30',
				reminders: [{ id: 'e', title: 'Check fry for jarring males', due_at: '2027-01-25T09:00:00Z', done_at: null }]
			},
			window,
			clock
		);
		expect(row.markers).toEqual([]);
		expect(row.next?.when).toBe('Mon, Jan 25, 2027');
	});
});

describe('quick steps', () => {
	const spawned: TimelineSpawn = {
		...spawn,
		status: 'spawned',
		spawned_on: '2026-11-30',
		reminders: [{ id: 'r1', title: 'Check for hatching', due_at: '2026-12-02T09:00:00+00:00', done_at: null }]
	};

	it('moves a spawn on for today the way the server does', () => {
		expect(settledBy(spawned)).toEqual(['r1']);
		const moved = advanced(spawned, '2026-12-02', clock.now, 'UTC');
		expect(moved).toMatchObject({ status: 'hatched', hatched_on: '2026-12-02' });
		expect(moved.reminders).toEqual([
			{ id: 'r1', title: 'Check for hatching', due_at: '2026-12-02T09:00:00+00:00', done_at: clock.now },
			{
				id: 'new:Fry should be free-swimming — remove the male',
				title: 'Fry should be free-swimming — remove the male',
				due_at: '2026-12-05T09:00:00.000Z',
				done_at: null
			}
		]);

		const row = timelineRow(moved, window, clock);
		expect(row.segments.map(({ stage, ended }) => ({ stage, ended }))).toEqual([
			{ stage: 'spawned', ended: true },
			{ stage: 'hatched', ended: false }
		]);
		expect(row.segments[1].left).toBeCloseTo(48.276, 3);
		expect(row.segments[1].width).toBeCloseTo(3.29, 2);
		expect(row.markers.map(({ state }) => state)).toEqual(['done', 'later']);
		expect(row.markers[1].at).toBeCloseTo(59.914, 3);
		expect(row.note).toBe('hatched today');
		expect(row.advance).toBeUndefined();
	});

	it('steps back to exactly where it was', () => {
		const moved = advanced(spawned, '2026-12-02', clock.now, 'UTC');
		expect(steppedBack(moved, ['r1'])).toEqual(spawned);
	});

	it('records the day growing out began, and clears it on undo', () => {
		const swimming: TimelineSpawn = {
			...spawn,
			status: 'free_swimming',
			spawned_on: '2026-11-23',
			hatched_on: '2026-11-25',
			free_swimming_on: '2026-11-29',
			reminders: [{ id: 'c', title: 'Start live/small foods', due_at: '2026-12-01T09:00:00Z', done_at: null }]
		};
		const moved = advanced(swimming, '2026-12-02', clock.now, 'UTC');
		expect(moved).toMatchObject({ status: 'growing_out', growing_out_on: '2026-12-02' });
		expect(timelineRow(moved, window, clock).segments.at(-1)).toMatchObject({ stage: 'growing_out', detail: 'Today' });
		expect(steppedBack(moved, ['c'])).toEqual(swimming);
	});

	it('keys a reminder the same before and after the database formats its time', () => {
		expect(reminderKey({ title: 'Check for hatching', due_at: '2026-12-05T09:00:00+00:00' })).toBe(
			reminderKey({ title: 'Check for hatching', due_at: '2026-12-05T09:00:00.000Z' })
		);
	});
});
