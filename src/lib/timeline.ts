import {
	addDays,
	dayFraction,
	dayKey,
	daysBetween,
	formatTime,
	inSentence,
	monthDay,
	recentDay,
	relativeDay,
	shortAge
} from './format.js';
import { shortReminderTitle, stageReminders, stageReminderTitles } from './reminders.js';
import { IN_PROGRESS, nextStage, previousStage, STAGES, stageIndex, stageLabel } from './spawns.js';

/**
 * The Spawns page's timeline: two weeks back and two weeks ahead, today in the middle, with a
 * bar for each stage a spawn in progress went through and a dot for each of its reminders.
 */
export const TIMELINE_DAYS_BEFORE = 14;
export const TIMELINE_DAYS = 2 * TIMELINE_DAYS_BEFORE + 1;

/** The stages a reminder checks for, such as Check for hatching. A row offers the step once its check is due. */
const CHECKED_STAGES: readonly string[] = ['hatched', 'free_swimming'];

export type TimelineReminder = { id: string; title: string; due_at: string; done_at: string | null };

/** A spawn in progress, with what the timeline is drawn from. */
export type TimelineSpawn = {
	id: string;
	status: string;
	created_at: string;
	conditioning_on: string | null;
	spawned_on: string | null;
	hatched_on: string | null;
	free_swimming_on: string | null;
	growing_out_on: string | null;
	fry_count: number | null;
	/** Its open reminders, and the done ones that fall in the weeks shown. */
	reminders: TimelineReminder[];
};

/** Today and now on the breeder's clock. */
export type TimelineClock = { today: string; now: string; timeZone: string };

export type TimelineWindow = {
	first: string;
	last: string;
	/** A line each week, as a percentage across. Today's is left out: the now line marks it. */
	ticks: { day: string; label: string; at: number }[];
	/** Where now is, as a percentage across. */
	now: number;
};

export type TimelineSegment = {
	stage: string;
	/** 1 to 5, for the stage's color. */
	step: number;
	left: number;
	width: number;
	/** Began before the first day shown, so its left end runs off the edge. */
	open: boolean;
	/** Ended when the next stage began. It's drawn a little short so the two don't touch. */
	ended: boolean;
	label: string;
	/** "Fri, Nov 27 – Sun, Nov 29", "Since Sun, Nov 29". */
	detail: string;
};

export type MarkerState = 'done' | 'overdue' | 'today' | 'later';

export type TimelineMarker = {
	/** The reminder's title and due time, which stay the same when it's saved for real. */
	key: string;
	at: number;
	state: MarkerState;
	title: string;
	/** "Today, 9:00 AM", "Overdue since yesterday, 9:00 AM". */
	detail: string;
};

export type TimelineRow = {
	id: string;
	status: string;
	/** Under the stage: "eggs 2 days", "38 fry · 8 wk". */
	note: string;
	segments: TimelineSegment[];
	markers: TimelineMarker[];
	/** The first open reminder, by its short title. */
	next?: { title: string; state: Exclude<MarkerState, 'done'>; when: string };
	/** What to do with nothing due: "Spawn when she’s ready". */
	idle?: string;
	/** The step the next reminder is about, once it's due: "Mark hatched". */
	advance?: { to: string; label: string };
	/** The row in words, since the bars and dots are hidden from screen readers. */
	summary: string;
};

export function timelineWindow(clock: TimelineClock): TimelineWindow {
	const first = addDays(clock.today, -TIMELINE_DAYS_BEFORE);
	const ticks: TimelineWindow['ticks'] = [];
	for (let offset = 0; offset < TIMELINE_DAYS; offset += 7) {
		if (offset === TIMELINE_DAYS_BEFORE) continue;
		const day = addDays(first, offset);
		ticks.push({ day, label: monthDay(day), at: (offset / TIMELINE_DAYS) * 100 });
	}
	const now = across(first, clock.today, dayFraction(clock.now, clock.timeZone));
	return { first, last: addDays(first, TIMELINE_DAYS - 1), ticks, now };
}

/** How far across the weeks shown a day, and a time on it, is: below 0 before them, above 100 after. */
function across(first: string, day: string, fraction = 0): number {
	return ((daysBetween(first, day) + fraction) / TIMELINE_DAYS) * 100;
}

function momentAcross(first: string, value: string, timeZone: string): number {
	return across(first, dayKey(value, timeZone), dayFraction(value, timeZone));
}

/** A reminder's key: its title and due time, the same before and after it's saved. */
export function reminderKey(reminder: Pick<TimelineReminder, 'title' | 'due_at'>): string {
	return `${reminder.title}|${Date.parse(reminder.due_at)}`;
}

