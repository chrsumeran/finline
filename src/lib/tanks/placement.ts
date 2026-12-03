/**
 * Where pieces go and how they move: seated on the substrate, floated on the water or stuck to the
 * glass; carried along with what they rest on; put in an open spot when added. Kept free of
 * three.js so it can be tested; the 3D view settles pieces onto the wood and stone it rests on.
 */

import { spec, type ItemKind } from './catalog.js';
import {
	clamp,
	heightAt,
	innerSize,
	newItemId,
	newSeed,
	resampleSubstrate,
	SIZE_RANGE,
	waterLevel,
	type PlacedItem,
	type PresetId,
	type TankLayout,
	type TankSize
} from './layout.js';

export type Pane = 'left' | 'right' | 'back';

/** How far in from the glass a piece's middle stays, in cm. */
const MARGIN = 1;

/** How big pieces are for a tank of this size: a 10 gallon's are at their catalog size. */
export function scaleFor(size: TankSize): number {
	const inner = innerSize(size);
	return clamp(Math.min(inner.width / 49.8, inner.height / 30, inner.depth / 24.4), 0.7, 1.5);
}

/** A point kept inside the glass. */
export function inside(layout: Pick<TankLayout, 'size'>, x: number, z: number): { x: number; z: number } {
	const inner = innerSize(layout.size);
	return {
		x: clamp(x, -inner.width / 2 + MARGIN, inner.width / 2 - MARGIN),
		z: clamp(z, -inner.depth / 2 + MARGIN, inner.depth / 2 - MARGIN)
	};
}

/** The pane a glass piece is nearest. */
export function paneOf(layout: Pick<TankLayout, 'size'>, item: Pick<PlacedItem, 'x' | 'z'>): Pane {
	const inner = innerSize(layout.size);
	const left = Math.abs(item.x + inner.width / 2);
	const right = Math.abs(item.x - inner.width / 2);
	const back = Math.abs(item.z + inner.depth / 2);
	if (back <= left && back <= right) return 'back';
	return left <= right ? 'left' : 'right';
}

/** How high a glass piece's mount can go: up to the water, and clear of the substrate. */
function paneHeights(layout: Pick<TankLayout, 'size' | 'substrate'>, item: PlacedItem, x: number, z: number) {
	const water = waterLevel(layout.size);
	const ground = heightAt(layout, x, z);
	if (item.kind === 'heater') {
		// Fully under water with its top 2 cm down, as heaters ask.
		const half = (spec(item.kind).dims.h * item.size) / 2;
		return { low: ground + 1 + half, high: water - 2 - half };
	}
	return { low: ground + 4, high: water - 1 };
}

/**
 * A glass piece against `pane`, facing into the tank: `along` the pane (x on the back, z on the
 * sides) and at height `y`, kept between the substrate and the surface.
 */
export function onPane(
	layout: Pick<TankLayout, 'size' | 'substrate'>,
	item: PlacedItem,
	pane: Pane,
	along: number,
	y: number
): PlacedItem {
	const inner = innerSize(layout.size);
	const half = (spec(item.kind).dims.w * item.size) / 2 + MARGIN;
	let place: Pick<PlacedItem, 'x' | 'z' | 'turn'>;
	if (pane === 'back') {
		place = { x: clamp(along, -inner.width / 2 + half, inner.width / 2 - half), z: -inner.depth / 2, turn: 0 };
	} else {
		const z = clamp(along, -inner.depth / 2 + half, inner.depth / 2 - half);
		place = pane === 'left' ? { x: -inner.width / 2, z, turn: Math.PI / 2 } : { x: inner.width / 2, z, turn: -Math.PI / 2 };
	}
	const { low, high } = paneHeights(layout, item, place.x, place.z);
	const height = low > high ? (low + high) / 2 : clamp(y, low, high);
	return { ...item, ...place, y: height, on: undefined };
}

/** A heater's size: as big as fits under the water, up to its catalog size. */
export function heaterSize(layout: Pick<TankLayout, 'size' | 'substrate'>, x: number, z: number): number {
	const room = waterLevel(layout.size) - 2 - heightAt(layout, x, z) - 1;
	return clamp(room / spec('heater').dims.h, SIZE_RANGE.min, 1);
}

/**
 * Seats a piece where it belongs at its (x, z): on the substrate, floating on the water, or against
 * its pane. A piece resting on another keeps its height, which comes from what it rests on.
 */
export function seat(layout: Pick<TankLayout, 'size' | 'substrate'>, item: PlacedItem): PlacedItem {
	const surface = spec(item.kind).surface;
	if (surface === 'glass') {
		const pane = paneOf(layout, item);
		return onPane(layout, item, pane, pane === 'back' ? item.x : item.z, item.y);
	}
	if (item.on) return item;
	const { x, z } = inside(layout, item.x, item.z);
	if (surface === 'water') return { ...item, x, z, y: waterLevel(layout.size) };
	return { ...item, x, z, y: heightAt(layout, x, z) };
}

