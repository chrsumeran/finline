/**
 * Dates as people read them. Timestamps are shown in the user's time zone; date-only values
 * (birth dates, spawn dates) are calendar days and are never shifted by a time zone.
 */

/** "Dec 2, 2026" for a timestamp, in a time zone. */
export function formatDate(value: string | Date, timeZone: string): string {
	return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone }).format(
		new Date(value)
	);
}

/** "3:41 PM" for a timestamp, in a time zone. */
export function formatTime(value: string | Date, timeZone: string): string {
	return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(value));
}

/** "Dec 2, 2026" for a calendar day such as `2026-12-02`. */
export function formatDay(day: string): string {
	return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(
		new Date(`${day}T00:00:00Z`)
	);
}

/** "Nov 19" for a calendar day such as `2026-11-19`. */
export function monthDay(day: string): string {
	return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
		new Date(`${day}T00:00:00Z`)
	);
}

/** The calendar day of a moment in a time zone, as `2026-12-02`. */
export function dayKey(value: string | Date, timeZone: string): string {
	// en-CA formats dates as YYYY-MM-DD.
	return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(
		new Date(value)
	);
}

/** Days from one calendar day to another, e.g. `2026-12-01` to `2026-12-03` is 2. */
export function daysBetween(from: string, to: string): number {
	return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** "Today", "Yesterday", or "Mon, Nov 30" for a calendar day. */
export function relativeDay(day: string, today: string): string {
	const diff = daysBetween(day, today);
	if (diff === 0) return 'Today';
	if (diff === 1) return 'Yesterday';
	if (diff === -1) return 'Tomorrow';
	return weekdayDate(day, today);
}

/** "Mon, Nov 30" for a calendar day, with the year when it isn't this year. */
export function weekdayDate(day: string, today: string): string {
	return new Intl.DateTimeFormat('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
		timeZone: 'UTC'
	}).format(new Date(`${day}T00:00:00Z`));
}

/** A recent day in a few letters, for "since …": "yesterday", "Mon" within the week, then "Nov 30". */
export function recentDay(day: string, today: string): string {
	const diff = daysBetween(day, today);
	if (diff === 0) return 'today';
	if (diff === 1) return 'yesterday';
	if (diff > 1 && diff < 7) {
		return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
	}
	return day.slice(0, 4) === today.slice(0, 4) ? monthDay(day) : formatDay(day);
}

/** "Today" becomes "today" in the middle of a sentence; dates stay as they are. */
export function inSentence(day: string): string {
	return ['Today', 'Yesterday', 'Tomorrow'].includes(day) ? day.toLowerCase() : day;
}

/** How far through its day a moment is on the clock in a time zone: 0 at midnight, 0.5 at noon. */
export function dayFraction(value: string | Date, timeZone: string): number {
	const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', hour: 'numeric', minute: 'numeric' }).formatToParts(
		new Date(value)
	);
	const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
	return (part('hour') * 60 + part('minute')) / 1440;
}

/** "3 weeks old", "5 months old", "2 years old" from a birth day to today. */
export function ageFrom(birthDay: string, today: string): string | undefined {
	const days = daysBetween(birthDay, today);
	if (days < 0) return undefined;
	if (days === 0) return 'Born today';
	if (days < 14) return days === 1 ? '1 day old' : `${days} days old`;
	// Up to 8 weeks; any 63 days span at least 2 calendar months, so months never read "1 months".
	if (days < 63) return `${Math.floor(days / 7)} weeks old`;
	const months = monthsBetween(birthDay, today);
	if (months < 24) return `${months} months old`;
	return `${Math.floor(months / 12)} years old`;
}

/** The same age for a narrow column: "6 d", "8 wk", "9 mo", "2 yr". */
export function shortAge(birthDay: string, today: string): string | undefined {
	const days = daysBetween(birthDay, today);
	if (days < 0) return undefined;
	if (days < 14) return `${days} d`;
	if (days < 63) return `${Math.floor(days / 7)} wk`;
	const months = monthsBetween(birthDay, today);
	return months < 24 ? `${months} mo` : `${Math.floor(months / 12)} yr`;
}

/** Whole calendar months from one day to another. */
function monthsBetween(from: string, to: string): number {
	const [fromYear, fromMonth, fromDay] = from.split('-').map(Number);
	const [toYear, toMonth, toDay] = to.split('-').map(Number);
	return (toYear - fromYear) * 12 + (toMonth - fromMonth) - (toDay < fromDay ? 1 : 0);
}

/** The calendar day `days` after another, e.g. 2 days after `2026-12-30` is `2027-01-01`. */
export function addDays(day: string, days: number): string {
	return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** How far a time zone is ahead of UTC at a moment, in milliseconds. */
function zoneOffset(instant: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric',
		second: 'numeric'
	}).formatToParts(new Date(instant));
	const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
	const local = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'), part('second'));
	return local - Math.floor(instant / 1000) * 1000;
}

/** The moment a calendar day reaches an hour on the clock in a time zone, e.g. 9:00 in Copenhagen. */
export function atLocalHour(day: string, hour: number, timeZone: string): Date {
	const asUtc = Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
	// Correct by the zone's offset, then once more in case that crossed a daylight saving change.
	let instant = asUtc - zoneOffset(asUtc, timeZone);
	instant = asUtc - zoneOffset(instant, timeZone);
	return new Date(instant);
}
