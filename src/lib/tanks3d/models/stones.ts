import { BufferAttribute, Color, IcosahedronGeometry, Mesh, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CATALOG } from '#lib/tanks/catalog.js';
import type { MaterialKey } from '../materials.js';
import { cells3, fbm, noise3, random, smoothstep } from '../random.js';
import type { BuildContext, Model } from './model.js';

export type StoneKind = 'dragon_stone' | 'seiryu_stone' | 'lava_rock' | 'river_stone';

type Style = {
	detail: number;
	/** Proportions before fitting to the catalog size. */
	stretch: [number, number, number];
	lumps: number;
	lumpScale: number;
	/** Flat faces, cut by planes this far from the middle. */
	cuts: number;
	cutAt: [number, number];
	/** Holes, as dragon stone has. */
	pits?: { amount: number; scale: number; size: number };
	/** Grooves along the grain, as seiryu has. */
	ridges?: { amount: number; frequency: number };
	/** Small pores, as lava rock has. */
	pores?: { amount: number; scale: number };
	colors: { base: string[]; dark: string; light: string; vein?: string };
	material: MaterialKey;
	/** How much of its height sits under the substrate. */
	embed: number;
};

const STYLES: Record<StoneKind, Style> = {
	dragon_stone: {
		detail: 5,
		stretch: [1.15, 0.85, 1],
		lumps: 0.2,
		lumpScale: 1.3,
		cuts: 3,
		cutAt: [0.62, 0.85],
		pits: { amount: 0.2, scale: 2.4, size: 0.4 },
		colors: { base: ['#8d7150', '#7c6243', '#9a8160'], dark: '#3f3123', light: '#b59b76' },
		material: 'stoneRough',
		embed: 0.12
	},
	seiryu_stone: {
		detail: 5,
		stretch: [0.9, 1.2, 0.78],
		lumps: 0.1,
		lumpScale: 1.5,
		cuts: 8,
		cutAt: [0.5, 0.78],
		ridges: { amount: 0.06, frequency: 10 },
		colors: { base: ['#6f7579', '#61676b', '#7b8184'], dark: '#3a3f42', light: '#8e9497', vein: '#dcdad2' },
		material: 'stone',
		embed: 0.16
	},
	lava_rock: {
		detail: 4,
		stretch: [1, 0.85, 0.95],
		lumps: 0.24,
		lumpScale: 1.8,
		cuts: 1,
		cutAt: [0.7, 0.85],
		pores: { amount: 0.07, scale: 6.5 },
		colors: { base: ['#4b3631', '#3c2d2a', '#5a3b32'], dark: '#1b1413', light: '#6b4a3e' },
		material: 'stoneRough',
		embed: 0.1
	},
	river_stone: {
		detail: 4,
		stretch: [1.25, 0.6, 1],
		lumps: 0.05,
		lumpScale: 1,
		cuts: 0,
		cutAt: [0.8, 0.9],
		colors: { base: ['#8b857b', '#7a756d', '#9b9283', '#6d6a64', '#a39a8b'], dark: '#57534c', light: '#b3ab9d' },
		material: 'stoneSmooth',
		embed: 0.08
	}
};

/**
 * A stone: a sphere pushed into lumps, cut flat in places, then pitted, grooved or pored by its
 * kind, and fitted to its catalog size with its base a little under the substrate.
 */
