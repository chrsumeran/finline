/**
 * The room each piece takes up, so pieces stay out of each other and inside the glass. A piece's
 * body is a grid of columns over its footprint, each spanning from the lowest to the highest point
 * of the piece there: a rock fills its columns from base to top, while an arching branch leaves room
 * under it. Kept free of three.js, so it can be tested; the editor makes bodies from the triangles
 * of the built pieces.
 */

export type Body = {
	/** Cell size, in the piece's own cm at its catalog size. */
	cell: number;
	/** The grid's corner, in the piece's own space. */
	x0: number;
	z0: number;
	columns: number;
	rows: number;
	/** The lowest and highest point of the piece in each cell, NaN where it isn't. */
	lo: Float32Array;
	hi: Float32Array;
	/** The filled cells, four numbers to a cell: the middle's x and z, and the span's low and high. */
	cells: Float32Array;
	/** How far the filled cells reach out from the origin, across. */
	radius: number;
};

/** A body where a piece is: moved to (x, z), its base at y, turned and sized as the piece is. */
export type Placed = { body: Body; x: number; y: number; z: number; turn: number; size: number };

/**
 * The body of a shape given as triangles, three corners each: `positions` holds x, y, z for each
 * corner, picked by `index` when given. With `below`, only the part of the shape under that height
 * counts, and with `within`, only the part that close to the middle: a plant's base, not its leaves.
 */
export function bodyFrom(
	positions: ArrayLike<number>,
	index: ArrayLike<number> | null,
	options: { cell?: number; below?: number; within?: number } = {}
): Body | null {
	const cell = options.cell ?? 0.5;
	const below = options.below ?? Infinity;
	const within = options.within ?? Infinity;
	const corners = index ? index.length : positions.length / 3;
	const at = (corner: number) => (index ? index[corner] : corner) * 3;

	const kept: number[] = [];
	let minX = Infinity;
	let maxX = -Infinity;
	let minZ = Infinity;
	let maxZ = -Infinity;
	for (let t = 0; t + 2 < corners; t += 3) {
		let keep = true;
		for (let k = 0; k < 3 && keep; k++) {
			const p = at(t + k);
			if (positions[p + 1] > below || Math.hypot(positions[p], positions[p + 2]) > within) keep = false;
		}
		if (!keep) continue;
		kept.push(t);
		for (let k = 0; k < 3; k++) {
			const p = at(t + k);
			minX = Math.min(minX, positions[p]);
			maxX = Math.max(maxX, positions[p]);
			minZ = Math.min(minZ, positions[p + 2]);
			maxZ = Math.max(maxZ, positions[p + 2]);
		}
	}
	if (!kept.length) return null;

	const columns = Math.max(1, Math.ceil((maxX - minX) / cell));
	const rows = Math.max(1, Math.ceil((maxZ - minZ) / cell));
	const lo = new Float32Array(columns * rows).fill(NaN);
	const hi = new Float32Array(columns * rows).fill(NaN);
	const mark = (x: number, y: number, z: number) => {
		const c = Math.min(columns - 1, Math.floor((x - minX) / cell));
		const r = Math.min(rows - 1, Math.floor((z - minZ) / cell));
		const i = r * columns + c;
		if (!(lo[i] <= y)) lo[i] = y;
		if (!(hi[i] >= y)) hi[i] = y;
	};
	// Points across each triangle closer together than half a cell, so no cell it covers is missed.
	for (const t of kept) {
		const a = at(t);
		const b = at(t + 1);
		const c = at(t + 2);
		const ax = positions[a];
		const ay = positions[a + 1];
		const az = positions[a + 2];
		const ux = positions[b] - ax;
		const uy = positions[b + 1] - ay;
		const uz = positions[b + 2] - az;
		const vx = positions[c] - ax;
		const vy = positions[c + 1] - ay;
		const vz = positions[c + 2] - az;
		const longest = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz));
		const n = Math.max(1, Math.ceil(longest / (cell * 0.5)));
		for (let i = 0; i <= n; i++) {
			for (let j = 0; j <= n - i; j++) {
				const s = i / n;
				const u = j / n;
				mark(ax + ux * s + vx * u, ay + uy * s + vy * u, az + uz * s + vz * u);
			}
		}
	}

	const filled: number[] = [];
	let radius = 0;
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			const i = r * columns + c;
			if (Number.isNaN(lo[i])) continue;
			const x = minX + (c + 0.5) * cell;
			const z = minZ + (r + 0.5) * cell;
			filled.push(x, z, lo[i], hi[i]);
			radius = Math.max(radius, Math.hypot(x, z));
		}
	}
	return {
		cell,
		x0: minX,
		z0: minZ,
		columns,
		rows,
		lo,
		hi,
		cells: new Float32Array(filled),
		radius: radius + cell * 0.71
	};
}

