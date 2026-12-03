// Finline's mark, as FinlineLogo.svelte draws it: the fish is a stencil over the tile. `id` names
// its mask, which must differ for each logo on the page.
const logo = (id: string) =>
	`<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><mask id="${id}"><g transform="translate(2.4 0)"><path d="M42,25.6 C38.5,19 31.5,14.6 23.5,14.4 Q23.6,25 27,32 C33,26.2 37.5,25 42,25.6 Z" fill="#fff"/><path d="M40.5,38.9 C37,46 31,50.5 23.5,50.6 Q23.6,39 27,32 C32,37.6 36,39 40.5,38.9 Z" fill="#fff"/><path d="M25.90,29.75 L18.01,13.57 Q15.53,16.60 11.93,18.11 Q10.72,21.83 7.90,24.54 Q8.13,28.45 6.50,32.00 Q8.13,35.55 7.90,39.46 Q10.72,42.17 11.93,45.89 Q15.53,47.40 18.01,50.43 L25.90,34.25 Z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linejoin="round" paint-order="stroke"/><path d="M18.62,28.73 L6.97,24.18" stroke="#000" stroke-width="1.5" stroke-linecap="round"/><path d="M18.62,35.27 L6.97,39.82" stroke="#000" stroke-width="1.5" stroke-linecap="round"/><path d="M45.6,36.3 C45.6,41.2 44,45.8 40.6,49.6 C41.8,45.2 42.4,41 42.2,37.3 Z" fill="#fff" stroke="#000" stroke-width="1.5" paint-order="stroke" stroke-linejoin="round"/><path d="M27,32 C30.5,24.6 41,23 50.2,27.6 C52.4,28.7 53.6,30.2 53.4,31.4 L51.6,31.9 L53.2,32.8 C52.8,34.6 51.2,35.6 49.6,36.3 C40.5,40.4 30.5,39.4 27,32 Z" fill="#fff" stroke="#000" stroke-width="1.5" paint-order="stroke" stroke-linejoin="round"/><path d="M33.6,25.4 Q30.6,20.6 27.2,17.6" stroke="#000" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M33.6,38.6 Q30.6,43.4 27.2,46.4" stroke="#000" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M43.4,27.3 Q41.6,31.6 43.6,36" stroke="#000" stroke-width="1.1" stroke-linecap="round" fill="none"/><circle cx="47.3" cy="30.1" r="1.85" fill="#000"/></g></mask><rect width="64" height="64" fill="currentColor" mask="url(#${id})"/></svg>`;

// Phosphor's Wi-Fi slash (bold) and clockwise arrow (bold), as the app draws them.
const WIFI_SLASH = `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M216.88,207.93a12,12,0,1,1-17.76,16.14L147.78,167.6a56.06,56.06,0,0,0-52.71,7.1,12,12,0,0,1-14.14-19.4,79.35,79.35,0,0,1,41.92-15.12L103.51,118.9a104.18,104.18,0,0,0-40.06,19.55,12,12,0,0,1-14.9-18.81A128.46,128.46,0,0,1,85.61,99.21l-17.31-19a151.14,151.14,0,0,0-36.68,22.28A12,12,0,1,1,16.39,83.91a175.52,175.52,0,0,1,35-22.38L39.12,48.07A12,12,0,1,1,56.88,31.93ZM128,188a16,16,0,1,0,16,16A16,16,0,0,0,128,188Zm64.55-49.55a12,12,0,0,0,14.9-18.81A127.27,127.27,0,0,0,170,99.05a12,12,0,0,0-7.87,22.67A103.62,103.62,0,0,1,192.55,138.45Zm47.06-54.54A176.33,176.33,0,0,0,128,44c-3.94,0-7.93.13-11.86.39a12,12,0,1,0,1.59,24c3.4-.23,6.86-.34,10.27-.34a152.24,152.24,0,0,1,96.38,34.46,12,12,0,1,0,15.23-18.55Z"/></svg>`;
const ARROW = `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M244,56v48a12,12,0,0,1-12,12H184a12,12,0,1,1,0-24H201.1l-19-17.38c-.13-.12-.26-.24-.38-.37A76,76,0,1,0,127,204h1a75.53,75.53,0,0,0,52.15-20.72,12,12,0,0,1,16.49,17.45A99.45,99.45,0,0,1,128,228h-1.37A100,100,0,1,1,198.51,57.06L220,76.72V56a12,12,0,0,1,24,0Z"/></svg>`;

