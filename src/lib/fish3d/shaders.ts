import type { IUniform, MeshPhysicalMaterial } from 'three';

/**
 * The betta's shaders: three.js's physical material, with the fish's colors and patterns painted
 * per pixel and its swimming done on the GPU. Patterns are worked out from where a point sits on
 * the fish at rest, so they stay put while it swims.
 */

export type Uniforms = Record<string, IUniform>;

/**
 * The mouth: small and upturned. The lower jaw comes up in front of the upper lip, and the gape
 * runs back and down from its tip to corners that turn down, for the betta's frown.
 */
export const MOUTH = {
	/** Where the gape starts, at the front of the lower jaw. */
	tip: 0.997,
	/** Where it ends, at the mouth's corners. */
	corner: 0.9,
	/** How high the snout sits above the body's middle. */
	lift: 0.1
};

/** The gape's height at x: falling from the tip, turning down at the corner. */
export function gapeY(x: number): number {
	const s = Math.min(1, Math.max(0, (MOUTH.tip - x) / (MOUTH.tip - MOUTH.corner)));
	return MOUTH.lift + 0.004 - 0.065 * s - 0.03 * s ** 3;
}

const f = (n: number) => n.toFixed(4);
const GAPE = /* glsl */ `
float gapeY(float x) {
	float s = clamp((${f(MOUTH.tip)} - x) / ${f(MOUTH.tip - MOUTH.corner)}, 0.0, 1.0);
	return ${f(MOUTH.lift)} + 0.004 - 0.065 * s - 0.03 * s * s * s;
}
`;

// Simplex noise: Ashima Arts and Stefan Gustavson, MIT license.
const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
	const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
	const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
	vec3 i = floor(v + dot(v, C.yyy));
	vec3 x0 = v - i + dot(i, C.xxx);
	vec3 g = step(x0.yzx, x0.xyz);
	vec3 l = 1.0 - g;
	vec3 i1 = min(g.xyz, l.zxy);
	vec3 i2 = max(g.xyz, l.zxy);
	vec3 x1 = x0 - i1 + C.xxx;
	vec3 x2 = x0 - i2 + C.yyy;
	vec3 x3 = x0 - D.yyy;
	i = mod289(i);
	vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
	float n_ = 0.142857142857;
	vec3 ns = n_ * D.wyz - D.xzx;
	vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
	vec4 x_ = floor(j * ns.z);
	vec4 y_ = floor(j - 7.0 * x_);
	vec4 x = x_ * ns.x + ns.yyyy;
	vec4 y = y_ * ns.x + ns.yyyy;
	vec4 h = 1.0 - abs(x) - abs(y);
	vec4 b0 = vec4(x.xy, y.xy);
	vec4 b1 = vec4(x.zw, y.zw);
	vec4 s0 = floor(b0) * 2.0 + 1.0;
	vec4 s1 = floor(b1) * 2.0 + 1.0;
	vec4 sh = -step(h, vec4(0.0));
	vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
	vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
	vec3 p0 = vec3(a0.xy, h.x);
	vec3 p1 = vec3(a0.zw, h.y);
	vec3 p2 = vec3(a1.xy, h.z);
	vec3 p3 = vec3(a1.zw, h.w);
	vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
	p0 *= norm.x;
	p1 *= norm.y;
	p2 *= norm.z;
	p3 *= norm.w;
	vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
	m = m * m;
	return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float fbm(vec3 p) {
	return 0.6 * snoise(p) + 0.3 * snoise(p * 2.03 + 5.1) + 0.1 * snoise(p * 4.07 + 11.7);
}
`;

// Side-to-side swimming: still at the head, growing toward the tail. Shared by body and fins so
// the tail moves with the body it hangs from.
const MOTION = /* glsl */ `
uniform float uTime;
uniform float uSwim;

float bendAt(float x) {
	float reach = pow(max(0.0, (-0.05 - x) / 0.95), 1.7);
	return uSwim * reach * (0.05 * sin(1.6 * uTime - 2.1 * x) + 0.014 * sin(2.9 * uTime - 3.4 * x + 1.3));
}

