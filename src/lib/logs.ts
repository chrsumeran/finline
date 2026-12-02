import { CARE_KINDS, careKindLabel, type CareKind } from './care.js';
import { addDays, dayKey, monthDay, relativeDay, weekdayDate } from './format.js';

/** How each kind of entry is counted and filtered, and the notes people write most often. */
export const KINDS: Record<
	CareKind,
	{ one: string; many: string; filter: string; placeholder: string; phrases: readonly string[] }
> = {
	water_change: {
		one: 'water change',
		many: 'water changes',
		filter: 'Water',
		placeholder: 'e.g. 30% change, gravel vac',
		phrases: ['30% change', '50% change', 'Gravel vac', 'Aged water']
	},
	feeding: {
		one: 'feeding',
		many: 'feedings',
		filter: 'Feeding',
		placeholder: 'e.g. Bloodworms for the adults',
		phrases: ['Bloodworms', 'Microworms', 'Daphnia', 'Pellets']
	},
	health: {
		one: 'health check',
		many: 'health checks',
		filter: 'Health',
		placeholder: 'e.g. Fins clamped since this morning',
		phrases: ['Looks good', 'Fins clamped', 'Torn fin', 'Not eating']
	},
	note: {
		one: 'note',
		many: 'notes',
		filter: 'Notes',
		placeholder: 'e.g. Moved to the spawning tank',
		phrases: ['Moved tanks', 'Jarred', 'New heater']
	}
};

export function isCareKind(kind: string): kind is CareKind {
	return CARE_KINDS.some((option) => option.value === kind);
}

/** "1 water change", "4 water changes". */
export function kindCount(kind: CareKind, count: number): string {
	return `${count} ${count === 1 ? KINDS[kind].one : KINDS[kind].many}`;
}

/** "1 entry", "3 entries". */
export function entryCount(count: number): string {
	return count === 1 ? '1 entry' : `${count} entries`;
}

/** Adds a common phrase to a note: "30% change", then "30% change, gravel vac". */
export function addPhrase(note: string, phrase: string): string {
	const text = note.trimEnd();
	if (!text) return phrase;
	// A finished sentence gets a new one; anything else carries on as a list.
	if (/[.!?]$/.test(text)) return `${text} ${phrase}`;
	const carryOn = `${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`;
	return /[,;:]$/.test(text) ? `${text} ${carryOn}` : `${text}, ${carryOn}`;
}

/** Entries in pages of this many, oldest day kept whole. */
export const HISTORY_PAGE = 30;
const HISTORY_MOST = 600;

/** How many entries the history shows, from `?show=`: a whole number of pages. */
export function historySize(value: string | null): number {
	const asked = Number(value);
	if (!Number.isFinite(asked) || asked <= HISTORY_PAGE) return HISTORY_PAGE;
	return Math.min(Math.ceil(asked / HISTORY_PAGE) * HISTORY_PAGE, HISTORY_MOST);
}

/**
 * The newest `size` entries of a list fetched with one more than that, newest first. A day the
 * page would cut in two is left for the next page, unless it's the only day on this one.
 */
export function historyPage<T extends { logged_at: string }>(
	rows: T[],
	size: number,
	timeZone: string
): { logs: T[]; more: boolean } {
	if (rows.length <= size) return { logs: rows, more: false };
	const cut = dayKey(rows[size].logged_at, timeZone);
	const page = rows.slice(0, size);
	const whole = page.filter((log) => dayKey(log.logged_at, timeZone) !== cut);
	return { logs: whole.length > 0 ? whole : page, more: true };
}

export type HistoryDay<T> = {
	day: string;
	/** "Today", "Yesterday", "Sun, Nov 29". */
	title: string;
	/** The date beside Today and Yesterday: "Wed, Dec 2". */
	date?: string;
	logs: T[];
};

