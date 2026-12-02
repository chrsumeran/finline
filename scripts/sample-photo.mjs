// Draws a simple side-on betta from its traits, as a PNG, for the sample data in seed.mjs. Only
// Node built-ins: a small rasterizer with 2×2 supersampling, and zlib for the PNG.

import { crc32, deflateSync } from 'node:zlib';

const WIDTH = 800;
const HEIGHT = 600;

/** Base and sheen per color, in RGB. */
const COLORS = {
	steel_blue: [
		[84, 110, 140],
		[150, 178, 205]
	],
	royal_blue: [
		[28, 56, 190],
		[80, 130, 245]
	],
	turquoise: [
		[18, 150, 150],
		[110, 220, 205]
	],
	red: [
		[175, 25, 32],
		[225, 70, 60]
	],
	black: [
		[22, 22, 28],
		[70, 72, 90]
	],
	white: [
		[226, 224, 216],
		[255, 255, 252]
	],
	yellow: [
		[232, 190, 40],
		[255, 230, 120]
	],
	orange: [
		[232, 110, 28],
		[255, 170, 80]
	],
	cambodian: [
		[228, 196, 172],
		[250, 228, 212]
	],
	copper: [
		[160, 96, 52],
		[235, 180, 120]
	],
	other: [
		[120, 70, 150],
		[180, 140, 215]
	]
};

/** Caudal fin shapes: half-angle in degrees and radius, plus what makes each one recognizable. */
const TAILS = {
	halfmoon: { span: 90, radius: 150, ruffle: 0.03 },
	super_delta: { span: 72, radius: 145, ruffle: 0.03 },
	delta: { span: 55, radius: 135, ruffle: 0.02 },
	veiltail: { span: 50, radius: 165, droop: 38 },
	crowntail: { span: 85, radius: 140, rays: 9 },
	rosetail: { span: 95, radius: 155, ruffle: 0.09 },
	round: { span: 70, radius: 115, round: true },
	plakat: { span: 58, radius: 82, round: true },
	halfmoon_plakat: { span: 90, radius: 88, ruffle: 0.02 }
};

const BODY_LENGTH = 110; // half-lengths, in drawing units
const BODY_HEIGHT = 44;
const TAIL_ROOT = 95; // where the caudal fin fans out from
const EYE = [-80, -10];

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (color, factor) => [color[0] * factor, color[1] * factor, color[2] * factor];
const clamp = (value) => Math.min(1, Math.max(0, value));
const WHITE = [244, 242, 236];

