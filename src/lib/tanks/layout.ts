/**
 * A planned tank: its size, the shape of its substrate, and where each piece of wood, stone and
 * each plant sits. Kept free of three.js, so the server can check and store it.
 *
 * Lengths are in cm. The scene's origin is the middle of the floor inside the glass: x runs left to
 * right, y up, and z from the back glass to the front.
 */

import { z } from 'zod';
import { ITEM_KINDS, type ItemKind } from './catalog.js';

export const CM_PER_INCH = 2.54;
const CM3_PER_GALLON = 231 * CM_PER_INCH ** 3;
export const LITERS_PER_GALLON = 3.785411784;

/** Glass thickness. */
export const GLASS = 0.5;
/** The water stops about an inch below the rim, leaving air under a lid for the betta to breathe. */
export const WATER_GAP = 2.5;
/** Bettas need at least 5 gallons. */
export const MIN_GALLONS = 5;

/** Outside measurements, as tanks are sold. */
export type TankSize = { width: number; depth: number; height: number };

export type PresetId = '5' | '10' | '20' | 'custom';

/** Standard US tanks, length × width × height in inches. */
export const PRESETS = [
	{ id: '5', label: '5 gallon', inches: [16, 8, 10], note: 'The minimum for one betta.' },
	{ id: '10', label: '10 gallon', inches: [20, 10, 12], note: 'Room for wood, plants and a cave.' },
	{ id: '20', label: '20 gallon long', inches: [30, 12, 12], note: 'Long and shallow: the shape bettas do best in.' }
] as const satisfies readonly { id: Exclude<PresetId, 'custom'>; label: string; inches: readonly number[]; note: string }[];

export function presetSize(id: Exclude<PresetId, 'custom'>): TankSize {
	const preset = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
	const [width, depth, height] = preset.inches.map((inches) => round(inches * CM_PER_INCH, 1));
	return { width, depth, height };
}

/** Custom sizes stay within what a home tank can be. */
export const LIMITS = {
	width: { min: 20, max: 183 },
	depth: { min: 15, max: 76 },
	height: { min: 15, max: 76 }
} as const;

export type SubstrateKind = 'soil' | 'sand' | 'gravel';

export const SUBSTRATES: readonly { value: SubstrateKind; label: string; note: string }[] = [
	{ value: 'soil', label: 'Aqua soil', note: 'Feeds rooted plants and softens the water a little.' },
	{ value: 'sand', label: 'Sand', note: 'Fine and kind to fins. Rooted plants need root tabs.' },
	{ value: 'gravel', label: 'Gravel', note: 'Easy to clean. Pick smooth, rounded gravel for long fins.' }
];

export type Backdrop = 'none' | 'frosted' | 'black';

export const BACKDROPS: readonly { value: Backdrop; label: string }[] = [
	{ value: 'none', label: 'None' },
	{ value: 'frosted', label: 'Frosted' },
	{ value: 'black', label: 'Black' }
];

/** Heights of the substrate's top above the floor, on a grid from the back left corner, row by row. */
export type Substrate = { kind: SubstrateKind; columns: number; rows: number; heights: number[] };

export type PlacedItem = {
	id: string;
	kind: ItemKind;
	/** Picks this piece's own shape. */
	seed: number;
	x: number;
	/** Where its base sits. Negative until the editor settles it onto what it rests on. */
	y: number;
	z: number;
	/** Turned about the vertical, in radians. */
	turn: number;
	/** Its size, as a share of the catalog size. */
	size: number;
	/** What it rests on or is tied to, when that isn't the substrate. */
	on?: string;
	/** Kept where it is: it can't be moved, turned, resized or deleted until it's unlocked. */
	locked?: boolean;
};

export type TankLayout = {
	version: 1;
	preset: PresetId;
	size: TankSize;
	substrate: Substrate;
	backdrop: Backdrop;
	lid: boolean;
	items: PlacedItem[];
};

export const MAX_ITEMS = 300;
export const SIZE_RANGE = { min: 0.4, max: 2.5 } as const;

const finite = z.number().finite();

