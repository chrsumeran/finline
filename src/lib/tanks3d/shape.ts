import { BufferAttribute, BufferGeometry, Color, Matrix4, Quaternion, Vector3 } from 'three';
import { lerp } from './random.js';

const UP = new Vector3(0, 1, 0);

/**
 * Builds one mesh from many parts (tubes, leaves, lathed shells), so a whole plant or piece of wood
 * draws at once. Every vertex has a color, texture coordinates, and how far it sways (cm).
 */
export class Shape {
	positions: number[] = [];
	colors: number[] = [];
	uvs: number[] = [];
	sways: number[] = [];
	indices: number[] = [];

	get count() {
		return this.positions.length / 3;
	}

	vertex(p: Vector3, color: Color, u = 0, v = 0, sway = 0): number {
		this.positions.push(p.x, p.y, p.z);
		this.colors.push(color.r, color.g, color.b);
		this.uvs.push(u, v);
		this.sways.push(sway);
		return this.count - 1;
	}

	triangle(a: number, b: number, c: number) {
		this.indices.push(a, b, c);
	}

	/**
	 * A surface from a grid of points: `at(i, j)` fills in row i (0 to rows) and column j (0 to
	 * columns). Faces point along (row direction) × (column direction).
	 */
	grid(
		rows: number,
		columns: number,
		at: (i: number, j: number, out: Vector3) => void,
		color: (i: number, j: number, p: Vector3) => Color,
		options: { sway?: (i: number, j: number, p: Vector3) => number; flip?: boolean } = {}
	) {
		const start = this.count;
		const p = new Vector3();
		for (let i = 0; i <= rows; i++) {
			for (let j = 0; j <= columns; j++) {
				at(i, j, p);
				this.vertex(p, color(i, j, p), j / columns, i / rows, options.sway?.(i, j, p) ?? 0);
			}
		}
		const index = (i: number, j: number) => start + i * (columns + 1) + j;
		for (let i = 0; i < rows; i++) {
			for (let j = 0; j < columns; j++) {
				const a = index(i, j);
				const b = index(i + 1, j);
				const c = index(i + 1, j + 1);
				const d = index(i, j + 1);
				if (options.flip) {
					this.triangle(a, c, b);
					this.triangle(a, d, c);
				} else {
					this.triangle(a, b, c);
					this.triangle(a, c, d);
				}
			}
		}
	}

	/**
	 * A tube along a path, its radius given from start (0) to end (1). Rings are carried along the
	 * path without twisting. `bump` pushes the surface in or out, for bark and gnarls.
	 */
	tube(
		path: Vector3[],
		radius: (t: number) => number,
		options: {
			sides?: number;
			color: (t: number, angle: number, p: Vector3) => Color;
			bump?: (p: Vector3, t: number, angle: number) => number;
			sway?: (p: Vector3, t: number) => number;
			capStart?: boolean;
			capEnd?: boolean;
		}
	) {
		const sides = options.sides ?? 8;
		const n = path.length;
		if (n < 2) return;
		const tangents: Vector3[] = [];
		for (let i = 0; i < n; i++) {
			const next = path[Math.min(n - 1, i + 1)];
			const prev = path[Math.max(0, i - 1)];
			tangents.push(next.clone().sub(prev).normalize());
		}
		// A normal to start from: anything not along the first tangent.
		let normal = Math.abs(tangents[0].y) < 0.9 ? new Vector3().crossVectors(tangents[0], UP) : new Vector3(1, 0, 0);
		normal.cross(tangents[0]).normalize();
		const turn = new Quaternion();
		const start = this.count;
		const p = new Vector3();
		const out = new Vector3();
		const binormal = new Vector3();
		// Lengths along the path, for t and for texture coordinates.
		const lengths = [0];
		for (let i = 1; i < n; i++) lengths.push(lengths[i - 1] + path[i].distanceTo(path[i - 1]));
		const total = lengths[n - 1] || 1;

		for (let i = 0; i < n; i++) {
			if (i > 0) {
				turn.setFromUnitVectors(tangents[i - 1], tangents[i]);
				normal = normal.applyQuaternion(turn).normalize();
			}
			binormal.crossVectors(tangents[i], normal);
			const t = lengths[i] / total;
			const r = radius(t);
			for (let j = 0; j <= sides; j++) {
				const angle = (j / sides) * Math.PI * 2;
				out.copy(normal).multiplyScalar(Math.cos(angle)).addScaledVector(binormal, Math.sin(angle));
				p.copy(path[i]).addScaledVector(out, r);
				const bump = options.bump ? options.bump(p, t, angle) : 0;
				p.addScaledVector(out, r * bump);
				this.vertex(p, options.color(t, angle, p), j / sides, lengths[i] / 10, options.sway?.(p, t) ?? 0);
			}
		}
		const ring = sides + 1;
		for (let i = 0; i < n - 1; i++) {
			for (let j = 0; j < sides; j++) {
				const a = start + i * ring + j;
				const b = a + ring;
				const c = b + 1;
				const d = a + 1;
				this.triangle(a, c, b);
				this.triangle(a, d, c);
			}
		}
		const cap = (i: number, outward: number) => {
			const tip = path[i].clone().addScaledVector(tangents[i], outward * radius(i / (n - 1)) * 0.35);
			const t = i === 0 ? 0 : 1;
			const center = this.vertex(tip, options.color(t, 0, tip), 0.5, 0, options.sway?.(tip, t) ?? 0);
			for (let j = 0; j < sides; j++) {
				const a = start + i * ring + j;
				if (outward > 0) this.triangle(center, a, a + 1);
				else this.triangle(center, a + 1, a);
			}
		};
		if (options.capStart) cap(0, -1);
		if (options.capEnd) cap(n - 1, 1);
	}

