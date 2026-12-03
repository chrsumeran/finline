import {
	BufferAttribute,
	Color,
	Group,
	InstancedMesh,
	LatheGeometry,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	SphereGeometry,
	Vector2,
	Vector3,
	type BufferGeometry
} from 'three';
import { CATALOG } from '#lib/tanks/catalog.js';
import { fbm, noise3, random, smoothstep } from '../random.js';
import { addLeaf, occlude, PROFILES, Shape } from '../shape.js';
import { liftAt, type BuildContext, type Model } from './model.js';

export type GearKind = 'leaf_hammock' | 'almond_leaf' | 'coconut_cave' | 'heater' | 'sponge_filter';

/** Gives a geometry one color at every vertex, for the materials that take their color from there. */
function paint(geometry: BufferGeometry, hex: string): BufferGeometry {
	const color = new Color(hex);
	const count = geometry.getAttribute('position').count;
	const colors = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) colors.set([color.r, color.g, color.b], i * 3);
	geometry.setAttribute('color', new BufferAttribute(colors, 3));
	return geometry;
}

/** A suction cup pressed to the glass at z = 0, its stalk reaching into the tank. */
function suctionCup(radius: number): BufferGeometry {
	const points = [
		[0.01, 0],
		[radius, 0],
		[radius * 0.92, 0.12],
		[radius * 0.7, 0.3],
		[radius * 0.42, 0.5],
		[radius * 0.24, 0.66],
		[radius * 0.22, 0.95],
		[0.01, 0.98]
	].map(([x, y]) => new Vector2(x, y));
	const geometry = new LatheGeometry(points, 24);
	geometry.rotateX(Math.PI / 2);
	return paint(geometry, '#dfe6e6');
}

/** The hammock: a broad leaf just under the surface, on a suction cup stuck to the glass. */
function buildHammock(seed: number, { materials }: BuildContext): Model {
	const rng = random(seed);
	const group = new Group();
	const cup = suctionCup(1.3);
	group.add(new Mesh(cup, materials.rubber));
	const shape = new Shape();
	const stalk = new Color('#3a7a33');
	shape.tube([new Vector3(0, 0, 0.8), new Vector3(0, -0.2, 1.3), new Vector3(0, -0.45, 1.7)], () => 0.22, {
		sides: 8,
		capEnd: true,
		color: () => stalk
	});
	addLeaf(
		shape,
		{
			length: 6.2,
			width: 9,
			petiole: 0.5,
			profile: PROFILES.round,
			pitch: 0.06,
			droop: 0.3,
			fold: 0.14,
			wave: { depth: 0.15, count: 3 },
			twist: rng.range(-0.1, 0.1),
			base: new Color('#3b8735'),
			tip: new Color('#5aa548'),
			edge: -0.12,
			sway: 0.15,
			rows: 14,
			columns: 6
		},
		new Vector3(0, -0.45, 1.6),
		-Math.PI / 2
	);
	const leaf = shape.build();
	const mesh = new Mesh(leaf, materials.leafGloss);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	group.add(mesh);
	return {
		object: group,
		radius: 5,
		height: 1.5,
		dispose() {
			cup.dispose();
			leaf.dispose();
		}
	};
}

