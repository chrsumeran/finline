/**
 * Two bettas circling each other, as a pair does before spawning: they chase each other around a
 * slow circle, spiralling gently up and down, their paths drifting closer and apart. Kept free of
 * three.js so it can be tested.
 */

/** Seconds for one lap. */
export const LAP = 18;
/** The circle's radius, in body lengths (the body is 2 long). */
export const RADIUS = 1.8;
/** How far the circle widens and narrows, as a share of its radius. */
const BREATHE = 0.14;
/** How far the fish rise and fall. */
const RISE = 0.22;

export type DancePose = {
	position: [number, number, number];
	/** Turned about the vertical, so the fish (which faces +x) heads along its path. */
	yaw: number;
	/** Nose up or down, following its climb. */
	pitch: number;
	/** Leaning into the turn. */
	roll: number;
	/** How far the body curves along the circle: one over the radius it's turning on. */
	curve: number;
};

/** Where one of the pair is at `time` seconds: 0 is the male, 1 the female, on the far side. */
export function dancePose(time: number, which: 0 | 1): DancePose {
	const omega = (2 * Math.PI) / LAP;
	const angle = omega * time + which * Math.PI;
	// When one swings out, the other swings in.
	const sway = (which ? -1 : 1) * BREATHE * Math.sin(0.31 * time);
	const radius = RADIUS * (1 + sway);
	const radiusRate = (which ? -1 : 1) * RADIUS * BREATHE * 0.31 * Math.cos(0.31 * time);
	const y = RISE * Math.sin(0.42 * time + which * Math.PI);
	const yRate = RISE * 0.42 * Math.cos(0.42 * time + which * Math.PI);

	const x = radius * Math.cos(angle);
	const z = radius * Math.sin(angle);
	const dx = radiusRate * Math.cos(angle) - radius * omega * Math.sin(angle);
	const dz = radiusRate * Math.sin(angle) + radius * omega * Math.cos(angle);
	return {
		position: [x, y, z],
		yaw: Math.atan2(-dz, dx),
		pitch: Math.atan2(yRate, Math.hypot(dx, dz)),
		roll: 0.18,
		curve: 0.5 / radius
	};
}

/**
 * Held still, for reduced motion: the pair turned toward each other at an angle, as they meet,
 * with room between their heads.
 */
export function restingPose(which: 0 | 1): DancePose {
	const side = which ? 1 : -1;
	return {
		position: [side * 1.75, which ? -0.08 : 0.08, side * -0.45],
		yaw: which ? Math.PI + 0.45 : 0.45,
		pitch: 0,
		roll: 0,
		curve: 0
	};
}

/** How far the dance reaches from its middle, for fitting the camera to it. */
export const REACH = RADIUS * (1 + BREATHE);
