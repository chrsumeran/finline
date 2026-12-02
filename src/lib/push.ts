/**
 * Web push on this device: whether it can work here, and turning it on and off. The
 * `send-reminders` Edge Function pushes due reminders to every subscription in
 * `push_subscriptions`; the service worker shows them.
 */

/** What this browser offers. iPhone and iPad only offer push to apps opened from the Home Screen. */
export type PushSupport = 'supported' | 'needs-install' | 'unsupported';

export function pushSupport(): PushSupport {
	if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'supported';
	return isAppleMobile() && !isInstalled() ? 'needs-install' : 'unsupported';
}

function isAppleMobile(): boolean {
	// iPadOS says it's a Mac, but Macs have no touch screen.
	return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

function isInstalled(): boolean {
	return matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true);
}

/** This device's subscription, or null. Never waits for a service worker that isn't coming. */
export async function currentSubscription(): Promise<PushSubscription | null> {
	const registration = await navigator.serviceWorker.getRegistration();
	return (await registration?.pushManager.getSubscription()) ?? null;
}

/**
 * Asks to show notifications, subscribes this device and saves the subscription for the
 * signed-in user. Resolves to the permission; throws when subscribing or saving fails.
 * Call it straight from a tap: Safari only asks for permission during one.
 */
export async function turnOnPush(vapidPublicKey: string): Promise<NotificationPermission> {
	const permission = await Notification.requestPermission();
	if (permission !== 'granted') return permission;

	if (!(await navigator.serviceWorker.getRegistration())) throw new Error('The service worker is not registered.');
	const registration = await navigator.serviceWorker.ready;

	// Start fresh, so the subscription can't be one another account left on this browser.
	const old = await registration.pushManager.getSubscription();
	if (old) {
		await forget(old.endpoint).catch(() => {});
		await old.unsubscribe();
	}

	const subscription = await registration.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: base64UrlToBytes(vapidPublicKey)
	});
	const response = await fetch('/api/push', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(subscription)
	});
	if (!response.ok) {
		await subscription.unsubscribe();
		throw new Error(`Saving the subscription failed with ${response.status}.`);
	}
	return permission;
}

/**
 * Stops pushes to this device. Unsubscribing in the browser is what counts: a push service
 * answers "gone" for an old subscription, and the Edge Function then deletes its row.
 */
export async function turnOffPush(): Promise<void> {
	const subscription = await currentSubscription();
	if (!subscription) return;
	await forget(subscription.endpoint).catch(() => {});
	if (!(await subscription.unsubscribe())) throw new Error('The browser kept the subscription.');
}

/**
 * Before signing out: stop this device getting the account's reminders, so the next person to
 * sign in here doesn't. Gives up after 3 seconds rather than hold up signing out.
 */
export async function forgetDevice(): Promise<void> {
	if (!('serviceWorker' in navigator)) return;
	await Promise.race([turnOffPush().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 3000))]);
}

async function forget(endpoint: string): Promise<void> {
	const response = await fetch('/api/push', {
		method: 'DELETE',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ endpoint })
	});
	if (!response.ok) throw new Error(`Removing the subscription failed with ${response.status}.`);
}

/** A VAPID public key is base64url; `subscribe` wants its bytes. */
function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
	const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
	return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), (char) => char.charCodeAt(0));
}
