/**
 * How a betta swims about its tank: it cruises slowly from place to place, mostly in the upper half
 * of the water, pauses to look about, and now and then rests on a leaf near the surface. It steers
 * round wood and stone, noses through plants, and never leaves the water. Kept free of three.js so
 * it can be tested; the fish faces +x, turned by `yaw` about the vertical.
 */

import { random, type Random } from './random.js';

export type Vec3 = [number, number, number];

/** Something to swim round: wood and stone are hard; plants are soft, and the fish brushes past. */
export type Obstacle = { center: Vec3; radius: number; soft: boolean };

export type SwimWorld = {
	/** Where the fish's middle can be: inside the glass, under the surface. */
	min: Vec3;
	max: Vec3;
	/** The substrate's height under a point. */
	floor(x: number, z: number): number;
	obstacles: Obstacle[];
	/** Where it likes to rest: on a hammock, under floating plants. */
	rests: Vec3[];
};

export type SwimPose = {
	position: Vec3;
	yaw: number;
	pitch: number;
	/** Leaning into a turn. */
	roll: number;
	/** How far the body curves along a turn, as the fish model takes it. */
	curve: number;
	/** Pausing or resting, rather than swimming somewhere. */
	idle: boolean;
};

/** Cm per second. */
const CRUISE = 4.5;
const TURN_RATE = 1.5;
const PITCH_RATE = 0.8;
/** How close the fish's middle comes to glass, substrate and the surface. */
const CLEARANCE = 2.5;
/** Cm per body unit of the fish model, whose body is 2 long: a 6 cm betta. */
export const FISH_SCALE = 3;

type Mode = 'cruise' | 'pause' | 'rest';

