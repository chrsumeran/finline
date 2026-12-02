import { self } from '$app/service-worker';
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { offlineHtml } from './offline.js';

// The app shell (built JS/CSS plus small static files) is cached per deployment. PNG icons
// are skipped: the OS and browser use them, not the pages.
// Pages and data are never cached: they belong to the signed-in user and must stay fresh.
const CACHE = `shell-${version}`;
const SHELL = [...immutable, ...assets.filter((file) => !file.path.endsWith('.png'))].map(
	// Manifest paths are relative to the base path, which is where this worker is served from.
	(file) => new URL(file.path, self.location.href).pathname
);
// The offline page sets its text in the app's font, from the shell. (Not in dev, which has no build.)
const FONT = SHELL.find((path) => /\/geist-latin-wght-normal\.[^/]+\.woff2$/.test(path));

self.addEventListener('install', (event) => {
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
	);
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;

	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;

	if (SHELL.includes(url.pathname)) {
		event.respondWith(caches.match(url.pathname).then((cached) => cached ?? fetch(request)));
	} else if (request.mode === 'navigate') {
		event.respondWith(fetch(request).catch(() => offlinePage()));
	}
});

// Reminders pushed by the send-reminders Edge Function. A push must always show a notification.
self.addEventListener('push', (event) => {
	const { title, body, url, tag } = readPush(event.data);
	event.waitUntil(
		self.registration.showNotification(title, {
			body,
			// One notification per reminder: if a push arrives twice, the second replaces the first.
			tag,
			icon: new URL('icons/icon-192.png', self.location.href).href,
			data: { url }
		})
	);
});

// A tap opens the reminder's spawn, in a window of the app that's already open or a new one.
self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const data: unknown = event.notification.data;
	const url = appPath(typeof data === 'object' && data !== null && 'url' in data ? data.url : undefined);
	event.waitUntil(openWindow(new URL(url, self.location.origin).href));
});

async function openWindow(href: string) {
	const [open] = await self.clients.matchAll({ type: 'window' });
	if (open) {
		await open.focus();
		await open.navigate(href);
	} else {
		await self.clients.openWindow(href);
	}
}

function readPush(data: PushMessageData | null) {
	let payload: Record<string, unknown> = {};
	try {
		const json: unknown = data?.json();
		if (typeof json === 'object' && json !== null) payload = json as Record<string, unknown>;
	} catch {
		// Not JSON: show the generic notification.
	}
	return {
		title: typeof payload.title === 'string' ? payload.title : 'Betta Breeder',
		body: typeof payload.body === 'string' ? payload.body : 'A reminder is due.',
		url: appPath(payload.url),
		tag: typeof payload.tag === 'string' ? payload.tag : undefined
	};
}

/** A path in this app, so a push can't send a tap anywhere else. */
function appPath(value: unknown): string {
	if (typeof value !== 'string') return '/';
	const url = new URL(value, self.location.origin);
	return url.origin === self.location.origin ? url.pathname + url.search : '/';
}

function offlinePage() {
	return new Response(offlineHtml(FONT), {
		status: 503,
		headers: { 'content-type': 'text/html; charset=utf-8' }
	});
}
