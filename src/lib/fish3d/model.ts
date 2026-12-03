import {
	Box3,
	BufferAttribute,
	BufferGeometry,
	CanvasTexture,
	Color,
	DoubleSide,
	Group,
	Mesh,
	MeshPhysicalMaterial,
	SphereGeometry,
	SRGBColorSpace,
	Vector2,
	Vector3,
	type Material,
	type Texture
} from 'three';
import type { BettaLook, Outline, Pattern, TailShape } from './look.js';
import { bodyShader, finShader, gapeY, MOUTH, type Uniforms } from './shaders.js';

/**
 * A betta built from its look. The fish lies along x with its snout at +x and its body 2 long.
 * Shapes are built here at rest; the shaders paint them and set them swimming.
 */
export type Betta = {
	group: Group;
	/** The fish's size at rest, for fitting the camera to it. */
	size: Vector3;
	/** Swims at `time` seconds, or rests with `null`. */
	pose(time: number | null, options?: PoseOptions): void;
	dispose(): void;
};

export type PoseOptions = {
	/** Hovering in place: a slow turn, a gentle pitch and a bob. On unless the fish is moved about. */
	hover?: boolean;
	/** Holds the fins this far folded, 0 spread wide to 1 closed, instead of now and then. */
	close?: number;
	/** Curves the body along a turn: one over the turn's radius. */
	curve?: number;
};

const TAIL_X = -1;
const HEAD_X = 1;
/** Cross sections are a little boxy, as a fish's flat sides are: 2 would be an ellipse. */
const SECTION = 2.4;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fract = (x: number) => x - Math.floor(x);

/** How far the body curves sideways at x, along a turn: as in the shaders' curveAt. */
function curveAt(x: number, curve: number): number {
	const along = Math.min(1.2, Math.max(-1.6, x));
	return 0.5 * curve * along * along;
}
const smooth = (edge0: number, edge1: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
	return t * t * (3 - 2 * t);
};

// ---------- Body shape ----------

/** Half the body's depth, from tail (0) to snout (1): deep behind the head, a blunt snout. */
function depthAt(t: number): number {
	if (t >= 0.7) {
		const s = (t - 0.7) / 0.3;
		return 0.29 * Math.sqrt(Math.max(0, 1 - s ** 2.6));
	}
	if (t >= 0.5) return 0.29;
	return 0.085 + (0.29 - 0.085) * Math.sin((t / 0.5) * (Math.PI / 2)) ** 1.3;
}

type Station = { center: number; top: number; bottom: number; width: number };

function station(x: number): Station {
	const t = (x - TAIL_X) / (HEAD_X - TAIL_X);
	const depth = depthAt(t);
	// The snout turns up, for the betta's upturned mouth.
	const center = MOUTH.lift * smooth(0.75, 1, t);
	return {
		center,
		// The back arches a little behind the head.
		// The forehead slopes down to the mouth.
		top: center + depth * 0.96 * (1 - 0.18 * smooth(0.82, 1, t)) + 0.025 * Math.sin(Math.PI * Math.min(1, t / 0.85)) * smooth(0, 0.3, t),
		bottom: center - depth * 1.06,
		width: depth * (0.44 + 0.22 * smooth(0.25, 0.95, t))
	};
}

const back = (x: number) => station(x).top;
const belly = (x: number) => station(x).bottom;

/** How far the body's side stands out at (x, y). */
function sideAt(x: number, y: number): number {
	const s = station(x);
	const k = y > s.center ? (y - s.center) / (s.top - s.center) : (s.center - y) / (s.center - s.bottom);
	return s.width * Math.max(0, 1 - Math.abs(k) ** SECTION) ** (1 / SECTION);
}

