import {
	Box3,
	BufferAttribute,
	BufferGeometry,
	Color,
	DoubleSide,
	Group,
	LatheGeometry,
	Mesh,
	MeshPhysicalMaterial,
	SphereGeometry,
	Vector2,
	Vector3,
	type Material
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BettaLook, FinEdge } from './look.js';

/**
 * A betta built from its look: a lathed body, fins as fans of rays, colored per vertex. The fish
 * lies along x with its head at +x and the body 2 long; `pose` sets it swimming in place.
 */
export type Betta = {
	group: Group;
	/** The fish's size at rest, for fitting the camera to it. */
	size: Vector3;
	/** Swims at `time` seconds, or rests with `null`. */
	pose(time: number | null): void;
	dispose(): void;
};

const TAIL_X = -1;
const HEAD_X = 1;
const PEDUNCLE = 0.085;
const GIRTH = 0.3;
/** Where the body is deepest, from tail (0) to head (1). */
const DEEPEST = 0.56;
/** Side to side, the body is this much of its height. */
const WIDTH = 0.58;
/** The belly hangs a little lower than the back rises. */
const BELLY = 1.08;

/** The body's half height at x. */
function radius(x: number): number {
	const t = (x - TAIL_X) / (HEAD_X - TAIL_X);
	if (t >= DEEPEST) {
		const s = (t - DEEPEST) / (1 - DEEPEST);
		return GIRTH * Math.sqrt(Math.max(0, 1 - s ** 3));
	}
	return PEDUNCLE + (GIRTH - PEDUNCLE) * Math.sin((t / DEEPEST) * (Math.PI / 2)) ** 1.4;
}
const back = (x: number) => radius(x);
const belly = (x: number) => -radius(x) * BELLY;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (edge0: number, edge1: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
	return t * t * (3 - 2 * t);
};

/** Side-to-side swimming: nothing at the head, growing toward the tail. */
function bend(x: number, time: number): number {
	const reach = Math.max(0, (-0.1 - x) / 0.9) ** 1.6;
	return 0.04 * reach * Math.sin(2.2 * time - 2.5 * x);
}

