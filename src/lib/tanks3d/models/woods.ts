import { Color, Mesh, Vector3 } from 'three';
import { CATALOG } from '#lib/tanks/catalog.js';
import type { MaterialKey } from '../materials.js';
import { fbm, lerp, noise3, random, smoothstep, type Noise3, type Random } from '../random.js';
import { occlude, Shape, wanderPath } from '../shape.js';
import { fitShape, type BuildContext, type Model } from './model.js';

export type WoodKind = 'malaysian_driftwood' | 'mopani_wood' | 'spider_wood' | 'manzanita' | 'cholla_wood';

/** How a wood's surface looks: its colors, and how lumpy and grooved it is. */
type Bark = {
	/** Tones, blended over broad patches. */
	tones: string[];
	/** In grooves and hollows. */
	dark: string;
	/** On ridges. */
	light: string;
	/** A second color in big patches, as mopani's two tones. */
	patch?: { color: string; scale: number; amount: number };
	/** Bumps, as a share of the radius, and how many per cm. */
	lumps: number;
	lumpScale: number;
	/** Grooves along the grain, as a share of the radius, and how many around. */
	grooves: number;
	grooveCount: number;
};

/** A length of wood: its path, and its radius at the start and the end. */
type Limb = { path: Vector3[]; r0: number; r1: number; capStart?: boolean };

type Growth = {
	/** Cm between points along a limb. */
	step: number;
	wander: number;
	/** Pulls each limb a little each step: up toward the light, or down along the substrate. */
	pull: Vector3;
	/** How far a branch turns off its parent (radians), how many grow from each limb, and how
	 * long they are as a share of it. */
	spread: [number, number];
	children: [number, number];
	shrink: [number, number];
	minRadius: number;
};

function pointAt(path: Vector3[], t: number): { p: Vector3; dir: Vector3 } {
	const f = t * (path.length - 1);
	const i = Math.min(path.length - 2, Math.floor(f));
	const p = path[i].clone().lerp(path[i + 1], f - i);
	const dir = path[i + 1].clone().sub(path[i]).normalize();
	return { p, dir };
}

/** A limb and, `depth` times over, the branches growing from it. */
function grow(
	rng: Random,
	start: Vector3,
	direction: Vector3,
	length: number,
	r0: number,
	r1: number,
	depth: number,
	growth: Growth,
	out: Limb[]
) {
	const count = Math.max(3, Math.round(length / growth.step));
	const path = wanderPath(start, direction, length, count, growth.wander, rng, growth.pull);
	out.push({ path, r0, r1 });
	if (depth <= 0) return;
	const children = rng.int(growth.children[0], growth.children[1]);
	for (let k = 0; k < children; k++) {
		const t = rng.range(0.3, 0.9);
		const { p, dir } = pointAt(path, t);
		const radius = lerp(r0, r1, t);
		const childR0 = radius * rng.range(0.6, 0.85);
		if (childR0 < growth.minRadius) continue;
		const axis = new Vector3(rng.normal(), rng.normal(), rng.normal()).cross(dir).normalize();
		const turned = dir.clone().applyAxisAngle(axis, rng.range(growth.spread[0], growth.spread[1]));
		grow(
			rng,
			p,
			turned,
			length * rng.range(growth.shrink[0], growth.shrink[1]),
			childR0,
			Math.max(growth.minRadius * 0.6, childR0 * 0.3),
			depth - 1,
			growth,
			out
		);
	}
}