const itemSchema = z.object({
	id: z.string().regex(/^[\w-]{1,40}$/),
	kind: z.enum(ITEM_KINDS as [ItemKind, ...ItemKind[]]),
	seed: z.number().int().min(0).max(2 ** 31),
	x: finite.min(-200).max(200),
	y: finite.min(-200).max(200),
	z: finite.min(-200).max(200),
	turn: finite.min(-100).max(100),
	size: finite.min(SIZE_RANGE.min).max(SIZE_RANGE.max),
	on: z.string().regex(/^[\w-]{1,40}$/).optional(),
	locked: z.boolean().optional()
});

const sizeSchema = z.object({
	width: finite.min(LIMITS.width.min).max(LIMITS.width.max),
	depth: finite.min(LIMITS.depth.min).max(LIMITS.depth.max),
	height: finite.min(LIMITS.height.min).max(LIMITS.height.max)
});

export const layoutSchema = z
	.object({
		version: z.literal(1),
		preset: z.enum(['5', '10', '20', 'custom']),
		size: sizeSchema.refine((size) => gallons(size) >= MIN_GALLONS - 0.01, {
			message: `Bettas need at least ${MIN_GALLONS} gallons.`
		}),
		substrate: z.object({
			kind: z.enum(['soil', 'sand', 'gravel']),
			columns: z.number().int().min(2).max(129),
			rows: z.number().int().min(2).max(65),
			heights: z.array(finite.min(0).max(80)).max(129 * 65)
		}),
		backdrop: z.enum(['none', 'frosted', 'black']),
		lid: z.boolean(),
		items: z.array(itemSchema).max(MAX_ITEMS)
	})
	.refine((layout) => layout.substrate.heights.length === layout.substrate.columns * layout.substrate.rows, {
		message: "The substrate's heights don't fill its grid."
	})
	.refine((layout) => new Set(layout.items.map((item) => item.id)).size === layout.items.length, {
		message: 'Two items share an id.'
	});

// ---------- Sizes and volumes ----------

/** The space inside the glass, up to the rim. */
export function innerSize(size: TankSize): TankSize {
	return { width: size.width - 2 * GLASS, depth: size.depth - 2 * GLASS, height: size.height - GLASS };
}

/** Where the water's surface is, above the floor. */
export function waterLevel(size: TankSize): number {
	return innerSize(size).height - WATER_GAP;
}

/** A tank's size in gallons, from its outside measurements, as tanks are sold. */
export function gallons(size: TankSize): number {
	return (size.width * size.depth * size.height) / CM3_PER_GALLON;
}

export function toInches(cm: number): number {
	return cm / CM_PER_INCH;
}

/** "16 × 8 × 10 in", to the nearest quarter inch. */
export function formatInches(size: TankSize): string {
	const quarter = (cm: number) => formatNumber(Math.round(toInches(cm) * 4) / 4);
	return `${quarter(size.width)} × ${quarter(size.depth)} × ${quarter(size.height)} in`;
}

/** "41 × 20 × 25 cm". */
export function formatCentimeters(size: TankSize): string {
	return `${formatNumber(Math.round(size.width))} × ${formatNumber(Math.round(size.depth))} × ${formatNumber(Math.round(size.height))} cm`;
}

/** "5.5 gal", "20 gal". */
export function formatGallons(value: number): string {
	return `${formatNumber(value >= 10 ? Math.round(value) : Math.round(value * 10) / 10)} gal`;
}

/** "21 L". */
export function formatLiters(value: number): string {
	return `${formatNumber(value >= 10 ? Math.round(value) : Math.round(value * 10) / 10)} L`;
}