// Curving along a turn, head and tail both bowing toward its middle.
uniform float uCurve;
float curveAt(float x) {
	float along = clamp(x, -1.6, 1.2);
	return 0.5 * uCurve * along * along;
}

float bendSlope(float x) {
	return (bendAt(x + 0.005) - bendAt(x - 0.005)) * 100.0;
}

float curveSlope(float x) {
	return (curveAt(x + 0.005) - curveAt(x - 0.005)) * 100.0;
}
`;

// Colors and the patterns body and fins share. uPattern: 0 solid, 1 bicolor, 2 butterfly,
// 3 marble, 4 koi, 5 dragon, 6 mask, 7 grizzle.
const PAINT = /* glsl */ `
uniform vec3 uBody;
uniform vec3 uFins;
uniform vec3 uPale;
uniform vec3 uDark;
uniform vec3 uPatch;
uniform int uPattern;
uniform vec3 uSeed;
varying vec3 vRest;

// Bumps the normal by a height field: the scales' relief, the fins' raised rays.
vec3 bump(vec3 pos, vec3 n, float h, float facing) {
	vec3 sx = dFdx(pos);
	vec3 sy = dFdy(pos);
	vec3 r1 = cross(sy, n);
	vec3 r2 = cross(n, sx);
	float det = dot(sx, r1) * facing;
	vec2 dh = vec2(dFdx(h), dFdy(h));
	vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
	return normalize(abs(det) * n - grad);
}

vec3 patches(vec3 base, vec3 p) {
	vec3 q = p + uSeed;
	if (uPattern == 3) {
		vec3 w = q * 1.8 + 0.55 * vec3(snoise(q * 1.2), snoise(q * 1.2 + 7.3), snoise(q * 1.2 + 3.1));
		return mix(uPale, base, smoothstep(-0.1, 0.08, fbm(w)));
	}
	if (uPattern == 4) {
		vec3 w = q * 1.6 + 0.5 * vec3(snoise(q + 1.7), snoise(q + 9.2), snoise(q + 4.4));
		vec3 c = mix(uPale, uPatch, smoothstep(-0.04, 0.08, fbm(w)));
		return mix(c, uDark, smoothstep(0.3, 0.4, fbm(w * 1.3 + 11.0)));
	}
	return base;
}
`;

const BODY_FRAGMENT = /* glsl */ `
${GAPE}
uniform float uGape;
varying float vJaw;

float segmentDistance(vec2 p, vec2 a, vec2 b) {
	vec2 pa = p - a;
	vec2 ba = b - a;
	return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}

// Overlapping scales on a staggered grid. Each scale lies over the one behind it, so a point
// belongs to the frontmost scale that covers it. Returns how far out on that scale it is, 0 to 1.
float scaleField(vec2 st, out vec2 center) {
	float row = floor(st.y / 0.5);
	float bestX = 1e9;
	float bestD = 1.0;
	center = vec2(0.0);
	for (int dj = -2; dj <= 2; dj++) {
		float j = row + float(dj);
		float ox = mod(j, 2.0) * 0.5;
		float ix = floor(st.x - ox);
		for (int di = -1; di <= 1; di++) {
			vec2 c = vec2(ix + float(di) + ox + 0.5, j * 0.5 + 0.25);
			float d = length((st - c) * vec2(1.0, 1.1)) / 0.62;
			if (d < 1.0 && c.x < bestX) {
				bestX = c.x;
				bestD = d;
				center = c;
			}
		}
	}
	return bestD;
}

