import { addDays, atLocalHour, dayKey, daysBetween, formatTime, relativeDay } from './format.js';
import { REMINDER_HOUR, SPAWN_REMINDERS } from './spawnDefaults.js';

/** The titles of the reminders a stage creates, to find them again on undo or when moving on. */
export function stageReminderTitles(stage: string): string[] {
	return SPAWN_REMINDERS.filter((reminder) => reminder.stage === stage).map((reminder) => reminder.title);
}

/** The reminder rows for a spawn reaching a stage on a day, due at the reminder hour local time. */
export function stageReminders(
	spawnId: string,
	stage: string,
	day: string,
	timeZone: string
): { spawn_id: string; title: string; due_at: string }[] {
	return SPAWN_REMINDERS.filter((reminder) => reminder.stage === stage).map((reminder) => ({
		spawn_id: spawnId,
		title: reminder.title,
		due_at: atLocalHour(addDays(day, reminder.days), REMINDER_HOUR, timeZone).toISOString()
	}));
}

/** When an open reminder is due, as Home shows it. */
export type ReminderTiming = {
	/** Due by the end of today, so it's listed under Today rather than Coming up. */
	due: boolean;
	/** Due on an earlier day. */
	overdue: boolean;
	/** "9:00 AM" today, "Yesterday, 9:00 AM" when overdue, "Tomorrow" or "Sun, Dec 13" later. */
	when: string;
	/** Under a later reminder's day: "in 11 days", or the time when it's tomorrow. */
	detail?: string;
};

export function reminderTiming(dueAt: string, today: string, timeZone: string): ReminderTiming {
	const day = dayKey(dueAt, timeZone);
	const time = formatTime(dueAt, timeZone);
	if (day === today) return { due: true, overdue: false, when: time };
	if (day < today) return { due: true, overdue: true, when: `${relativeDay(day, today)}, ${time}` };
	const days = daysBetween(today, day);
	return { due: false, overdue: false, when: relativeDay(day, today), detail: days === 1 ? time : `in ${days} days` };
}

/** A reminder's title where there's little room: "Remove the male". */
export function shortReminderTitle(title: string): string {
	return SPAWN_REMINDERS.find((reminder) => reminder.title === title)?.short ?? title;
}
