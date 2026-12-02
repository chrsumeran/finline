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
	:root { color-scheme: light dark; --bg: #f4f1e9; --ink: #1d3a3f; --muted: #4f6567; --primary: #1b7278; --on-primary: #fff; }
	@media (prefers-color-scheme: dark) { :root { --bg: #0a1a20; --ink: #e4efeb; --muted: #9db6b3; --primary: #5dc6bf; --on-primary: #06292a; } }
	body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; box-sizing: border-box;
		background: var(--bg); color: var(--ink); font-family: Nunito, ui-rounded, system-ui, -apple-system, sans-serif;
		font-weight: 600; text-align: center; -webkit-font-smoothing: antialiased; }
	main { max-width: 22rem; display: flex; flex-direction: column; align-items: center; gap: 24px; }
	svg { width: 150px; height: auto; }
	h1 { margin: 0 0 8px; font-size: 30px; line-height: 36px; font-weight: 900; }
	p { margin: 0; font-size: 16px; line-height: 24px; color: var(--muted); }
	button { min-height: 54px; padding: 0 28px; border: 0; border-radius: 16px; background: var(--primary);
		color: var(--on-primary); font: inherit; font-size: 17px; font-weight: 900; cursor: pointer; }
	button:focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
</style>
</head>
<body>
<main>
	<svg viewBox="0 0 200 140" aria-hidden="true">
		<path d="M128 72 132 20a52 52 0 0 1 0 104z" fill="#F29479"/>
		<path d="M84 48c6-22 34-30 58-18-8 12-14 22-20 32z" fill="#F29479"/>
		<path d="M70 96c8 20 38 30 64 16-6-10-12-20-16-30z" fill="#F29479"/>
		<path d="M38 72c0-18 18-28 40-28 22 0 38 9 52 20v16c-14 11-30 20-52 20-22 0-40-10-40-28z" fill="#3AA7A1"/>
		<circle cx="58" cy="66" r="8.5" fill="#0E2A2C"/><circle cx="55.5" cy="63" r="2.8" fill="#fff"/>
		<path d="M42 80c4 3.5 9 3.5 12 0" stroke="#0E2A2C" stroke-width="2.2" fill="none" stroke-linecap="round"/>
	</svg>
	<div>
		<h1>You're offline</h1>
		<p>Your fish will be right here when the connection comes back.</p>
	</div>
	<button onclick="location.reload()">Try again</button>
</main>
</body>
</html>`;