vec3 bodyPaint(vec3 p, out float height, out float shine, out float inside) {
	vec3 c = patches(uBody, p);
	if (uPattern == 7) c = mix(c, uPale, 0.8 * smoothstep(0.25, 0.65, fbm((p + uSeed) * 10.0)));

	// Scales on the body but not the head; they fade out where they'd be too small to draw.
	// Scale rows slant a little, as they do along a fish's side.
	vec2 st = mat2(0.97, 0.24, -0.24, 0.97) * vec2(-p.x, p.y) / 0.075;
	vec2 scale;
	float d = scaleField(st, scale);
	float detail = (1.0 - smoothstep(0.3, 0.7, length(fwidth(st)))) * (1.0 - smoothstep(0.4, 0.5, p.x));
	float rim = smoothstep(0.86, 1.0, d) * detail;
	height = (1.0 - d * d) * detail;
	// Each scale catches the light a little differently.
	float glint = fract(sin(dot(scale, vec2(12.9898, 78.233))) * 43758.5453);
	shine = (1.0 - 0.4 * rim) * mix(0.9, 1.05, glint * detail + (1.0 - detail) * 0.5);
	// Each scale is lighter where it comes out from under the one in front, darker at its edge.
	c *= 1.0 - (0.1 * d * d + 0.04 * (glint - 0.5)) * detail;
	// Dragon: thick, silvery scales over body and head, the body color showing at their edges.
	if (uPattern == 5) c = mix(c, uPale, 0.8 - 0.45 * rim);

	// A darker back and a lighter belly.
	c *= mix(1.0, 0.78, smoothstep(0.0, 0.3, p.y));
	c = mix(c, c * 1.25 + 0.02, 0.35 * (1.0 - smoothstep(-0.3, -0.05, p.y)));

	// The gill cover's edge, and a darker face unless it's a mask.
	float gill = 0.52 + 1.2 * p.y * p.y;
	if (uPattern != 6 && uPattern != 5) c = mix(c, uDark, 0.42 * smoothstep(gill - 0.02, gill + 0.25, p.x));
	float gillLine = (1.0 - smoothstep(0.0, 0.012, abs(p.x - gill))) * (1.0 - smoothstep(0.16, 0.24, abs(p.y)));
	height -= 0.6 * gillLine;
	c *= 1.0 - 0.3 * gillLine;
	c *= 1.0 - 0.08 * rim;

	// Nostrils: a small pit on each side, in front of the eye.
	float nostril = 1.0 - smoothstep(0.004, 0.0075, length((p.xy - vec2(0.86, 0.135)) * vec2(1.0, 1.3)));
	c = mix(c, c * 0.35, 0.7 * nostril);
	height -= 0.8 * nostril;

	// The upper jaw bone: a faint crease running up and back from the mouth's corner.
	vec2 corner = vec2(${f(MOUTH.corner)}, gapeY(${f(MOUTH.corner)}));
	float crease = 1.0 - smoothstep(0.0, 0.005, segmentDistance(p.xy, corner + vec2(0.004, 0.002), corner + vec2(-0.06, 0.045)));
	c *= 1.0 - 0.18 * crease;
	height -= 0.35 * crease;

	// The mouth: a fine shadow between the lips when closed. Lips are a touch lighter, with a
	// shadow under the upper one.
	float gap = p.y - gapeY(p.x);
	float along = smoothstep(corner.x - 0.012, corner.x + 0.004, p.x);
	float aa = fwidth(gap) + 1e-4;
	float lips = (1.0 - smoothstep(0.004, 0.016, abs(gap))) * along;
	c = mix(c, c * 1.1 + 0.015, 0.35 * lips * step(gap, 0.0));
	c *= 1.0 - 0.25 * lips * step(0.0, gap);
	float line = (1.0 - smoothstep(0.003 - aa, 0.003 + aa, abs(gap))) * along;
	c = mix(c, mix(uDark, c, 0.3) * 0.55, 0.85 * line);

	// Open, the skin stretched between the jaws is the inside of the mouth: a thin edge of flesh
	// just inside the lips, a row of tiny teeth on each jaw, and the throat in shadow behind.
	inside = step(0.01, uGape) * smoothstep(0.02, 0.1, vJaw) * (1.0 - smoothstep(0.9, 0.98, vJaw));
	float deep = 1.0 - abs(vJaw * 2.0 - 1.0);
	vec3 flesh = mix(vec3(0.42, 0.13, 0.14), c, 0.2);
	vec3 throat = mix(vec3(0.035, 0.009, 0.011), c * 0.06, 0.3);
	vec3 mouth = mix(flesh, throat, smoothstep(0.12, 0.45, deep));
	float row = max(1.0 - smoothstep(0.0, 0.05, abs(vJaw - 0.86)), 1.0 - smoothstep(0.0, 0.05, abs(vJaw - 0.14)));
	float tooth = smoothstep(0.4, 0.8, sin(p.x * 780.0)) * (1.0 - smoothstep(0.3, 0.6, fwidth(p.x * 780.0)));
	mouth = mix(mouth, vec3(0.78, 0.74, 0.66), 0.85 * row * tooth);
	return mix(c, mouth, inside);
}

