import { CanvasTexture, LinearSRGBColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import type { SubstrateKind } from '#lib/tanks/layout.js';
import { random } from './random.js';

/** The size of one tile of substrate, in cm. */
export const TILE_CM = 10;
const SIZE = 512;

type Grain = { x: number; y: number; rx: number; ry: number; turn: number; color: string; height: number };

/** How each substrate's grains look: their size in cm, colors, and how many per tile. */
const GRAINS: Record<SubstrateKind, { count: number; size: [number, number]; round: number; colors: string[]; gap: string }> = {
	// Aqua soil: dark brown granules, 2 to 4 mm.
	soil: { count: 2600, size: [0.18, 0.36], round: 0.85, colors: ['#3a2a1f', '#2e2119', '#453325', '#251a13', '#4a3727', '#33261c'], gap: '#140e0a' },
	// Sand: fine pale grains.
	sand: { count: 26000, size: [0.035, 0.08], round: 0.75, colors: ['#d8c6a2', '#cbb68f', '#e3d5b8', '#bca57d', '#9c8a68', '#efe7d6'], gap: '#b8a47f' },
	// Smooth gravel: mixed pebbles, 3 to 7 mm.
	gravel: { count: 900, size: [0.3, 0.7], round: 0.7, colors: ['#8d877f', '#a69a86', '#6f6a63', '#b9ad97', '#5c574f', '#9a8a74', '#c4bcae'], gap: '#3b3833' }
};

/**
 * A tile of substrate: its colors, and a normal map so each grain catches the light. Grains that
 * cross an edge are drawn again on the other side, so tiles meet without a seam.
 */
export function substrateTextures(kind: SubstrateKind): { map: Texture; normalMap: Texture } {
	const spec = GRAINS[kind];
	const rng = random(kind.length * 7919 + 17);
	const px = SIZE / TILE_CM;
	const grains: Grain[] = [];
	for (let i = 0; i < spec.count; i++) {
		const size = rng.range(spec.size[0], spec.size[1]) * px;
		const color = rng.pick(spec.colors).slice(0, 7);
		grains.push({
			x: rng() * SIZE,
			y: rng() * SIZE,
			rx: size / 2,
			ry: (size / 2) * rng.range(spec.round, 1),
			turn: rng() * Math.PI,
			color,
			height: rng.range(0.6, 1)
		});
	}

	const color = canvas();
	const height = canvas();
	const c = color.getContext('2d')!;
	const h = height.getContext('2d')!;
	c.fillStyle = spec.gap;
	c.fillRect(0, 0, SIZE, SIZE);
	h.fillStyle = '#000';
	h.fillRect(0, 0, SIZE, SIZE);

	for (const grain of grains) {
		for (const dx of [-SIZE, 0, SIZE]) {
			for (const dy of [-SIZE, 0, SIZE]) {
				const x = grain.x + dx;
				const y = grain.y + dy;
				if (x + grain.rx < 0 || x - grain.rx > SIZE || y + grain.rx < 0 || y - grain.rx > SIZE) continue;
				// Each grain lit from above, a little darker at its rim.
				c.save();
				c.translate(x, y);
				c.rotate(grain.turn);
				c.scale(1, grain.ry / grain.rx);
				const shade = c.createRadialGradient(-grain.rx * 0.3, -grain.rx * 0.3, grain.rx * 0.1, 0, 0, grain.rx);
				shade.addColorStop(0, lighten(grain.color, 0.18));
				shade.addColorStop(0.7, grain.color);
				shade.addColorStop(1, lighten(grain.color, -0.35));
				c.fillStyle = shade;
				c.beginPath();
				c.arc(0, 0, grain.rx, 0, Math.PI * 2);
				c.fill();
				c.restore();

				h.save();
				h.translate(x, y);
				h.rotate(grain.turn);
				h.scale(1, grain.ry / grain.rx);
				const dome = h.createRadialGradient(0, 0, 0, 0, 0, grain.rx);
				const top = Math.round(255 * grain.height);
				dome.addColorStop(0, `rgb(${top},${top},${top})`);
				dome.addColorStop(1, 'rgb(0,0,0)');
				h.fillStyle = dome;
				h.beginPath();
				h.arc(0, 0, grain.rx, 0, Math.PI * 2);
				h.fill();
				h.restore();
			}
		}
	}

	const map = new CanvasTexture(color);
	map.colorSpace = SRGBColorSpace;
	const normalMap = new CanvasTexture(normalsFrom(height, kind === 'sand' ? 1.5 : 3));
	normalMap.colorSpace = LinearSRGBColorSpace;
	for (const texture of [map, normalMap]) {
		texture.wrapS = texture.wrapT = RepeatWrapping;
		texture.anisotropy = 8;
	}
	return { map, normalMap };
}

/** A normal map from a height map: the slope at each pixel, wrapping at the edges. */
function normalsFrom(source: HTMLCanvasElement, strength: number): HTMLCanvasElement {
	const { width, height } = source;
	const heights = source.getContext('2d')!.getImageData(0, 0, width, height).data;
	const out = canvas(width, height);
	const context = out.getContext('2d')!;
	const image = context.createImageData(width, height);
	const at = (x: number, y: number) => heights[(((y + height) % height) * width + ((x + width) % width)) * 4] / 255;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
			const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
			const length = Math.hypot(dx, dy, 1);
			const i = (y * width + x) * 4;
			image.data[i] = Math.round((0.5 - (0.5 * dx) / length) * 255);
			image.data[i + 1] = Math.round((0.5 + (0.5 * dy) / length) * 255);
			image.data[i + 2] = Math.round((0.5 + 0.5 / length) * 255);
			image.data[i + 3] = 255;
		}
	}
	context.putImageData(image, 0, 0);
	return out;
}