	/** Adds another geometry's triangles, moved by `matrix`, in one color or colored by position. */
	merge(geometry: BufferGeometry, matrix: Matrix4, color: Color | ((p: Vector3) => Color), sway = 0) {
		const start = this.count;
		const position = geometry.getAttribute('position');
		const uv = geometry.getAttribute('uv');
		const p = new Vector3();
		for (let i = 0; i < position.count; i++) {
			p.fromBufferAttribute(position, i).applyMatrix4(matrix);
			this.vertex(p, typeof color === 'function' ? color(p) : color, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, sway);
		}
		const index = geometry.getIndex();
		if (index) {
			for (let i = 0; i < index.count; i++) this.indices.push(start + index.getX(i));
		} else {
			for (let i = 0; i < position.count; i++) this.indices.push(start + i);
		}
	}

	build(): BufferGeometry {
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
		geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
		geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2));
		geometry.setAttribute('sway', new BufferAttribute(new Float32Array(this.sways), 1));
		geometry.setIndex(this.count > 65535 ? new BufferAttribute(new Uint32Array(this.indices), 1) : this.indices);
		geometry.computeVertexNormals();
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		return geometry;
	}
}

export type LeafSpec = {
	/** Blade length and greatest width, in cm. */
	length: number;
	width: number;
	/** The stalk before the blade. */
	petiole?: number;
	/** Half-width along the blade, 0 at its base to 1 at its tip, as a share of half the width. */
	profile: (t: number) => number;
	/** Angle above level at the base, and how far it bends down toward the tip (radians). */
	pitch: number;
	droop: number;
	/** How far the sides fold up from the midrib (radians). */
	fold?: number;
	/** A wavy edge: how deep (cm) and how many waves along it. */
	wave?: { depth: number; count: number };
	/** Twist about the midrib by the tip (radians). */
	twist?: number;
	/** Height above the plant's base at which it meets the water's surface and lies along it. */
	ceiling?: number;
	base: Color;
	tip: Color;
	/** Darker or paler toward the edge, as a share: negative is darker. */
	edge?: number;
	/** How far the tip sways, in cm. */
	sway?: number;
	/** How far its base sways already, for a leaf on a stem: as the stem does there. */
	swayBase?: number;
	rows?: number;
	columns?: number;
};

const leafColor = new Color();

/**
 * A leaf on a stalk, growing from `origin` toward `azimuth` (radians about the vertical). Its
 * midrib arches up and over; the blade follows its profile, folds along the midrib and may ripple.
 */
