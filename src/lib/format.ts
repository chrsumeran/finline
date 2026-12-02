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
	const sameYear = day.slice(0, 4) === today.slice(0, 4);
	return new Intl.DateTimeFormat('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		year: sameYear ? undefined : 'numeric',
		timeZone: 'UTC'
	}).format(new Date(`${day}T00:00:00Z`));
}

/** "3 weeks old", "5 months old", "2 years old" from a birth day to today. */
export function ageFrom(birthDay: string, today: string): string | undefined {
	const days = daysBetween(birthDay, today);
	if (days < 0) return undefined;
	if (days === 0) return 'Born today';
	if (days < 14) return days === 1 ? '1 day old' : `${days} days old`;
	// Up to 8 weeks; any 63 days span at least 2 calendar months, so months never read "1 months".
	if (days < 63) return `${Math.floor(days / 7)} weeks old`;
	const [fromYear, fromMonth, fromDay] = birthDay.split('-').map(Number);
	const [toYear, toMonth, toDay] = today.split('-').map(Number);
	const months = (toYear - fromYear) * 12 + (toMonth - fromMonth) - (toDay < fromDay ? 1 : 0);
	if (months < 24) return `${months} months old`;
	return `${Math.floor(months / 12)} years old`;
}