/** Entries grouped by the day they were logged, in the order given. */
export function historyDays<T extends { logged_at: string }>(
	logs: T[],
	today: string,
	timeZone: string
): HistoryDay<T>[] {
	const days: HistoryDay<T>[] = [];
	for (const log of logs) {
		const day = dayKey(log.logged_at, timeZone);
		const last = days.at(-1);
		if (last?.day === day) {
			last.logs.push(log);
			continue;
		}
		const title = relativeDay(day, today);
		days.push({ day, title, date: title === 'Today' || title === 'Yesterday' ? weekdayDate(day, today) : undefined, logs: [log] });
	}
	return days;
}

export const ACTIVITY_DAYS = 14;

export type ActivityLog = { kind: string; note: string | null; logged_at: string; fish: { name: string } | null };

export type ActivityCell = {
	day: string;
	/** What was logged that day, for the tooltip: "Water change · Sun, Nov 22". None when nothing was. */
	title?: string;
	/** A line for each entry: "Onyx: Fins slightly clamped.", up to three, then "and 2 more". */
	lines: string[];
};

export type Activity = {
	/** The fourteen days, oldest first, with the weekday's initial for the axis. */
	days: { day: string; initial: string; today: boolean }[];
	rows: { kind: CareKind; label: string; count: number; cells: ActivityCell[] }[];
	/** The grid in words, for screen readers. */
	summary: string;
};

const LINES = 3;
const LINE_LENGTH = 90;

function entryLine(log: ActivityLog): string | undefined {
	const note = log.note?.trim().split('\n')[0].trim();
	const short = note && note.length > LINE_LENGTH ? `${note.slice(0, LINE_LENGTH - 1).trimEnd()}…` : note;
	if (log.fish && short) return `${log.fish.name}: ${short}`;
	return log.fish?.name ?? (short || undefined);
}

/** "on Nov 22, Nov 25 and today", or just "today". */
function onDays(days: string[], today: string): string {
	const named = days.map((day) => (day === today ? 'today' : monthDay(day)));
	const last = named.pop();
	if (named.length > 0) return `on ${named.join(', ')} and ${last}`;
	return last === 'today' ? 'today' : `on ${last}`;
}

/** What was logged on each of the last fourteen days, a row for each kind. */
export function careActivity(logs: ActivityLog[], today: string, timeZone: string): Activity {
	const first = addDays(today, -(ACTIVITY_DAYS - 1));
	const days = Array.from({ length: ACTIVITY_DAYS }, (_, index) => {
		const day = addDays(first, index);
		const initial = new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' }).format(
			new Date(`${day}T00:00:00Z`)
		);
		return { day, initial, today: day === today };
	});

	const byDay = new Map<string, ActivityLog[]>();
	for (const log of [...logs].sort((a, b) => a.logged_at.localeCompare(b.logged_at))) {
		if (!isCareKind(log.kind)) continue;
		const key = `${log.kind}|${dayKey(log.logged_at, timeZone)}`;
		byDay.set(key, [...(byDay.get(key) ?? []), log]);
	}

	const rows = CARE_KINDS.map(({ value: kind }) => {
		let count = 0;
		const cells = days.map(({ day }): ActivityCell => {
			const entries = byDay.get(`${kind}|${day}`) ?? [];
			if (entries.length === 0) return { day, lines: [] };
			count += entries.length;
			const lines = entries.map(entryLine).filter((line) => line !== undefined);
			const rest = lines.length - LINES;
			const when = day === today ? 'Today' : weekdayDate(day, today);
			return {
				day,
				title: `${entries.length === 1 ? careKindLabel(kind) : kindCount(kind, entries.length)} · ${when}`,
				lines: rest > 0 ? [...lines.slice(0, LINES - 1), `and ${rest + 1} more`] : lines
			};
		});
		return { kind, label: careKindLabel(kind), count, cells };
	});

	const sentences = rows.map((row) => {
		const many = KINDS[row.kind].many;
		const logged = row.cells.filter((cell) => cell.title).map((cell) => cell.day);
		if (logged.length === 0) return `No ${many}.`;
		return `${many.charAt(0).toUpperCase()}${many.slice(1)} ${onDays(logged, today)}.`;
	});
	const summary = rows.every((row) => row.count === 0)
		? 'Nothing logged in the last 14 days.'
		: `${sentences.join(' ')} The history below lists every entry.`;

	return { days, rows, summary };
}