export type Swimmer = {
	step(dt: number): SwimPose;
	/** The tank changed: keeps swimming from where it is, inside the new bounds. */
	setWorld(world: SwimWorld): void;
	pose(): SwimPose;
};

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function createSwimmer(initial: SwimWorld, seed: number): Swimmer {
	let world = initial;
	const rng: Random = random(seed);
	const position: Vec3 = [
		(world.min[0] + world.max[0]) / 2,
		(world.min[1] + world.max[1]) * 0.6,
		(world.min[2] + world.max[2]) / 2 + (world.max[2] - world.min[2]) * 0.15
	];
	let yaw = 0.4;
	let pitch = 0;
	let speed = 0;
	let yawRate = 0;
	let mode: Mode = 'pause';
	let timer = 1.5;
	let target: Vec3 = [...position];
	let progress = { distance: Infinity, timer: 0 };

	const floorAt = (x: number, z: number) => world.floor(x, z) + CLEARANCE;

	/** Pushes a point out of hard obstacles and back inside the water. */
	const keepOut = (p: Vec3) => {
		for (const obstacle of world.obstacles) {
			if (obstacle.soft) continue;
			const dx = p[0] - obstacle.center[0];
			const dy = p[1] - obstacle.center[1];
			const dz = p[2] - obstacle.center[2];
			const distance = Math.hypot(dx, dy, dz);
			if (distance < obstacle.radius && distance > 1e-6) {
				const push = obstacle.radius / distance;
				p[0] = obstacle.center[0] + dx * push;
				p[1] = obstacle.center[1] + dy * push;
				p[2] = obstacle.center[2] + dz * push;
			}
		}
		p[0] = clamp(p[0], world.min[0], world.max[0]);
		p[2] = clamp(p[2], world.min[2], world.max[2]);
		p[1] = clamp(p[1], Math.max(world.min[1], floorAt(p[0], p[2])), world.max[1]);
	};

	const free = (p: Vec3) =>
		world.obstacles.every(
			(obstacle) =>
				obstacle.soft ||
				Math.hypot(p[0] - obstacle.center[0], p[1] - obstacle.center[1], p[2] - obstacle.center[2]) >
					obstacle.radius + 3
		);

	/** Somewhere open to swim to, mostly in the upper half of the water. */
	const pickTarget = (): Vec3 => {
		for (let tries = 0; tries < 40; tries++) {
			const x = rng.range(world.min[0], world.max[0]);
			const z = rng.range(world.min[2], world.max[2]);
			const low = Math.max(world.min[1], floorAt(x, z) + 1);
			if (low >= world.max[1]) continue;
			const y = low + (world.max[1] - low) * rng() ** 0.6;
			const p: Vec3 = [x, y, z];
			if (free(p) && Math.hypot(x - position[0], z - position[2]) > 6) return p;
		}
		return [(world.min[0] + world.max[0]) / 2, world.max[1] - 2, (world.min[2] + world.max[2]) / 2];
	};

	const begin = (next: Mode) => {
		mode = next;
		if (next === 'pause') {
			timer = rng.range(1.5, 4);
		} else if (next === 'rest' && world.rests.length) {
			const spot = rng.pick(world.rests);
			target = [spot[0], spot[1], spot[2]];
			keepOut(target);
			timer = rng.range(6, 12);
		} else {
			mode = 'cruise';
			target = pickTarget();
			timer = 18;
		}
		progress = { distance: Infinity, timer: 0 };
	};

	const pose = (): SwimPose => ({
		position: [...position],
		yaw,
		pitch,
		roll: clamp(-yawRate * 0.3, -0.25, 0.25),
		curve: clamp((-1.5 * yawRate) / Math.max(speed, 1.5), -0.6, 0.6),
		idle: mode !== 'cruise' || speed < 0.8
	});

	return {
		pose,
		setWorld(next) {
			world = next;
			keepOut(position);
			keepOut(target);
		},
		step(dt) {
			dt = Math.min(dt, 0.1);
			const toTarget: Vec3 = [target[0] - position[0], target[1] - position[1], target[2] - position[2]];
			const distance = Math.hypot(...toTarget);
			const arrived = distance < (mode === 'rest' ? 1.2 : 2.5);

			// What to do next.
			timer -= dt;
			if (mode === 'cruise') {
				progress.timer += dt;
				if (progress.timer > 4) {
					// Not getting closer: somewhere else, then.
					if (distance > progress.distance - 1) begin('cruise');
					else progress = { distance, timer: 0 };
				}
				if (arrived || timer <= 0) begin(world.rests.length && rng() < 0.25 ? 'rest' : 'pause');
			} else if (mode === 'pause' && timer <= 0) {
				begin('cruise');
			} else if (mode === 'rest' && arrived && timer <= 0) {
				begin('cruise');
			} else if (mode === 'rest' && !arrived) {
				timer = Math.max(timer, 2);
			}

			// Where to head: toward the target, away from obstacles, glass and substrate.
			const heading: Vec3 = distance > 1e-6 ? [toTarget[0] / distance, toTarget[1] / distance, toTarget[2] / distance] : [Math.cos(yaw), 0, -Math.sin(yaw)];
			for (const obstacle of world.obstacles) {
				const dx = position[0] - obstacle.center[0];
				const dy = position[1] - obstacle.center[1];
				const dz = position[2] - obstacle.center[2];
				const gap = Math.hypot(dx, dy, dz);
				const room = gap - obstacle.radius;
				if (room < 4 && gap > 1e-6) {
					const weight = ((4 - room) / 4) * (obstacle.soft ? 0.3 : 1.5);
					heading[0] += (dx / gap) * weight;
					heading[1] += (dy / gap) * weight;
					heading[2] += (dz / gap) * weight;
				}
			}
			const edge = (value: number, low: number, high: number) =>
				(value - low < 3 ? (3 - (value - low)) / 3 : 0) - (high - value < 3 ? (3 - (high - value)) / 3 : 0);
			heading[0] += edge(position[0], world.min[0], world.max[0]);
			heading[1] += edge(position[1], floorAt(position[0], position[2]), world.max[1]);
			heading[2] += edge(position[2], world.min[2], world.max[2]);

			const moving = mode === 'cruise' || (mode === 'rest' && !arrived);
			const wantSpeed = moving ? CRUISE * (mode === 'rest' ? 0.6 : clamp(distance / 6, 0.5, 1)) : 0;
			speed += clamp(wantSpeed - speed, -3 * dt, 2 * dt);

			// Turn toward it, at a betta's leisurely pace.
			const flat = Math.hypot(heading[0], heading[2]);
			const wantYaw = moving || flat > 1e-3 ? Math.atan2(-heading[2], heading[0]) : yaw;
			const wantPitch = moving ? clamp(Math.atan2(heading[1], flat), -0.45, 0.45) : 0;
			const turn = clamp(wrap(wantYaw - yaw), -TURN_RATE * dt, TURN_RATE * dt) * (moving ? 1 : 0.3);
			yawRate = dt > 0 ? turn / dt : 0;
			yaw = wrap(yaw + turn);
			pitch += clamp(wantPitch - pitch, -PITCH_RATE * dt, PITCH_RATE * dt);

			const along = speed * dt;
			position[0] += Math.cos(yaw) * Math.cos(pitch) * along;
			position[1] += Math.sin(pitch) * along;
			position[2] += -Math.sin(yaw) * Math.cos(pitch) * along;
			keepOut(position);
			return pose();
		}
	};
}
