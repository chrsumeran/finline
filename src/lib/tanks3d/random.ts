/** Seeded randomness and noise for shaping wood, stone and plants: the same seed, the same piece. */

export type Random = {
	/** 0 to 1. */
	(): number;
	range(min: number, max: number): number;
	/** Around `value`, give or take `by` of it. */
	around(value: number, by: number): number;
	int(min: number, max: number): number;
	pick<T>(list: readonly T[]): T;
	/** -1 or 1. */
	sign(): number;
	/** Roughly normal, mean 0, standard deviation 1. */
	normal(): number;
};

/** Mulberry32. */
export function random(seed: number): Random {
	let state = seed >>> 0 || 1;
	const next = () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const rng = next as Random;
	rng.range = (min, max) => min + (max - min) * next();
	rng.around = (value, by) => value * (1 + by * (2 * next() - 1));
	rng.int = (min, max) => Math.floor(min + (max - min + 1) * next());
	rng.pick = (list) => list[Math.floor(next() * list.length)];
	rng.sign = () => (next() < 0.5 ? -1 : 1);
	rng.normal = () => {
		const u = Math.max(1e-9, next());
		return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
	};
	return rng;
}

export type Noise3 = (x: number, y: number, z: number) => number;

/** Gradient noise, about -1 to 1, smooth everywhere. */
export function noise3(seed: number): Noise3 {
	const rng = random(seed);
	const p = new Uint8Array(512);
	const base = Array.from({ length: 256 }, (_, i) => i);
	for (let i = 255; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[base[i], base[j]] = [base[j], base[i]];
	}
	for (let i = 0; i < 512; i++) p[i] = base[i & 255];

	const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
	const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
	const grad = (hash: number, x: number, y: number, z: number) => {
		const h = hash & 15;
		const u = h < 8 ? x : y;
		const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
		return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
	};

	return (x, y, z) => {
		const X = Math.floor(x) & 255;
		const Y = Math.floor(y) & 255;
		const Z = Math.floor(z) & 255;
		x -= Math.floor(x);
		y -= Math.floor(y);
		z -= Math.floor(z);
		const u = fade(x);
		const v = fade(y);
		const w = fade(z);
		const A = p[X] + Y;
		const AA = p[A] + Z;
		const AB = p[A + 1] + Z;
		const B = p[X + 1] + Y;
		const BA = p[B] + Z;
		const BB = p[B + 1] + Z;
		return lerp(
			lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
			lerp(
				lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u),
				lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u),
				v
			),
			w
		);
	};
}

/** Layers of noise, each finer and fainter than the last. */
export function fbm(noise: Noise3, x: number, y: number, z: number, octaves = 4, gain = 0.5): number {
	let sum = 0;
	let amplitude = 1;
	let frequency = 1;
	let total = 0;
	for (let i = 0; i < octaves; i++) {
		sum += amplitude * noise(x * frequency, y * frequency, z * frequency);
		total += amplitude;
		amplitude *= gain;
		frequency *= 2.03;
	}
	return sum / total;
}

/**
 * Cellular noise: the distance to the nearest of points scattered one per unit cell. Small values
 * near each point, which makes pits and holes.
 */
export function cells3(seed: number): Noise3 {
	const hash = (x: number, y: number, z: number, k: number) => {
		let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(k, 1274126177)) | 0;
		h = Math.imul(h ^ (h >>> 13), 1274126177);
		h ^= h >>> 16;
		return (h >>> 0) / 4294967296;
	};
	return (x, y, z) => {
		const cx = Math.floor(x);
		const cy = Math.floor(y);
		const cz = Math.floor(z);
		let nearest = Infinity;
		for (let i = -1; i <= 1; i++) {
			for (let j = -1; j <= 1; j++) {
				for (let k = -1; k <= 1; k++) {
					const px = cx + i + hash(cx + i, cy + j, cz + k, 0);
					const py = cy + j + hash(cx + i, cy + j, cz + k, 1);
					const pz = cz + k + hash(cx + i, cy + j, cz + k, 2);
					nearest = Math.min(nearest, (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2);
				}
			}
		}
		return Math.sqrt(nearest);
	};
}

export const smoothstep = (edge0: number, edge1: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
	return t * t * (3 - 2 * t);
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
