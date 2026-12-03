import { Color, Mesh, Vector3 } from 'three';
import type { MaterialKey } from '../materials.js';
import { lerp, random, type Random } from '../random.js';
import { addLeaf, occlude, PROFILES, Shape, vary, wanderPath, type LeafSpec } from '../shape.js';
import { measureShape, type BuildContext, type Model } from './model.js';

export type PlantKind =
	| 'anubias_nana'
	| 'java_fern'
	| 'crypt_wendtii'
	| 'amazon_sword'
	| 'vallisneria'
	| 'rotala'
	| 'ludwigia';

const GOLDEN = 2.39996;

/**
 * Leaves around a crown, as a rosette grows: each turned on from the last by the golden angle, the
 * outer (older) ones first. `leaf` is given each leaf's place and age, 1 the oldest to 0 the newest.
 */
function rosette(shape: Shape, rng: Random, count: number, origin: Vector3, spread: number, leaf: (age: number) => LeafSpec) {
	const start = rng() * Math.PI * 2;
	for (let i = 0; i < count; i++) {
		const age = 1 - i / Math.max(1, count - 1);
		const azimuth = start + i * GOLDEN + rng.range(-0.2, 0.2);
		const at = origin
			.clone()
			.add(new Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth)).multiplyScalar(spread * rng()));
		addLeaf(shape, leaf(age), at, azimuth);
	}
}

/** A creeping rhizome along x, with fine roots clinging below it, as anubias and java fern grow. */
function rhizome(shape: Shape, rng: Random, length: number, radius: number, color: string, roots: string): Vector3[] {
	const path = wanderPath(new Vector3(-length / 2, radius, 0), new Vector3(1, 0, 0), length, 10, 0.18, rng);
	const skin = new Color(color);
	shape.tube(path, (t) => radius * (1 - 0.3 * t), { sides: 8, capStart: true, capEnd: true, color: () => skin });
	const root = new Color(roots);
	const count = rng.int(5, 8);
	for (let k = 0; k < count; k++) {
		const from = path[1 + Math.floor(rng() * (path.length - 2))];
		const dir = new Vector3(rng.range(-0.6, 0.6), -1, rng.range(-0.8, 0.8));
		const strand = wanderPath(from, dir, rng.range(1.5, 3.5), 5, 0.5, rng);
		shape.tube(strand, (t) => 0.08 * (1 - 0.6 * t), { sides: 4, color: () => root });
	}
	return path;
}

/**
 * A stem plant's stem: straight up with a little lean, bending over to lie along the surface when it
 * reaches it, and trimmed a few cm past there, as a keeper would.
 */
function stemPath(rng: Random, base: Vector3, length: number, ceiling: number): Vector3[] {
	const step = 0.6;
	const path = [base.clone()];
	const dir = new Vector3(rng.range(-0.15, 0.15), 1, rng.range(-0.15, 0.15)).normalize();
	const lean = new Vector3(rng.range(-0.02, 0.02), 0, rng.range(-0.02, 0.02));
	const p = base.clone();
	let along = 0;
	let lying = 0;
	while (along < length && lying < 5) {
		if (p.y > ceiling - 1.4) {
			// At the surface: turn level.
			dir.y = Math.max(0, dir.y - 0.25);
			if (dir.y === 0) dir.add(lean.clone().multiplyScalar(10));
			lying += step;
		} else {
			dir.add(lean);
		}
		dir.normalize();
		p.addScaledVector(dir, step);
		path.push(p.clone());
		along += step;
	}
	return path;
}

type StemStyle = {
	stems: [number, number];
	length: [number, number];
	radius: number;
	/** Cm between pairs of leaves. */
	node: number;
	leaf: (t: number, rng: Random) => Omit<LeafSpec, 'base' | 'tip'>;
	/** Leaf colors low on the stem and at its top. */
	low: [string, string];
	high: [string, string];
	stem: [string, string];
	sway: number;
};

