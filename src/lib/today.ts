/**
 * Cookie that remembers the browser's time zone, so the server can greet and date things in
 * the user's local time (servers run in UTC). The browser sets it; see the root layout.
 */
export const TIME_ZONE_COOKIE = 'tz';

/** True for time zone names the runtime knows, e.g. `Europe/Copenhagen` or `UTC`. */
export function isTimeZone(value: string | null | undefined): value is string {
	if (!value || value.length > 64) return false;
	try {
		new Intl.DateTimeFormat('en-US', { timeZone: value });
		return true;
	} catch {
		return false;
	}
}

/** The browser's time zone. */
export function localTimeZone(): string {
	return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The Home header for a moment in a time zone: "Good morning" over "Wednesday, Dec 2". */
export function describeDay(now: Date, timeZone: string): { greeting: string; date: string } {
	const hourPart = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone })
		.formatToParts(now)
		.find((part) => part.type === 'hour');
	const hour = Number(hourPart?.value ?? 12);

	const greeting = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
	const date = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone }).format(
		now
	);
	return { greeting, date };
}