export function addLeaf(shape: Shape, spec: LeafSpec, origin: Vector3, azimuth: number) {
	const rows = spec.rows ?? 16;
	const columns = spec.columns ?? 4;
	const petiole = spec.petiole ?? 0;
	const total = petiole + spec.length;
	const forward = new Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth));
	const side = new Vector3().crossVectors(forward, UP).normalize();

	// The midrib: points, directions and the blade's normal along it.
	const spine: { p: Vector3; dir: Vector3; s: number }[] = [];
	const p = origin.clone();
	const step = total / rows;
	let angle = spec.pitch;
	let lying = false;
	for (let i = 0; i <= rows; i++) {
		const s = i * step;
		const t = s / total;
		angle = spec.pitch - spec.droop * t ** 1.5;
		if (spec.ceiling !== undefined && p.y - origin.y > spec.ceiling - 0.4) lying = true;
		// At the surface it turns level and floats along it.
		const a = lying ? Math.min(angle, 0) : angle;
		const dir = forward.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)).normalize();
		spine.push({ p: p.clone(), dir, s });
		p.addScaledVector(dir, step);
	}

	const across = new Vector3();
	const normal = new Vector3();
	const twist = new Quaternion();
	shape.grid(
		rows,
		columns,
		(i, j, out) => {
			const { p: at, dir, s } = spine[i];
			const u = (j / columns) * 2 - 1;
			const blade = s >= petiole;
			const t = blade ? (s - petiole) / spec.length : 0;
			const half = blade ? Math.max(0.02, (spec.width / 2) * spec.profile(t)) : Math.min(0.09, spec.width * 0.05);
			twist.setFromAxisAngle(dir, (spec.twist ?? 0) * t);
			across.copy(side).applyQuaternion(twist);
			normal.crossVectors(across, dir).normalize();
			const fold = Math.abs(u) * half * Math.sin(spec.fold ?? 0);
			const wave = spec.wave ? spec.wave.depth * Math.abs(u) ** 2 * Math.sin(t * spec.wave.count * Math.PI * 2 + u * 0.6) : 0;
			out
				.copy(at)
				.addScaledVector(across, u * half * Math.cos(spec.fold ?? 0))
				.addScaledVector(normal, fold + wave);
		},
		(i, j) => {
			const s = spine[i].s;
			const t = s < petiole ? 0 : (s - petiole) / spec.length;
			const u = Math.abs((j / columns) * 2 - 1);
			leafColor.copy(spec.base).lerp(spec.tip, Math.min(1, t ** 1.2));
			// A paler midrib, and the edge as given.
			if (u < 0.01) leafColor.offsetHSL(0, -0.04, 0.05);
			if (spec.edge) leafColor.multiplyScalar(1 + spec.edge * u ** 3);
			return leafColor;
		},
		{
			sway: (i) => (spec.swayBase ?? 0) + (spec.sway ?? 0) * (spine[i].s / total) ** 1.4,
			flip: true
		}
	);
}

/** Leaf outlines, as half-widths from base (0) to tip (1). */
export const PROFILES = {
	/** Broad and rounded, as an anubias. */
	ovate: (t: number) => Math.sqrt(Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2)) * (t < 0.08 ? 0.6 + 5 * t : 1),
	/** Long and pointed, as a java fern or a sword. */
	lance: (t: number) => Math.sin(Math.PI * Math.min(1, t)) ** 0.55 * (1 - 0.3 * t),
	/** Widest past the middle, as a dried almond leaf. */
	obovate: (t: number) => Math.sin(Math.PI * Math.min(1, t ** 0.8)) ** 0.7,
	/** A ribbon of even width, as vallisneria. */
	ribbon: (t: number) => (t > 0.94 ? Math.max(0.15, (1 - t) / 0.06) : 1),
	/** Round, as a floating leaf. */
	round: (t: number) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
	/** Narrow and short, as a stem plant's. */
	narrow: (t: number) => Math.sin(Math.PI * Math.min(1, t)) ** 0.7
};

/**
 * Shades a built piece's colors as the light reaches it: darker where it faces down, and darker
 * toward its base, below `ground` cm, where it meets the substrate.
 */
export function occlude(geometry: BufferGeometry, options: { under: number; ground: number }) {
	const normal = geometry.getAttribute('normal');
	const position = geometry.getAttribute('position');
	const color = geometry.getAttribute('color');
	for (let i = 0; i < position.count; i++) {
		const down = Math.max(0, -normal.getY(i));
		const low = options.ground > 0 ? 1 - Math.min(1, Math.max(0, position.getY(i)) / options.ground) : 0;
		const shade = (1 - options.under * down) * (1 - 0.35 * low * low);
		color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade);
	}
	color.needsUpdate = true;
}

/** A random tint around a color: a little lighter or darker, warmer or cooler. */
export function vary(color: string | Color, amount: number, random: () => number): Color {
	const result = new Color(color);
	result.offsetHSL((random() - 0.5) * amount * 0.08, (random() - 0.5) * amount * 0.2, (random() - 0.5) * amount * 0.12);
	return result;
}

/** A path that wanders: `count` steps of `length` from `start`, turning by `wander` each step. */
export function wanderPath(
	start: Vector3,
	direction: Vector3,
	length: number,
	count: number,
	wander: number,
	random: () => number,
	pull: Vector3 = new Vector3()
): Vector3[] {
	const path = [start.clone()];
	const dir = direction.clone().normalize();
	const p = start.clone();
	const kick = new Vector3();
	for (let i = 0; i < count; i++) {
		kick.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(wander);
		dir.add(kick).add(pull).normalize();
		p.addScaledVector(dir, length / count);
		path.push(p.clone());
	}
	return path;
}

export { lerp };