`;

const BODY_VERTEX = /* glsl */ `
attribute float aJaw;
attribute float aLip;
uniform float uGape;
uniform vec2 uHinge;
varying float vJaw;
`;

const FIN_VERTEX = /* glsl */ `
attribute vec2 aFin;
attribute vec3 aTanU;
attribute vec3 aTanV;
attribute vec3 aRoot;
uniform float uFlutter;
uniform float uPhase;
uniform float uBendWeight;
uniform float uCurveWeight;
uniform float uRays;
// How far the fins are folded, 0 spread to 1 closed, and how this fin folds: turning about its
// root (uFoldC), fanning in (uFoldU), and pleating more as it closes (uPleat).
uniform float uClose;
uniform float uFoldC;
uniform float uFoldU;
uniform float uPleat;
varying vec2 vFin;

// Waves running out from the root to the edge, larger toward the edge, and the extra pleating of
// a folded fin.
float flap(vec2 f) {
	float v = max(f.y, 0.0);
	float wave = uSwim * uFlutter * pow(v, 1.5) *
		(sin(1.9 * uTime - 3.0 * v + 2.4 * f.x + uPhase) + 0.4 * sin(3.1 * uTime - 5.5 * v - 3.7 * f.x + 1.7 * uPhase));
	return wave + uClose * uPleat * pow(v, 1.3) * cos(PI * f.x * uRays);
}
`;

const FIN_FRAGMENT = /* glsl */ `
uniform float uRays;
uniform float uBranches;
uniform float uScallop;
uniform float uOpacity;
uniform float uTips;
uniform float uClear;
uniform float uWear;
uniform float uFinSeed;
varying vec2 vFin;

float finHash(float n) {
	return fract(sin(n * 127.1 + uFinSeed * 311.7 + uSeed.x * 17.3 + uSeed.y * 3.1) * 43758.5453);
}

// Wear and tear: no fin is perfect. Bites out of the edge, splits running in between rays, and
// the odd pinhole, placed the same way each time for the same fish. Returns how much membrane is
// missing at the point; in rayKeep how much of a ray survives there (rays are tougher than the
// membrane, so they often poke out of a bite); and in rim how close it is to a torn edge, which
// heals a little thicker and darker.
float finWear(float u, float v, float r, out float rayKeep, out float rim) {
	rayKeep = 0.0;
	rim = 0.0;
	if (uWear <= 0.0) return 0.0;
	float aa = fwidth(v) + 1e-4;
	float missing = 0.0;

	// Bites: each stretch of edge may have one, round or sharp, shallow or deep.
	float cu = u * 26.0;
	for (int k = -1; k <= 1; k++) {
		float id = floor(cu) + float(k);
		if (finHash(id) > 0.4 * uWear) continue;
		float width = mix(0.35, 1.1, finHash(id + 7.7));
		float x = (cu - id - finHash(id + 13.1)) / width;
		float shape = pow(max(0.0, 1.0 - x * x), mix(0.4, 2.2, finHash(id + 5.5)));
		float depth = mix(0.025, 0.16, finHash(id + 3.3) * finHash(id + 9.9) * 1.4);
		float limit = 1.0 - depth * shape * (1.0 + 0.25 * snoise(vec3(u * 90.0, v * 20.0, id)));
		float bite = smoothstep(limit - aa, limit + aa, v);
		rim = max(rim, step(0.001, depth * shape) * exp(-pow((limit - v) / 0.012, 2.0)) * step(v, limit));
		if (bite > missing) {
			missing = bite;
			// Some bites leave their rays poking out part of the way; the rest snapped with the membrane.
			rayKeep = finHash(id + 21.7) > 0.7 ? 0.85 * (1.0 - smoothstep(limit, limit + 0.5 * (1.0 - limit), v)) : 0.0;
		}
	}

	// Splits: a tear running in from the edge between two rays, widest at the edge.
	float g = floor(r);
	if (finHash(g + 101.3) < 0.18 * uWear) {
		float reach = mix(0.08, 0.38, finHash(g + 57.1));
		float open = smoothstep(1.0 - reach, 1.0, v);
		float wobble = 0.06 * sin(v * 38.0 + finHash(g + 3.7) * 6.28);
		float d = abs(r - (g + 0.5 + wobble));
		float raa = fwidth(r) + 1e-4;
		float split = (1.0 - smoothstep(0.1 * open - raa, 0.1 * open + raa, d)) * step(0.001, open);
		rim = max(rim, step(0.001, open) * (1.0 - smoothstep(0.1 * open, 0.1 * open + 0.12, d)) * (1.0 - split));
		if (split > missing) {
			missing = split;
			rayKeep = 0.0;
		}
	}

	// Pinholes: rare, small, between the rays.
	float row = floor(v * 7.0);
	float holeId = g * 7.0 + row;
	if (finHash(holeId + 211.9) < 0.015 * uWear && v > 0.3) {
		vec2 at = vec2(g + 0.5 + 0.2 * (finHash(holeId + 2.1) - 0.5), (row + 0.2 + 0.6 * finHash(holeId + 4.3)) / 7.0);
		vec2 dh = vec2((r - at.x) / 0.2, (v - at.y) / 0.03);
		float size = mix(0.35, 0.7, finHash(holeId + 8.8)) * (1.0 + 0.2 * snoise(vec3(r * 12.0, v * 80.0, holeId)));
		float hole = 1.0 - smoothstep(size - 0.12, size + 0.12, length(dh));
		missing = max(missing, hole);
		rim = max(rim, (1.0 - smoothstep(size, size + 0.6, length(dh))) * (1.0 - hole));
	}
	return missing;
}