// The betta loader at button size, in the button's color: the redesign's small drawing of it,
// without the details too fine to see at 16px.
const LOADER = `<svg class="fish" width="16" height="16" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false"><g class="swim"><g transform="translate(-14.3 -55.2)"><g class="sway"><path class="fin" d="M.1 -3.7l-1.6-.5 -2.4-.6 -2.9-.6 -3.1-.6 -3.1-.6 -3.5-.7 -3.8-.3 -3.9 .2 -4.2 .7 -4.3 1.3 -4.3 1.8 -4.4 2.4 -4.2 3.2 -4 3.7 -3.9 4.4 -3.6 5.1 -3.3 5.9 -2.8 6.7 -2.2 7.1 -1.5 7.2 -.8 7.2 -.1 7.2 .6 7.1 1.4 7.1 2.5 7.4 3.5 7.4 3.9 6.1 2.9 4.1 .6 .9 .7 1 .7 .9 .7 .9 .7 .8 .7 .8 .8 .8 .8 .6 .7 .6 .7 .4 1 .9 1 .7 .9 .6 1 .6 1 .5 .9 .5 1 .4 1 .4 .9 .3 .9 .2 1 .2 .9 .1 .9 .1 .8 0 .8 0 .8-.1 .7-.2 .7-.2 .6-.4 .2-.7 1.4 .3 .9 0 .9-.2 .9-.2 .8-.3 .7-.3 .7-.4 .7-.4 .6-.5 .6-.5 .5-.5 .5-.6 .4-.6 .4-.6 .4-.7 .3-.7 .3-.7 .2-.7 .2-.9 -.3-1 .9-.3 .5-.5 .4-.6 .4-.7 .3-.6 .3-.7 .2-.7 .2-.7 .2-.7 .2-.7 .1-.7 .1-.8 0-.7 .1-.7 0-.8 0-.7 0-.7 0-.8 -.1-.7 -.2-.9 .2-.4 .1-.6 .1-.6 0-.6 0-.5 -.1-.6 0-.6 -.1-.6 -.1-.5 -.1-.6 -.1-.6 -.2-.5 -.1-.5 -.2-.6 -.2-.5 -.2-.5 -.3-.4 -.2-.5 -.2-.4 -.2-.5 -.6-2.3 -.4-3.2 -.2-3.5 0-3.2 -.1-2.8 .1-2.8 .2-2.8 .4-2.7 .5-2.8 .8-2.7 .9-2.6 .9-2.6 .8-2.3 .9-2.3 .8-2.3 .8-2.3 .7-2.5 .7-2.5 .8-2.6 .8-2.6 .8-2.7 .8-2.7 .9-2.6 1.2-2.3 1.3-2.1 1.6-1.9 1.4-1.5 1.1-1z"/></g></g><g transform="translate(26.5 -36.8)"><g class="sway anal"><path class="fin" d="M11.5 10l-1.3 0 -1.8 0 -2 0 -2-.2 -1.9-.5 -2-.5 -2.1-.7 -2.1-.7 -2.3-.8 -2.5-.8 -2.5-.8 -2.6-.6 -2.7-.4 -2.6-.3 -2.7-.1 -2.8 0 -2.9 .3 -2.9 .5 -2.8 .7 -2.6 .8 -2.5 1 -2.4 1.1 -2.2 1.1 -2.1 1.2 -1.9 1.1 -1.9 1 -1.7 1 -1.7 .9 -1.8 .9 -1.9 .8 -1.6 .8 -1.2 .6 -.2-1.6 -.3-2.3 -.1-2.6 .2-2.6 .5-2.6 .8-2.6 1.1-2.6 1.3-2.4 1.6-2.4 1.8-2.2 2-2 1.9-1.7 1.7-1.2 1.5-1 1.4-.7 .9-.5 2.1-3 3.8-.4 3.8 0 3.8 .3 3.6 .7 3.6 .9 3.5 1.1 3.3 1.4 3.2 1.6 3.1 1.7 2.9 1.8 2.7 2 2.7 2.1 2.5 2.1 2.4 2.3 2.3 2.3 2.2 2.5 2.2 2.4 1.1 1.2z"/></g></g><g transform="translate(26.6 -60.5)"><g class="sway dorsal"><path class="fin" d="M16.6 8.7l-.1-1.8 -.1-2.5 -.5-2.9 -1.1-2.9 -1.6-2.7 -2-2.8 -2.7-2.7 -3.1-2.7 -3.8-2.5 -4.4-2.3 -4.8-2.1 -5.2-1.6 -5.5-1.3 -5.8-.7 -6-.3 -5.9 .2 -5.9 .6 -5.8 1.1 -5.7 1.6 -5.6 2.1 -5.4 2.6 -5.2 3 -4.8 3.5 -4.3 3.7 -3.8 3.9 -3.3 4.1 -2.9 4.1 -2.3 4 -1.9 4.2 -1.5 4.3 -1.1 3.7 -.6 2.6 2-1.5 2.9-2.2 3.4-2.3 3.4-2.2 3.3-2.2 3.6-2.3 3.6-2.2 3.6-1.8 3.5-1.5 3.4-1.3 3.3-1.2 3.1-.8 3-.8 2.8-.6 2.4-.4 1.7-.2 5.8 .9 4-1.3 4-1 4.2-.9 4.2-.6 4.3-.3 4.4 0 4.4 .4 4.3 .6 4.4 1.1 4.3 1.3 4.1 1.8 4 2.1 3.9 2.4 3.6 2.8z"/></g></g><g transform="translate(38.9 -26.4)"><g class="sway pelvic"><path class="far" d="M.3 -2.8l-8.6 1.4 -7.7 2.2 -6.8 3.4 6.4-4.9 8-3.3 6.5-1.4z"/></g></g><path class="body" d="M58 -8.2l2.1-2.9 .6-2.8 .3-2.8 -.1-2.8 -.2-2.8 -.4-2.7 -.7-2.8 -.8-2.7 -1-2.7 -1.1-2.6 -1.4-2.5 -1.5-2.4 -1.7-2.3 -1.8-2.2 -2-2.1 -2.1-1.9 -2.2-1.9 -2.3-1.7 -2.3-1.6 -2.5-1.5 -2.5-1.4 -2.5-1.2 -2.6-1.1 -2.7-.9 -2.7-.8 -2.7-.7 -2.7-.5 -2.8-.4 -2.7-.3 -2.8-.2 -2.7 0 -2.7 .1 -2.7 .2 -2.7 .3 -2.6 .4 -2.6 .5 -2.6 .6 -2.5 .7 -2.5 .7 -2.5 .8 -2.5 .8 -2.8 1.8 -1.1 2.7 1 2.3 2.4 1.2 3-.1 2.2-.6 2.2-.3 2.2-.1 2.2 0 2.3 .1 2.2 .2 2.1 .4 2.2 .4 2.1 .6 2 .6 2 .7 2 .8 1.9 .9 1.8 .9 1.8 1 1.8 1 1.7 1.1 1.6 1.1 1.6 1.2 1.6 1.2 1.5 1.2 1.5 1.3 1.4 1.3 1.4 1.3 1.3 1.3 1.3 1.4 1.3 1.4 1.3 1.5 1.2 1.4 1.3 1.4 1.3 1.4 1.4 1.5 1.5 1.4 1.5 1.5 1.6 1.5 1.6 1.5 1.8 1.6 1.9 1.7 2.1 1.8 2.4 1.8 3.8 1.8z"/><g transform="translate(38.9 -26.4)"><g class="sway pelvic"><path class="near" d="M1.7 .8l-8.5 .8 -7.9 1.6 -7.6 3.2 7.4-4.7 8.1-2.7 6.7-.9z"/></g></g></g></svg>`;