function formatNumber(value: number): string {
	return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** The name of a size: "10 gallon", or "Custom, 12 gallons". */
export function sizeLabel(layout: Pick<TankLayout, 'preset' | 'size'>): string {
	const preset = PRESETS.find((p) => p.id === layout.preset);
	return preset ? preset.label : `Custom, ${formatGallons(gallons(layout.size))}`;
}

// ---------- Substrate ----------

/** A grid point about every 1.5 cm. */
export function substrateGrid(size: TankSize): { columns: number; rows: number } {
	const inner = innerSize(size);
	return {
		columns: clamp(Math.round(inner.width / 1.5) + 1, 9, 129),
		rows: clamp(Math.round(inner.depth / 1.5) + 1, 5, 65)
	};
}

/** The substrate can rise no closer than 3 cm to the surface. */
export function maxSubstrate(size: TankSize): number {
	return Math.max(1, waterLevel(size) - 3);
}

export type SubstrateShape = 'slope' | 'flat' | 'mound' | 'valley';

export const SUBSTRATE_SHAPES: readonly { value: SubstrateShape; label: string }[] = [
	{ value: 'slope', label: 'Slope' },
	{ value: 'flat', label: 'Flat' },
	{ value: 'mound', label: 'Mound' },
	{ value: 'valley', label: 'Valley' }
];

/**
 * A substrate shaped the usual way: 1 to 1.5 inches deep at the front and 2 to 4 at the back,
 * so the back looks further away and rooted plants there have room.
 */
export function shapeSubstrate(size: TankSize, shape: SubstrateShape, kind: SubstrateKind = 'soil'): Substrate {
	const { columns, rows } = substrateGrid(size);
	const front = clamp(0.08 * size.height, 2, 4);
	const back = clamp(0.24 * size.height, 4.5, 10);
	const heights: number[] = [];
	for (let r = 0; r < rows; r++) {
		// 0 at the back, 1 at the front.
		const v = r / (rows - 1);
		for (let c = 0; c < columns; c++) {
			const u = c / (columns - 1);
			const slope = back + (front - back) * smoothstep(0, 1, v);
			let h: number;
			switch (shape) {
				case 'flat':
					h = (front + back) / 2 - 0.5;
					break;
				case 'mound': {
					// A hill a third of the way in, off the middle by the rule of thirds.
					const d = Math.hypot((u - 0.36) / 0.32, (v - 0.4) / 0.42);
					h = slope + (back - front) * 0.9 * Math.exp(-d * d * 1.6);
					break;
				}
				case 'valley': {
					// A low path running from the front toward the back, raised banks either side.
					const path = 0.5 + 0.12 * Math.sin(v * Math.PI * 1.2);
					const bank = smoothstep(0.08, 0.3, Math.abs(u - path));
					h = front * 0.8 + (slope * 1.15 - front * 0.8) * bank + (1 - v) * 0.6;
					break;
				}
				default:
					h = slope;
			}
			heights.push(round(clamp(h, 0.5, maxSubstrate(size)), 1));
		}
	}
	return { kind, columns, rows, heights };
}

/** The substrate's height above the floor at (x, z), between its grid points. */
export function heightAt(layout: Pick<TankLayout, 'size' | 'substrate'>, x: number, z: number): number {
	const { columns, rows, heights } = layout.substrate;
	const inner = innerSize(layout.size);
	const u = clamp((x / inner.width + 0.5) * (columns - 1), 0, columns - 1);
	const v = clamp((z / inner.depth + 0.5) * (rows - 1), 0, rows - 1);
	const c = Math.min(Math.floor(u), columns - 2);
	const r = Math.min(Math.floor(v), rows - 2);
	const fu = u - c;
	const fv = v - r;
	const at = (cc: number, rr: number) => heights[rr * columns + cc] ?? 0;
	const top = at(c, r) * (1 - fu) + at(c + 1, r) * fu;
	const bottom = at(c, r + 1) * (1 - fu) + at(c + 1, r + 1) * fu;
	return top * (1 - fv) + bottom * fv;
}

/** The same substrate on a tank of another size: the same shape, stretched to fit. */
export function resampleSubstrate(layout: Pick<TankLayout, 'size' | 'substrate'>, size: TankSize): Substrate {
	const { columns, rows } = substrateGrid(size);
	const from = innerSize(layout.size);
	const most = maxSubstrate(size);
	const heights: number[] = [];
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			const x = (c / (columns - 1) - 0.5) * from.width;
			const z = (r / (rows - 1) - 0.5) * from.depth;
			heights.push(round(clamp(heightAt(layout, x, z), 0.3, most), 1));
		}
	}
	return { kind: layout.substrate.kind, columns, rows, heights };
}