/** Wood's limbs as tubes, lumpy and grooved by its bark, colored by tone, patch and groove. */
function barkTubes(shape: Shape, limbs: Limb[], bark: Bark, noise: Noise3, sides: number) {
	const tones = bark.tones.map((hex) => new Color(hex));
	const dark = new Color(bark.dark);
	const light = new Color(bark.light);
	const patch = bark.patch ? new Color(bark.patch.color) : undefined;
	const color = new Color();
	// What the last vertex's bump was, for its color: the tube asks for one right after the other.
	let groove = 0;
	let lump = 0;
	for (const limb of limbs) {
		const swell = noise(limb.path[0].x * 0.3, limb.path[0].y * 0.3, limb.path[0].z * 0.3) * 0.2;
		shape.tube(limb.path, (t) => lerp(limb.r0, limb.r1, t ** 0.8) * (1 + swell * Math.sin(t * Math.PI * 3)), {
			sides,
			capStart: limb.capStart ?? true,
			capEnd: true,
			bump: (p, _t, angle) => {
				const s = bark.lumpScale;
				lump = fbm(noise, p.x * s, p.y * s, p.z * s, 3);
				const wobble = noise(p.x * 0.15, p.y * 0.15, p.z * 0.15) * 3;
				groove = Math.abs(Math.sin(angle * (bark.grooveCount / 2) + wobble)) ** 6;
				return bark.lumps * lump - bark.grooves * groove;
			},
			color: (_t, _angle, p) => {
				const blend = (fbm(noise, p.x * 0.09 + 9, p.y * 0.09, p.z * 0.09, 3) + 1) / 2;
				const index = Math.min(tones.length - 1, Math.floor(blend * tones.length));
				color.copy(tones[index]).lerp(tones[(index + 1) % tones.length], (blend * tones.length) % 1);
				if (patch && bark.patch) {
					const s = bark.patch.scale;
					const amount = smoothstep(-0.05, 0.12, fbm(noise, p.x * s + 31, p.y * s, p.z * s, 3));
					color.lerp(patch, amount * bark.patch.amount);
				}
				color.lerp(light, Math.max(0, lump) * 0.6);
				color.lerp(dark, groove * 0.55 + Math.max(0, -lump) * 0.5);
				return color;
			}
		});
	}
}

type WoodStyle = {
	bark: Bark;
	material: MaterialKey;
	sides: number;
	embed: number;
	limbs(rng: Random): Limb[];
};

const STYLES: Record<Exclude<WoodKind, 'cholla_wood'>, WoodStyle> = {
	// A dark, gnarled log lying low, with a few thick stubs rising from it.
	malaysian_driftwood: {
		bark: {
			tones: ['#3a2618', '#2f1f14', '#4a3020'],
			dark: '#150d08',
			light: '#6e4c31',
			lumps: 0.22,
			lumpScale: 0.2,
			grooves: 0.14,
			grooveCount: 9
		},
		material: 'wood',
		sides: 14,
		embed: 0.1,
		limbs(rng) {
			const limbs: Limb[] = [];
			const log = wanderPath(
				new Vector3(-12, 2.4, rng.range(-1, 1)),
				new Vector3(1, rng.range(0.05, 0.25), rng.range(-0.25, 0.25)),
				26,
				16,
				0.22,
				rng,
				new Vector3(0, -0.012, 0)
			);
			limbs.push({ path: log, r0: 3.1, r1: 1.5 });
			const growth: Growth = {
				step: 1.2,
				wander: 0.45,
				pull: new Vector3(0, 0.02, 0),
				spread: [0.4, 0.8],
				children: [0, 1],
				shrink: [0.45, 0.65],
				minRadius: 0.45
			};
			const stubs = rng.int(2, 3);
			for (let k = 0; k < stubs; k++) {
				const { p } = pointAt(log, rng.range(0.2, 0.8));
				const up = new Vector3(rng.range(-0.6, 0.6), 1, rng.range(-0.5, 0.5));
				grow(rng, p, up, rng.range(7, 11), rng.range(1.5, 2.1), 0.55, 1, growth, limbs);
			}
			return limbs;
		}
	},
	// Fused, twisting lobes, smooth and two-toned.
	mopani_wood: {
		bark: {
			tones: ['#4a2c18', '#3d2413', '#56341d'],
			dark: '#1c0f07',
			light: '#7a5234',
			patch: { color: '#b98d5c', scale: 0.11, amount: 1 },
			lumps: 0.3,
			lumpScale: 0.16,
			grooves: 0.03,
			grooveCount: 6
		},
		material: 'woodSmooth',
		sides: 14,
		embed: 0.12,
		limbs(rng) {
			const limbs: Limb[] = [];
			const middle = new Vector3(0, 3.2, 0);
			const lobes = rng.int(3, 4);
			for (let k = 0; k < lobes; k++) {
				const angle = (k / lobes) * Math.PI * 2 + rng.range(-0.4, 0.4);
				const dir = new Vector3(Math.cos(angle), k === 0 ? 0.9 : rng.range(-0.15, 0.35), Math.sin(angle));
				const path = wanderPath(middle, dir, rng.range(6, 9), 8, 0.5, rng, new Vector3(0, -0.01, 0));
				limbs.push({ path, r0: rng.range(2.6, 3.2), r1: rng.range(1.2, 1.8) });
			}
			return limbs;
		}
	},
	// Thin, pale roots, branching up and out from a knot at the base.
	spider_wood: {
		bark: {
			tones: ['#9c7b55', '#8a6a48', '#a88a62'],
			dark: '#4a3622',
			light: '#c9ad85',
			lumps: 0.12,
			lumpScale: 0.6,
			grooves: 0.08,
			grooveCount: 5
		},
		material: 'wood',
		sides: 6,
		embed: 0.05,
		limbs(rng) {
			const limbs: Limb[] = [];
			const growth: Growth = {
				step: 1.1,
				wander: 0.6,
				pull: new Vector3(0, 0.025, 0),
				spread: [0.3, 0.9],
				children: [1, 2],
				shrink: [0.45, 0.7],
				minRadius: 0.12
			};
			const roots = rng.int(7, 10);
			for (let k = 0; k < roots; k++) {
				const angle = (k / roots) * Math.PI * 2 + rng.range(-0.3, 0.3);
				const out = rng.range(0.5, 1);
				const dir = new Vector3(Math.cos(angle) * out, rng.range(0.6, 1.3), Math.sin(angle) * out);
				const start = new Vector3(rng.range(-1.5, 1.5), 0.6, rng.range(-1.5, 1.5));
				grow(rng, start, dir, rng.range(12, 20), rng.range(0.6, 0.95), 0.14, 2, growth, limbs);
			}
			return limbs;
		}
	},
	// A little tree: a smooth, reddish trunk forking into branches.
	manzanita: {
		bark: {
			tones: ['#7b3d24', '#8c4a2b', '#6b321d'],
			dark: '#3a1a0e',
			light: '#b46e45',
			patch: { color: '#7d6c5d', scale: 0.35, amount: 0.45 },
			lumps: 0.06,
			lumpScale: 0.4,
			grooves: 0.03,
			grooveCount: 6
		},
		material: 'woodSmooth',
		sides: 9,
		embed: 0.04,
		limbs(rng) {
			const limbs: Limb[] = [];
			const growth: Growth = {
				step: 1,
				wander: 0.3,
				pull: new Vector3(0, 0.03, 0),
				spread: [0.35, 0.85],
				children: [2, 3],
				shrink: [0.5, 0.72],
				minRadius: 0.18
			};
			const lean = new Vector3(rng.range(-0.25, 0.25), 1, rng.range(-0.25, 0.25));
			grow(rng, new Vector3(0, 0, 0), lean, rng.range(11, 13), 1.6, 0.75, 3, growth, limbs);
			return limbs;
		}
	}
};

