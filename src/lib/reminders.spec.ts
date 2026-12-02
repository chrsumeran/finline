import { describe, expect, it } from 'vitest';
import { dueLabel, groupReminders, stageReminders, stageReminderTitles } from './reminders.js';

describe('stage reminders', () => {
	it('creates the default reminders for a stage, due at 9:00 local time', () => {
		expect(stageReminders('s1', 'spawned', '2026-12-01', 'Europe/Copenhagen')).toEqual([
			{ spawn_id: 's1', title: 'Check for hatching', due_at: '2026-12-03T08:00:00.000Z' }
		]);
		expect(stageReminders('s1', 'hatched', '2026-12-03', 'UTC')).toEqual([
			{ spawn_id: 's1', title: 'Fry should be free-swimming — remove the male', due_at: '2026-12-06T09:00:00.000Z' }
		]);
		expect(stageReminders('s1', 'growing_out', '2026-12-02', 'UTC')[0].due_at).toBe('2027-01-27T09:00:00.000Z');
	});

	it('creates none for stages without defaults', () => {
		expect(stageReminders('s1', 'conditioning', '2026-12-01', 'UTC')).toEqual([]);
		expect(stageReminderTitles('done')).toEqual([]);
		expect(stageReminderTitles('free_swimming')).toEqual(['Start live/small foods']);
	});
});

describe('Home reminders', () => {
	const today = '2026-12-02';

	it('groups by the calendar day in the time zone', () => {
		const reminders = [
			{ id: 'overdue', due_at: '2026-11-30T09:00:00Z' },
			{ id: 'late today', due_at: '2026-12-02T23:30:00Z' },
			{ id: 'tomorrow', due_at: '2026-12-03T09:00:00Z' }
		];
		const utc = groupReminders(reminders, today, 'UTC');
		expect(utc.due.map((r) => r.id)).toEqual(['overdue', 'late today']);
		expect(utc.upcoming.map((r) => r.id)).toEqual(['tomorrow']);
		// 23:30 UTC is already tomorrow in Copenhagen.
		expect(groupReminders(reminders, today, 'Europe/Copenhagen').due.map((r) => r.id)).toEqual(['overdue']);
	});

	it('says when a reminder is due', () => {
		expect(dueLabel('2026-12-02T09:00:00Z', today, 'UTC')).toBe('Due today');
		expect(dueLabel('2026-12-01T09:00:00Z', today, 'UTC')).toBe('Due yesterday');
		expect(dueLabel('2026-12-04T09:00:00Z', today, 'UTC')).toBe('Due Fri, Dec 4');
	});
});