// A fin's rays: each splits in two toward the edge, up to uBranches times, and is jointed along
// its length. Returns how much of a ray covers the point, and in gap how far it is from the
// nearest one, as a share of the way to the next (0 on a ray, 1 midway between two).
float rayLines(float u, float v, out float gap) {
	gap = 1.0;
	if (uRays < 0.5) return 0.0;
	float r = u * uRays;
	float f = fract(r + 0.5) - 0.5;
	float s1 = uBranches >= 1.0 ? 0.25 * smoothstep(0.3, 0.55, v) : 0.0;
	float s2 = uBranches >= 2.0 ? 0.125 * smoothstep(0.55, 0.75, v) : 0.0;
	float s3 = uBranches >= 3.0 ? 0.0625 * smoothstep(0.75, 0.9, v) : 0.0;
	// Folding the distance once per split finds the nearest branch of the tree.
	float d = abs(abs(abs(abs(f) - s1) - s2) - s3);
	gap = clamp(d / (0.5 / pow(2.0, uBranches)), 0.0, 1.0);
	float w = mix(0.085, 0.03, v) / (1.0 + 0.35 * uBranches * v);
	float aa = fwidth(r) * 0.75 + 1e-4;
	float ray = 1.0 - smoothstep(w - aa, w + aa, d);
	// Joints: short pale breaks along each ray, closer together toward the edge.
	float segment = v * mix(14.0, 22.0, v);
	float jaa = fwidth(segment) + 1e-4;
	float joint = smoothstep(0.94 - jaa, 0.94 + jaa, abs(fract(segment) - 0.5) * 2.0);
	joint *= smoothstep(0.25, 0.4, v) * (1.0 - smoothstep(0.5, 1.0, jaa * 4.0));
	return ray * (1.0 - 0.55 * joint);
}