/** A dried Indian almond leaf, lying flat and curling a little at its edges. */
function buildAlmondLeaf(seed: number, { materials }: BuildContext): Model {
	const rng = random(seed);
	const noise = noise3(seed);
	const shape = new Shape();
	addLeaf(
		shape,
		{
			length: 13,
			width: 7,
			petiole: 1,
			profile: PROFILES.obovate,
			pitch: 0.03,
			droop: 0.06,
			fold: 0.16,
			wave: { depth: 0.22, count: 3 },
			twist: rng.range(-0.12, 0.12),
			base: new Color('#7a4a26'),
			tip: new Color('#8d5a30'),
			edge: -0.3,
			rows: 24,
			columns: 8
		},
		new Vector3(-7, 0.3, 0),
		0
	);
	// Darker blotches where it has started to break down.
	const color = new Color();
	for (let i = 0; i < shape.count; i++) {
		const x = shape.positions[i * 3];
		const z = shape.positions[i * 3 + 2];
		const blotch = fbm(noise, x * 0.25, 0, z * 0.25, 3);
		color.setRGB(shape.colors[i * 3], shape.colors[i * 3 + 1], shape.colors[i * 3 + 2]);
		color.multiplyScalar(0.85 + 0.35 * blotch);
		shape.colors[i * 3] = color.r;
		shape.colors[i * 3 + 1] = color.g;
		shape.colors[i * 3 + 2] = color.b;
	}
	const geometry = shape.build();
	const rest = Float32Array.from(geometry.getAttribute('position').array);
	const mesh = new Mesh(geometry, materials.leaf);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	return {
		object: mesh,
		radius: 7,
		height: 1.5,
		conform(heightAt, place) {
			const position = geometry.getAttribute('position') as BufferAttribute;
			for (let i = 0; i < position.count; i++) {
				const x = rest[i * 3];
				const z = rest[i * 3 + 2];
				position.setY(i, rest[i * 3 + 1] + liftAt(heightAt, place, x, z));
			}
			position.needsUpdate = true;
			geometry.computeVertexNormals();
			geometry.computeBoundingSphere();
		},
		dispose: () => geometry.dispose()
	};
}

/** Half a coconut shell, its doorway at the front (+z), the shell's three eyes at its top. */
function buildCoconut(seed: number, { materials }: BuildContext): Model {
	const noise = noise3(seed);
	const rng = random(seed);
	const { w, h } = CATALOG.coconut_cave.dims;
	const R = w / 2;
	const H = h;
	const wall = 0.45;
	const door = { half: 0.44, height: 3.8 };
	const columns = 72;
	const rows = 16;
	// Where the shell starts above the ground at each angle: at the rim, or the doorway's arch.
	const front = Math.PI / 2;
	const startAt = (theta: number) => {
		const off = Math.atan2(Math.sin(theta - front), Math.cos(theta - front));
		if (Math.abs(off) >= door.half) return 0;
		return Math.asin(Math.min(0.95, (door.height / H) * Math.sqrt(1 - (off / door.half) ** 2)));
	};
	const eyes = [0, 1, 2].map((k) => {
		const a = rng() * Math.PI * 2 + (k * Math.PI * 2) / 3;
		return new Vector3(Math.cos(a) * 0.9, H, Math.sin(a) * 0.9);
	});
	const outside = new Color('#6b4428');
	const fiber = new Color('#4a2c18');
	const inside = new Color('#3a2214');
	const cut = new Color('#b08a62');
	const color = new Color();
	const point = (theta: number, phi: number, inset: number, out: Vector3) =>
		out.set((R - inset) * Math.cos(phi) * Math.cos(theta), (H - inset) * Math.sin(phi), (R - inset) * Math.cos(phi) * Math.sin(theta));

	const shape = new Shape();
	for (const inner of [false, true]) {
		shape.grid(
			rows,
			columns,
			(i, j, out) => {
				const theta = (j / columns) * Math.PI * 2;
				const from = startAt(theta);
				point(theta, from + (Math.PI / 2 - from) * (i / rows) ** 0.9, inner ? wall : 0, out);
			},
			(_i, j, p) => {
				if (inner) return color.copy(inside).multiplyScalar(0.8 + 0.4 * smoothstep(0, H, p.y));
				const theta = (j / columns) * Math.PI * 2;
				// Fibers run from the top down to the rim.
				const streak = Math.abs(Math.sin(theta * 60 + noise(p.x * 0.4, p.y * 0.4, p.z * 0.4) * 5)) ** 6;
				color.copy(outside).lerp(fiber, streak * 0.6 + 0.2 * fbm(noise, p.x * 0.5, p.y * 0.5, p.z * 0.5, 2));
				for (const eye of eyes) color.lerp(fiber, (1 - smoothstep(0.25, 0.55, p.distanceTo(eye))) * 0.9);
				return color;
			},
			{ flip: inner }
		);
	}
	// The cut edge, around the rim and the doorway, joining outside and inside.
	const start = shape.count;
	const p = new Vector3();
	for (let j = 0; j <= columns; j++) {
		const theta = (j / columns) * Math.PI * 2;
		const from = startAt(theta);
		shape.vertex(point(theta, from, 0, p), cut);
		shape.vertex(point(theta, from, wall, p), cut);
	}
	for (let j = 0; j < columns; j++) {
		const a = start + 2 * j;
		shape.triangle(a, a + 2, a + 1);
		shape.triangle(a + 1, a + 2, a + 3);
	}
	const geometry = shape.build();
	occlude(geometry, { under: 0.2, ground: 1.5 });
	const mesh = new Mesh(geometry, materials.coconut);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	mesh.position.y = -0.3;
	return { object: mesh, radius: R, height: H - 0.3, dispose: () => geometry.dispose() };
}