/** The cell of `p`'s body under the point (x, z) in the tank, or -1 where there's none. */
function cellUnder(p: Placed, x: number, z: number, cos = Math.cos(p.turn), sin = Math.sin(p.turn)): number {
	const { body } = p;
	const dx = x - p.x;
	const dz = z - p.z;
	// Back into the piece's own space: turned the other way and unscaled.
	const lx = (dx * cos - dz * sin) / p.size;
	const lz = (dx * sin + dz * cos) / p.size;
	const c = Math.floor((lx - body.x0) / body.cell);
	const r = Math.floor((lz - body.z0) / body.cell);
	if (c < 0 || r < 0 || c >= body.columns || r >= body.rows) return -1;
	const i = r * body.columns + c;
	return Number.isNaN(body.lo[i]) ? -1 : i;
}

/** The height of the top of `p` over the point (x, z), or null where it isn't over it. */
export function topAt(p: Placed, x: number, z: number): number | null {
	const i = cellUnder(p, x, z);
	return i < 0 ? null : p.y + p.body.hi[i] * p.size;
}

/** How far a body reaches across, at a size. */
export const reach = (p: Pick<Placed, 'body' | 'size'>) => p.body.radius * p.size;

/**
 * How many cells of `a` are inside `b`: under or over `b`, and sharing more than `tolerance` cm of
 * height with it. `stride` checks only every so many of `a`'s cells, for speed.
 */
export function overlap(a: Placed, b: Placed, tolerance = 0.3, stride = 1): number {
	const ca = Math.cos(a.turn);
	const sa = Math.sin(a.turn);
	const cb = Math.cos(b.turn);
	const sb = Math.sin(b.turn);
	const { cells } = a.body;
	let hits = 0;
	for (let k = 0; k < cells.length; k += 4 * stride) {
		const lx = cells[k];
		const lz = cells[k + 1];
		const x = a.x + (lx * ca + lz * sa) * a.size;
		const z = a.z + (-lx * sa + lz * ca) * a.size;
		const i = cellUnder(b, x, z, cb, sb);
		if (i < 0) continue;
		const low = Math.max(a.y + cells[k + 2] * a.size, b.y + b.body.lo[i] * b.size);
		const high = Math.min(a.y + cells[k + 3] * a.size, b.y + b.body.hi[i] * b.size);
		if (high - low > tolerance) hits++;
	}
	return hits;
}

/** Half the inside of the tank, across and front to back, in cm. */
export type Bounds = { halfWidth: number; halfDepth: number };

/** How far in from the glass a piece's outside stays, and a bodiless piece's middle. */
const GAP = 0.15;
const MARGIN = 1;

/** Where a piece's middle can go for all of it to stay inside the glass, at its turn and size. */
export function glassRange(
	body: Body | null,
	turn: number,
	size: number,
	bounds: Bounds
): { minX: number; maxX: number; minZ: number; maxZ: number } {
	let left = 0;
	let right = 0;
	let back = 0;
	let front = 0;
	let gap = MARGIN;
	if (body) {
		const cos = Math.cos(turn);
		const sin = Math.sin(turn);
		const { cells } = body;
		left = back = Infinity;
		right = front = -Infinity;
		for (let k = 0; k < cells.length; k += 4) {
			const x = (cells[k] * cos + cells[k + 1] * sin) * size;
			const z = (-cells[k] * sin + cells[k + 1] * cos) * size;
			left = Math.min(left, x);
			right = Math.max(right, x);
			back = Math.min(back, z);
			front = Math.max(front, z);
		}
		gap = GAP + body.cell * size * 0.5;
	}
	const range = (low: number, high: number, half: number) => {
		const min = -half + gap - low;
		const max = half - gap - high;
		// Too big to fit: as near the middle as it can be.
		return min <= max ? [min, max] : [(min + max) / 2, (min + max) / 2];
	};
	const [minX, maxX] = range(left, right, bounds.halfWidth);
	const [minZ, maxZ] = range(back, front, bounds.halfDepth);
	return { minX, maxX, minZ, maxZ };
}

export type FitPiece = {
	body: Body | null;
	/** Where it's wanted. */
	x: number;
	z: number;
	turn: number;
	size: number;
	/** Can rest on wood and stone, rather than only on the substrate. */
	climbs: boolean;
	/** Solid all through, as wood and stone are. A plant only keeps its base clear of solid pieces. */
	solid: boolean;
};

export type Neighbor = Placed & {
	id: string;
	solid: boolean;
	/** Other pieces can rest on it. */
	support: boolean;
};

export type FitWorld = {
	bounds: Bounds;
	/** The substrate's height at a point. */
	ground(x: number, z: number): number;
	/** The pieces around it, less the piece itself and what rests on it. */
	neighbors: Neighbor[];
	/** Where it was, so it slides around what's in its way on that side. */
	from?: { x: number; z: number };
};

export type Fitted = { x: number; y: number; z: number; on?: string };

/** Cm of height two pieces can share before they count as passing through each other. */
const TOLERANCE = 0.3;

/**
 * Where a piece wanted at (x, z) goes: all of it inside the glass, on the substrate or resting on
 * the wood or stone under its middle, and clear of the pieces around it, moved as little as it
 * takes. It only rests where what's under it is fairly level, not balanced on a branch's tip.
 * Where there's no room near, it stays where it was wanted.
 */