function bodyGeometry(): BufferGeometry {
	const rings = 200;
	const around = 160;
	const positions: number[] = [];
	const indices: number[] = [];
	// Rings bunch up at the snout and the tail, where the shape turns fastest.
	for (let i = 1; i < rings; i++) {
		const x = lerp(TAIL_X, HEAD_X, 0.5 - 0.5 * Math.cos((Math.PI * i) / rings));
		const s = station(x);
		for (let j = 0; j < around; j++) {
			const angle = (2 * Math.PI * j) / around;
			const sin = Math.sin(angle);
			const cos = Math.cos(angle);
			const up = Math.sign(sin) * Math.abs(sin) ** (2 / SECTION);
			const out = Math.sign(cos) * Math.abs(cos) ** (2 / SECTION);
			positions.push(x, s.center + up * (up > 0 ? s.top - s.center : s.center - s.bottom), out * s.width);
		}
	}
	const tail = positions.length / 3;
	positions.push(TAIL_X, 0, 0);
	const snout = tail + 1;
	positions.push(HEAD_X, station(HEAD_X).center, 0);

	const at = (i: number, j: number) => i * around + (j % around);
	for (let i = 0; i < rings - 2; i++) {
		for (let j = 0; j < around; j++) {
			indices.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
		}
	}
	for (let j = 0; j < around; j++) {
		indices.push(tail, at(0, j), at(0, j + 1));
		indices.push(snout, at(rings - 2, j + 1), at(rings - 2, j));
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	shapeMouth(geometry);
	return geometry;
}

/**
 * Sets the upper lip back behind the lower jaw, rounds out the lips on either side of the gape,
 * and marks the jaws so the lower can drop open and the upper lift.
 */
function shapeMouth(geometry: BufferGeometry) {
	const positions = geometry.getAttribute('position') as BufferAttribute;
	const normals = geometry.getAttribute('normal') as BufferAttribute;
	const jaw = new Float32Array(positions.count);
	const upper = new Float32Array(positions.count);
	for (let i = 0; i < positions.count; i++) {
		let x = positions.getX(i);
		if (x < MOUTH.corner - 0.04) continue;
		const y = positions.getY(i);
		const gap = y - gapeY(x);
		const near = smooth(MOUTH.corner - 0.03, MOUTH.corner, x);
		// The lips: a little fuller just either side of the gape, the lower one most.
		const lip = near * Math.exp(-(((Math.abs(gap) - 0.009) / 0.006) ** 2)) * (gap < 0 ? 0.006 : 0.003);
		// The upper lip sits back, so the lower jaw juts up in front of it.
		x -= 0.022 * smooth(0.92, 1, x) * smooth(0, 0.014, gap);
		positions.setXYZ(
			i,
			x + normals.getX(i) * lip,
			y + normals.getY(i) * lip,
			positions.getZ(i) + normals.getZ(i) * lip
		);
		const front = smooth(MOUTH.corner - 0.01, MOUTH.corner + 0.01, x);
		jaw[i] = (1 - smooth(-0.004, 0.004, gap)) * front;
		// The upper lip lifts with the snout above it, fading out up the face.
		upper[i] = smooth(-0.004, 0.004, gap) * (1 - smooth(0.02, 0.08, gap)) * front;
	}
	geometry.setAttribute('aJaw', new BufferAttribute(jaw, 1));
	geometry.setAttribute('aLip', new BufferAttribute(upper, 1));
	geometry.computeVertexNormals();
}

// ---------- Fins ----------

type FinSpec = {
	columns: number;
	rows: number;
	/** The point at `u` along the fin's root and `v` out from it (0 at the root, 1 at the edge). */
	at(u: number, v: number, out: Vector3): void;
};

/** A fin's surface, with each vertex's place on the fin and the directions along and across it. */
function finGeometry(spec: FinSpec): BufferGeometry {
	const { columns, rows } = spec;
	const count = (columns + 1) * (rows + 1);
	const positions = new Float32Array(count * 3);
	const fin = new Float32Array(count * 2);
	const alongU = new Float32Array(count * 3);
	const alongV = new Float32Array(count * 3);
	const roots = new Float32Array(count * 3);
	const point = new Vector3();
	const before = new Vector3();
	const after = new Vector3();
	const e = 1e-3;
	for (let i = 0; i <= columns; i++) {
		const u = i / columns;
		for (let j = 0; j <= rows; j++) {
			const v = j / rows;
			const k = i * (rows + 1) + j;
			spec.at(u, v, point);
			point.toArray(positions, k * 3);
			fin[k * 2] = u;
			fin[k * 2 + 1] = v;
			spec.at(u - e, v, before);
			spec.at(u + e, v, after);
			after.sub(before).divideScalar(2 * e).toArray(alongU, k * 3);
			spec.at(u, v - e, before);
			spec.at(u, v + e, after);
			after.sub(before).divideScalar(2 * e).toArray(alongV, k * 3);
			spec.at(u, 0, before);
			before.toArray(roots, k * 3);
		}
	}
	const indices: number[] = [];
	for (let i = 0; i < columns; i++) {
		for (let j = 0; j < rows; j++) {
			const a = i * (rows + 1) + j;
			const b = a + rows + 1;
			indices.push(a, b, a + 1, b, b + 1, a + 1);
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(positions, 3));
	geometry.setAttribute('aFin', new BufferAttribute(fin, 2));
	geometry.setAttribute('aTanU', new BufferAttribute(alongU, 3));
	geometry.setAttribute('aTanV', new BufferAttribute(alongV, 3));
	geometry.setAttribute('aRoot', new BufferAttribute(roots, 3));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return geometry;
}

/** How far the tail reaches at `u`, from bottom (0) to top (1). */
function tailReach(look: BettaLook, u: number, rays: number): number {
	const tail = look.tail;
	const angle = (u - 0.5) * tail.spread;
	const half = tail.spread / 2;
	let reach = 1;
	// A straight trailing edge between the two tips, as on a delta.
	if (tail.straight && half < Math.PI / 2 - 0.1) reach = lerp(1, Math.cos(half) / Math.cos(angle), tail.straight);
	reach *= 1 + tail.point * (1 - Math.abs(2 * u - 1)) ** 1.5;
	// Round, plakat and veil tails taper toward their top and bottom rays.
	if (tail.round) reach *= lerp(1, Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.7, tail.round);
	reach *= edgeReach(tail, u, rays);
	// This fish's own tail: one lobe a little longer than the other, and an uneven edge.
	reach *= (1 + tail.tilt * (2 * u - 1)) * uneven(tail.outline, u);
	// Double tail: two lobes with a notch between them.
	if (tail.split) reach *= 1 - tail.notch.depth * Math.exp(-(((u - tail.notch.at) / tail.notch.width) ** 2));
	return reach * tail.length;
}

/** A crowntail's rays reach past the webbing; a rosetail's edge ripples. */
function edgeReach(tail: TailShape, u: number, rays: number): number {
	if (tail.edge === 'crown') {
		// Every spike its own length.
		const spike = Math.round(u * rays);
		const own = 1 + tail.jag * (2 * fract(Math.sin(spike * 12.9898 + tail.shapeSeed) * 43758.5453) - 1);
		return tail.crown + (1 - tail.crown) * own * Math.abs(Math.cos(u * rays * Math.PI)) ** 6;
	}
	if (tail.edge === 'rose') return 1 + 0.035 * Math.sin(u * Math.PI * tail.ruffles);
	return 1;
}

/** A fin's edge, longer here and shorter there, the way this fish's grew. */
function uneven(outline: Outline, u: number): number {
	return (
		1 +
		outline.amount * Math.sin(u * Math.PI * outline.count + outline.phase) +
		outline.detail * Math.sin(u * Math.PI * outline.detailCount + outline.detailPhase)
	);
}

/**
 * How a fin stands out of its plane: a few soft, broad folds; pleats along the rays, which fold the
 * membrane up and down like a fan's; and a rosetail's ruffled edge.
 */
function folds(
	tail: TailShape,
	u: number,
	v: number,
	size: number,
	waves: number,
	rays: number,
	cup: number
): number {
	const fold = 0.05 * size * v * v * Math.sin(u * Math.PI * waves + 0.6 + tail.outline.phase);
	const pleat = rays ? 0.016 * tail.pleat * size * Math.max(0, v) ** 1.3 * Math.cos(Math.PI * u * rays) : 0;
	const ruffle = tail.edge === 'rose' ? tail.ruffle * v ** 3 * Math.sin(u * Math.PI * tail.ruffles) : 0;
	// The whole fin bows a little to one side, as fins are seldom held flat.
	const bow = 0.09 * cup * size * v * v;
	return fold + pleat + ruffle + bow;
}

// ---------- Eyes ----------

/** An eye's surface: a dark eye with a ring of iris around the pupil, facing +z. */
function eyeTexture(body: string): Texture {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 128;
	const context = canvas.getContext('2d')!;
	context.fillStyle = '#1b1b1f';
	context.fillRect(0, 0, 256, 128);
	// A sphere's +z side sits a quarter of the way across its texture.
	const iris = context.createRadialGradient(64, 64, 10, 64, 64, 30);
	const tint = '#' + new Color(body).lerp(new Color('#d9b45a'), 0.5).getHexString();
	iris.addColorStop(0, tint);
	iris.addColorStop(0.7, tint);
	iris.addColorStop(1, '#2a2a2e');
	context.fillStyle = iris;
	context.beginPath();
	context.arc(64, 64, 30, 0, Math.PI * 2);
	context.fill();
	context.fillStyle = '#050506';
	context.beginPath();
	context.arc(64, 64, 14, 0, Math.PI * 2);
	context.fill();
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	return texture;
}

// ---------- The fish ----------

const PATTERNS: Record<Pattern, number> = {
	solid: 0,
	bicolor: 1,
	butterfly: 2,
	marble: 3,
	koi: 4,
	dragon: 5,
	mask: 6,
	grizzle: 7
};

export function buildBetta(look: BettaLook): Betta {
	const group = new Group();
	const seed = look.seed;
	const shared: Uniforms = {
		uTime: { value: 0 },
		uSwim: { value: 0 },
		uGape: { value: 0 },
		uClose: { value: 0 },
		uCurve: { value: 0 },
		uHinge: { value: new Vector2(MOUTH.corner, gapeY(MOUTH.corner)) },
		uBody: { value: new Color(look.colors.body) },
		uFins: { value: new Color(look.colors.fins) },
		uPale: { value: new Color(look.colors.pale) },
		uDark: { value: new Color(look.colors.dark) },
		uPatch: { value: new Color(look.colors.patch) },
		uPattern: { value: PATTERNS[look.pattern] },
		uSeed: {
			value: new Vector3(
				((seed & 1023) / 1023) * 40,
				(((seed >> 10) & 1023) / 1023) * 40,
				(((seed >> 20) & 1023) / 1023) * 40
			)
		}
	};

	// ---------- Body ----------
	const bodyMaterial = new MeshPhysicalMaterial({
		roughness: 0.36,
		metalness: look.metal,
		iridescence: look.shimmer,
		iridescenceIOR: 1.7,
		clearcoat: 0.6,
		clearcoatRoughness: 0.2
	});
	bodyShader(bodyMaterial, shared);
	const body = new Mesh(bodyGeometry(), bodyMaterial);
	body.frustumCulled = false;
	group.add(body);

	// Eyes and pectoral fins sit on the body, so they move with it as it curves.
	const attached: Mesh[] = [];

	// ---------- Eyes ----------
	const eyeMap = eyeTexture(look.colors.body);
	const eyeMaterial = new MeshPhysicalMaterial({ map: eyeMap, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
	const eyeX = 0.74;
	const eyeY = station(eyeX).center + 0.07;
	const eyeRadius = 0.052;
	for (const side of [1, -1]) {
		const eye = new Mesh(new SphereGeometry(eyeRadius, 32, 24), eyeMaterial);
		eye.position.set(eyeX, eyeY, side * (sideAt(eyeX, eyeY) - eyeRadius * 0.35));
		attached.push(eye);
		if (side < 0) eye.rotation.y = Math.PI;
		group.add(eye);
	}

	// ---------- Fins ----------
	const finScale = look.tail.length;
	// Every fish's fins are worn a little differently: some barely, some quite ragged.
	const wear = 0.6 + 0.6 * (((seed >>> 7) % 100) / 100);
	const addFin = (
		spec: FinSpec,
		options: {
			rays: number;
			flutter: number;
			order: number;
			opacity?: number;
			tips?: boolean;
			clear?: number;
			bend?: number;
			curveWeight?: number;
			branches?: number;
			scallop?: number;
			/** How worn the fin is, before the fish's own wear: 1 for the tail, less for sheltered fins. */
			wear?: number;
			/** Folding: how far the fin turns about its root, fans in, and pleats as it closes. */
			foldC?: number;
			foldU?: number;
			pleat?: number;
			seed?: number;
		}
	) => {
		const material = new MeshPhysicalMaterial({
			side: DoubleSide,
			transparent: true,
			depthWrite: false,
			// Wet, so a little glossy.
			roughness: 0.38,
			clearcoat: 0.35,
			clearcoatRoughness: 0.3,
			iridescence: look.shimmer * 0.7,
			iridescenceIOR: 1.5,
			sheen: 0.25,
			sheenRoughness: 0.6,
			sheenColor: new Color(look.colors.fins)
		});
		finShader(material, {
			...shared,
			uRays: { value: options.rays },
			uBranches: { value: options.branches ?? 0 },
			uScallop: { value: options.scallop ?? 0.025 },
			uFlutter: { value: options.flutter },
			uPhase: { value: options.order * 1.3 },
			uBendWeight: { value: options.bend ?? 1 },
			// Fins placed on their own (the pectorals) follow the body's curve from where they sit.
			uCurveWeight: { value: options.curveWeight ?? 1 },
			uOpacity: { value: (options.opacity ?? 1) * (look.pattern === 'bicolor' ? 0.8 : 1) },
			uTips: { value: options.tips ? 1 : 0 },
			uClear: { value: options.clear ?? 0 },
			uWear: { value: (options.wear ?? 0) * wear },
			uFinSeed: { value: options.seed ?? options.order },
			uFoldC: { value: options.foldC ?? 0 },
			uFoldU: { value: options.foldU ?? 0 },
			uPleat: { value: options.pleat ?? 0 }
		});
		const mesh = new Mesh(finGeometry(spec), material);
		mesh.frustumCulled = false;
		mesh.renderOrder = options.order;
		group.add(mesh);
		return mesh;
	};

	// The tail: rays fanning out from the end of the body. Its top and bottom rays start along the
	// body and curve up and down into place, so its front edge is a curve rather than a line.
	const tail = look.tail;
	const tailRays = tail.rays;
	addFin(
		{
			columns: 240,
			rows: 64,
			at(u, v, out) {
				const outer = Math.abs(2 * u - 1) ** 4;
				const rootX = TAIL_X + 0.05 + 0.1 * outer;
				const rootY = lerp(lerp(-0.075, 0.075, u), u > 0.5 ? back(rootX) - 0.012 : belly(rootX) + 0.012, outer);
				const angle = ((u - 0.5) * tail.spread - tail.droop) * lerp(0.55, 1, Math.max(0, v));
				const reach = tailReach(look, u, tailRays);
				out.set(
					rootX - Math.cos(angle) * reach * v,
					rootY + Math.sin(angle) * reach * v,
					folds(tail, u, v, reach, 3, tailRays, tail.cup)
				);
			}
		},
		{
			rays: tailRays,
			flutter: 0.06 * finScale,
			order: 1,
			branches: tail.branching,
			// Finely split rays leave only a shallow dip between their tips.
				scallop: tail.edge === 'crown' ? 0.06 : 0.04 / (1 + tail.branching),
				wear: 1,
				foldU: -0.9,
				pleat: 0.03 * finScale
			}
	);

	// The anal fin, along the belly and deepest at the back.
	const anal = look.anal;
	addFin(
		{
			columns: 140,
			rows: 40,
			at(u, v, out) {
				const x = lerp(0.32, -0.9, u);
				const rake = 0.35 + 0.45 * u;
				const depth =
					anal.depth *
					(0.3 + 0.7 * Math.max(0, u) ** 0.7) *
					(1 - 0.2 * smooth(0.9, 1, u)) *
					lerp(1, anal.rear, Math.max(0, u)) *
					edgeReach(tail, u, 14) *
					uneven(anal.outline, u);
				out.set(
					x - Math.sin(rake) * depth * v - 0.08 * depth * v * v,
					belly(x) + 0.015 - Math.cos(rake) * depth * v,
					-0.004 + folds(tail, u, v, depth, 2.5, 14, anal.cup)
				);
			}
		},
		{
			rays: 14,
			flutter: 0.04 * finScale,
				order: 2,
				branches: Math.min(2, tail.branching),
				scallop: tail.edge === 'crown' ? 0.06 : 0.025,
				wear: 0.8,
				foldC: -0.2,
				pleat: 0.025 * anal.depth
			}
	);

	// The dorsal fin, from mid-back, raked toward the tail.
	const dorsal = look.dorsal;
	const dorsalFrom = -0.62 + dorsal.length;
	const dorsalRays = Math.round(10 * dorsal.length);
	addFin(
		{
			columns: 120,
			rows: 40,
			at(u, v, out) {
				const x = lerp(dorsalFrom, -0.62, u);
				const rake = 0.55 + dorsal.rake + 0.3 * u;
				const height =
					dorsal.height *
					(0.22 + 0.78 * Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, u) / 0.75)) ** 0.8) *
					(1 - 0.25 * smooth(0.85, 1, u)) *
					lerp(1, dorsal.rear, smooth(0.55, 1, u)) *
					edgeReach(tail, u, dorsalRays) *
					uneven(dorsal.outline, u);
				out.set(
					x - Math.sin(rake) * height * v - 0.08 * height * v * v,
					back(x) - 0.015 + Math.cos(rake) * height * v,
					0.004 + folds(tail, u, v, height, 2, dorsalRays, dorsal.cup)
				);
			}
		},
		{
			rays: dorsalRays,
			flutter: 0.04 * finScale,
				order: 3,
				branches: Math.min(2, tail.branching),
				scallop: tail.edge === 'crown' ? 0.06 : 0.025,
				wear: 0.8,
				foldC: 0.28,
				pleat: 0.025 * dorsal.height
			}
	);

	// Two long, thin ventral fins under the chest, splaying outward, often pale at the tips.
	const ventral = look.ventral.length;
	const ventralX = 0.44;
	const ventralY = belly(ventralX) + 0.03;
	for (const side of [1, -1]) {
		addFin(
			{
				columns: 6,
				rows: 24,
				at(u, v, out) {
					const rootX = lerp(ventralX + 0.04, ventralX - 0.04, u);
					const tipX = ventralX - 0.4 * ventral + (rootX - ventralX) * 0.25;
					out.set(
						lerp(rootX, tipX, v) - 0.1 * ventral * v * v,
						ventralY - Math.cos(0.45) * ventral * v,
						side * (station(ventralX).width * 0.45 + look.ventral.splay * v)
					);
				}
			},
			{ rays: 1, flutter: 0.05, order: 4, tips: true, bend: 0, scallop: 0, wear: 0.25, foldC: -0.3, seed: 4 + side * 0.37 }
		);
	}

	// Two small, clear pectoral fins behind the gills, beating.
	const pectorals: Mesh[] = [];
	const pectoralX = 0.5;
	const pectoralY = station(pectoralX).center - 0.06;
	for (const side of [1, -1]) {
		const fin = addFin(
			{
				columns: 24,
				rows: 12,
				at(u, v, out) {
					const angle = lerp(-1, 1, u);
					out.set(
						-Math.cos(angle) * 0.2 * v,
						lerp(-0.025, 0.025, u) + Math.sin(angle) * 0.15 * v,
						0.015 * v * v * Math.sin(Math.PI * u)
					);
				}
			},
			{ rays: 8, flutter: 0.02, order: 5, opacity: 0.3, clear: 0.35, bend: 0, curveWeight: 0, branches: 1, scallop: 0.02 }
		);
		fin.position.set(pectoralX, pectoralY, side * sideAt(pectoralX, pectoralY) * 0.95);
		attached.push(fin);
		fin.rotation.y = side * 0.9;
		fin.userData.side = side;
		pectorals.push(fin);
	}

	// Centered, so the fish turns about its middle.
	const bounds = new Box3().setFromObject(group);
	const size = bounds.getSize(new Vector3());
	group.position.copy(bounds.getCenter(new Vector3()).negate());
	const pivot = new Group();
	pivot.add(group);
	for (const mesh of attached) mesh.userData.restZ = mesh.position.z;
	// Each fish gulps in its own time.
	const gulpAt = (seed % 900) / 100;

	return {
		group: pivot,
		size,
		pose(time, options = {}) {
			const swimming = time !== null;
			const t = time ?? 0;
			const hover = swimming && options.hover !== false;
			shared.uTime.value = t;
			shared.uSwim.value = swimming ? 1 : 0;
			// Every so often it opens its mouth, as if to gulp air at the surface.
			const beat = (t + gulpAt) % 9;
			shared.uGape.value = swimming ? smooth(0, 0.25, beat) * (1 - smooth(1, 1.4, beat)) : 0;
			// Now and then it relaxes its fins, folding them in, then spreads them wide again.
			shared.uClose.value =
				options.close ?? (swimming ? 0.7 * smooth(0.25, 0.75, 0.5 + 0.5 * Math.sin(0.28 * t - 1.2)) : 0);
			const curve = options.curve ?? 0;
			shared.uCurve.value = curve;
			for (const mesh of attached) mesh.position.z = mesh.userData.restZ + curveAt(mesh.position.x, curve);
			// Pectorals beat quickly, a little out of step with each other.
			for (const fin of pectorals) {
				const side = fin.userData.side as number;
				fin.rotation.y = side * (0.9 + (swimming ? 0.28 * Math.sin(7 * t + (side > 0 ? 0 : 0.9)) : 0));
			}
			// Hovering: a slow turn, a gentle pitch and a bob.
			pivot.rotation.y = hover ? 0.32 * Math.sin(0.27 * t) : 0;
			pivot.rotation.z = hover ? 0.035 * Math.sin(0.43 * t + 1) : 0;
			pivot.position.y = hover ? 0.03 * Math.sin(0.8 * t) : 0;
		},
		dispose() {
			const materials = new Set<Material>();
			pivot.traverse((object) => {
				if (object instanceof Mesh) {
					object.geometry.dispose();
					materials.add(object.material);
				}
			});
			for (const material of materials) material.dispose();
			eyeMap.dispose();
		}
	};
}
