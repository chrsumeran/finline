import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import { dayKey, formatTime, relativeDay } from '#lib/format.js';
import { IN_PROGRESS } from '#lib/spawns.js';

/**
 * Where Fish, Spawns, Logs and Tanks stand, a few words each, by their address: "14 active",
 * "5 in progress", "Today, 10:14 PM", "2 tanks". None when they can't be loaded.
 */
export async function sectionNotes(
	supabase: SupabaseClient<Database>,
	timeZone: string
): Promise<Record<string, string> | undefined> {
	const [fish, spawns, latest, tanks] = await Promise.all([
		supabase.from('fish').select('id', { count: 'exact', head: true }).eq('status', 'active'),
		supabase.from('spawns').select('id', { count: 'exact', head: true }).in('status', [...IN_PROGRESS]),
		supabase.from('care_logs').select('logged_at').order('logged_at', { ascending: false }).limit(1).maybeSingle(),
		supabase.from('tanks').select('id', { count: 'exact', head: true })
	]);
	if (fish.error || spawns.error || latest.error || tanks.error) return undefined;

	const today = dayKey(new Date(), timeZone);
	return {
		'/fish': fish.count ? `${fish.count} active` : 'None active',
		'/spawns': spawns.count ? `${spawns.count} in progress` : 'None in progress',
		'/logs': latest.data ? lastLogged(latest.data.logged_at, today, timeZone) : 'Nothing logged yet',
		'/tanks': tanks.count ? `${tanks.count} ${tanks.count === 1 ? 'tank' : 'tanks'}` : 'None planned yet'
	};
}

/** "Today, 10:14 PM", "Yesterday, 8:02 AM", then just the day: "Mon, Nov 30". */
function lastLogged(loggedAt: string, today: string, timeZone: string): string {
	const day = relativeDay(dayKey(loggedAt, timeZone), today);
	return day === 'Today' || day === 'Yesterday' ? `${day}, ${formatTime(loggedAt, timeZone)}` : day;
}