export type SculptMode = 'raise' | 'lower' | 'smooth';

/**
 * Pushes the substrate around (x, z), most in the middle and fading out by `radius`: raises it,
 * lowers it, or evens it out. `amount` is in cm at the middle. Returns new heights.
 */
export function sculptSubstrate(
	layout: Pick<TankLayout, 'size' | 'substrate'>,
	x: number,
	z: number,
	mode: SculptMode,
	radius: number,
	amount: number
): number[] {
	const { columns, rows, heights } = layout.substrate;
	const inner = innerSize(layout.size);
	const most = maxSubstrate(layout.size);
	const next = heights.slice();
	const stepX = inner.width / (columns - 1);
	const stepZ = inner.depth / (rows - 1);
	const at = (c: number, r: number) => heights[clamp(r, 0, rows - 1) * columns + clamp(c, 0, columns - 1)];
	for (let r = 0; r < rows; r++) {
		const pz = -inner.depth / 2 + r * stepZ;
		if (Math.abs(pz - z) > radius) continue;
		for (let c = 0; c < columns; c++) {
			const px = -inner.width / 2 + c * stepX;
			const distance = Math.hypot(px - x, pz - z);
			if (distance > radius) continue;
			const falloff = Math.exp(-((distance / radius) ** 2) * 3);
			const i = r * columns + c;
			let h = heights[i];
			if (mode === 'raise') h += amount * falloff;
			else if (mode === 'lower') h -= amount * falloff;
			else {
				const around = (at(c - 1, r) + at(c + 1, r) + at(c, r - 1) + at(c, r + 1)) / 4;
				h += (around - h) * Math.min(1, falloff * amount);
			}
			next[i] = clamp(h, 0.3, most);
		}
	}
	return next;
}

/** How much substrate it takes, in liters. */
export function substrateLiters(layout: Pick<TankLayout, 'size' | 'substrate'>): number {
	const { columns, rows, heights } = layout.substrate;
	const inner = innerSize(layout.size);
	const cell = (inner.width / (columns - 1)) * (inner.depth / (rows - 1));
	let volume = 0;
	for (let r = 0; r < rows - 1; r++) {
		for (let c = 0; c < columns - 1; c++) {
			const at = (cc: number, rr: number) => heights[rr * columns + cc];
			volume += ((at(c, r) + at(c + 1, r) + at(c, r + 1) + at(c + 1, r + 1)) / 4) * cell;
		}
	}
	return volume / 1000;
}

/** The water it holds, in liters: up to the water line, less the substrate (not wood or stone). */
export function waterLiters(layout: Pick<TankLayout, 'size' | 'substrate'>): number {
	const inner = innerSize(layout.size);
	return Math.max(0, (inner.width * inner.depth * waterLevel(layout.size)) / 1000 - substrateLiters(layout));
}

// ---------- Items ----------

/** A short id for a new item, unique within its tank. */
export function newItemId(): string {
	return crypto.randomUUID().replaceAll('-', '').slice(0, 12);
}

export function newSeed(): number {
	return Math.floor(Math.random() * 2 ** 31);
}

/** Rounds what's stored, and leaves out what's unset, so saved layouts stay small. */
export function compactLayout(layout: TankLayout): TankLayout {
	return {
		...layout,
		substrate: { ...layout.substrate, heights: layout.substrate.heights.map((h) => round(h, 1)) },
		items: layout.items.map(({ locked, ...item }) => ({
			...item,
			x: round(item.x, 2),
			y: round(item.y, 2),
			z: round(item.z, 2),
			turn: round(item.turn, 3),
			size: round(item.size, 3),
			...(locked ? { locked } : {})
		}))
	};
}

// ---------- Numbers ----------

export function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function round(value: number, digits: number): number {
	const factor = 10 ** digits;
	return Math.round(value * factor) / factor;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
	const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
	return t * t * (3 - 2 * t);
}
