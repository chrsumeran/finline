import {
	BufferAttribute,
	Color,
	Group,
	IcosahedronGeometry,
	InstancedMesh,
	Matrix4,
	Mesh,
	Quaternion,
	Vector3,
	type BufferGeometry,
	type Material
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CATALOG } from '#lib/tanks/catalog.js';
import type { MaterialKey } from '../materials.js';
import { fbm, noise3, random, smoothstep, type Noise3, type Random } from '../random.js';
import { addLeaf, PROFILES, Shape, vary, type LeafSpec } from '../shape.js';
import { liftAt, type BuildContext, type Model } from './model.js';

export type CarpetKind = 'monte_carlo' | 'dwarf_hairgrass' | 'pygmy_chain_sword' | 'java_moss' | 'marimo';

/** One small plant in a carpet: where it stands in the patch, how it leans, and its size. */
type Sprig = { x: number; z: number; rise: number; lean: Quaternion; scale: number; turn: number };

/**
 * Points scattered over an irregular patch `w` by `d`, thinning out toward its ragged edge, as a
 * carpet spreads.
 */
export function scatter(rng: Random, noise: Noise3, w: number, d: number, count: number): { x: number; z: number }[] {
	const points: { x: number; z: number }[] = [];
	let tries = 0;
	while (points.length < count && tries < count * 20) {
		tries++;
		const x = rng.range(-1, 1);
		const z = rng.range(-1, 1);
		const r = Math.hypot(x, z);
		const angle = Math.atan2(z, x);
		const edge = 0.82 + 0.18 * noise(Math.cos(angle) * 1.3, Math.sin(angle) * 1.3, 0.5);
		if (r > edge) continue;
		if (rng() > smoothstep(edge, edge * 0.7, r) + 0.15) continue;
		points.push({ x: (x * w) / 2, z: (z * d) / 2 });
	}
	return points;
}

/** A few versions of a small plant, so a carpet of them doesn't repeat. */
function variants(count: number, rng: Random, build: (shape: Shape, rng: Random) => void): BufferGeometry[] {
	return Array.from({ length: count }, () => {
		const shape = new Shape();
		build(shape, rng);
		return shape.build();
	});
}

const matrix = new Matrix4();
const turnAbout = new Quaternion();
const UP = new Vector3(0, 1, 0);

/**
 * Many small plants drawn at once: each version of the plant is one instanced mesh, and each sprig
 * one instance of a version. Moves each sprig to the substrate's height under it.
 */
function instanced(
	geometries: BufferGeometry[],
	sprigs: Sprig[],
	material: Material,
	rng: Random,
	castShadow: boolean
): { group: Group; place(lift: (sprig: Sprig) => number): void; dispose(): void } {
	const group = new Group();
	const meshes = geometries.map((geometry, v) => {
		const mine = sprigs.filter((_, i) => i % geometries.length === v);
		const mesh = new InstancedMesh(geometry, material, Math.max(1, mine.length));
		mesh.count = mine.length;
		mesh.castShadow = castShadow;
		mesh.receiveShadow = true;
		const tint = new Color();
		for (let i = 0; i < mine.length; i++) {
			const shade = rng.range(0.82, 1.12);
			mesh.setColorAt(i, tint.setRGB(shade, shade * rng.range(0.97, 1.03), shade));
		}
		group.add(mesh);
		return { mesh, mine };
	});
	const position = new Vector3();
	const scale = new Vector3();
	const rotation = new Quaternion();
	const place = (lift: (sprig: Sprig) => number) => {
		for (const { mesh, mine } of meshes) {
			mine.forEach((sprig, i) => {
				position.set(sprig.x, lift(sprig), sprig.z);
				rotation.copy(sprig.lean).multiply(turnAbout.setFromAxisAngle(UP, sprig.turn));
				scale.setScalar(sprig.scale);
				mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
			});
			mesh.instanceMatrix.needsUpdate = true;
			mesh.computeBoundingBox();
			mesh.computeBoundingSphere();
		}
	};
	place((sprig) => sprig.rise);
	return {
		group,
		place,
		dispose() {
			for (const geometry of geometries) geometry.dispose();
			for (const { mesh } of meshes) mesh.dispose();
		}
	};
}