export function fitPiece(piece: FitPiece, world: FitWorld): Fitted {
	const { body } = piece;
	// How far it can sit above the support's usual height under it and still look settled on it,
	// rather than perched on a high point: a little, for a tall piece more.
	let perch = 0;
	if (body) {
		let top = -Infinity;
		let bottom = Infinity;
		for (let k = 0; k < body.cells.length; k += 4) {
			bottom = Math.min(bottom, body.cells[k + 2]);
			top = Math.max(top, body.cells[k + 3]);
		}
		perch = Math.max(1.5, 0.4 * (top - bottom) * piece.size);
	}
	const supports = piece.climbs ? world.neighbors.filter((other) => other.support) : [];
	// Plants may grow into each other; anything solid stays clear of everything else.
	const obstacles = body ? world.neighbors.filter((other) => piece.solid || other.solid) : [];
	const stride = body ? Math.max(1, Math.floor(body.cells.length / 4 / 160)) : 1;
	const range = glassRange(body, piece.turn, piece.size, world.bounds);
	const clampIn = (x: number, z: number) => ({
		x: Math.min(range.maxX, Math.max(range.minX, x)),
		z: Math.min(range.maxZ, Math.max(range.minZ, z))
	});

	/**
	 * How high it sits at (x, z): on the highest support under its middle, or the substrate. Null
	 * where it would be perched on a high point of the support, as on the tip of a branch.
	 */
	const seatAt = (x: number, z: number): { y: number; on?: string } | null => {
		const ground = world.ground(x, z);
		let best: Neighbor | undefined;
		let top = ground;
		for (const support of supports) {
			const t = topAt(support, x, z);
			if (t !== null && t > top) {
				top = t;
				best = support;
			}
		}
		if (!best) return { y: ground };
		if (!body) return { y: top, on: best.id };
		// Low enough to touch it, and no lower anywhere it's over it: as high as the support's
		// highest point under it says.
		const cos = Math.cos(piece.turn);
		const sin = Math.sin(piece.turn);
		let y = -Infinity;
		let sum = 0;
		let count = 0;
		for (let k = 0; k < body.cells.length; k += 4) {
			const cx = x + (body.cells[k] * cos + body.cells[k + 1] * sin) * piece.size;
			const cz = z + (-body.cells[k] * sin + body.cells[k + 1] * cos) * piece.size;
			const t = topAt(best, cx, cz);
			if (t === null) continue;
			const rest = t - body.cells[k + 2] * piece.size;
			y = Math.max(y, rest);
			sum += rest;
			count++;
		}
		if (!count) return { y: top, on: best.id };
		return y - sum / count > perch ? null : { y, on: best.id };
	};

	/** What it would pass through at (x, y, z), resting on `on`. */
	const blocking = (x: number, y: number, z: number, on: string | undefined) => {
		if (!body) return [];
		const placed: Placed = { body, x, y, z, turn: piece.turn, size: piece.size };
		const near = reach(placed);
		return obstacles.filter(
			(other) =>
				other.id !== on &&
				Math.hypot(other.x - x, other.z - z) <= near + reach(other) &&
				overlap(placed, other, TOLERANCE, stride) >= 2
		);
	};

	const tryAt = (spot: { x: number; z: number }): Fitted | null => {
		const seat = seatAt(spot.x, spot.z);
		if (!seat || blocking(spot.x, seat.y, spot.z, seat.on).length) return null;
		return seat.on ? { x: spot.x, y: seat.y, z: spot.z, on: seat.on } : { x: spot.x, y: seat.y, z: spot.z };
	};

	const start = clampIn(piece.x, piece.z);
	const here = tryAt(start);
	if (here) return here;
	// No good where it was wanted: on the substrate there, if nowhere near is better.
	const seat = seatAt(start.x, start.z) ?? { y: world.ground(start.x, start.z) };
	const fallback: Fitted = seat.on ? { ...start, y: seat.y, on: seat.on } : { ...start, y: seat.y };
	if (!body) return fallback;
	const inside = blocking(start.x, seat.y, start.z, seat.on);

	// Rings around the spot, nearest first, out as far as it takes to clear what it's inside; on
	// each ring, the side it came from first.
	const size = body.radius * piece.size;
	const step = Math.min(1, Math.max(0.35, size / 10));
	const most = Math.min(24, Math.max(4, size * 1.5, ...inside.map((other) => reach(other) + size + step)));
	const seen = new Set<string>();
	for (let r = step; r <= most + 1e-6; r += step) {
		const count = Math.min(72, Math.max(8, Math.round((2 * Math.PI * r) / step)));
		const ring: { x: number; z: number }[] = [];
		for (let k = 0; k < count; k++) {
			const angle = (k / count) * Math.PI * 2;
			const spot = clampIn(start.x + Math.cos(angle) * r, start.z + Math.sin(angle) * r);
			const key = `${Math.round(spot.x * 20)}:${Math.round(spot.z * 20)}`;
			if (seen.has(key)) continue;
			seen.add(key);
			ring.push(spot);
		}
		const from = world.from;
		if (from) ring.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
		for (const spot of ring) {
			const found = tryAt(spot);
			if (found) return found;
		}
	}
	return fallback;
}
