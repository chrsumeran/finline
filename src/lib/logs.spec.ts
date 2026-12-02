import { describe, expect, it } from 'vitest';
import { addPhrase, careActivity, historyDays, historyPage, historySize, kindCount } from './logs.js';

const today = '2026-12-02';

describe('addPhrase', () => {
	it('starts the note, then carries on as a list', () => {
		expect(addPhrase('', '30% change')).toBe('30% change');
		expect(addPhrase('30% change', 'Gravel vac')).toBe('30% change, gravel vac');
		expect(addPhrase('30% change, ', 'Gravel vac')).toBe('30% change, gravel vac');
	});

	it('starts a new sentence after a finished one', () => {
		expect(addPhrase('Torn tail after flaring.', 'Looks good')).toBe('Torn tail after flaring. Looks good');
	});
});

describe('historySize', () => {
	it('shows whole pages, within limits', () => {
		expect(historySize(null)).toBe(30);
		expect(historySize('nonsense')).toBe(30);
		expect(historySize('10')).toBe(30);
		expect(historySize('60')).toBe(60);
		expect(historySize('61')).toBe(90);
		expect(historySize('100000')).toBe(600);
	});
});

describe('historyPage', () => {
	const rows = ['2026-12-02T20:00:00Z', '2026-12-01T19:00:00Z', '2026-11-29T18:30:00Z', '2026-11-29T08:45:00Z'].map(
		(logged_at, index) => ({ id: index, logged_at })
	);

	it('shows everything when it fits', () => {
		expect(historyPage(rows, 4, 'UTC')).toEqual({ logs: rows, more: false });
	});

	it('leaves a day the page would split for the next page', () => {
		expect(historyPage(rows, 3, 'UTC')).toEqual({ logs: rows.slice(0, 2), more: true });
		expect(historyPage(rows, 2, 'UTC')).toEqual({ logs: rows.slice(0, 2), more: true });
	});

	it('splits a day when it is the only one on the page', () => {
		expect(historyPage(rows.slice(2), 1, 'UTC')).toEqual({ logs: rows.slice(2, 3), more: true });
	});
});

describe('historyDays', () => {
	it('groups entries by day, dating Today and Yesterday', () => {
		const logs = ['2026-12-02T22:14:00Z', '2026-12-02T20:24:00Z', '2026-12-01T19:10:00Z', '2026-11-29T18:30:00Z'].map(
			(logged_at) => ({ logged_at })
		);
		expect(historyDays(logs, today, 'UTC').map(({ title, date, logs }) => ({ title, date, count: logs.length }))).toEqual([
			{ title: 'Today', date: 'Wed, Dec 2', count: 2 },
			{ title: 'Yesterday', date: 'Tue, Dec 1', count: 1 },
			{ title: 'Sun, Nov 29', date: undefined, count: 1 }
		]);
	});

	it('uses the time zone for the day', () => {
		const days = historyDays([{ logged_at: '2026-12-02T03:00:00Z' }], today, 'America/New_York');
		expect(days[0].title).toBe('Yesterday');
	});
});

describe('careActivity', () => {
	const logs = [
		{ kind: 'water_change', note: '30% on all tanks.', logged_at: '2026-11-22T18:30:00Z', fish: null },
		{ kind: 'health', note: 'Fins slightly clamped.', logged_at: '2026-11-19T20:00:00Z', fish: { name: 'Onyx' } },
		{ kind: 'feeding', note: 'Bloodworms.', logged_at: '2026-12-02T08:00:00Z', fish: null },
		{ kind: 'feeding', note: null, logged_at: '2026-12-02T20:00:00Z', fish: { name: 'Luna' } },
		{ kind: 'water_change', note: null, logged_at: '2026-12-02T20:24:00Z', fish: null }
	];
	const activity = careActivity(logs, today, 'UTC');

	it('covers fourteen days up to today', () => {
		expect(activity.days).toHaveLength(14);
		expect(activity.days[0]).toEqual({ day: '2026-11-19', initial: 'T', today: false });
		expect(activity.days[13]).toEqual({ day: '2026-12-02', initial: 'W', today: true });
	});

	it('counts each kind and says what was logged each day', () => {
		const [water, feeding, health, note] = activity.rows;
		expect(activity.rows.map((row) => row.count)).toEqual([2, 2, 1, 0]);
		expect(water.cells[3]).toEqual({ day: '2026-11-22', title: 'Water change · Sun, Nov 22', lines: ['30% on all tanks.'] });
		expect(water.cells[13]).toEqual({ day: today, title: 'Water change · Today', lines: [] });
		expect(feeding.cells[13]).toEqual({ day: today, title: '2 feedings · Today', lines: ['Bloodworms.', 'Luna'] });
		expect(health.cells[0].lines).toEqual(['Onyx: Fins slightly clamped.']);
		expect(note.cells.every((cell) => cell.title === undefined)).toBe(true);
	});

	it('reads the grid out in a few sentences', () => {
		expect(activity.summary).toBe(
			'Water changes on Nov 22 and today. Feedings today. Health checks on Nov 19. No notes. The history below lists every entry.'
		);
		expect(careActivity([], today, 'UTC').summary).toBe('Nothing logged in the last 14 days.');
	});

	it('keeps a busy day short', () => {
		const busy = Array.from({ length: 5 }, (_, index) => ({
			kind: 'feeding',
			note: `Feeding ${index + 1}`,
			logged_at: `2026-12-01T0${index}:00:00Z`,
			fish: null
		}));
		expect(careActivity(busy, today, 'UTC').rows[1].cells[12].lines).toEqual(['Feeding 1', 'Feeding 2', 'and 3 more']);
	});
});

describe('kindCount', () => {
	it('counts in words', () => {
		expect(kindCount('health', 1)).toBe('1 health check');
		expect(kindCount('health', 3)).toBe('3 health checks');
	});
});