export function buildBetta(look: BettaLook): Betta {
	const paint = painter(look);
	const group = new Group();
	const moving: Moving[] = [];

	// ---------- Body ----------
	const profile: Vector2[] = [new Vector2(0, TAIL_X)];
	for (let i = 0; i <= 100; i++) {
		const x = lerp(TAIL_X + 0.004, HEAD_X, i / 100);
		profile.push(new Vector2(radius(x), x));
	}
	// The seam starts on the back, under the dorsal fin.
	let bodyGeometry: BufferGeometry = new LatheGeometry(profile, 72, -Math.PI / 2);
	bodyGeometry.deleteAttribute('uv');
	bodyGeometry.deleteAttribute('normal');
	bodyGeometry = mergeVertices(bodyGeometry);
	bodyGeometry.rotateZ(-Math.PI / 2);
	const bodyPositions = bodyGeometry.getAttribute('position') as BufferAttribute;
	const bodyColors = new Float32Array(bodyPositions.count * 3);
	const color = new Color();
	for (let i = 0; i < bodyPositions.count; i++) {
		const x = bodyPositions.getX(i);
		let y = bodyPositions.getY(i);
		if (y < 0) y *= BELLY;
		const z = bodyPositions.getZ(i) * WIDTH;
		bodyPositions.setXYZ(i, x, y, z);
		paint(color, 'body', x, y, z, 0);
		color.toArray(bodyColors, i * 3);
	}
	bodyGeometry.setAttribute('color', new BufferAttribute(bodyColors, 3));
	bodyGeometry.computeVertexNormals();
	const body = new Mesh(
		bodyGeometry,
		new MeshPhysicalMaterial({
			vertexColors: true,
			roughness: 0.32,
			metalness: look.metal,
			iridescence: look.shimmer,
			iridescenceIOR: 1.6,
			clearcoat: 0.5,
			clearcoatRoughness: 0.25
		})
	);
	group.add(body);
	moving.push({ geometry: bodyGeometry, rest: bodyPositions.array.slice() as Float32Array, flutter: 0 });

	// ---------- Eyes ----------
	const eyeX = 0.8;
	const eyeZ = radius(eyeX) * WIDTH * 0.82;
	const iris = new MeshPhysicalMaterial({
		color: new Color(look.colors.body).lerp(new Color('#d6b25e'), 0.55),
		roughness: 0.3,
		metalness: 0.3
	});
	const pupil = new MeshPhysicalMaterial({ color: '#08080a', roughness: 0.1, clearcoat: 1 });
	for (const side of [1, -1]) {
		const ring = new Mesh(new SphereGeometry(0.052, 24, 16), iris);
		ring.position.set(eyeX, 0.055, side * eyeZ);
		const dot = new Mesh(new SphereGeometry(0.036, 20, 14), pupil);
		dot.position.set(eyeX + 0.004, 0.055, side * (eyeZ + 0.024));
		group.add(ring, dot);
	}

	// ---------- Fins ----------
	const finMaterial = new MeshPhysicalMaterial({
		vertexColors: true,
		side: DoubleSide,
		transparent: true,
		roughness: 0.42,
		iridescence: look.shimmer * 0.8,
		iridescenceIOR: 1.5,
		sheen: 0.2,
		sheenRoughness: 0.6,
		sheenColor: new Color(look.colors.fins)
	});
	const addFin = (spec: FinSpec) => {
		const built = membrane(spec, paint);
		group.add(new Mesh(built.geometry, finMaterial));
		moving.push(built);
	};

	// The tail: a fan of rays from the end of the body.
	const tail = look.tail;
	const tailRays = Math.round((14 * tail.spread) / Math.PI);
	addFin({
		columns: 120,
		rows: 28,
		rays: tailRays,
		flutter: 0.05,
		at(u, v, out) {
			const angle = (u - 0.5) * tail.spread - tail.droop;
			const reach = tailReach(look, u, tailRays) * v;
			out.set(
				TAIL_X + 0.05 - Math.cos(angle) * reach,
				lerp(-PEDUNCLE, PEDUNCLE, u) * 0.9 + Math.sin(angle) * reach,
				ruffle(tail.edge, u, v)
			);
		}
	});

	// The dorsal fin, along the back and raked toward the tail.
	const dorsal = look.dorsal;
	const dorsalFrom = -0.55 + dorsal.length;
	const dorsalRays = Math.round(10 * dorsal.length);
	addFin({
		columns: 64,
		rows: 20,
		rays: dorsalRays,
		flutter: 0.035,
		at(u, v, out) {
			const x = lerp(dorsalFrom, -0.55, u);
			const rake = 0.55 + 0.3 * u;
			const height =
				dorsal.height *
				(0.22 + 0.78 * Math.sin((Math.PI / 2) * Math.min(1, u / 0.75)) ** 0.8) *
				(1 - 0.25 * smooth(0.85, 1, u)) *
				edgeReach(tail.edge, u, dorsalRays);
			out.set(x - Math.sin(rake) * height * v, back(x) - 0.02 + Math.cos(rake) * height * v, 0.006 + ruffle(tail.edge, u, v));
		}
	});

	// The anal fin, along the belly and deepest at the back.
	const anal = look.anal;
	addFin({
		columns: 72,
		rows: 20,
		rays: 14,
		flutter: 0.035,
		at(u, v, out) {
			const x = lerp(0.3, -0.92, u);
			const rake = 0.35 + 0.45 * u;
			const depth =
				anal.depth * (0.3 + 0.7 * u ** 0.7) * (1 - 0.2 * smooth(0.9, 1, u)) * edgeReach(tail.edge, u, 14);
			out.set(x - Math.sin(rake) * depth * v, belly(x) + 0.02 - Math.cos(rake) * depth * v, -0.006 + ruffle(tail.edge, u, v));
		}
	});

	// Two thin ventral fins hanging under the chest, splaying outward.
	const ventral = look.ventral.length;
	for (const side of [1, -1]) {
		addFin({
			columns: 6,
			rows: 16,
			rays: 0,
			flutter: 0.06,
			at(u, v, out) {
				const y = belly(0.4) + 0.03;
				const rootX = lerp(0.45, 0.36, u);
				out.set(
					lerp(rootX, 0.4 - 0.4 * ventral, v) - 0.1 * v * v,
					y - Math.cos(0.45) * ventral * v,
					side * (radius(0.4) * WIDTH * 0.5 + 0.14 * v)
				);
			}
		});
	}

	// Two small, clear pectoral fins behind the gills, beating.
	const pectorals: Mesh[] = [];
	for (const side of [1, -1]) {
		const built = membrane(
			{
				columns: 20,
				rows: 8,
				rays: 0,
				flutter: 0,
				opacity: 0.22,
				at(u, v, out) {
					const angle = lerp(-0.9, 0.9, u);
					out.set(-Math.cos(angle) * 0.2 * v, Math.sin(angle) * 0.16 * v, 0);
				}
			},
			paint
		);
		const fin = new Mesh(built.geometry, finMaterial);
		fin.position.set(0.52, -0.06, side * radius(0.52) * WIDTH * 0.85);
		fin.rotation.y = side * 0.9;
		fin.userData.side = side;
		pectorals.push(fin);
		group.add(fin);
	}

	// Centered, so the fish turns about its middle.
	const bounds = new Box3().setFromObject(group);
	const size = bounds.getSize(new Vector3());
	group.position.copy(bounds.getCenter(new Vector3()).negate());
	const pivot = new Group();
	pivot.add(group);

	return {
		group: pivot,
		size,
		pose(time) {
			for (const part of moving) {
				const positions = part.geometry.getAttribute('position') as BufferAttribute;
				const array = positions.array as Float32Array;
				const reach = part.reach;
				for (let i = 0; i < positions.count; i++) {
					const x = part.rest[i * 3];
					let z = part.rest[i * 3 + 2];
					if (time !== null) {
						z += bend(x, time);
						if (reach) z += part.flutter * reach[i] ** 1.5 * Math.sin(3.1 * time - 4 * reach[i] + 1.5 * x);
					}
					array[i * 3 + 2] = z;
				}
				positions.needsUpdate = true;
				if (part.flutter) part.geometry.computeVertexNormals();
			}
			for (const fin of pectorals) {
				fin.rotation.y = fin.userData.side * (0.9 + (time === null ? 0 : 0.25 * Math.sin(7 * time)));
			}
			pivot.rotation.y = time === null ? 0 : 0.35 * Math.sin(0.35 * time);
			pivot.position.y = time === null ? 0 : 0.03 * Math.sin(0.9 * time);
		},
		dispose() {
			const materials = new Set<Material>();
			pivot.traverse((object) => {
				if (object instanceof Mesh) {
					object.geometry.dispose();
					materials.add(object.material);
				}
			});
			for (const material of materials) material.dispose();
		}
	};
}