/**
 * The page a navigation gets while the device is offline, from the redesign's Offline board. None
 * of the app can load, so it stands alone: its own styles, in the device's light or dark, the
 * app's font once the shell cache holds it (`font`, its path), and a few lines for Try again.
 */
export function offlineHtml(font: string | undefined): string {
	const fontFace = font
		? `@font-face { font-family: 'Geist Variable'; font-style: normal; font-weight: 100 900; font-display: swap; src: url('${font}') format('woff2'); }`
		: '';

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fafafa">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#09090b">
<title>Offline · Betta Breeder</title>
<style>
	${fontFace}
	/* The app's colors, from layout.css: light, then dark. The page color is also the theme-color. */
	:root {
		color-scheme: light;
		--page: #fafafa; --card: #ffffff; --foreground: #09090b; --ink-soft: #3f3f46; --muted: #686872;
		--primary: #00786f; --primary-hover: #00675f; --on-primary: #f0fdfa; --ring: #009689;
	}
	@media (prefers-color-scheme: dark) {
		:root {
			color-scheme: dark;
			--page: #09090b; --card: #18181b; --foreground: #fafafa; --ink-soft: #d4d4d8; --muted: #9f9fa9;
			--primary: #00bba7; --primary-hover: #00d5be; --on-primary: #022f2e; --ring: #00bba7;
		}
	}
	* { box-sizing: border-box; }
	[hidden] { display: none !important; }
	body {
		margin: 0; min-height: 100dvh; display: flex; flex-direction: column;
		background: var(--page); color: var(--foreground);
		font: 14px/20px 'Geist Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
		-webkit-font-smoothing: antialiased; -webkit-tap-highlight-color: transparent;
	}
	header {
		flex: none; display: flex; align-items: center; height: calc(64px + env(safe-area-inset-top));
		padding: env(safe-area-inset-top) max(16px, env(safe-area-inset-right)) 0 max(16px, env(safe-area-inset-left));
	}
	main {
		flex: 1; display: flex; justify-content: center;
		padding: 0 max(16px, env(safe-area-inset-right)) max(48px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
	}
	@media (min-width: 768px) {
		header { padding-left: 32px; padding-right: 32px; }
		main { padding-left: 24px; padding-right: 24px; }
	}
	.brand { display: inline-flex; align-items: center; gap: 10px; font-size: 15px; line-height: 20px; font-weight: 600; }
	/* Finline's mark: white on teal, and in the dark teal on near-black. */
	.logo { display: block; flex: none; border-radius: 22%; background: #00786f; color: #fff; }
	@media (prefers-color-scheme: dark) {
		.logo { background: #09090b; color: #2dd4bf; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.1); }
	}
	.brand .logo { width: 28px; height: 28px; }
	.state {
		width: 100%; max-width: 560px; display: flex; flex-direction: column; align-items: center;
		text-align: center; padding-top: clamp(24px, 17svh, 200px);
	}
	.mark { position: relative; width: 72px; height: 72px; margin-bottom: 28px; }
	.mark .logo { width: 72px; height: 72px; }
	.badge {
		position: absolute; right: -9px; bottom: -9px; width: 30px; height: 30px; display: grid; place-items: center;
		border-radius: 999px; background: var(--card); color: var(--ink-soft);
		box-shadow: 0 0 0 3px var(--page), 0 1px 2px rgb(9 9 11 / 0.12);
	}
	.badge svg { width: 16px; height: 16px; }
	h1 { margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.02em; text-wrap: balance; }
	p { margin: 0; }
	.description { margin-top: 8px; max-width: 440px; font-size: 15px; line-height: 24px; color: var(--ink-soft); text-wrap: pretty; }
	.actions { margin-top: 28px; display: flex; gap: 8px; }
	button {
		display: inline-flex; align-items: center; justify-content: center; min-width: 112px; height: 36px;
		padding: 0 14px; border: 1px solid transparent; border-radius: 8px; outline: none;
		background: var(--primary); color: var(--on-primary); font: inherit; font-weight: 500; cursor: pointer;
		transition: background-color 100ms linear;
	}
	button:hover { background: var(--primary-hover); }
	button:active { transform: translateY(1px); }
	button:focus-visible { border-color: var(--ring); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ring) 50%, transparent); }
	button span { display: inline-flex; align-items: center; gap: 8px; }
	button svg { width: 16px; height: 16px; flex: none; }
	@media (pointer: coarse) { button { height: 44px; padding: 0 16px; } }
	.status { margin-top: 14px; min-height: 18px; font-size: 13px; line-height: 18px; color: var(--muted); }
	.hint { margin-top: 20px; max-width: 360px; font-size: 13px; line-height: 19px; color: var(--muted); text-wrap: pretty; }

	/* The loader swims laps, as FishLoader does. */
	.fish { display: block; overflow: visible; animation: appear 150ms linear backwards; }
	.swim { transform-origin: 0 0; animation: swim 1.6s cubic-bezier(0.4, 0.14, 0.6, 0.86) infinite; }
	.sway { transform-origin: 0 0; animation: sway 0.8s cubic-bezier(0.45, 0, 0.55, 1) infinite alternate; }
	.dorsal { animation-delay: -0.2s; }
	.anal { animation-name: sway-back; animation-delay: -0.3s; }
	.pelvic { animation-name: sway-back; animation-delay: -0.1s; }
	.fish .body { fill: currentColor; }
	.fish .fin { fill: currentColor; opacity: 0.5; }
	.fish .far { fill: currentColor; opacity: 0.55; }
	.fish .near { fill: currentColor; opacity: 0.9; }
	@keyframes appear { from { opacity: 0; } }
	@keyframes swim { to { transform: rotate(360deg); } }
	@keyframes sway { from { transform: rotate(-2.6deg); } to { transform: rotate(2.6deg); } }
	@keyframes sway-back { from { transform: rotate(2.2deg); } to { transform: rotate(-2.2deg); } }
	@keyframes rest { from { opacity: 0.45; } }
	@media (prefers-reduced-motion: reduce) {
		.swim, .sway { animation: none; }
		.fish { animation: rest 1.2s ease-in-out infinite alternate; }
		button { transition: none; }
	}
</style>
</head>
<body>
<header>
	<span class="brand">${logo('brand-fish')}Finline</span>
</header>
<main>
	<div class="state">
		<div class="mark" aria-hidden="true">
			${logo('mark-fish')}
			<span class="badge">${WIFI_SLASH}</span>
		</div>
		<h1>You’re offline</h1>
		<p class="description">Betta Breeder needs a connection to load your fish. Check your connection, then try again.</p>
		<div class="actions">
			<button type="button"><span>${ARROW}Try again</span><span hidden>${LOADER}Trying again…</span></button>
		</div>
		<p class="status" role="status"></p>
		<p class="hint">Your fish, spawns and logs aren’t kept on this device, so they need a connection to show.</p>
	</div>
</main>
<script>
	const button = document.querySelector('button');
	const [idle, busy] = button.children;
	const status = document.querySelector('.status');
	const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
	let trying = false;

	// Any answer from the server means the connection is back, so the page loads for real. A HEAD
	// request skips the service worker, which only answers GETs. The loader shows for at least
	// 600 ms, so a quick answer doesn't flicker it; the button keeps focus while it tries.
	button.addEventListener('click', async () => {
		if (trying) return;
		trying = true;
		button.setAttribute('aria-disabled', 'true');
		idle.hidden = true;
		busy.hidden = false;
		status.textContent = '';
		const [online] = await Promise.all([
			fetch(location.href, { method: 'HEAD', cache: 'no-store' }).then(() => true, () => false),
			new Promise((resolve) => setTimeout(resolve, 600))
		]);
		if (online) return location.reload();
		trying = false;
		button.removeAttribute('aria-disabled');
		idle.hidden = false;
		busy.hidden = true;
		status.textContent = 'Still offline at ' + time.format(new Date()) + '.';
	});
</script>
</body>
</html>`;
}
