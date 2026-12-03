import { describe, expect, it } from 'vitest';
import { dancePose, LAP, REACH, restingPose } from './dance.js';

const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('dancePose', () => {
	it('keeps the pair on opposite sides of the circle, never touching', () => {
		for (let time = 0; time < 2 * LAP; time += 0.37) {
			const male = dancePose(time, 0).position;
			const female = dancePose(time, 1).position;
			expect(distance(male, female)).toBeGreaterThan(2.5);
		}
	});

	it('stays within its reach, for the camera', () => {
		for (let time = 0; time < 2 * LAP; time += 0.37) {
			const [x, , z] = dancePose(time, 0).position;
			expect(Math.hypot(x, z)).toBeLessThanOrEqual(REACH + 1e-9);
		}
	});

	it('heads each fish the way it is swimming', () => {
		const step = 0.01;
		const now = dancePose(3, 0);
		const next = dancePose(3 + step, 0);
		const heading = [Math.cos(now.yaw), -Math.sin(now.yaw)];
		const moved = [next.position[0] - now.position[0], next.position[2] - now.position[2]];
		const length = Math.hypot(moved[0], moved[1]);
		expect(heading[0] * (moved[0] / length) + heading[1] * (moved[1] / length)).toBeGreaterThan(0.999);
	});

	it('comes back to where it started after a lap of the dance', () => {
		const start = dancePose(0, 1).position;
		const lap = dancePose(LAP, 1).position;
		expect(Math.hypot(lap[0] - start[0], lap[2] - start[2])).toBeLessThan(1);
	});
});

describe('restingPose', () => {
	it('turns the pair to face each other, with room between them', () => {
		const male = restingPose(0);
		const female = restingPose(1);
		expect(male.position[0]).toBeLessThan(female.position[0]);
		expect(Math.cos(male.yaw)).toBeGreaterThan(0);
		expect(Math.cos(female.yaw)).toBeLessThan(0);
		expect(distance(male.position, female.position)).toBeGreaterThan(3);
	});
});