/** Every piece resting on this one, and on those, and so on. */
export function descendants(layout: Pick<TankLayout, 'items'>, id: string): Set<string> {
	const found = new Set<string>();
	const queue = [id];
	while (queue.length) {
		const parent = queue.shift()!;
		for (const item of layout.items) {
			if (item.on === parent && !found.has(item.id) && item.id !== id) {
				found.add(item.id);
				queue.push(item.id);
			}
		}
	}
	return found;
}

/**
 * Moves, turns or resizes a piece, carrying everything resting on it along: shifted, turned and
 * scaled about its base just as it was.
 */
export function moveItem(
	layout: TankLayout,
	id: string,
	next: Partial<Pick<PlacedItem, 'x' | 'y' | 'z' | 'turn' | 'size' | 'on'>>
): TankLayout {
	const before = layout.items.find((item) => item.id === id);
	if (!before) return layout;
	const after: PlacedItem = { ...before, ...next };
	if (next.on === undefined && 'on' in next) delete after.on;
	const carried = descendants(layout, id);
	const turn = after.turn - before.turn;
	const ratio = after.size / before.size;
	const cos = Math.cos(turn);
	const sin = Math.sin(turn);
	return {
		...layout,
		items: layout.items.map((item) => {
			if (item.id === id) return after;
			if (!carried.has(item.id)) return item;
			const dx = item.x - before.x;
			const dz = item.z - before.z;
			return {
				...item,
				x: after.x + (dx * cos + dz * sin) * ratio,
				y: after.y + (item.y - before.y) * ratio,
				z: after.z + (-dx * sin + dz * cos) * ratio,
				turn: item.turn + turn
			};
		})
	};
}

/** Takes a piece out; whatever rested on it drops to the substrate, carrying what rests on it. */
export function removeItem(layout: TankLayout, id: string): TankLayout {
	let next = layout;
	for (const child of layout.items.filter((item) => item.on === id)) {
		const { x, z } = inside(next, child.x, child.z);
		next = moveItem(next, child.id, { x, z, y: heightAt(next, x, z), on: undefined });
	}
	return { ...next, items: next.items.filter((item) => item.id !== id) };
}

/**
 * Seated pieces' heights after the substrate changed under them: pieces on the substrate rise or
 * sink with it, carrying what rests on them.
 */
export function reseat(layout: TankLayout): TankLayout {
	let next = layout;
	for (const item of layout.items) {
		if (item.on || spec(item.kind).surface === 'water') continue;
		const seated = seat(next, next.items.find((i) => i.id === item.id)!);
		const current = next.items.find((i) => i.id === item.id)!;
		if (Math.abs(seated.y - current.y) > 1e-3 || seated.x !== current.x || seated.z !== current.z) {
			next = moveItem(next, item.id, { x: seated.x, y: seated.y, z: seated.z, turn: seated.turn });
		}
	}
	return next;
}

/** How far a piece reaches across, at its size, for spacing. */
function reach(item: Pick<PlacedItem, 'kind' | 'size'>): number {
	const { w, d } = spec(item.kind).dims;
	return (Math.max(w, d) / 2) * item.size;
}

/**
 * A new piece of `kind`, in the most open spot: as far from what's there as it can be, leaning
 * toward the middle. A piece that can rest on wood or stone goes on `support` when one is given.
 */
export function newItem(layout: TankLayout, kind: ItemKind, support?: PlacedItem): PlacedItem {
	const item: PlacedItem = { id: newItemId(), kind, seed: newSeed(), x: 0, y: 0, z: 0, turn: 0, size: scaleFor(layout.size) };
	const surface = spec(kind).surface;
	if (support && surface === 'any' && spec(support.kind).support) {
		return { ...item, x: support.x, z: support.z, y: -1, on: support.id, turn: Math.random() * Math.PI * 2 };
	}
	const inner = innerSize(layout.size);
	if (surface === 'glass') {
		// Along the back, away from the other glass pieces.
		const others = layout.items.filter((other) => spec(other.kind).surface === 'glass' && paneOf(layout, other) === 'back');
		let best = 0;
		let bestScore = -Infinity;
		for (let u = -0.4; u <= 0.401; u += 0.1) {
			const x = u * inner.width;
			const score = Math.min(inner.width, ...others.map((other) => Math.abs(other.x - x))) - Math.abs(u) * 4;
			if (score > bestScore) {
				bestScore = score;
				best = x;
			}
		}
		const sized = kind === 'heater' ? { ...item, size: heaterSize(layout, best, -inner.depth / 2) } : item;
		const y = kind === 'heater' ? Infinity : waterLevel(layout.size) - 2.5;
		return onPane(layout, sized, 'back', best, y);
	}
	const floating = surface === 'water';
	const others = layout.items.filter((other) => (spec(other.kind).surface === 'water') === floating && spec(other.kind).surface !== 'glass');
	let best = { x: 0, z: 0 };
	let bestScore = -Infinity;
	for (let u = -0.4; u <= 0.401; u += 0.1) {
		for (let v = -0.35; v <= 0.351; v += 0.1) {
			const x = u * inner.width;
			const z = v * inner.depth;
			const room = Math.min(
				inner.width,
				...others.map((other) => Math.hypot(other.x - x, other.z - z) - reach(other))
			);
			const score = room - Math.abs(u) * 6 - Math.abs(v) * 3;
			if (score > bestScore) {
				bestScore = score;
				best = { x, z };
			}
		}
	}
	return seat(layout, { ...item, ...best, turn: Math.random() * Math.PI * 2 });
}