/** An adjustable glass heater on two suction cups, its middle at the origin. */
function buildHeater(_seed: number, { materials }: BuildContext): Model {
	const group = new Group();
	const geometries: BufferGeometry[] = [];
	const add = (geometry: BufferGeometry, material: Mesh['material'], shadow = true) => {
		geometries.push(geometry);
		const mesh = new Mesh(geometry, material);
		mesh.castShadow = shadow;
		mesh.receiveShadow = true;
		group.add(mesh);
		return mesh;
	};
	const z = 2;
	// Glass tube, round at the bottom.
	const glass = new Shape();
	const clear = new Color('#e8f1f2');
	glass.tube([new Vector3(0, -9.6, z), new Vector3(0, 7, z)], () => 1.15, { sides: 24, capStart: true, color: () => clear });
	add(glass.build(), materials.clear, false);
	// The element inside: a ceramic core wound with wire.
	const core = new Shape();
	const ceramic = new Color('#c9c2b4');
	const copper = new Color('#7a4a2a');
	const tone = new Color();
	core.tube([new Vector3(0, -8.4, z), new Vector3(0, 5.8, z)], () => 0.55, {
		sides: 12,
		capStart: true,
		capEnd: true,
		color: (_t, _a, p) => tone.copy(ceramic).lerp(copper, Math.abs(Math.sin(p.y * 9)) ** 3 * 0.8)
	});
	add(core.build(), materials.plastic);
	// Cap and dial.
	const cap = new Shape();
	const black = new Color('#1d1d1f');
	const dial = new Color('#3a3a3d');
	cap.tube([new Vector3(0, 6.6, z), new Vector3(0, 9.4, z)], () => 1.35, { sides: 24, capStart: true, capEnd: true, color: () => black });
	cap.tube([new Vector3(0, 9.3, z), new Vector3(0, 10, z)], () => 0.75, { sides: 16, capEnd: true, color: () => dial });
	add(cap.build(), materials.plastic);
	// The light that shows it's heating.
	const lamp = new SphereGeometry(0.16, 12, 8);
	geometries.push(lamp);
	const glow = new MeshBasicMaterial({ color: '#ff8a2a' });
	const light = new Mesh(lamp, glow);
	light.position.set(0, 8.2, z + 1.3);
	group.add(light);
	// Suction cups on clips.
	for (const y of [-5.5, 3.5]) {
		const cupGeometry = suctionCup(0.9);
		const cupMesh = add(cupGeometry, materials.rubber, false);
		cupMesh.position.y = y;
		const clip = new Shape();
		const ring: Vector3[] = [];
		for (let k = 0; k <= 16; k++) {
			const a = (k / 16) * Math.PI * 2;
			ring.push(new Vector3(Math.cos(a) * 1.3, y, z + Math.sin(a) * 1.3));
		}
		clip.tube(ring, () => 0.12, { sides: 5, color: () => clear });
		add(clip.build(), materials.rubber, false);
	}
	return {
		object: group,
		radius: 1.8,
		height: 10,
		dispose() {
			for (const geometry of geometries) geometry.dispose();
			glow.dispose();
		}
	};
}

