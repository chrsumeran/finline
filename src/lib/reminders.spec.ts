import { describe, expect, it } from 'vitest';
import { reminderTiming, shortReminderTitle, stageReminders, stageReminderTitles } from './reminders.js';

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

	it('says when a reminder is due, by the calendar day in the time zone', () => {
		expect(reminderTiming('2026-12-02T09:00:00Z', today, 'UTC')).toEqual({ due: true, overdue: false, when: '9:00 AM' });
		expect(reminderTiming('2026-12-01T09:00:00Z', today, 'UTC')).toEqual({
			due: true,
			overdue: true,
			when: 'Yesterday, 9:00 AM'
		});
		expect(reminderTiming('2026-11-30T09:00:00Z', today, 'UTC').when).toBe('Mon, Nov 30, 9:00 AM');
		expect(reminderTiming('2026-12-03T09:00:00Z', today, 'UTC')).toEqual({
			due: false,
			overdue: false,
			when: 'Tomorrow',
			detail: '9:00 AM'
		});
		expect(reminderTiming('2026-12-13T09:00:00Z', today, 'UTC')).toEqual({
			due: false,
			overdue: false,
			when: 'Sun, Dec 13',
			detail: 'in 11 days'
		});
		// 23:30 UTC is already tomorrow in Copenhagen.
		expect(reminderTiming('2026-12-02T23:30:00Z', today, 'UTC').due).toBe(true);
		expect(reminderTiming('2026-12-02T23:30:00Z', today, 'Europe/Copenhagen').due).toBe(false);
	});

	it('shortens the default titles for narrow columns', () => {
		expect(shortReminderTitle('Fry should be free-swimming — remove the male')).toBe('Remove the male');
		expect(shortReminderTitle('Check fry for jarring males')).toBe('Check for jarring males');
		expect(shortReminderTitle('Something else')).toBe('Something else');
	});
});
