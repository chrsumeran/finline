import { addDays, ageFrom, dayKey, daysBetween, formatTime, inSentence, monthDay, relativeDay } from './format.js';
import type { ReminderTiming } from './reminders.js';
import type { PairPhotos } from './spawns.js';

export type { PairPhotos };

/** A spawn in progress, as Home lists it. */
export type HomeSpawn = {
	id: string;
	status: string;
	/** "Sapphire × Coral". */
	name: string;
	/** "Eggs laid Mon, Nov 30", "Fry 7 days old". */
	progress?: string;
	photos: PairPhotos;
};

/** An open reminder on Home's Today card. */
export type HomeReminder = ReminderTiming & {
	id: string;
	title: string;
	spawn?: Omit<HomeSpawn, 'status'>;
};

/**
 * Where a spawn in progress is, in a few words: "Conditioning for 5 days", "Eggs laid Mon, Nov 30",
 * "Fry 7 days old", "38 fry, 8 weeks old".
 */
export function spawnProgress(
	spawn: {
		status: string;
		created_at: string;
		conditioning_on: string | null;
		spawned_on: string | null;
		hatched_on: string | null;
		fry_count: number | null;
	},
	today: string,
	timeZone: string
): string | undefined {
	if (spawn.status === 'conditioning') {
		// A pair that began conditioning before it kept a day only has the day it was planned.
		if (!spawn.conditioning_on) return `Planned ${inSentence(relativeDay(dayKey(spawn.created_at, timeZone), today))}`;
		const days = daysBetween(spawn.conditioning_on, today);
		if (days <= 0) return 'Conditioning from today';
		return `Conditioning for ${days === 1 ? '1 day' : days < 14 ? `${days} days` : `${Math.floor(days / 7)} weeks`}`;
	}
	if (spawn.status === 'spawned') {
		return spawn.spawned_on ? `Eggs laid ${inSentence(relativeDay(spawn.spawned_on, today))}` : undefined;
	}
	if (!spawn.hatched_on) return undefined;
	const age = daysBetween(spawn.hatched_on, today) > 0 ? ageFrom(spawn.hatched_on, today) : undefined;
	if (spawn.status === 'growing_out' && spawn.fry_count !== null) {
		return `${spawn.fry_count} fry, ${age ?? 'hatched today'}`;
	}
	return age ? `Fry ${age}` : 'Hatched today';
}

/** When a care entry was logged, in a short column: "8:24 PM" today, else "Yesterday" or "Mon, Nov 30". */
export function loggedWhen(loggedAt: string, today: string, timeZone: string): string {
	const day = dayKey(loggedAt, timeZone);
	return day === today ? formatTime(loggedAt, timeZone) : relativeDay(day, today);
}

/** How many days Home's water-change strip covers, ending today. */
export const WATER_DAYS = 14;
/** How many of the latest water changes their usual gap is worked out from. */
const RHYTHM_CHANGES = 6;

export type WaterSummary = {
	/** The last change: "Today" and "8:24 PM". */
	last?: { day: string; time: string };
	/** "Every 3 to 4 days lately · next around Sat, Dec 5", once there are two changes to compare. */
	rhythm?: string;
	/** The last `WATER_DAYS` days, oldest first, with the last change on each day that had one. */
	days: { day: string; change?: { label: string; note: string | null } }[];
	/** What the strip shows, for screen readers. */
	summary: string;
};

/** Home's Water changes card, from water changes newest first. */
export function waterSummary(
	changes: { logged_at: string; note: string | null }[],
	today: string,
	timeZone: string
): WaterSummary {
	// Newest first, so the first change seen on a day is that day's last.
	const byDay = new Map<string, { logged_at: string; note: string | null }>();
	for (const change of changes) {
		const day = dayKey(change.logged_at, timeZone);
		if (!byDay.has(day)) byDay.set(day, change);
	}

	const days = Array.from({ length: WATER_DAYS }, (_, index) => {
		const day = addDays(today, index - (WATER_DAYS - 1));
		const change = byDay.get(day);
		const label = day === today && change ? `Today, ${formatTime(change.logged_at, timeZone)}` : relativeDay(day, today);
		return { day, change: change && { label, note: change.note } };
	});

	const latest = changes.at(0);
	const last = latest && {
		day: relativeDay(dayKey(latest.logged_at, timeZone), today),
		time: formatTime(latest.logged_at, timeZone)
	};

	// The gaps between the latest few days with a change: the shortest to the longest, and the
	// middle one to guess the next.
	const recent = [...byDay.keys()].slice(0, RHYTHM_CHANGES);
	const gaps = recent.slice(1).map((day, index) => daysBetween(day, recent[index]));
	let rhythm: string | undefined;
	if (gaps.length > 0) {
		const sorted = [...gaps].sort((a, b) => a - b);
		const [shortest, longest] = [sorted[0], sorted[sorted.length - 1]];
		const every =
			shortest === longest
				? shortest === 1
					? 'Every day'
					: `Every ${shortest} days`
				: `Every ${shortest} to ${longest} days`;
		const next = addDays(recent[0], sorted[Math.floor(sorted.length / 2)]);
		rhythm = `${every} lately · ${next < today ? 'a change is due' : `next around ${inSentence(relativeDay(next, today))}`}`;
	}

	const changed = days
		.filter((entry) => entry.change)
		.map(({ day }) => (day === today ? 'today' : day === addDays(today, -1) ? 'yesterday' : monthDay(day)));
	const summary =
		changed.length === 0
			? `No water changes in the last ${WATER_DAYS} days.`
			: `Water changed on ${new Intl.ListFormat('en-US').format(changed)}, in the last ${WATER_DAYS} days.`;

	return { last, rhythm, days, summary };
}
