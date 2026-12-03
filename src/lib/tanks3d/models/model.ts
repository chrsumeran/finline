import { Vector3, type Object3D } from 'three';
import type { Materials } from '../materials.js';
import type { Shape } from '../shape.js';

/**
 * A built piece, in cm, at its catalog size. Most stand on their base at the origin; floating
 * plants float with the water's surface at the origin; glass pieces hang with the glass at z = 0,
 * reaching into the tank along +z, their mount (the heater's middle, the hammock's cup) at the
 * origin.
 */
export type Model = {
	object: Object3D;
	/** How far it reaches out from its origin, across, for the selection ring and for spacing. */
	radius: number;
	/** How tall it stands above its origin (or hangs below, for floating plants). */
	height: number;
	/**
	 * Fits a carpet or a fallen leaf to the substrate under it. `heightAt` gives the substrate's
	 * height at a point in the tank; `place` is where the piece is.
	 */
	conform?(heightAt: (x: number, z: number) => number, place: Place): void;
	/** Moves what moves on its own, such as bubbles, at `time` seconds. */
	animate?(time: number): void;
	dispose(): void;
};

export type Place = { x: number; y: number; z: number; turn: number; size: number };

export type BuildContext = {
	materials: Materials;
	/** How far above its base the water's surface is, at its catalog size: tall plants bend there. */
	ceiling: number;
};

/** Where a point at (x, z) in a piece's own space lands in the tank, for a piece placed at `place`. */
export function toTank(x: number, z: number, place: Place): { x: number; z: number } {
	const cos = Math.cos(place.turn);
	const sin = Math.sin(place.turn);
	return {
		x: place.x + (x * cos + z * sin) * place.size,
		z: place.z + (-x * sin + z * cos) * place.size
	};
}

/**
 * How far the substrate under (x, z) in a piece's own space is above its base, in the piece's own
 * size: what to raise that point by to sit on the substrate.
 */
export function liftAt(heightAt: (x: number, z: number) => number, place: Place, x: number, z: number): number {
	const at = toTank(x, z, place);
	return (heightAt(at.x, at.z) - place.y) / place.size;
}

/**
 * Fits a built shape to its catalog size: scaled toward each of the sizes, but by no more than a
 * quarter apart from one axis to the next so round branches stay round; centered across, with
 * `embed` of its height below its base. Returns how far it reaches and how tall it stands.
 */
export function fitShape(
	shape: Shape,
	dims: { w: number; h: number; d: number },
	embed = 0
): { radius: number; height: number } {
	const min = new Vector3(Infinity, Infinity, Infinity);
	const max = new Vector3(-Infinity, -Infinity, -Infinity);
	const p = shape.positions;
	for (let i = 0; i < p.length; i += 3) {
		min.set(Math.min(min.x, p[i]), Math.min(min.y, p[i + 1]), Math.min(min.z, p[i + 2]));
		max.set(Math.max(max.x, p[i]), Math.max(max.y, p[i + 1]), Math.max(max.z, p[i + 2]));
	}
	const size = max.clone().sub(min);
	const want = [dims.w / size.x, dims.h / size.y, dims.d / size.z];
	const mean = Math.cbrt(want[0] * want[1] * want[2]);
	const [sx, sy, sz] = want.map((factor) => Math.min(mean * 1.25, Math.max(mean / 1.25, factor)));
	const cx = (min.x + max.x) / 2;
	const cz = (min.z + max.z) / 2;
	const height = size.y * sy;
	let radius = 0;
	for (let i = 0; i < p.length; i += 3) {
		p[i] = (p[i] - cx) * sx;
		p[i + 1] = (p[i + 1] - min.y) * sy - embed * height;
		p[i + 2] = (p[i + 2] - cz) * sz;
		radius = Math.max(radius, Math.hypot(p[i], p[i + 2]));
	}
	return { radius, height: height * (1 - embed) };
}

/** How far a built shape reaches across from its origin, and how tall it stands. */
export function measureShape(shape: Shape): { radius: number; height: number } {
	const p = shape.positions;
	let radius = 0;
	let height = 0;
	for (let i = 0; i < p.length; i += 3) {
		radius = Math.max(radius, Math.hypot(p[i], p[i + 2]));
		height = Math.max(height, p[i + 1]);
	}
	return { radius, height };
}