/** Stems with leaves in pairs, each pair turned a quarter from the last, greening low and blushing at the top. */
function stemPlant(shape: Shape, rng: Random, style: StemStyle, ceiling: number) {
	const count = rng.int(style.stems[0], style.stems[1]);
	for (let k = 0; k < count; k++) {
		const angle = (k / count) * Math.PI * 2 + rng.range(-0.4, 0.4);
		const out = k === 0 ? 0 : rng.range(0.8, 2.6);
		const base = new Vector3(Math.cos(angle) * out, -0.4, Math.sin(angle) * out);
		const length = rng.range(style.length[0], style.length[1]);
		const path = stemPath(rng, base, length, ceiling);
		const top = path.length - 1;
		const reach = Math.max(1, path[top].y);
		const swayAt = (y: number) => style.sway * Math.max(0, y / reach) ** 1.4;
		const stemLow = new Color(style.stem[0]);
		const stemHigh = new Color(style.stem[1]);
		const stemColor = new Color();
		shape.tube(path, (t) => style.radius * (1 - 0.35 * t), {
			sides: 5,
			capEnd: true,
			color: (t) => stemColor.copy(stemLow).lerp(stemHigh, t),
			sway: (p) => swayAt(p.y)
		});
		// Leaf pairs from a little above the substrate to the tip.
		let phase = rng() * Math.PI;
		const nodes = Math.floor((path.length * 0.6) / style.node);
		for (let n = 0; n < nodes; n++) {
			const t = (n + 1) / (nodes + 1);
			const at = path[Math.min(top, Math.round(t * top))];
			if (at.y < 1.2) continue;
			const next = path[Math.min(top, Math.round(t * top) + 1)];
			const heading = Math.atan2(-(next.z - at.z), next.x - at.x);
			const level = next.y - at.y < 0.12;
			phase += Math.PI / 2 + rng.range(-0.15, 0.15);
			const leaf = style.leaf(t, rng);
			const base = vary(new Color(style.low[0]).lerp(new Color(style.high[0]), t ** 1.6), 0.4, rng);
			const tip = vary(new Color(style.low[1]).lerp(new Color(style.high[1]), t ** 1.6), 0.4, rng);
			for (const side of [0, Math.PI]) {
				// Along a stem lying at the surface, leaves fan out to its sides.
				const azimuth = level ? heading + side + Math.PI / 2 : phase + side;
				addLeaf(shape, { ...leaf, base, tip, swayBase: swayAt(at.y), ceiling: ceiling - at.y }, at, azimuth);
			}
		}
	}
}

type Build = (shape: Shape, rng: Random, ceiling: number) => void;

