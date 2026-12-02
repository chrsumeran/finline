import type { SpawnStatus } from './spawns.js';

/**
 * The reminders a spawn gets when it reaches a stage. Change the titles and timings here: each
 * one is due `days` after the day the stage was recorded, at `REMINDER_HOUR` local time. `short`
 * is the title where there's little room, such as a spawn's row on Home.
 */
export const SPAWN_REMINDERS = [
	{ stage: 'spawned', title: 'Check for hatching', short: 'Check for hatching', days: 2 },
	{ stage: 'hatched', title: 'Fry should be free-swimming — remove the male', short: 'Remove the male', days: 3 },
	{ stage: 'free_swimming', title: 'Start live/small foods', short: 'Start live/small foods', days: 2 },
	{ stage: 'growing_out', title: 'Check fry for jarring males', short: 'Check for jarring males', days: 8 * 7 }
] as const satisfies readonly { stage: SpawnStatus; title: string; short: string; days: number }[];

/** Reminders come due at 9:00 in the morning, in the breeder's time zone. */
export const REMINDER_HOUR = 9;