function step(stage: string): number {
	return (IN_PROGRESS as readonly string[]).indexOf(stage) + 1;
}

/** "1 day", "6 days", then "3 wk", "2 mo". */
function span(from: string, today: string): string {
	const days = daysBetween(from, today);
	if (days === 1) return '1 day';
	return days < 14 ? `${days} days` : (shortAge(from, today) ?? `${days} days`);
}

export function timelineRow(spawn: TimelineSpawn, window: TimelineWindow, clock: TimelineClock): TimelineRow {
	const { today, timeZone } = clock;
	const day = (value: string) => inSentence(relativeDay(value, today));
	const added = dayKey(spawn.created_at, timeZone);

	// Each stage runs from the day it was recorded to the next one's, and the last to now.
	// Spawns that began conditioning or growing out before those stages kept a day have none for
	// them: then conditioning runs from the day the pair was added, and growing out carries on
	// from the last day recorded.
	const starts: { stage: string; day: string }[] = [];
	if (spawn.conditioning_on) starts.push({ stage: 'conditioning', day: spawn.conditioning_on });
	else if (spawn.status === 'conditioning') starts.push({ stage: 'conditioning', day: added });
	if (spawn.spawned_on) starts.push({ stage: 'spawned', day: spawn.spawned_on });
	if (spawn.hatched_on) starts.push({ stage: 'hatched', day: spawn.hatched_on });
	if (spawn.free_swimming_on) starts.push({ stage: 'free_swimming', day: spawn.free_swimming_on });
	if (spawn.growing_out_on) starts.push({ stage: 'growing_out', day: spawn.growing_out_on });
	const last = starts.at(-1);
	if (last) last.stage = spawn.status;

	const segments = starts.flatMap((start, index): TimelineSegment[] => {
		const following = starts[index + 1];
		const from = across(window.first, start.day);
		const to = following ? across(window.first, following.day) : window.now;
		const left = Math.max(0, from);
		const right = Math.min(100, to);
		if (right <= left) return [];

		let detail: string;
		if (following) detail = `${relativeDay(start.day, today)} – ${relativeDay(following.day, today)}`;
		else if (start.stage === 'conditioning' && !spawn.conditioning_on) detail = `Added ${day(start.day)}`;
		else if (start.stage === 'growing_out' && !spawn.growing_out_on && spawn.hatched_on) {
			detail = `Fry hatched ${day(spawn.hatched_on)}`;
		} else detail = start.day === today ? 'Today' : `Since ${day(start.day)}`;

		return [
			{
				stage: start.stage,
				step: step(start.stage),
				left,
				width: right - left,
				open: from < 0,
				ended: Boolean(following),
				label: stageLabel(start.stage),
				detail
			}
		];
	});

	const markers = spawn.reminders.flatMap((reminder): TimelineMarker[] => {
		const at = momentAcross(window.first, reminder.due_at, timeZone);
		if (at < 0 || at > 100) return [];
		const due = dayKey(reminder.due_at, timeZone);
		const time = formatTime(reminder.due_at, timeZone);
		const when = `${relativeDay(due, today)}, ${time}`;
		const state: MarkerState = reminder.done_at ? 'done' : due < today ? 'overdue' : due === today ? 'today' : 'later';
		const detail =
			state === 'done' ? `Done · ${when}` : state === 'overdue' ? `Overdue since ${day(due)}, ${time}` : when;
		return [{ key: reminderKey(reminder), at, state, title: reminder.title, detail }];
	});

	const open = spawn.reminders
		.filter((reminder) => !reminder.done_at)
		.sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
	let next: TimelineRow['next'];
	if (open[0]) {
		const due = dayKey(open[0].due_at, timeZone);
		const state = due < today ? 'overdue' : due === today ? 'today' : 'later';
		const when =
			state === 'overdue' ? `Overdue since ${recentDay(due, today)}` : state === 'today' ? 'Today' : relativeDay(due, today);
		next = { title: shortReminderTitle(open[0].title), state, when };
	}

	// Once the reminder that checks for the next stage is due, the row offers that step, for today.
	const stageTitles = stageReminderTitles(spawn.status);
	const checkDue = open.some(
		(reminder) => stageTitles.includes(reminder.title) && dayKey(reminder.due_at, timeZone) <= today
	);
	const following = nextStage(spawn.status);
	const advance =
		checkDue && following && CHECKED_STAGES.includes(following.value)
			? { to: following.value, label: `Mark ${following.label.toLowerCase()}` }
			: undefined;

	return {
		id: spawn.id,
		status: spawn.status,
		note: stageNote(spawn, added, today),
		segments,
		markers,
		next,
		idle: !next && spawn.status === 'conditioning' ? 'Spawn when she’s ready' : undefined,
		advance,
		summary: `${history(spawn, added, day)} ${next ? `Next: ${next.title}, ${nextInSentence(next)}.` : 'Nothing due.'}`
	};
}