export function buildStone(kind: StoneKind, seed: number, { materials }: BuildContext): Model {
	const style = STYLES[kind];
	const rng = random(seed);
	const noise = noise3(seed);
	const cells = cells3(seed + 1);
	const base = new IcosahedronGeometry(1, style.detail);
	base.deleteAttribute('normal');
	base.deleteAttribute('uv');
	const geometry = mergeVertices(base);
	base.dispose();

	const stretch = new Vector3(...style.stretch).multiply(
		new Vector3(rng.around(1, 0.18), rng.around(1, 0.18), rng.around(1, 0.18))
	);
	const planes = Array.from({ length: style.cuts }, () => {
		// Mostly the sides and top: a stone's underside is buried anyway.
		const normal = new Vector3(rng.normal(), Math.abs(rng.normal()) * 0.8, rng.normal()).normalize();
		return { normal, at: rng.range(...style.cutAt) };
	});
	const grain = new Vector3(rng.normal() * 0.3, 1, rng.normal() * 0.3).normalize();

	const position = geometry.getAttribute('position') as BufferAttribute;
	const count = position.count;
	const hollows = new Float32Array(count);
	const veins = new Float32Array(count);
	const p = new Vector3();
	const v = new Vector3();
	const bottom = -0.62;
	for (let i = 0; i < count; i++) {
		p.fromBufferAttribute(position, i).normalize();
		let r = 1 + style.lumps * fbm(noise, p.x * style.lumpScale + 3, p.y * style.lumpScale, p.z * style.lumpScale, 4);
		let hollow = 0;
		if (style.pits) {
			const c = cells(p.x * style.pits.scale + 5, p.y * style.pits.scale, p.z * style.pits.scale);
			const pit = 1 - smoothstep(0, style.pits.size, c);
			r -= style.pits.amount * pit * pit;
			hollow = Math.max(hollow, pit);
		}
		if (style.ridges) {
			const along = p.dot(grain) * style.ridges.frequency + 2.5 * fbm(noise, p.x * 2, p.y * 2, p.z * 2, 2);
			const groove = Math.abs(Math.sin(along)) ** 4;
			r -= style.ridges.amount * groove;
			hollow = Math.max(hollow, groove * 0.5);
		}
		if (style.pores) {
			const pore = Math.max(0, -noise(p.x * style.pores.scale, p.y * style.pores.scale, p.z * style.pores.scale) - 0.25);
			r -= style.pores.amount * pore * 3;
			hollow = Math.max(hollow, Math.min(1, pore * 4));
		}
		v.copy(p).multiplyScalar(r).multiply(stretch);
		for (const plane of planes) {
			const over = v.dot(plane.normal) - plane.at * stretch.length() * 0.58;
			if (over > 0) v.addScaledVector(plane.normal, -over * 0.94);
		}
		// A flat-ish base to sit on.
		const floor = bottom * stretch.y;
		if (v.y < floor) v.y = floor + (v.y - floor) * 0.2;
		position.setXYZ(i, v.x, v.y, v.z);
		hollows[i] = hollow;
		if (style.colors.vein) {
			const vein = Math.abs(fbm(noise, p.x * 2.2 + 11, p.y * 2.2, p.z * 2.2, 3));
			veins[i] = 1 - smoothstep(0.015, 0.05, vein);
		}
	}

	// Fitted to the catalog size, a little sunk into the substrate.
	geometry.computeBoundingBox();
	const box = geometry.boundingBox!;
	const size = box.getSize(new Vector3());
	const { w, h, d } = CATALOG[kind].dims;
	const fit = new Vector3(w / size.x, h / size.y, d / size.z);
	const center = box.getCenter(new Vector3());
	for (let i = 0; i < count; i++) {
		p.fromBufferAttribute(position, i).sub(center).multiply(fit);
		position.setXYZ(i, p.x, p.y + h / 2 - style.embed * h, p.z);
	}
	geometry.computeVertexNormals();

	// Colors: blended tones, darker in hollows and underneath, veins where seiryu has them.
	const normal = geometry.getAttribute('normal') as BufferAttribute;
	const colors = new Float32Array(count * 3);
	const tones = style.colors.base.map((hex) => new Color(hex));
	const dark = new Color(style.colors.dark);
	const light = new Color(style.colors.light);
	const vein = style.colors.vein ? new Color(style.colors.vein) : undefined;
	const color = new Color();
	for (let i = 0; i < count; i++) {
		p.fromBufferAttribute(position, i);
		const blend = (fbm(noise, p.x * 0.18, p.y * 0.18, p.z * 0.18, 3) + 1) / 2;
		const index = Math.min(tones.length - 1, Math.floor(blend * tones.length));
		color.copy(tones[index]).lerp(tones[(index + 1) % tones.length], (blend * tones.length) % 1);
		const speck = fbm(noise, p.x * 1.4 + 7, p.y * 1.4, p.z * 1.4, 2);
		color.lerp(speck > 0 ? light : dark, Math.abs(speck) * 0.5);
		color.lerp(dark, hollows[i] * 0.75);
		const up = normal.getY(i);
		color.multiplyScalar(0.72 + 0.28 * smoothstep(-0.8, 0.6, up));
		if (vein) color.lerp(vein, veins[i] * 0.85);
		colors.set([color.r, color.g, color.b], i * 3);
	}
	geometry.setAttribute('color', new BufferAttribute(colors, 3));
	// Its bounds again, as fitted: picking skips a stone wherever the pointer misses them.
	geometry.computeBoundingBox();
	geometry.computeBoundingSphere();

	const mesh = new Mesh(geometry, materials[style.material]);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	return {
		object: mesh,
		radius: Math.max(w, d) / 2,
		height: h * (1 - style.embed),
		dispose: () => geometry.dispose()
	};
}
