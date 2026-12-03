import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import geist400 from '@fontsource/geist/files/geist-latin-400-normal.woff?inline';
import geist600 from '@fontsource/geist/files/geist-latin-600-normal.woff?inline';
import { sexLabel, traitSummary } from '#lib/fish.js';
import { ageFrom } from '#lib/format.js';
import { logoSvg } from '#lib/logo.js';
import type { SharedFish } from '#lib/share.js';

/** The size chats and feeds expect for a link's large preview. */
export const BANNER = { width: 1200, height: 630 };

// Satori reads woff, not the woff2 the app ships, so the banner has its own copy of Geist.
const font = (dataUrl: string) =>
	Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (char) => char.charCodeAt(0)).buffer;
const fonts = [
	{ name: 'Geist', data: font(geist400), weight: 400 as const, style: 'normal' as const },
	{ name: 'Geist', data: font(geist600), weight: 600 as const, style: 'normal' as const }
];
const logo = `data:image/svg+xml;base64,${btoa(logoSvg())}`;

type Node = { type: string; props: Record<string, unknown> & { children?: unknown } };
const h = (type: string, style: Record<string, unknown>, ...children: unknown[]): Node => ({
	type,
	props: { style, children: children.length === 1 ? children[0] : children }
});
const img = (src: string, style: Record<string, unknown>): Node => ({ type: 'img', props: { src, style } });

/**
 * A shared fish's link preview, as a PNG: its latest photo (`photo`, as a data URL) on the left,
 * or the logo on teal without one, and its name, traits and parents beside it. `host` is the
 * site's address, shown at the foot.
 */
export async function renderBanner(fish: SharedFish, photo: string | undefined, host: string, today: string) {
	const age = fish.birth_date ? ageFrom(fish.birth_date, today) : undefined;
	const eyebrow = [fish.sex === 'unknown' ? undefined : sexLabel(fish.sex), age].filter(Boolean).join(' · ');
	const traits = traitSummary(fish);
	const parents = fish.parents ? `Bred from ${fish.parents.sire.name} × ${fish.parents.dam.name}` : undefined;

	const side = BANNER.height;
	const picture = photo
		? img(photo, { width: side, height: side, objectFit: 'cover' })
		: h(
				'div',
				{ width: side, height: side, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#00786f' },
				img(logo, { width: 300, height: 300 })
			);

	const text = h(
		'div',
		{ flex: 1, display: 'flex', flexDirection: 'column', padding: '56px 60px', color: '#09090b' },
		h(
			'div',
			{ display: 'flex', alignItems: 'center', gap: 16 },
			img(logo, { width: 48, height: 48, borderRadius: 11 }),
			h('div', { fontSize: 30, fontWeight: 600, letterSpacing: -0.8 }, 'Finline')
		),
		h(
			'div',
			{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14 },
			...[
				eyebrow ? h('div', { fontSize: 28, color: '#71717a' }, eyebrow) : null,
				h(
					'div',
					{ fontSize: fish.name.length > 12 ? 64 : 84, fontWeight: 600, letterSpacing: -2.5, lineHeight: 1.02, lineClamp: 2 },
					fish.name
				),
				traits ? h('div', { fontSize: 32, color: '#3f3f46', lineHeight: 1.3 }, traits) : null,
				parents ? h('div', { fontSize: 26, color: '#71717a', marginTop: 6 }, parents) : null
			].filter(Boolean)
		),
		h('div', { fontSize: 22, color: '#a1a1aa' }, host)
	);

	const svg = await satori(
		h('div', { width: '100%', height: '100%', display: 'flex', background: '#ffffff', fontFamily: 'Geist' }, picture, text),
		{ ...BANNER, fonts }
	);
	return new Resvg(svg, { fitTo: { mode: 'width', value: BANNER.width } }).render().asPng();
}
