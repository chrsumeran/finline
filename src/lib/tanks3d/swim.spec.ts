import { describe, expect, it } from 'vitest';
import { createSwimmer, type SwimWorld } from './swim.js';

const world = (overrides: Partial<SwimWorld> = {}): SwimWorld => ({
	min: [-20, 2, -9],
	max: [20, 24, 9],
	floor: (x) => 2 + x * 0.05,
	obstacles: [
		{ center: [-6, 6, -2], radius: 6, soft: false },
		{ center: [10, 10, -4], radius: 5, soft: true }
	],
	rests: [[12, 22, -7]],
	...overrides
});

describe('the resident betta', () => {
	it('stays in the water, above the substrate and out of the wood and stone', () => {
		for (const seed of [1, 2, 3]) {
			const tank = world();
			const swimmer = createSwimmer(tank, seed);
			for (let t = 0; t < 120; t += 1 / 30) {
				const { position } = swimmer.step(1 / 30);
				const [x, y, z] = position;
				expect(x).toBeGreaterThanOrEqual(tank.min[0]);
				expect(x).toBeLessThanOrEqual(tank.max[0]);
				expect(z).toBeGreaterThanOrEqual(tank.min[2]);
				expect(z).toBeLessThanOrEqual(tank.max[2]);
				expect(y).toBeLessThanOrEqual(tank.max[1]);
				expect(y).toBeGreaterThanOrEqual(tank.floor(x, z));
				const [cx, cy, cz] = tank.obstacles[0].center;
				expect(Math.hypot(x - cx, y - cy, z - cz)).toBeGreaterThanOrEqual(tank.obstacles[0].radius - 0.01);
			}
		}
	});

	it('swims about rather than staying put', () => {
		const swimmer = createSwimmer(world(), 7);
		let travelled = 0;
		let last = swimmer.pose().position;
		for (let t = 0; t < 60; t += 1 / 30) {
			const { position } = swimmer.step(1 / 30);
			travelled += Math.hypot(position[0] - last[0], position[1] - last[1], position[2] - last[2]);
			last = position;
		}
		expect(travelled).toBeGreaterThan(40);
	});

	it('keeps swimming when the tank shrinks around it', () => {
		const swimmer = createSwimmer(world(), 3);
		for (let t = 0; t < 10; t += 1 / 30) swimmer.step(1 / 30);
		const small = world({ min: [-8, 2, -5], max: [8, 14, 5], obstacles: [], rests: [] });
		swimmer.setWorld(small);
		for (let t = 0; t < 30; t += 1 / 30) {
			const [x, y, z] = swimmer.step(1 / 30).position;
			expect(Math.abs(x)).toBeLessThanOrEqual(8);
			expect(Math.abs(z)).toBeLessThanOrEqual(5);
			expect(y).toBeLessThanOrEqual(14);
		}
	});
});
