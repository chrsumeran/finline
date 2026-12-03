import { Color, Group, Mesh, Vector3 } from 'three';
import { CATALOG } from '#lib/tanks/catalog.js';
import { noise3, random, type Random } from '../random.js';
import { addLeaf, PROFILES, Shape, vary, wanderPath } from '../shape.js';
import { scatter } from './carpets.js';
import type { BuildContext, Model } from './model.js';

export type FloatingKind = 'frogbit' | 'red_root_floaters' | 'salvinia';

/** Leaves float just on the water, so the surface never flickers through them. */
const FLOAT = 0.06;

/** Fine roots hanging from a point on the surface, drifting with the water. */
function roots(shape: Shape, rng: Random, from: Vector3, count: number, length: [number, number], radius: number, color: string) {
	const tone = new Color(color);
	for (let k = 0; k < count; k++) {
		const dir = new Vector3(rng.range(-0.3, 0.3), -1, rng.range(-0.3, 0.3));
		const reach = rng.range(length[0], length[1]);
		const path = wanderPath(from.clone().setY(-0.1), dir, reach, Math.max(4, Math.round(reach / 0.8)), 0.3, rng);
		shape.tube(path, (t) => radius * (1 - 0.6 * t), {
			sides: 3,
			color: () => tone,
			sway: (p) => 0.5 * Math.min(1, -p.y / reach) ** 1.2
		});
	}
}

type Rosette = {
	count: [number, number];
	leaves: [number, number];
	length: [number, number];
	colors: [string, string];
	edge: number;
	roots: { count: [number, number]; length: [number, number]; radius: number; color: string };
	/** Runners joining the rosettes. */
	runner?: string;
};

const ROSETTES: Record<Exclude<FloatingKind, 'salvinia'>, Rosette> = {
	// Round, glossy leaves in rosettes, with long white roots.
	frogbit: {
		count: [7, 10],
		leaves: [3, 6],
		length: [1.5, 2.4],
		colors: ['#3a7630', '#5c9a44'],
		edge: -0.1,
		roots: { count: [4, 8], length: [4, 9], radius: 0.035, color: '#ddd9c6' },
		runner: '#8fa86e'
	},
	// Small round leaves, blushing red at the edges, with short red roots.
	red_root_floaters: {
		count: [12, 18],
		leaves: [4, 7],
		length: [0.8, 1.2],
		colors: ['#5b8a35', '#9a4a36'],
		edge: -0.2,
		roots: { count: [3, 5], length: [1.5, 3.5], radius: 0.03, color: '#9c3a2a' }
	}
};

function buildRosettes(kind: Exclude<FloatingKind, 'salvinia'>, rng: Random, leaves: Shape, hanging: Shape) {
	const style = ROSETTES[kind];
	const { w, d } = CATALOG[kind].dims;
	const centers = scatter(rng, noise3(rng.int(0, 9999)), w, d, rng.int(style.count[0], style.count[1]));
	const points = centers.map(({ x, z }) => new Vector3(x, FLOAT, z));
	for (const center of points) {
		const count = rng.int(style.leaves[0], style.leaves[1]);
		const start = rng() * Math.PI * 2;
		for (let k = 0; k < count; k++) {
			const size = rng.range(style.length[0], style.length[1]);
			addLeaf(
				leaves,
				{
					length: size,
					width: size * rng.range(0.9, 1.05),
					petiole: size * 0.15,
					profile: PROFILES.round,
					pitch: 0.04,
					droop: 0.04,
					fold: 0.12,
					base: vary(style.colors[0], 0.5, rng),
					tip: vary(style.colors[1], 0.5, rng),
					edge: style.edge,
					rows: 8,
					columns: 4
				},
				center,
				start + (k / count) * Math.PI * 2 + rng.range(-0.3, 0.3)
			);
		}
		roots(hanging, rng, center, rng.int(style.roots.count[0], style.roots.count[1]), style.roots.length, style.roots.radius, style.roots.color);
	}
	if (style.runner) {
		const runner = new Color(style.runner);
		for (let i = 1; i < points.length; i++) {
			const from = points[i];
			let nearest = points[0];
			for (let j = 0; j < i; j++) if (points[j].distanceTo(from) < nearest.distanceTo(from)) nearest = points[j];
			const sag = from.clone().lerp(nearest, 0.5).setY(-0.3);
			hanging.tube([from.clone().setY(-0.05), sag, nearest.clone().setY(-0.05)], () => 0.05, { sides: 3, color: () => runner });
		}
	}
}

/** Salvinia: chains of folded, oval leaves in pairs along floating stems. */
function buildSalvinia(rng: Random, leaves: Shape, hanging: Shape) {
	const { w, d } = CATALOG.salvinia.dims;
	const chains = rng.int(4, 6);
	const stem = new Color('#6f8a45');
	for (let c = 0; c < chains; c++) {
		const start = new Vector3(rng.range(-w / 2, w / 2) * 0.6, FLOAT * 0.5, rng.range(-d / 2, d / 2) * 0.6);
		const heading = rng() * Math.PI * 2;
		const dir = new Vector3(Math.cos(heading), 0, Math.sin(heading));
		const length = rng.range(5, 9);
		const path = wanderPath(start, dir, length, 8, 0.25, rng).map((p) => p.setY(FLOAT * 0.5));
		leaves.tube(path, () => 0.06, { sides: 3, color: () => stem });
		for (let i = 1; i < path.length; i++) {
			const at = path[i];
			const along = path[i].clone().sub(path[i - 1]);
			const azimuth = Math.atan2(-along.z, along.x);
			for (const side of [1, -1]) {
				const size = rng.range(1.1, 1.5) * (1 - (0.4 * i) / path.length);
				addLeaf(
					leaves,
					{
						length: size,
						width: size * 0.8,
						petiole: 0.1,
						profile: PROFILES.round,
						pitch: 0.25,
						droop: 0.2,
						fold: 0.5,
						base: vary('#557f31', 0.5, rng),
						tip: vary('#79aa4a', 0.5, rng),
						edge: -0.12,
						rows: 6,
						columns: 4
					},
					at,
					azimuth + side * (Math.PI / 2 - 0.3)
				);
			}
			if (i % 2 === 0) roots(hanging, rng, at, 1, [2, 4], 0.05, '#7a5f3e');
		}
	}
}

/** Floating plants, with the water's surface at the origin: leaves on it, roots hanging below. */
export function buildFloating(kind: FloatingKind, seed: number, { materials }: BuildContext): Model {
	const rng = random(seed);
	const leaves = new Shape();
	const hanging = new Shape();
	if (kind === 'salvinia') buildSalvinia(rng, leaves, hanging);
	else buildRosettes(kind, rng, leaves, hanging);
	const group = new Group();
	const geometries = [leaves.build(), hanging.build()];
	const top = new Mesh(geometries[0], materials.floater);
	const below = new Mesh(geometries[1], materials.stem);
	top.castShadow = true;
	top.receiveShadow = true;
	group.add(top, below);
	let depth = 0;
	for (let i = 1; i < hanging.positions.length; i += 3) depth = Math.max(depth, -hanging.positions[i]);
	const { w, d } = CATALOG[kind].dims;
	return {
		object: group,
		radius: Math.max(w, d) / 2,
		height: depth,
		dispose() {
			for (const geometry of geometries) geometry.dispose();
		}
	};
}