const leanBy = (rng: Random, amount: number) =>
	new Quaternion().setFromAxisAngle(new Vector3(rng.normal(), 0, rng.normal()).normalize(), rng.range(0, amount));

type CarpetStyle = {
	material: MaterialKey;
	/** Sprigs per square cm. */
	density: number;
	versions: number;
	lean: number;
	scale: [number, number];
	castShadow: boolean;
	build(shape: Shape, rng: Random): void;
};

const tuft = (shape: Shape, rng: Random, count: number, leaf: () => LeafSpec) => {
	for (let k = 0; k < count; k++) {
		const azimuth = rng() * Math.PI * 2;
		const at = new Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth)).multiplyScalar(rng.range(0, 0.25));
		addLeaf(shape, leaf(), at, azimuth);
	}
};

const CARPETS: Record<Exclude<CarpetKind, 'java_moss' | 'marimo'>, CarpetStyle> = {
	// Tiny round leaves in pairs and threes, bright green.
	monte_carlo: {
		material: 'leaf',
		density: 1.6,
		versions: 3,
		lean: 0.3,
		scale: [0.8, 1.2],
		castShadow: false,
		build(shape, rng) {
			tuft(shape, rng, rng.int(2, 4), () => ({
				length: rng.range(0.4, 0.55),
				width: rng.range(0.4, 0.5),
				petiole: rng.range(0.2, 0.6),
				profile: PROFILES.round,
				pitch: rng.range(0.5, 0.9),
				droop: rng.range(0.3, 0.6),
				fold: 0.15,
				base: vary('#4f9a34', 0.5, rng),
				tip: vary('#75bb45', 0.5, rng),
				sway: 0.03,
				rows: 4,
				columns: 2
			}));
		}
	},
	// Fine grassy blades in tufts.
	dwarf_hairgrass: {
		material: 'leaf',
		density: 0.18,
		versions: 3,
		lean: 0.25,
		scale: [0.7, 1.15],
		castShadow: false,
		build(shape, rng) {
			tuft(shape, rng, rng.int(10, 16), () => ({
				length: rng.range(3, 5.5),
				width: rng.range(0.1, 0.14),
				profile: PROFILES.narrow,
				pitch: rng.range(1.2, 1.5),
				droop: rng.range(0.4, 1),
				twist: rng.range(-0.5, 0.5),
				base: vary('#3a722b', 0.5, rng),
				tip: vary('#86b552', 0.5, rng),
				sway: 0.35,
				rows: 6,
				columns: 1
			}));
		}
	},
	// Little sword-shaped rosettes joined by runners.
	pygmy_chain_sword: {
		material: 'leaf',
		density: 0.12,
		versions: 3,
		lean: 0.2,
		scale: [0.7, 1.15],
		castShadow: true,
		build(shape, rng) {
			tuft(shape, rng, rng.int(6, 9), () => ({
				length: rng.range(3, 5.5),
				width: rng.range(0.45, 0.6),
				petiole: rng.range(0.4, 1),
				profile: PROFILES.lance,
				pitch: rng.range(1.1, 1.4),
				droop: rng.range(0.6, 1),
				fold: 0.2,
				base: vary('#3d7a2e', 0.5, rng),
				tip: vary('#6aa040', 0.5, rng),
				sway: 0.3,
				rows: 8,
				columns: 2
			}));
		}
	}
};

/** A carpet, a clump of moss or a moss ball, at its catalog size. */
export function buildCarpet(kind: CarpetKind, seed: number, { materials }: BuildContext): Model {
	if (kind === 'marimo') return buildMarimo(seed, materials);
	if (kind === 'java_moss') return buildMoss(seed, materials);
	const style = CARPETS[kind];
	const rng = random(seed);
	const noise = noise3(seed + 5);
	const { w, h, d } = CATALOG[kind].dims;
	const count = Math.round(style.density * w * d * 0.62);
	const sprigs: Sprig[] = scatter(rng, noise, w, d, count).map(({ x, z }) => ({
		x,
		z,
		rise: 0,
		lean: leanBy(rng, style.lean),
		scale: rng.range(style.scale[0], style.scale[1]),
		turn: rng() * Math.PI * 2
	}));
	const geometries = variants(style.versions, rng, style.build);
	const carpet = instanced(geometries, sprigs, materials[style.material], rng, style.castShadow);
	return {
		object: carpet.group,
		radius: Math.max(w, d) / 2,
		height: h,
		conform: (heightAt, place) => carpet.place((sprig) => liftAt(heightAt, place, sprig.x, sprig.z) - 0.15 + sprig.rise),
		dispose: carpet.dispose
	};
}