// ---------- Fins ----------

type FinSpec = {
	columns: number;
	rows: number;
	/** How many rays show as darker lines across the fin. */
	rays: number;
	/** How far the fin ripples at its edge. */
	flutter: number;
	opacity?: number;
	/** The point at `u` along the fin's root and `v` out from it (0 at the root, 1 at the edge). */
	at(u: number, v: number, out: Vector3): void;
};

type Moving = {
	geometry: BufferGeometry;
	rest: Float32Array;
	flutter: number;
	/** Each vertex's distance out from the root, 0 to 1. */
	reach?: Float32Array;
};

function membrane(spec: FinSpec, paint: Paint): Moving {
	const { columns, rows } = spec;
	const count = (columns + 1) * (rows + 1);
	const positions = new Float32Array(count * 3);
	const colors = new Float32Array(count * 4);
	const reach = new Float32Array(count);
	const point = new Vector3();
	const color = new Color();
	for (let i = 0; i <= columns; i++) {
		const u = i / columns;
		// Rays: thin, slightly darker lines fanning out to the edge.
		const ray = spec.rays ? Math.abs(Math.cos(u * spec.rays * Math.PI)) ** 12 : 0;
		for (let j = 0; j <= rows; j++) {
			const v = j / rows;
			const k = i * (rows + 1) + j;
			spec.at(u, v, point);
			point.toArray(positions, k * 3);
			paint(color, 'fin', point.x, point.y, point.z, v);
			color.multiplyScalar(1 - 0.16 * ray * v);
			color.toArray(colors, k * 4);
			colors[k * 4 + 3] = spec.opacity ?? 0.97 - 0.1 * v;
			reach[k] = v;
		}
	}
	const indices: number[] = [];
	for (let i = 0; i < columns; i++) {
		for (let j = 0; j < rows; j++) {
			const a = i * (rows + 1) + j;
			const b = a + rows + 1;
			indices.push(a, b, a + 1, b, b + 1, a + 1);
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(positions, 3));
	geometry.setAttribute('color', new BufferAttribute(colors, 4));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return { geometry, rest: positions.slice(), flutter: spec.flutter, reach };
}

/** How far the tail reaches at `u`, from bottom (0) to top (1). */
function tailReach(look: BettaLook, u: number, rays: number): number {
	const tail = look.tail;
	const angle = (u - 0.5) * tail.spread;
	const half = tail.spread / 2;
	let reach = 1;
	// A straight trailing edge between the two tips, as on a delta.
	if (tail.straight && half < Math.PI / 2 - 0.1) reach = lerp(1, Math.cos(half) / Math.cos(angle), tail.straight);
	reach *= 1 + tail.point * (1 - Math.abs(2 * u - 1)) ** 1.5;
	// Round, plakat and veil tails taper toward their top and bottom rays.
	if (tail.round) reach *= lerp(1, Math.sin(Math.PI * u) ** 0.7, tail.round);
	reach *= edgeReach(tail.edge, u, rays);
	// Double tail: two lobes with a notch between them.
	if (tail.split) reach *= 1 - 0.55 * Math.exp(-(((u - 0.5) / 0.07) ** 2));
	return reach * tail.length;
}

/** A crowntail's rays reach past the webbing; a rosetail's edge ripples. */
function edgeReach(edge: FinEdge, u: number, rays: number): number {
	if (edge === 'crown') return 0.62 + 0.38 * Math.abs(Math.cos(u * rays * Math.PI)) ** 6;
	if (edge === 'rose') return 1 + 0.04 * Math.sin(u * Math.PI * 26);
	return 1;
}

/** A rosetail's overlapping rays fold its edge in and out. */
function ruffle(edge: FinEdge, u: number, v: number): number {
	return edge === 'rose' ? 0.045 * v ** 3 * Math.sin(u * Math.PI * 26) : 0;
}

// ---------- Color ----------

type Paint = (out: Color, part: 'body' | 'fin', x: number, y: number, z: number, v: number) => void;

function painter(look: BettaLook): Paint {
	const body = new Color(look.colors.body);
	const fins = new Color(look.colors.fins);
	const pale = new Color(look.colors.pale);
	const dark = new Color(look.colors.dark);
	const patch = new Color(look.colors.patch);
	const patches = noise(look.seed);
	const spots = noise(look.seed ^ 0x5bd1e995);

	return (out, part, x, y, z, v) => {
		const base = part === 'body' ? body : fins;
		out.copy(base);
		switch (look.pattern) {
			case 'butterfly':
				// A clear band between the colored base of each fin and its edge.
				if (part === 'fin') out.lerp(pale, smooth(0.5, 0.62, v));
				break;
			case 'marble':
				out.copy(pale).lerp(base, smooth(0.42, 0.6, patches(x * 3.6, y * 3.6, z * 3.6)));
				break;
			case 'koi':
				out.copy(pale);
				out.lerp(patch, smooth(0.46, 0.6, patches(x * 3.2, y * 3.2, z * 3.2)));
				out.lerp(dark, smooth(0.58, 0.68, spots(x * 4, y * 4, z * 4)));
				break;
			case 'dragon':
				// Thick, silvery scales over the body.
				if (part === 'body') out.lerp(pale, 0.6 + 0.35 * (spots(x * 14, y * 14, z * 14) - 0.5));
				break;
			case 'grizzle':
				out.lerp(pale, 0.8 * smooth(0.55, 0.72, spots(x * 7, y * 7, z * 7)));
				break;
		}
		// Most bettas have a darker face; a mask carries the body color over it.
		if (part === 'body' && look.pattern !== 'mask' && look.pattern !== 'dragon') {
			out.lerp(dark, 0.35 * smooth(0.55, 0.95, x));
		}
	};
}

/** Smooth 3D value noise in 0 to 1, the same for the same seed. */
function noise(seed: number): (x: number, y: number, z: number) => number {
	const hash = (x: number, y: number, z: number) => {
		let n = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x1b873593) ^ seed;
		n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
		n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
		return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
	};
	const fade = (t: number) => t * t * (3 - 2 * t);
	const value = (x: number, y: number, z: number) => {
		const xi = Math.floor(x);
		const yi = Math.floor(y);
		const zi = Math.floor(z);
		const xf = fade(x - xi);
		const yf = fade(y - yi);
		const zf = fade(z - zi);
		const corner = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
		return lerp(
			lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), xf), lerp(corner(0, 1, 0), corner(1, 1, 0), xf), yf),
			lerp(lerp(corner(0, 0, 1), corner(1, 0, 1), xf), lerp(corner(0, 1, 1), corner(1, 1, 1), xf), yf),
			zf
		);
	};
	return (x, y, z) => 0.65 * value(x, y, z) + 0.35 * value(x * 2.1 + 17.3, y * 2.1 + 3.1, z * 2.1 + 9.7);
}
