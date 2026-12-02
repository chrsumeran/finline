import { addDays, atLocalHour, dayKey, relativeDay } from './format.js';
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

/** Splits open reminders into the ones due by the end of today and the ones still to come. */
export function groupReminders<T extends { due_at: string }>(
	reminders: T[],
	today: string,
	timeZone: string
): { due: T[]; upcoming: T[] } {
	const due: T[] = [];
	const upcoming: T[] = [];
	for (const reminder of reminders) (dayKey(reminder.due_at, timeZone) <= today ? due : upcoming).push(reminder);
	return { due, upcoming };
}

/** "Due today", "Due yesterday", "Due Fri, Dec 4". */
export function dueLabel(dueAt: string, today: string, timeZone: string): string {
	const day = relativeDay(dayKey(dueAt, timeZone), today);
	return `Due ${['Today', 'Yesterday', 'Tomorrow'].includes(day) ? day.toLowerCase() : day}`;
}