vec3 finPaint(vec3 p, vec2 f, out float alpha, out float height, out float shine) {
	float u = f.x;
	float v = f.y;
	float r = u * max(uRays, 6.0);
	vec3 c = patches(uFins, p);
	// Grizzle runs in streaks along the rays.
	if (uPattern == 7) c = mix(c, uPale, 0.8 * smoothstep(0.2, 0.6, snoise(vec3(r * 1.5, v * 7.0, uSeed.x))));
	// The root takes on the body's color.
	if (v < 0.2) c = mix(patches(uBody, p), c, smoothstep(0.0, 0.2, v));
	// Deeper color near the body, lighter toward the thin edge, streaked along the rays.
	c *= mix(0.86, 1.0, smoothstep(0.0, 0.45, v));
	c = mix(c, c * 1.1 + 0.02, smoothstep(0.6, 1.0, v));
	c *= 1.0 + 0.09 * snoise(vec3(r * 3.0, v * 2.5, uSeed.z)) + 0.04 * snoise(vec3(r * 9.0, v * 6.0, uSeed.y));
	float band = 0.0;
	if (uPattern == 2) {
		band = smoothstep(0.5, 0.58, v + 0.04 * snoise(vec3(u * 6.0, 0.0, uSeed.y)));
		c = mix(c, mix(uPale, uFins, 0.1), band);
	}
	if (uTips > 0.5) c = mix(c, uPale, 0.7 * smoothstep(0.8, 0.97, v));
	c = mix(c, vec3(0.92), uClear);

	float gap;
	float ray = rayLines(u, v, gap);
	// Pigment gathers on the rays, which stand a little proud of the membrane and shimmer most.
	c *= 1.0 - (0.14 * (1.0 - 0.4 * v) + 0.08 * band) * ray;
	height = ray * (1.0 - 0.6 * v);
	shine = 0.55 + 0.9 * ray * (1.0 - 0.5 * v);
	// A thin membrane between the rays, clearer toward the edge, where it dips between the ray tips
	// and frays softly.
	float membrane = mix(0.95, 0.8, smoothstep(0.1, 1.0, v)) * (1.0 - 0.1 * band);
	alpha = uOpacity * mix(membrane, 0.98, 0.85 * ray);
	float ragged = (0.012 * snoise(vec3(u * 60.0, 1.0, uSeed.z)) + 0.006 * snoise(vec3(u * 220.0, 3.0, uSeed.x))) * (0.6 + 0.8 * uWear);
	float edge = 1.0 - uScallop * smoothstep(0.15, 1.0, gap);
	alpha *= 1.0 - smoothstep(edge - 0.03, edge, v + ragged);
	// The first and last rays fade into the fin rather than ending in a hard line.
	if (uRays > 1.5) alpha *= smoothstep(0.0, 0.014, u + ragged * 0.5) * smoothstep(0.0, 0.014, 1.0 - u + ragged * 0.5);
	float rayKeep;
	float rim;
	float missing = finWear(u, v, u * max(uRays, 1.0), rayKeep, rim);
	c *= 1.0 - 0.18 * rim;
	alpha = mix(alpha, uOpacity, 0.4 * rim);
	alpha *= max(1.0 - missing, rayKeep * ray);
	return c;
}
`;

type Shader = { vertexShader: string; fragmentShader: string };

function patch(
	material: MeshPhysicalMaterial,
	key: string,
	uniforms: Uniforms,
	declarations: { vertex: string; fragment: string },
	edit: (shader: Shader) => void
) {
	material.customProgramCacheKey = () => key;
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader.replace(
			'#include <common>',
			`#include <common>\n${MOTION}\nvarying vec3 vRest;\n${declarations.vertex}`
		);
		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <common>',
			`#include <common>\n${NOISE}\n${PAINT}\n${declarations.fragment}`
		);
		edit(shader);
	};
}

