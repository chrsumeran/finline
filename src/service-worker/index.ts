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
	:root { color-scheme: light dark; --bg: #eef6f8; --ink: #0d2a35; --muted: #4d6b78; --accent: #0f7680; --on-accent: #fff; }
	@media (prefers-color-scheme: dark) { :root { --bg: #06171e; --ink: #e2f1f4; --muted: #93b2bd; --accent: #5ec6c6; --on-accent: #04222a; } }
	body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; box-sizing: border-box;
		background: var(--bg); color: var(--ink); font-family: ui-rounded, system-ui, -apple-system, sans-serif; text-align: center; }
	h1 { font-size: 1.5rem; margin: 0 0 8px; }
	p { color: var(--muted); margin: 0 0 28px; }
	button { min-height: 52px; padding: 0 24px; border: 0; border-radius: 18px; background: var(--accent);
		color: var(--on-accent); font: inherit; font-weight: 600; cursor: pointer; }
</style>
</head>
<body>
<main>
	<h1>You're offline</h1>
	<p>Your fish will be right here when the connection comes back.</p>
	<button onclick="location.reload()">Try again</button>
</main>
</body>
</html>`;