/** Java moss: a low, fuzzy mound of fine, tangled strands. */
function buildMoss(seed: number, materials: BuildContext['materials']): Model {
	const rng = random(seed);
	const noise = noise3(seed + 11);
	const { w, h, d } = CATALOG.java_moss.dims;
	const mound = (x: number, z: number) => {
		const r = (x / (w / 2)) ** 2 + (z / (d / 2)) ** 2;
		return r >= 1 ? 0 : h * (1 - r) ** 0.6 * (0.85 + 0.3 * fbm(noise, x * 0.3, 0, z * 0.3, 2));
	};
	const sprigs: Sprig[] = scatter(rng, noise, w, d, 260).map(({ x, z }) => {
		const top = mound(x, z);
		// Leans out from the middle of the mound, more so toward its edge.
		const out = new Vector3(x / (w / 2), 0, z / (d / 2));
		const axis = new Vector3(0, 1, 0).cross(out).normalize();
		const lean = new Quaternion().setFromAxisAngle(axis.lengthSq() > 0 ? axis : UP, out.length() * 0.9);
		return {
			x,
			z,
			rise: top * rng.range(0.45, 0.95),
			lean: lean.multiply(leanBy(rng, 0.5)),
			scale: rng.range(0.8, 1.25),
			turn: rng() * Math.PI * 2
		};
	});
	const geometries = variants(3, rng, (shape, r) =>
		tuft(shape, r, r.int(8, 11), () => ({
			length: r.range(0.8, 1.4),
			width: 0.09,
			profile: PROFILES.narrow,
			pitch: r.range(0.2, 1.1),
			droop: r.range(0.8, 1.5),
			twist: r.range(-1, 1),
			base: vary('#2a4a1b', 0.5, r),
			tip: vary('#567f2f', 0.5, r),
			sway: 0.08,
			rows: 4,
			columns: 1
		}))
	);
	const moss = instanced(geometries, sprigs, materials.moss, rng, true);
	return {
		object: moss.group,
		radius: Math.max(w, d) / 2,
		height: h,
		conform: (heightAt, place) => moss.place((sprig) => liftAt(heightAt, place, sprig.x, sprig.z) - 0.15 + sprig.rise),
		dispose: moss.dispose
	};
}

/** A marimo: a velvety ball of green algae. */
function buildMarimo(seed: number, materials: BuildContext['materials']): Model {
	const noise = noise3(seed);
	const radius = CATALOG.marimo.dims.w / 2;
	const base = new IcosahedronGeometry(radius, 4);
	base.deleteAttribute('normal');
	base.deleteAttribute('uv');
	const geometry = mergeVertices(base);
	base.dispose();
	const position = geometry.getAttribute('position') as BufferAttribute;
	const colors = new Float32Array(position.count * 3);
	const dark = new Color('#24481c');
	const light = new Color('#4d7d2f');
	const color = new Color();
	const p = new Vector3();
	for (let i = 0; i < position.count; i++) {
		p.fromBufferAttribute(position, i);
		const n = fbm(noise, p.x * 0.9, p.y * 0.9, p.z * 0.9, 3);
		p.multiplyScalar(1 + 0.035 * n);
		// Squashed a little where it rests.
		p.y = (p.y + radius) * 0.94;
		position.setXYZ(i, p.x, p.y - 0.25, p.z);
		color.copy(dark).lerp(light, smoothstep(-0.3, 0.5, n) * (0.5 + 0.5 * smoothstep(-radius, radius, p.y)));
		colors.set([color.r, color.g, color.b], i * 3);
	}
	geometry.setAttribute('color', new BufferAttribute(colors, 3));
	geometry.computeVertexNormals();
	geometry.computeBoundingSphere();
	const mesh = new Mesh(geometry, materials.sponge);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	return { object: mesh, radius, height: radius * 2 * 0.94 - 0.25, dispose: () => geometry.dispose() };
}