function stageNote(spawn: TimelineSpawn, added: string, today: string): string {
	if (spawn.status === 'conditioning') {
		if (!spawn.conditioning_on) return `added ${recentDay(added, today)}`;
		return spawn.conditioning_on === today ? 'from today' : `for ${span(spawn.conditioning_on, today)}`;
	}
	if (spawn.status === 'spawned') {
		if (!spawn.spawned_on) return '';
		return spawn.spawned_on === today ? 'laid today' : `eggs ${span(spawn.spawned_on, today)}`;
	}
	if (!spawn.hatched_on) return spawn.status === 'growing_out' && spawn.fry_count !== null ? `${spawn.fry_count} fry` : '';
	if (spawn.hatched_on === today) return 'hatched today';
	const age = span(spawn.hatched_on, today);
	if (spawn.status === 'growing_out' && spawn.fry_count !== null) return `${spawn.fry_count} fry · ${age}`;
	return `fry ${age}`;
}

function history(spawn: TimelineSpawn, added: string, day: (value: string) => string): string {
	if (spawn.status === 'conditioning') {
		return spawn.conditioning_on ? `Conditioning since ${day(spawn.conditioning_on)}.` : `Conditioning, added ${day(added)}.`;
	}
	if (spawn.status === 'growing_out') {
		const since = spawn.growing_out_on ? ` since ${day(spawn.growing_out_on)}` : '';
		const fry = spawn.fry_count !== null ? `${spawn.fry_count} fry` : 'Fry';
		const brood = spawn.hatched_on ? ` ${fry} hatched ${day(spawn.hatched_on)}.` : spawn.fry_count !== null ? ` ${fry}.` : '';
		return `Growing out${since}.${brood}`;
	}
	const parts = [
		spawn.conditioning_on && `conditioning from ${day(spawn.conditioning_on)}`,
		spawn.spawned_on && `spawned ${day(spawn.spawned_on)}`,
		spawn.hatched_on && `hatched ${day(spawn.hatched_on)}`,
		spawn.free_swimming_on && `free-swimming since ${day(spawn.free_swimming_on)}`
	].filter(Boolean);
	if (parts.length === 0) return `${stageLabel(spawn.status)}.`;
	const sentence = parts.join(', ');
	return `${sentence[0].toUpperCase()}${sentence.slice(1)}.`;
}

function nextInSentence(next: NonNullable<TimelineRow['next']>): string {
	if (next.state === 'today') return 'due today';
	if (next.state === 'overdue') return next.when.replace(/^Overdue/, 'overdue');
	return `due ${inSentence(next.when)}`;
}

/** The open reminders a step settles: the ones of the stage it moves on from. */
export function settledBy(spawn: TimelineSpawn): string[] {
	const titles = stageReminderTitles(spawn.status);
	return spawn.reminders.filter((reminder) => !reminder.done_at && titles.includes(reminder.title)).map((r) => r.id);
}

/** The spawn moved on a stage on `day`, the way the server's advance does it. */
export function advanced(spawn: TimelineSpawn, day: string, at: string, timeZone: string): TimelineSpawn {
	const to = nextStage(spawn.status);
	if (!to) return spawn;
	const settled = new Set(settledBy(spawn));
	const added = stageReminders(spawn.id, to.value, day, timeZone).map((reminder) => ({
		id: `new:${reminder.title}`,
		title: reminder.title,
		due_at: reminder.due_at,
		done_at: null
	}));
	return {
		...spawn,
		status: to.value,
		...(to.date ? { [to.date]: day } : {}),
		reminders: [
			...spawn.reminders.map((reminder) => (settled.has(reminder.id) ? { ...reminder, done_at: at } : reminder)),
			...added
		]
	};
}

/** The spawn stepped back a stage, with the reminders the step settled open again. */
export function steppedBack(spawn: TimelineSpawn, reopen: readonly string[]): TimelineSpawn {
	const current = STAGES[stageIndex(spawn.status)];
	const previous = previousStage(spawn.status);
	if (!current || !previous) return spawn;
	const removed = stageReminderTitles(current.value);
	return {
		...spawn,
		status: previous.value,
		...(current.date ? { [current.date]: null } : {}),
		reminders: spawn.reminders
			.filter((reminder) => reminder.done_at || !removed.includes(reminder.title))
			.map((reminder) => (reopen.includes(reminder.id) ? { ...reminder, done_at: null } : reminder))
	};
}
