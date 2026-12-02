import { z } from 'zod';
import type { RequestHandler } from './$types';

/** Base64url of a fixed number of bytes, the way browsers encode subscription keys. */
function base64Url(bytes: number) {
	return z.string().regex(new RegExp(`^[A-Za-z0-9_-]{${Math.ceil((bytes * 4) / 3)}}={0,2}$`));
}

// What `PushSubscription.toJSON()` gives: a push service URL and the keys to encrypt for it.
const subscriptionSchema = z.object({
	endpoint: z.url({ protocol: /^https$/ }).max(2000),
	keys: z.object({ p256dh: base64Url(65), auth: base64Url(16) })
});
const endpointSchema = z.object({ endpoint: z.string().min(1).max(2000) });

/** Saves this device's push subscription for the signed-in user. */
export const POST: RequestHandler = async ({ request, locals: { supabase } }) => {
	const parsed = subscriptionSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return Response.json({ message: 'Send a push subscription.' }, { status: 400 });

	const { endpoint, keys } = parsed.data;
	const { error } = await supabase
		.from('push_subscriptions')
		.upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'endpoint' });
	if (error) return Response.json({ message: 'Could not save the subscription.' }, { status: 500 });
	return new Response(null, { status: 204 });
};

/** Forgets a subscription when its device turns notifications off or signs out. */
export const DELETE: RequestHandler = async ({ request, locals: { supabase } }) => {
	const parsed = endpointSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return Response.json({ message: 'Send the subscription endpoint.' }, { status: 400 });

	// Row level security only reaches the signed-in user's own subscriptions.
	const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', parsed.data.endpoint);
	if (error) return Response.json({ message: 'Could not remove the subscription.' }, { status: 500 });
	return new Response(null, { status: 204 });
};