export function bodyShader(material: MeshPhysicalMaterial, uniforms: Uniforms) {
	patch(material, 'betta-body', uniforms, { vertex: BODY_VERTEX, fragment: BODY_FRAGMENT }, (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <beginnormal_vertex>',
				/* glsl */ `
				float bettaBend = bendAt(position.x) + curveAt(position.x);
				float bettaSlope = bendSlope(position.x) + curveSlope(position.x);
				vec3 objectNormal = normalize(vec3(normal.x - bettaSlope * normal.z, normal.y, normal.z));
				vec3 bettaPosition = position + vec3(0.0, 0.0, bettaBend);
								// The lower jaw swings down about the mouth's corners, and the upper lip lifts a little,
				// so the mouth opens round.
				float jaw = uGape * (0.15 * aLip - 0.36 * aJaw);
				mat2 turn = mat2(cos(jaw), sin(jaw), -sin(jaw), cos(jaw));
				bettaPosition.xy = uHinge + turn * (bettaPosition.xy - uHinge);
				objectNormal.xy = turn * objectNormal.xy;`
			)
			.replace('#include <begin_vertex>', 'vec3 transformed = bettaPosition;\nvRest = position;\nvJaw = aJaw;');
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <color_fragment>',
								'#include <color_fragment>\nfloat bettaHeight;\nfloat bettaShine;\nfloat bettaInside;\ndiffuseColor.rgb = bodyPaint(vRest, bettaHeight, bettaShine, bettaInside);'
			)
			// The inside of the mouth is soft and wet, without the scales' shimmer.
			.replace(
				'#include <roughnessmap_fragment>',
				'#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, bettaInside);'
			)
			.replace(
				'#include <normal_fragment_maps>',
				'#include <normal_fragment_maps>\nnormal = bump(-vViewPosition, normal, bettaHeight * 0.0025, faceDirection);'
			)
			.replace(
				'#include <lights_physical_fragment>',
				'#include <lights_physical_fragment>\n#ifdef USE_IRIDESCENCE\nmaterial.iridescence *= bettaShine * (1.0 - bettaInside);\n#endif\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - bettaInside;\n#endif'
			);
	});
}

export function finShader(material: MeshPhysicalMaterial, uniforms: Uniforms) {
	patch(material, 'betta-fin', uniforms, { vertex: FIN_VERTEX, fragment: FIN_FRAGMENT }, (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <beginnormal_vertex>',
				/* glsl */ `
								// Folding: the fin turns about its root, a tail fanning in as it does.
				float foldAngle = uClose * (uFoldC + uFoldU * (aFin.x - 0.5));
				mat2 fold = mat2(cos(foldAngle), sin(foldAngle), -sin(foldAngle), cos(foldAngle));
				vec3 folded = position;
				folded.xy = aRoot.xy + fold * (position.xy - aRoot.xy);
				vec3 tanU = vec3(fold * aTanU.xy, aTanU.z);
				vec3 tanV = vec3(fold * aTanV.xy, aTanV.z);
				float bettaSlope = uBendWeight * bendSlope(position.x) + uCurveWeight * curveSlope(position.x);
				float bettaD = flap(aFin) + uBendWeight * bendAt(position.x) + uCurveWeight * curveAt(position.x);
				const float e = 0.002;
				float dU = (flap(aFin + vec2(e, 0.0)) - flap(aFin - vec2(e, 0.0))) / (2.0 * e) + bettaSlope * tanU.x;
				float dV = (flap(aFin + vec2(0.0, e)) - flap(aFin - vec2(0.0, e))) / (2.0 * e) + bettaSlope * tanV.x;
				vec3 objectNormal = normalize(cross(tanU + vec3(0.0, 0.0, dU), tanV + vec3(0.0, 0.0, dV)));
				vec3 bettaPosition = folded + vec3(0.0, 0.0, bettaD);`
			)
			.replace('#include <begin_vertex>', 'vec3 transformed = bettaPosition;\nvRest = position;\nvFin = aFin;');
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <color_fragment>',
				'#include <color_fragment>\nfloat bettaAlpha;\nfloat bettaHeight;\nfloat bettaShine;\ndiffuseColor.rgb = finPaint(vRest, vFin, bettaAlpha, bettaHeight, bettaShine);\ndiffuseColor.a *= bettaAlpha;'
			)
			.replace(
				'#include <normal_fragment_maps>',
				'#include <normal_fragment_maps>\nnormal = bump(-vViewPosition, normal, bettaHeight * 0.0015, faceDirection);'
			)
			.replace(
				'#include <lights_physical_fragment>',
				'#include <lights_physical_fragment>\n#ifdef USE_IRIDESCENCE\nmaterial.iridescence = min(1.0, material.iridescence * bettaShine);\n#endif'
			)
			// Light comes through a fin, so it glows a little from behind.
			.replace(
				'#include <emissivemap_fragment>',
				'#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.16;'
			);
	});
}