/** A copy of a piece, a little to the side, with a shape of its own. The copy isn't locked, so it can be moved. */
export function duplicateItem(layout: TankLayout, id: string): { layout: TankLayout; id: string } | undefined {
	const item = layout.items.find((i) => i.id === id);
	if (!item) return undefined;
	// Wood and stone start edge to edge with the piece, so the copy goes beside it and not up on
	// top of it; plants and the rest may stand nearer.
	const support = !!spec(item.kind).support;
	const offset = Math.max(2, reach(item) * (support ? 2 : 0.8));
	let copy: PlacedItem = { ...item, id: newItemId(), seed: newSeed() };
	delete copy.locked;
	if (spec(item.kind).surface === 'glass') {
		const pane = paneOf(layout, item);
		copy = onPane(layout, copy, pane, (pane === 'back' ? item.x : item.z) + offset, item.y);
	} else if (item.on) {
		const along = support ? 1 : 0.4;
		copy = { ...copy, x: item.x + offset * along, z: item.z + offset * along * 0.5, y: -1 };
	} else {
		copy = seat(layout, { ...copy, x: item.x + offset, z: item.z + offset * 0.3 });
	}
	return { layout: { ...layout, items: [...layout.items, copy] }, id: copy.id };
}

/**
 * A piece locked where it is, or free to move again. A locked piece still goes along with what it
 * rests on, and with the tank when the tank is resized.
 */
export function lockItem(layout: TankLayout, id: string, locked: boolean): TankLayout {
	return {
		...layout,
		items: layout.items.map((item) => {
			if (item.id !== id) return item;
			if (locked) return { ...item, locked: true };
			const free = { ...item };
			delete free.locked;
			return free;
		})
	};
}

/**
 * A piece at another size, as far as it can go: a heater only as big as fits under the water, and
 * a glass piece kept on its pane.
 */
export function resizeItem(layout: TankLayout, id: string, size: number): TankLayout {
	const item = layout.items.find((i) => i.id === id);
	if (!item) return layout;
	const most = item.kind === 'heater' ? heaterSize(layout, item.x, item.z) : SIZE_RANGE.max;
	let next = moveItem(layout, id, { size: clamp(size, SIZE_RANGE.min, Math.max(SIZE_RANGE.min, most)) });
	if (spec(item.kind).surface === 'glass') {
		const seated = seat(next, next.items.find((i) => i.id === id)!);
		next = moveItem(next, id, { x: seated.x, y: seated.y, z: seated.z });
	}
	return next;
}

/**
 * The piece with a new shape of its own. What rests on it comes in at a height of -1, so the 3D
 * view sets it down on the new shape.
 */
export function reshapeItem(layout: TankLayout, id: string): TankLayout {
	let next: TankLayout = {
		...layout,
		items: layout.items.map((item) => (item.id === id ? { ...item, seed: newSeed() } : item))
	};
	for (const child of layout.items.filter((item) => item.on === id)) next = moveItem(next, child.id, { y: -1 });
	return next;
}

/**
 * The same tank at another size: the substrate stretched to fit, and each piece moved and scaled
 * with it, so the layout keeps its look. Glass pieces stay as far under the water as they were.
 */
export function resizeTank(layout: TankLayout, preset: PresetId, size: TankSize): TankLayout {
	const from = innerSize(layout.size);
	const to = innerSize(size);
	const ratio = scaleFor(size) / scaleFor(layout.size);
	const rise = waterLevel(size) - waterLevel(layout.size);
	let next: TankLayout = { ...layout, preset, size, substrate: resampleSubstrate(layout, size) };
	for (const { id } of layout.items) {
		const item = next.items.find((i) => i.id === id)!;
		// What rests on another piece is carried along with it.
		if (item.on) continue;
		const x = (item.x / from.width) * to.width;
		const z = (item.z / from.depth) * to.depth;
		let scaled = clamp(item.size * ratio, SIZE_RANGE.min, SIZE_RANGE.max);
		if (item.kind === 'heater') scaled = Math.max(SIZE_RANGE.min, Math.min(scaled, heaterSize(next, x, z)));
		const glass = spec(item.kind).surface === 'glass';
		next = moveItem(next, id, { x, z, size: scaled, ...(glass ? { y: item.y + rise } : {}) });
		const seated = seat(next, next.items.find((i) => i.id === id)!);
		next = moveItem(next, id, { x: seated.x, y: seated.y, z: seated.z, turn: seated.turn });
	}
	return next;
}