/** A soft round shadow, dark in the middle and fading out, for under the tank. */
export function contactShadow(): Texture {
	const size = 256;
	const shadow = canvas(size, size);
	const context = shadow.getContext('2d')!;
	const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
	gradient.addColorStop(0, 'rgba(0,0,0,0.55)');
	gradient.addColorStop(0.55, 'rgba(0,0,0,0.25)');
	gradient.addColorStop(1, 'rgba(0,0,0,0)');
	context.fillStyle = gradient;
	context.fillRect(0, 0, size, size);
	const texture = new CanvasTexture(shadow);
	texture.colorSpace = SRGBColorSpace;
	return texture;
}

/** A cholla's skin: a lattice of diamond-shaped holes between woody strands. */
export function chollaHoles(): Texture {
	const size = 256;
	const out = canvas(size, size);
	const context = out.getContext('2d')!;
	context.fillStyle = '#fff';
	context.fillRect(0, 0, size, size);
	context.fillStyle = '#000';
	const rng = random(42);
	const columns = 4;
	const rows = 6;
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			const x = ((c + (r % 2) * 0.5) / columns) * size;
			const y = (r / rows) * size;
			const w = (size / columns) * rng.range(0.22, 0.34);
			const h = (size / rows) * rng.range(0.55, 0.8);
			for (const dx of [-size, 0, size]) {
				context.beginPath();
				context.moveTo(x + dx, y - h / 2);
				context.quadraticCurveTo(x + dx + w * 0.7, y - h * 0.1, x + dx, y + h / 2);
				context.quadraticCurveTo(x + dx - w * 0.7, y - h * 0.1, x + dx, y - h / 2);
				context.fill();
			}
		}
	}
	const texture = new CanvasTexture(out);
	texture.wrapS = texture.wrapT = RepeatWrapping;
	return texture;
}

function canvas(width = SIZE, height = SIZE): HTMLCanvasElement {
	const element = document.createElement('canvas');
	element.width = width;
	element.height = height;
	return element;
}

/** A hex color made lighter (positive) or darker (negative). */
function lighten(hex: string, amount: number): string {
	const n = parseInt(hex.slice(1, 7), 16);
	const channel = (shift: number) => {
		const value = (n >> shift) & 255;
		const next = amount >= 0 ? value + (255 - value) * amount : value * (1 + amount);
		return Math.round(Math.min(255, Math.max(0, next)));
	};
	return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
}
