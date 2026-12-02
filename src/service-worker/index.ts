import { self } from '$app/service-worker';
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';

// The app shell (built JS/CSS plus small static files) is cached per deployment. PNG icons
// are skipped: the OS and browser use them, not the pages.
// Pages and data are never cached: they belong to the signed-in user and must stay fresh.
const CACHE = `shell-${version}`;
const SHELL = [...immutable, ...assets.filter((file) => !file.path.endsWith('.png'))].map(
	// Manifest paths are relative to the base path, which is where this worker is served from.
	(file) => new URL(file.path, self.location.href).pathname
);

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
	return new Response(OFFLINE_HTML, {
		status: 503,
		headers: { 'content-type': 'text/html; charset=utf-8' }
	});
}

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Offline · Betta Breeder</title>
<style>
	:root { color-scheme: light dark; --bg: #fff; --fg: #09090b; --muted: #686872; --icon-bg: #f4f4f5; --primary: #00786f; --on-primary: #f0fdfa; --ring: #009689; }
	@media (prefers-color-scheme: dark) { :root { --bg: #09090b; --fg: #fafafa; --muted: #9f9fa9; --icon-bg: #27272a; --primary: #00bba7; --on-primary: #022f2e; --ring: #00bba7; } }
	body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; box-sizing: border-box;
		background: var(--bg); color: var(--fg); font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
		text-align: center; -webkit-font-smoothing: antialiased; }
	main { max-width: 24rem; display: flex; flex-direction: column; align-items: center; gap: 16px; }
	.icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 8px; background: var(--icon-bg); }
	svg { width: 24px; height: 24px; }
	h1 { margin: 0 0 8px; font-size: 18px; line-height: 28px; font-weight: 500; letter-spacing: -0.01em; }
	p { margin: 0; font-size: 14px; line-height: 22px; color: var(--muted); }
	button { height: 44px; padding: 0 16px; border: 0; border-radius: 6px; background: var(--primary);
		color: var(--on-primary); font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; }
	button:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
</style>
</head>
<body>
<main>
	<div class="icon" aria-hidden="true">
		<svg viewBox="0 0 256 256" fill="currentColor"><path d="M213.92,210.62a8,8,0,1,1-11.84,10.76l-52-57.15a60,60,0,0,0-57.41,7.24,8,8,0,1,1-9.42-12.93A75.43,75.43,0,0,1,128,144c1.28,0,2.55,0,3.82.1L104.9,114.49A108,108,0,0,0,61,135.31,8,8,0,0,1,49.73,134,8,8,0,0,1,51,122.77a124.27,124.27,0,0,1,41.71-21.66L69.37,75.4a155.43,155.43,0,0,0-40.29,24A8,8,0,0,1,18.92,87,171.87,171.87,0,0,1,58,62.86L42.08,45.38A8,8,0,1,1,53.92,34.62ZM128,192a12,12,0,1,0,12,12A12,12,0,0,0,128,192ZM237.08,87A172.3,172.3,0,0,0,106,49.4a8,8,0,1,0,2,15.87A158.33,158.33,0,0,1,128,64a156.25,156.25,0,0,1,98.92,35.37A8,8,0,0,0,237.08,87ZM195,135.31a8,8,0,0,0,11.24-1.3,8,8,0,0,0-1.3-11.24,124.25,124.25,0,0,0-51.73-24.2A8,8,0,1,0,150,114.24,108.12,108.12,0,0,1,195,135.31Z"/></svg>
	</div>
	<div>
		<h1>You're offline</h1>
		<p>Betta Breeder needs a connection to load your fish. Check your connection, then try again.</p>
	</div>
	<button onclick="location.reload()">Try again</button>
</main>
</body>
</html>`;
