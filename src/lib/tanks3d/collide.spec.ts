import { describe, expect, it } from 'vitest';
import { bodyFrom, fitPiece, glassRange, overlap, topAt, type Body, type FitWorld, type Neighbor } from './collide.js';

/** The twelve triangles of a box between two corners. */
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number[] {
	const p = (x: number, y: number, z: number) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
	const quad = (a: number[], b: number[], c: number[], d: number[]) => [...a, ...b, ...c, ...a, ...c, ...d];
	return [
		...quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)),
		...quad(p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)),
		...quad(p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), p(1, 0, 0)),
		...quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)),
		...quad(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)),
		...quad(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1))
	];
}

/** A box `w` across, `h` tall and `d` deep, standing on the origin. */
const block = (w: number, h: number, d: number): Body => bodyFrom(box(-w / 2, 0, -d / 2, w / 2, h, d / 2), null)!;

const neighbor = (id: string, body: Body, at: Partial<Neighbor> = {}): Neighbor => ({
	id,
	body,
	x: 0,
	y: 0,
	z: 0,
	turn: 0,
	size: 1,
	solid: true,
	support: true,
	...at
});

const world = (neighbors: Neighbor[], extra: Partial<FitWorld> = {}): FitWorld => ({
	bounds: { halfWidth: 30, halfDepth: 15 },
	ground: () => 2,
	neighbors,
	...extra
});

describe('bodies', () => {
	it('fill the columns a shape stands in, from its lowest to its highest point', () => {
		const body = block(4, 3, 2);
		const placed = { body, x: 10, y: 1, z: 0, turn: 0, size: 1 };
		expect(topAt(placed, 10, 0)).toBeCloseTo(4);
		expect(topAt(placed, 11.8, 0.8)).toBeCloseTo(4);
		expect(topAt(placed, 12.6, 0)).toBeNull();
		expect(body.radius).toBeGreaterThan(Math.hypot(2, 1) - 0.01);
	});

	it('turn and scale with the piece', () => {
		const body = block(8, 2, 2);
		const turned = { body, x: 0, y: 0, z: 0, turn: Math.PI / 2, size: 2 };
		// Turned a quarter, its length runs front to back; at twice the size it reaches 8 cm.
		expect(topAt(turned, 0, 7)).toBeCloseTo(4);
		expect(topAt(turned, 7, 0)).toBeNull();
	});

	it('keep only the part of a shape asked for', () => {
		// A stem with a leaf lying on the substrate a way off: only the foot of the stem counts.
		const plant = [...box(-0.5, 0, -0.5, 0.5, 20, 0.5), ...box(-6, 0, -0.5, -5, 0.8, 0.5)];
		const base = bodyFrom(plant, null, { below: 1, within: 3 })!;
		const { cells } = base;
		for (let k = 0; k < cells.length; k += 4) {
			expect(Math.hypot(cells[k], cells[k + 1])).toBeLessThan(1);
			expect(cells[k + 3]).toBeLessThanOrEqual(1);
		}
		expect(bodyFrom(box(-0.5, 2, -0.5, 0.5, 20, 0.5), null, { below: 1 })).toBeNull();
	});

	it('meet where they share columns and heights', () => {
		const rock = block(4, 4, 4);
		const a = { body: rock, x: 0, y: 0, z: 0, turn: 0, size: 1 };
		expect(overlap(a, { ...a, x: 2 })).toBeGreaterThan(0);
		expect(overlap(a, { ...a, x: 5 })).toBe(0);
		// Stacked: the same columns, but one sits on the other.
		expect(overlap(a, { ...a, y: 4.2 })).toBe(0);
	});
});