/** A piece of wood, its shape picked by its seed, at its catalog size. */
export function buildWood(kind: WoodKind, seed: number, { materials }: BuildContext): Model {
	if (kind === 'cholla_wood') return buildCholla(seed, materials);
	const style = STYLES[kind];
	const rng = random(seed);
	const noise = noise3(seed + 7);
	const shape = new Shape();
	barkTubes(shape, style.limbs(rng), style.bark, noise, style.sides);
	const { radius, height } = fitShape(shape, CATALOG[kind].dims, style.embed);
	const geometry = shape.build();
	occlude(geometry, { under: 0.4, ground: 2 });
	const mesh = new Mesh(geometry, materials[style.material]);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	return { object: mesh, radius, height, dispose: () => geometry.dispose() };
}

/** Cholla: a hollow, holed cactus skeleton lying on its side. */
function buildCholla(seed: number, materials: BuildContext['materials']): Model {
	const rng = random(seed);
	const noise = noise3(seed + 3);
	const shape = new Shape();
	const path = wanderPath(new Vector3(-8, 2, 0), new Vector3(1, 0, rng.range(-0.1, 0.1)), 16, 20, 0.08, rng);
	const tan = new Color('#b8956a');
	const dark = new Color('#6e4f31');
	const color = new Color();
	shape.tube(path, (t) => 1.9 * (1 + 0.08 * Math.sin(t * 9 + seed)), {
		sides: 20,
		bump: (p) => 0.06 * noise(p.x * 0.8, p.y * 0.8, p.z * 0.8),
		color: (_t, angle, p) => {
			const streak = Math.abs(Math.sin(angle * 4 + noise(p.x * 0.3, 0, 0) * 2)) ** 8;
			return color.copy(tan).lerp(dark, streak * 0.5 + Math.max(0, noise(p.x * 0.5, p.y, p.z)) * 0.4);
		}
	});
	const { radius, height } = fitShape(shape, CATALOG.cholla_wood.dims, 0.12);
	const geometry = shape.build();
	occlude(geometry, { under: 0.35, ground: 1 });
	const mesh = new Mesh(geometry, materials.cholla);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	return { object: mesh, radius, height, dispose: () => geometry.dispose() };
}