function hash(x, y, seed) {
	let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise in [0, 1]. */
function noise(x, y, seed) {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
	const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
	const a = hash(xi, yi, seed);
	const b = hash(xi + 1, yi, seed);
	const c = hash(xi, yi + 1, seed);
	const d = hash(xi + 1, yi + 1, seed);
	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** The body narrows toward the tail. */
const taper = (x) => (x <= 20 ? 1 : Math.max(0.42, 1 - (0.58 * (x - 20)) / 90));
const bodyEdge = (x) => BODY_HEIGHT * taper(x) * Math.sqrt(Math.max(0, 1 - (x / BODY_LENGTH) ** 2));

function inRotatedEllipse(x, y, cx, cy, a, b, angle) {
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	const dx = x - cx;
	const dy = y - cy;
	const u = dx * cos + dy * sin;
	const v = -dx * sin + dy * cos;
	return (u / a) ** 2 + (v / b) ** 2 <= 1;
}

/**
 * A painter for one fish: `sample(x, y)` gives the color at a point in drawing units, where the
 * body's center is (0, 0) and the fish faces left.
 * @param {{ sex?: string, tail_type?: string | null, fin_length?: string | null, double_tail?: boolean, color?: string | null, pattern?: string | null }} fish
 * @param {number} maturity 1 for an adult; less for a juvenile, which is smaller and paler
 * @param {number} seed varies the patterns
 */
function painter(fish, maturity, seed) {
	const tail = TAILS[fish.tail_type] ?? TAILS.halfmoon;
	const plakat = fish.tail_type === 'plakat' || fish.tail_type === 'halfmoon_plakat';
	const finScale =
		(fish.fin_length === 'short' && !plakat ? 0.62 : 1) *
		(fish.sex === 'female' ? 0.75 : 1) *
		(0.55 + 0.45 * maturity);
	const tailRadius = tail.radius * finScale;
	const dorsalHeight = (fish.double_tail ? 82 : 66) * (plakat ? 0.55 : 1) * finScale;
	const dorsalStart = fish.double_tail ? -40 : -10;
	const analHeight = (fish.tail_type === 'veiltail' ? 95 : 78) * (plakat ? 0.5 : 1) * finScale;
	const pelvicLength = 36 * finScale;

	// Juveniles haven't colored up yet.
	const tone = (color) => mix(color, [128, 128, 124], 0.55 * (1 - maturity));
	const [rawBase, rawSheen] = COLORS[fish.color] ?? COLORS.other;
	const base = tone(rawBase);
	const sheen = tone(rawSheen);
	const second = rawBase[2] > rawBase[0] || fish.color === 'white' ? [200, 50, 40] : [30, 60, 190];
	const finBase =
		fish.color === 'cambodian'
			? tone([196, 36, 44])
			: fish.pattern === 'bicolor'
				? tone(second)
				: shade(base, 0.85);
	const luminance = 0.2126 * base[0] + 0.7152 * base[1] + 0.0722 * base[2];
	// Pale fish, and a butterfly's pale band, need the dark background to show.
	const background =
		luminance > 150 || fish.pattern === 'butterfly'
			? [
					[44, 50, 58],
					[20, 24, 29]
				]
			: [
					[236, 240, 242],
					[208, 216, 222]
				];

	/** Patterns that cover the body and fins alike. */
	function patterned(color, x, y) {
		if (fish.pattern === 'koi' || fish.pattern === 'marble') {
			const n = noise(x / 38, y / 38, seed);
			if (fish.pattern === 'koi') {
				if (n > 0.6) return tone([214, 64, 40]);
				if (n < 0.3) return tone([30, 30, 34]);
				return color;
			}
			return n > 0.58 ? mix(color, WHITE, 0.85) : color;
		}
		if (fish.pattern === 'grizzle' && hash(Math.floor(x / 3), Math.floor(y / 3), seed) > 0.82) {
			return mix(color, WHITE, 0.6);
		}
		return color;
	}

	function bodyColor(x, y) {
		const belly = clamp((y + BODY_HEIGHT) / (2 * BODY_HEIGHT));
		const shimmer = 0.6 + 0.4 * noise(x / 9, y / 9, seed + 1);
		let color = mix(base, sheen, 0.55 * (1 - belly) * shimmer);
		if (fish.pattern === 'dragon') {
			const scales = (Math.sin(x * 0.42) * Math.sin(y * 0.42 + x * 0.21) + 1) / 2;
			color = mix(color, [236, 236, 240], 0.35 + 0.3 * scales);
		}
		color = shade(color, 1 - 0.16 * belly);
		if (x < -60 && fish.pattern !== 'mask') color = shade(color, 0.9);
		color = patterned(color, x, y);
		// The gill plate's edge.
		if (x < -42 && Math.abs(Math.hypot(x + 30, y) - 52) < 1.6) color = shade(color, 0.82);
		// The pectoral fin, a pale fan over the body.
		if (inRotatedEllipse(x, y, -45, 12, 18, 8, 0.5)) color = mix(color, WHITE, 0.28);
		return color;
	}

	/** A fin's color: `depth` runs from 0 at its base to 1 at its edge; `ray` is an angle across it. */
	function finColor(depth, ray, x, y) {
		let color = shade(finBase, 0.88 + 0.12 * Math.cos(ray * 46));
		if (fish.pattern === 'butterfly' && depth > 0.62) color = mix(color, WHITE, 0.85);
		color = patterned(color, x, y);
		if (depth > 0.965) color = mix(color, WHITE, 0.25);
		return { color, alpha: 0.92 - 0.14 * depth };
	}

	function caudal(x, y) {
		const r = Math.hypot(x - TAIL_ROOT, y);
		const theta = Math.atan2(y, x - TAIL_ROOT);
		let angle = (theta * 180) / Math.PI;
		if (tail.droop) angle -= tail.droop;
		if (Math.abs(angle) > tail.span) return null;
		let radius = tailRadius;
		if (tail.round) radius *= 0.72 + 0.28 * Math.cos(((angle / tail.span) * Math.PI) / 2);
		if (tail.ruffle) radius *= 1 - tail.ruffle * (0.5 + 0.5 * Math.cos((angle * Math.PI) / 6));
		if (tail.droop) radius *= 1 - (0.35 * Math.abs(angle)) / tail.span;
		if (tail.rays) {
			const period = (2 * tail.span) / tail.rays;
			const phase = (((angle + tail.span) % period) / period) * 2 - 1;
			radius *= 0.55 + 0.45 * (1 - Math.abs(phase)) ** 2;
		}
		if (r > radius) return null;
		// A double tail splits into two lobes.
		if (fish.double_tail && Math.abs(angle) < 7 && r > 0.3 * radius) return null;
		return finColor(r / radius, theta, x, y);
	}

	function dorsal(x, y) {
		const end = TAIL_ROOT - 3;
		if (x < dorsalStart || x > end) return null;
		const t = (x - dorsalStart) / (end - dorsalStart);
		const top = -bodyEdge(x);
		const height = dorsalHeight * Math.sin(Math.PI * t ** 0.8) ** 0.7;
		if (y > top + 4 || y < top - height) return null;
		return finColor((top - y) / Math.max(height, 1), Math.atan2(y, x - 40), x, y);
	}

	function anal(x, y) {
		const start = -40;
		const end = TAIL_ROOT + 1;
		if (x < start || x > end) return null;
		const t = (x - start) / (end - start);
		const bottom = bodyEdge(x);
		const height = analHeight * Math.sin(Math.PI * t ** 0.7) ** 0.6;
		if (y < bottom - 4 || y > bottom + height) return null;
		return finColor((y - bottom) / Math.max(height, 1), Math.atan2(y, x - 20), x, y);
	}

	function pelvic(x, y) {
		if (!inRotatedEllipse(x, y, -48, 30 + pelvicLength, 6, pelvicLength, 0.3)) return null;
		return finColor(clamp((y - 30) / (2 * pelvicLength)), 0, x, y);
	}

	return {
		// Drawing units to the right of the body's center that the whole fish takes up, tail included.
		reach: TAIL_ROOT + tailRadius,
		background,
		sample(x, y, bg) {
			const eye = Math.hypot(x - EYE[0], y - EYE[1]);
			if (eye < 8.5) {
				if (Math.hypot(x - EYE[0] + 2.4, y - EYE[1] + 2.4) < 2.2) return WHITE;
				return eye < 5.5 ? [12, 12, 14] : [92, 78, 44];
			}
			if (x >= -BODY_LENGTH && x <= BODY_LENGTH && Math.abs(y) <= bodyEdge(x)) return bodyColor(x, y);
			const fin = pelvic(x, y) ?? anal(x, y) ?? dorsal(x, y) ?? caudal(x, y);
			return fin ? mix(bg, fin.color, fin.alpha) : bg;
		}
	};
}

/**
 * A PNG of the fish on a plain background, as a breeder's side-on photo.
 * @param {Parameters<typeof painter>[0]} fish
 * @param {{ maturity?: number, seed?: number }} [options]
 */
export function drawFish(fish, { maturity = 1, seed = 1 } = {}) {
	const paint = painter(fish, maturity, seed);
	const scale = 1.5 * (0.5 + 0.5 * maturity);
	const middle = (-BODY_LENGTH + paint.reach) / 2;
	const originX = WIDTH / 2 - middle * scale;
	const originY = HEIGHT / 2;
	const [top, bottom] = paint.background;

	const pixels = Buffer.alloc(WIDTH * HEIGHT * 3);
	for (let py = 0; py < HEIGHT; py++) {
		const bg = mix(top, bottom, py / HEIGHT);
		for (let px = 0; px < WIDTH; px++) {
			const x = (px - originX) / scale;
			const y = (py - originY) / scale;
			let color = bg;
			// Only the fish's box needs supersampling; the background is a smooth gradient.
			if (x > -BODY_LENGTH - 4 && x < paint.reach + 4 && Math.abs(y) < 190) {
				color = [0, 0, 0];
				for (const [ox, oy] of [
					[0.25, 0.25],
					[0.75, 0.25],
					[0.25, 0.75],
					[0.75, 0.75]
				]) {
					const sample = paint.sample((px + ox - originX) / scale, (py + oy - originY) / scale, bg);
					color[0] += sample[0] / 4;
					color[1] += sample[1] / 4;
					color[2] += sample[2] / 4;
				}
			}
			const i = (py * WIDTH + px) * 3;
			pixels[i] = color[0];
			pixels[i + 1] = color[1];
			pixels[i + 2] = color[2];
		}
	}
	return png(WIDTH, HEIGHT, pixels);
}

/** The hex colors the sample tag suggestions report, like the model's palette. */
export function paletteOf(fish) {
	const [base, sheen] = COLORS[fish.color] ?? COLORS.other;
	const hex = (color) => `#${color.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
	const fins = fish.color === 'cambodian' ? [196, 36, 44] : shade(base, 0.85);
	return { body: hex(base), fins: hex(fins), accent: hex(fins), iridescence: hex(sheen) };
}

/** An 8-bit RGB PNG. Each row uses the "Up" filter, which compresses smooth gradients well. */
function png(width, height, rgb) {
	const stride = width * 3;
	const raw = Buffer.alloc((stride + 1) * height);
	for (let y = 0; y < height; y++) {
		const row = y * (stride + 1);
		raw[row] = 2;
		for (let i = 0; i < stride; i++) {
			const above = y > 0 ? rgb[(y - 1) * stride + i] : 0;
			raw[row + 1 + i] = (rgb[y * stride + i] - above) & 0xff;
		}
	}
	const chunk = (type, data) => {
		const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
		const out = Buffer.alloc(body.length + 8);
		out.writeUInt32BE(data.length, 0);
		body.copy(out, 4);
		out.writeUInt32BE(crc32(body), body.length + 4);
		return out;
	};
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header[8] = 8; // bits per channel
	header[9] = 2; // RGB
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk('IHDR', header),
		chunk('IDAT', deflateSync(raw, { level: 9 })),
		chunk('IEND', Buffer.alloc(0))
	]);
}