const PLANTS: Record<PlantKind, { material: MaterialKey; build: Build }> = {
	// A low rhizome with broad, dark, glossy leaves on stalks.
	anubias_nana: {
		material: 'leafGloss',
		build(shape, rng, ceiling) {
			const path = rhizome(shape, rng, rng.range(6, 8), 0.45, '#4d4a2a', '#6b5b3f');
			const count = rng.int(7, 10);
			for (let k = 0; k < count; k++) {
				const t = 0.15 + (0.85 * k) / count;
				const at = path[Math.round(t * (path.length - 1))].clone();
				at.y += 0.25;
				const side = k % 2 ? 1 : -1;
				const azimuth = side * (Math.PI / 2 + rng.range(-0.7, 0.5)) + rng.range(-0.2, 0.2);
				addLeaf(
					shape,
					{
						length: rng.range(3.6, 5),
						width: rng.range(2.3, 3),
						petiole: rng.range(2, 3.2),
						profile: PROFILES.ovate,
						pitch: rng.range(0.85, 1.25),
						droop: rng.range(0.5, 0.85),
						fold: 0.18,
						twist: rng.range(-0.3, 0.3),
						ceiling,
						base: vary('#1c4826', 0.5, rng),
						tip: vary('#2a6332', 0.5, rng),
						edge: -0.15,
						sway: 0.25,
						rows: 12
					},
					at,
					azimuth
				);
			}
		}
	},
	// Tall, pointed leaves rising from a rhizome and arching over.
	java_fern: {
		material: 'leaf',
		build(shape, rng, ceiling) {
			const path = rhizome(shape, rng, rng.range(7, 9), 0.36, '#3c3a25', '#2b2218');
			const count = rng.int(8, 12);
			for (let k = 0; k < count; k++) {
				const t = 0.1 + (0.9 * k) / count;
				const at = path[Math.round(t * (path.length - 1))].clone();
				at.y += 0.2;
				addLeaf(
					shape,
					{
						length: rng.range(11, 17),
						width: rng.range(2, 3.1),
						petiole: rng.range(1, 1.8),
						profile: PROFILES.lance,
						pitch: rng.range(1.2, 1.45),
						droop: rng.range(1.0, 1.5),
						fold: 0.3,
						wave: { depth: 0.12, count: 5 },
						twist: rng.range(-0.4, 0.4),
						ceiling,
						base: vary('#2d5a2a', 0.5, rng),
						tip: vary('#4c7d38', 0.5, rng),
						edge: -0.2,
						sway: 1.2
					},
					at,
					rng() * Math.PI * 2
				);
			}
		}
	},
	// Bronze-green, wavy-edged leaves on long stalks, in a clump of two crowns.
	crypt_wendtii: {
		material: 'leaf',
		build(shape, rng, ceiling) {
			const crowns = [new Vector3(0, -0.3, 0), new Vector3(rng.range(2, 3.5) * rng.sign(), -0.3, rng.range(-2, 2))];
			crowns.forEach((origin, c) => {
				const scale = c === 0 ? 1 : 0.75;
				rosette(shape, rng, rng.int(c === 0 ? 10 : 6, c === 0 ? 13 : 8), origin, 0.6, (age) => ({
					length: rng.range(5, 7.5) * scale,
					width: rng.range(1.8, 2.5) * scale,
					petiole: rng.range(3, 5) * scale,
					profile: PROFILES.lance,
					pitch: lerp(1.35, 0.95, age),
					droop: rng.range(0.8, 1.2),
					fold: 0.2,
					wave: { depth: 0.18, count: 4 },
					twist: rng.range(-0.3, 0.3),
					ceiling,
					base: vary('#4b4a25', 0.6, rng),
					tip: vary('#6d5a2e', 0.6, rng),
					edge: -0.15,
					sway: 0.5,
					rows: 14
				}));
			});
		}
	},
	// A big rosette of long-stalked, sword-shaped leaves.
	amazon_sword: {
		material: 'leaf',
		build(shape, rng, ceiling) {
			rosette(shape, rng, rng.int(14, 18), new Vector3(0, -0.4, 0), 0.8, (age) => ({
				length: rng.range(15, 21) * lerp(0.75, 1, age),
				width: rng.range(3.5, 5),
				petiole: rng.range(9, 13) * lerp(0.8, 1, age),
				profile: PROFILES.lance,
				pitch: lerp(1.42, 1.1, age),
				droop: rng.range(1.0, 1.4),
				fold: 0.25,
				wave: { depth: 0.1, count: 3 },
				twist: rng.range(-0.25, 0.25),
				ceiling,
				base: vary('#3b7a2f', 0.5, rng),
				tip: vary('#5e9c3d', 0.5, rng),
				edge: -0.1,
				sway: 1.8,
				rows: 18
			}));
		}
	},
	// Ribbons from a few crowns along a runner, up to the surface and along it.
	vallisneria: {
		material: 'leaf',
		build(shape, rng, ceiling) {
			const crowns = rng.int(2, 3);
			for (let c = 0; c < crowns; c++) {
				const origin = new Vector3((c - (crowns - 1) / 2) * rng.range(3.5, 5), -0.4, rng.range(-1.5, 1.5));
				rosette(shape, rng, rng.int(6, 9), origin, 0.4, () => ({
					length: rng.range(26, 42),
					width: rng.range(0.7, 1),
					profile: PROFILES.ribbon,
					pitch: rng.range(1.42, 1.55),
					droop: rng.range(0.25, 0.6),
					twist: rng.range(1, 3) * rng.sign(),
					ceiling,
					base: vary('#4a7a33', 0.5, rng),
					tip: vary('#7aa24c', 0.5, rng),
					sway: 3.5,
					rows: 28,
					columns: 2
				}));
			}
		}
	},
	// Fine stems with small, narrow leaves, green below and pink at the tips.
	rotala: {
		material: 'leaf',
		build(shape, rng, ceiling) {
			stemPlant(
				shape,
				rng,
				{
					stems: [6, 9],
					length: [18, 26],
					radius: 0.12,
					node: 0.7,
					leaf: (t) => ({
						length: rng.range(1.1, 1.4) * (1 - 0.4 * t ** 2),
						width: 0.55,
						profile: PROFILES.narrow,
						pitch: 0.6,
						droop: 0.5,
						fold: 0.25,
						sway: 0.1,
						rows: 4,
						columns: 2
					}),
					low: ['#3f7a35', '#4f8a3b'],
					high: ['#c97a68', '#e09a8a'],
					stem: ['#5a7a3a', '#c4806a'],
					sway: 0.9
				},
				ceiling
			);
		}
	},
	// Sturdier stems with round leaves, olive below and copper-red toward the top.
	ludwigia: {
		material: 'leaf',
		build(shape, rng, ceiling) {
			stemPlant(
				shape,
				rng,
				{
					stems: [5, 7],
					length: [22, 30],
					radius: 0.18,
					node: 1.1,
					leaf: (t) => ({
						length: rng.range(2, 2.6) * (1 - 0.3 * t ** 2),
						width: rng.range(1.1, 1.4),
						profile: PROFILES.ovate,
						pitch: 0.35,
						droop: 0.35,
						fold: 0.2,
						sway: 0.15,
						rows: 6,
						columns: 3
					}),
					low: ['#4f6e2c', '#5d7a33'],
					high: ['#9c4630', '#b85a3a'],
					stem: ['#6b5a32', '#8a4a32'],
					sway: 1
				},
				ceiling
			);
		}
	}
};

/** A plant, its leaves picked by its seed, bending over where it meets the surface. */
export function buildPlant(kind: PlantKind, seed: number, { materials, ceiling }: BuildContext): Model {
	const plant = PLANTS[kind];
	const rng = random(seed);
	const shape = new Shape();
	plant.build(shape, rng, ceiling);
	const { radius, height } = measureShape(shape);
	const geometry = shape.build();
	occlude(geometry, { under: 0.3, ground: 2.5 });
	const mesh = new Mesh(geometry, materials[plant.material]);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	return { object: mesh, radius, height, dispose: () => geometry.dispose() };
}