/** A sponge filter: a black sponge on a weighted base, a lift tube, an air line, and bubbles. */
function buildSpongeFilter(_seed: number, { materials, ceiling }: BuildContext): Model {
	const group = new Group();
	const geometries: BufferGeometry[] = [];
	const add = (shape: Shape, material: Mesh['material'], shadow = true) => {
		const geometry = shape.build();
		geometries.push(geometry);
		const mesh = new Mesh(geometry, material);
		mesh.castShadow = shadow;
		mesh.receiveShadow = true;
		group.add(mesh);
		return mesh;
	};
	const black = new Color('#1d1d1f');
	const base = new Shape();
	base.tube([new Vector3(0, 0, 0), new Vector3(0, 0.8, 0)], () => 3.3, { sides: 28, capStart: true, capEnd: true, color: () => black });
	base.tube([new Vector3(0, 9.4, 0), new Vector3(0, 10.2, 0)], () => 1.3, { sides: 20, capStart: true, capEnd: true, color: () => black });
	add(base, materials.plastic);
	const sponge = new Shape();
	const foam = new Color('#2b2b2e');
	sponge.tube([new Vector3(0, 0.8, 0), new Vector3(0, 9.5, 0)], () => 3, { sides: 32, capEnd: true, color: () => foam });
	add(sponge, materials.sponge);
	const top = 16;
	const tube = new Shape();
	const clear = new Color('#e8f1f2');
	tube.tube([new Vector3(0, 10.1, 0), new Vector3(0, top, 0)], () => 0.55, { sides: 16, color: () => clear });
	add(tube, materials.clear, false);
	// The air line, up out of the water.
	const line = new Shape();
	const silicone = new Color('#d6dede');
	const above = Math.max(top + 1, ceiling + 3);
	line.tube(
		[new Vector3(0.2, top - 0.5, 0), new Vector3(0.25, top + 0.6, -0.1), new Vector3(0.4, above, -0.6)],
		() => 0.2,
		{ sides: 6, color: () => silicone }
	);
	add(line, materials.rubber, false);

	// Bubbles: up the lift tube and on up to the surface.
	const bubbleGeometry = paint(new SphereGeometry(1, 10, 8), '#ffffff');
	geometries.push(bubbleGeometry);
	const count = 16;
	const bubbles = new InstancedMesh(bubbleGeometry, materials.clear, count);
	bubbles.frustumCulled = false;
	group.add(bubbles);
	const rng = random(91);
	const sizes = Array.from({ length: count }, () => rng.range(0.12, 0.26));
	const drift = Array.from({ length: count }, () => new Vector2(rng.range(-0.6, 0.6), rng.range(-0.6, 0.6)));
	const matrix = new Matrix4();
	const surface = Math.max(top, ceiling - 0.3);
	const animate = (time: number) => {
		for (let i = 0; i < count; i++) {
			const phase = (time * 0.45 + i / count) % 1;
			const y = 10.6 + (surface - 10.6) * phase;
			const out = Math.max(0, (y - top) / Math.max(1, surface - top));
			const s = sizes[i] * (1 + out * 0.4);
			matrix.makeScale(s, s, s).setPosition(drift[i].x * out, y, drift[i].y * out);
			bubbles.setMatrixAt(i, matrix);
		}
		bubbles.instanceMatrix.needsUpdate = true;
	};
	animate(0);
	return {
		object: group,
		radius: 3.3,
		height: top,
		animate,
		dispose() {
			for (const geometry of geometries) geometry.dispose();
			bubbles.dispose();
		}
	};
}

export function buildGear(kind: GearKind, seed: number, context: BuildContext): Model {
	switch (kind) {
		case 'leaf_hammock':
			return buildHammock(seed, context);
		case 'almond_leaf':
			return buildAlmondLeaf(seed, context);
		case 'coconut_cave':
			return buildCoconut(seed, context);
		case 'heater':
			return buildHeater(seed, context);
		case 'sponge_filter':
			return buildSpongeFilter(seed, context);
	}
}