describe('glassRange', () => {
	const bounds = { halfWidth: 20, halfDepth: 10 };

	it('keeps all of a piece inside the glass, at its turn', () => {
		const log = block(16, 4, 2);
		const along = glassRange(log, 0, 1, bounds);
		expect(along.maxX).toBeLessThan(20 - 8);
		expect(along.maxX).toBeGreaterThan(20 - 8 - 0.6);
		const across = glassRange(log, Math.PI / 2, 1, bounds);
		expect(across.maxZ).toBeLessThan(10 - 8);
		expect(across.maxX).toBeGreaterThan(along.maxX);
	});

	it('centers a piece too big to fit', () => {
		const range = glassRange(block(30, 4, 4), Math.PI / 2, 1, bounds);
		expect(range.minZ).toBeCloseTo(0);
		expect(range.maxZ).toBeCloseTo(0);
	});

	it('keeps a bodiless piece a little in from the glass', () => {
		expect(glassRange(null, 0, 1, bounds)).toEqual({ minX: -19, maxX: 19, minZ: -9, maxZ: 9 });
	});
});

describe('fitPiece', () => {
	const rock = block(6, 5, 6);
	const wanted = (x: number, z: number, extra = {}) => ({ body: rock, x, z, turn: 0, size: 1, climbs: false, solid: true, ...extra });

	it('leaves a piece with room where it was wanted', () => {
		expect(fitPiece(wanted(10, 0), world([neighbor('log', block(10, 4, 4), { x: -10, y: 2 })]))).toEqual({ x: 10, y: 2, z: 0 });
	});

	it('moves a solid piece out of another, as little as it takes', () => {
		const log = neighbor('log', block(10, 4, 4), { y: 2 });
		const fitted = fitPiece(wanted(6, 0), world([log]));
		expect(overlap({ body: rock, ...fitted, turn: 0, size: 1 }, log)).toBeLessThan(2);
		expect(fitted.x).toBeGreaterThan(7);
		expect(fitted.x).toBeLessThan(9.5);
		expect(fitted.on).toBeUndefined();
	});

	it('slides out on the side it came from', () => {
		const log = neighbor('log', block(4, 4, 30), { y: 2 });
		const fromLeft = fitPiece(wanted(0, 0), world([log], { from: { x: -10, z: 0 } }));
		const fromRight = fitPiece(wanted(0, 0), world([log], { from: { x: 10, z: 0 } }));
		expect(fromLeft.x).toBeLessThan(0);
		expect(fromRight.x).toBeGreaterThan(0);
	});

	it('rests on the wood or stone under its middle, without sinking into it', () => {
		const log = neighbor('log', block(12, 4, 8), { y: 2 });
		const fitted = fitPiece(wanted(1, 0, { climbs: true, body: block(3, 2, 3) }), world([log]));
		expect(fitted.on).toBe('log');
		expect(fitted.y).toBeCloseTo(6);
	});

	it('slides off a high point rather than balancing on it', () => {
		// A low log with a tall, thin stub rising from it.
		const shape = bodyFrom([...box(-8, 0, -3, 8, 3, 3), ...box(-0.5, 3, -0.5, 0.5, 9, 0.5)], null)!;
		const log = neighbor('log', shape, { y: 2 });
		const pebble = { body: block(3, 2, 3), turn: 0, size: 1, climbs: true, solid: true };
		const fitted = fitPiece({ ...pebble, x: 0.5, z: 0 }, world([log]));
		// Beside the stub, on the log, rather than up on the stub's tip.
		expect(fitted.on).toBe('log');
		expect(fitted.y).toBeCloseTo(5);
		expect(Math.abs(fitted.x)).toBeGreaterThan(1.5);
	});

	it("keeps a plant's base clear of stone, but lets plants grow into each other", () => {
		const base = block(1.5, 1, 1.5);
		const plant = { body: base, x: 0, z: 0, turn: 0, size: 1, climbs: false, solid: false };
		const stone = neighbor('stone', rock, { y: 2 });
		const fitted = fitPiece(plant, world([stone]));
		expect(Math.abs(fitted.x) + Math.abs(fitted.z)).toBeGreaterThan(3);
		const fern = neighbor('fern', base, { y: 2, solid: false, support: false });
		expect(fitPiece(plant, world([fern]))).toEqual({ x: 0, y: 2, z: 0 });
	});

	it('keeps pieces inside the glass', () => {
		const fitted = fitPiece(wanted(40, -20), world([]));
		expect(fitted.x + 3).toBeLessThanOrEqual(30);
		expect(fitted.z - 3).toBeGreaterThanOrEqual(-15);
	});
});
