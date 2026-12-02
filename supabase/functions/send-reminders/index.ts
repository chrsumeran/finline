// Sends due reminders as web push notifications to every device their owner turned them on for.
// Supabase Cron calls it every 10 minutes (supabase/migrations/0002_send_reminders_cron.sql).
//
// Each reminder is claimed (its `sent_at` set) before anything is sent, so two runs at once
// can't send it twice. Delivery is best effort: a reminder isn't retried, and it stays on Home
// until it's marked done. Subscriptions the push service reports gone are deleted.

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY');
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY');
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT');

// How long a push service holds a notification for a device that's offline.
const TTL_SECONDS = 24 * 60 * 60;

type Named = { name: string } | null;
type Reminder = {
	id: string;
	user_id: string;
	title: string;
	spawn_id: string | null;
	spawn: { sire: Named; dam: Named } | null;
};
type Subscription = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };

Deno.serve(async (request) => {
	if (request.method !== 'POST') return json({ message: 'Use POST.' }, 405);
	// Only the cron job, which holds the service role key, may send.
	if (!SERVICE_ROLE_KEY || !sameText(request.headers.get('authorization') ?? '', `Bearer ${SERVICE_ROLE_KEY}`)) {
		return json({ message: 'Not allowed.' }, 401);
	}
	if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
		return json({ message: 'Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT first.' }, 503);
	}
	webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

	const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
		auth: { persistSession: false, autoRefreshToken: false }
	});

	// Claim every open reminder that's due and not yet sent, in one update.
	const now = new Date().toISOString();
	const claimed = await supabase
		.from('reminders')
		.update({ sent_at: now })
		.is('sent_at', null)
		.is('done_at', null)
		.lte('due_at', now)
		.select(
			'id, user_id, title, spawn_id, spawn:spawns!reminders_spawn_id_fkey(sire:fish!spawns_sire_id_fkey(name), dam:fish!spawns_dam_id_fkey(name))'
		);
	if (claimed.error) return failed('Could not claim the due reminders', claimed.error);
	const reminders = claimed.data as Reminder[];
	if (reminders.length === 0) return json({ reminders: 0, sent: 0, failed: 0, removed: 0 });

	const devices = await supabase
		.from('push_subscriptions')
		.select('id, user_id, endpoint, p256dh, auth')
		.in('user_id', [...new Set(reminders.map((reminder) => reminder.user_id))]);
	if (devices.error) {
		// Hand the reminders back, so the next run sends them.
		await supabase
			.from('reminders')
			.update({ sent_at: null })
			.in('id', reminders.map((reminder) => reminder.id));
		return failed('Could not load the push subscriptions', devices.error);
	}

	const subscriptions = devices.data as Subscription[];
	const results = await Promise.all(
		reminders.flatMap((reminder) =>
			subscriptions
				.filter((device) => device.user_id === reminder.user_id)
				.map((device) => send(device, reminder))
		)
	);

	const gone = [...new Set(results.flatMap((result) => (result.gone ? [result.gone] : [])))];
	if (gone.length > 0) {
		const { error } = await supabase.from('push_subscriptions').delete().in('id', gone);
		if (error) console.error('Could not delete gone subscriptions', error.message);
	}

	return json({
		reminders: reminders.length,
		sent: results.filter((result) => result.ok).length,
		failed: results.filter((result) => !result.ok).length,
		removed: gone.length
	});
});

async function send(device: Subscription, reminder: Reminder): Promise<{ ok: boolean; gone?: string }> {
	const payload = {
		title: reminder.title,
		body: reminder.spawn ? `${reminder.spawn.sire?.name ?? 'Unknown'} × ${reminder.spawn.dam?.name ?? 'Unknown'}` : undefined,
		url: reminder.spawn_id ? `/spawns/${reminder.spawn_id}` : '/',
		tag: reminder.id
	};
	try {
		await webpush.sendNotification(
			{ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
			JSON.stringify(payload),
			{ TTL: TTL_SECONDS }
		);
		return { ok: true };
	} catch (error) {
		const status = (error as { statusCode?: number }).statusCode;
		// 404 and 410: the browser unsubscribed, or the subscription expired.
		if (status === 404 || status === 410) return { ok: false, gone: device.id };
		console.error('Push failed', status ?? '', error instanceof Error ? error.message : error);
		return { ok: false };
	}
}

/** Compares in constant time, so the key can't be guessed from how long a refusal takes. */
function sameText(a: string, b: string): boolean {
	const left = new TextEncoder().encode(a);
	const right = new TextEncoder().encode(b);
	if (left.length !== right.length) return false;
	let difference = 0;
	for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
	return difference === 0;
}

function failed(message: string, error: { message: string }): Response {
	console.error(message, error.message);
	return json({ message }, 500);
}

function json(body: unknown, status = 200): Response {
	return Response.json(body, { status });
}
