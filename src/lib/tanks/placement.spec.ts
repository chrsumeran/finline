import { describe, expect, it } from 'vitest';
import { spec } from './catalog.js';
import { heightAt, innerSize, presetSize, sculptSubstrate, waterLevel, type PlacedItem, type TankLayout } from './layout.js';
import {
	descendants,
	duplicateItem,
	lockItem,
	moveItem,
	newItem,
	onPane,
	paneOf,
	removeItem,
	reseat,
	reshapeItem,
	resizeItem,
	resizeTank,
	seat
} from './placement.js';
import { starterLayout } from './templates.js';

const empty = (): TankLayout => starterLayout('empty', '10', presetSize('10'));
const piece = (kind: PlacedItem['kind'], at: Partial<PlacedItem> = {}): PlacedItem => ({
	id: `${kind}-${Math.random().toString(16).slice(2, 8)}`,
	kind,
	seed: 1,
	x: 0,
	y: 0,
	z: 0,
	turn: 0,
	size: 1,
	...at
});

describe('seat', () => {
	it('sets pieces on the substrate, floats floaters and keeps the inside of the glass', () => {
		const layout = empty();
		const inner = innerSize(layout.size);
		const stone = seat(layout, piece('river_stone', { x: 100, z: -3 }));
		expect(stone.x).toBeLessThan(inner.width / 2);
		expect(stone.y).toBeCloseTo(heightAt(layout, stone.x, stone.z));
		expect(seat(layout, piece('frogbit', { y: 3 })).y).toBe(waterLevel(layout.size));
	});

	it('keeps a heater against its pane, under water and clear of the substrate', () => {
		const layout = empty();
		const inner = innerSize(layout.size);
		const heater = seat(layout, piece('heater', { x: -inner.width / 2 + 0.2, z: 2, y: 100 }));
		expect(paneOf(layout, heater)).toBe('left');
		expect(heater.x).toBe(-inner.width / 2);
		expect(heater.turn).toBeCloseTo(Math.PI / 2);
		const half = spec('heater').dims.h / 2;
		expect(heater.y + half).toBeLessThanOrEqual(waterLevel(layout.size) - 2 + 1e-9);
		expect(heater.y - half).toBeGreaterThan(heightAt(layout, heater.x, heater.z));
	});
});

describe('moving pieces', () => {
	const withPlant = () => {
		const layout = empty();
		const wood = seat(layout, piece('malaysian_driftwood', { id: 'wood', x: 0, z: 0 }));
		const plant = piece('anubias_nana', { id: 'plant', x: 4, y: wood.y + 8, z: 0, on: 'wood' });
		const moss = piece('java_moss', { id: 'moss', x: 4, y: wood.y + 9, z: 1, on: 'plant' });
		return { ...layout, items: [wood, plant, moss] };
	};

	it('carries what rests on a piece along with it', () => {
		const layout = withPlant();
		const moved = moveItem(layout, 'wood', { x: 5 });
		expect(moved.items.find((i) => i.id === 'plant')?.x).toBeCloseTo(9);
		expect(moved.items.find((i) => i.id === 'moss')?.x).toBeCloseTo(9);
	});

	it('turns what rests on a piece around its base', () => {
		const layout = withPlant();
		const turned = moveItem(layout, 'wood', { turn: Math.PI / 2 });
		const plant = turned.items.find((i) => i.id === 'plant')!;
		expect(plant.x).toBeCloseTo(0);
		expect(plant.z).toBeCloseTo(-4);
		expect(plant.turn).toBeCloseTo(Math.PI / 2);
	});

	it('finds everything resting on a piece, even through a loop', () => {
		const layout = withPlant();
		expect([...descendants(layout, 'wood')].sort()).toEqual(['moss', 'plant']);
		const looped = { ...layout, items: layout.items.map((i) => (i.id === 'wood' ? { ...i, on: 'moss' } : i)) };
		expect([...descendants(looped, 'wood')].sort()).toEqual(['moss', 'plant']);
	});

	it('drops what rested on a removed piece to the substrate', () => {
		const removed = removeItem(withPlant(), 'wood');
		const plant = removed.items.find((i) => i.id === 'plant')!;
		expect(removed.items.some((i) => i.id === 'wood')).toBe(false);
		expect(plant.on).toBeUndefined();
		expect(plant.y).toBeCloseTo(heightAt(removed, plant.x, plant.z));
		expect(removed.items.find((i) => i.id === 'moss')?.on).toBe('plant');
	});

	it('raises pieces with the substrate under them', () => {
		const layout = withPlant();
		const raised = { ...layout, substrate: { ...layout.substrate, heights: sculptSubstrate(layout, 0, 0, 'raise', 8, 3) } };
		const wood = reseat(raised).items.find((i) => i.id === 'wood')!;
		expect(wood.y).toBeCloseTo(heightAt(raised, wood.x, wood.z));
		expect(wood.y).toBeGreaterThan(layout.items[0].y + 1);
	});
});

describe('adding pieces', () => {
	it('puts a new piece inside the glass, away from what is there', () => {
		const layout = empty();
		const inner = innerSize(layout.size);
		const first = newItem(layout, 'dragon_stone');
		const second = newItem({ ...layout, items: [first] }, 'dragon_stone');
		for (const item of [first, second]) {
			expect(Math.abs(item.x)).toBeLessThan(inner.width / 2);
			expect(Math.abs(item.z)).toBeLessThan(inner.depth / 2);
		}
		expect(Math.hypot(first.x - second.x, first.z - second.z)).toBeGreaterThan(8);
	});

	it('floats floating plants, hangs glass pieces on the back and ties epiphytes to wood', () => {
		const layout = empty();
		expect(newItem(layout, 'salvinia').y).toBe(waterLevel(layout.size));
		const heater = newItem(layout, 'heater');
		expect(paneOf(layout, heater)).toBe('back');
		const wood = seat(layout, piece('spider_wood'));
		const fern = newItem(layout, 'java_fern', wood);
		expect(fern.on).toBe(wood.id);
		expect(fern.y).toBeLessThan(0);
		// A rooted plant goes in the substrate, even with wood picked.
		expect(newItem(layout, 'amazon_sword', wood).on).toBeUndefined();
	});

	it('copies a piece beside it with a shape of its own', () => {
		const layout = { ...empty(), items: [seat(empty(), piece('seiryu_stone', { id: 'stone' }))] };
		const result = duplicateItem(layout, 'stone')!;
		const copy = result.layout.items.find((i) => i.id === result.id)!;
		expect(result.layout.items).toHaveLength(2);
		expect(copy.id).not.toBe('stone');
		expect(copy.x).not.toBe(0);
		// Edge to edge with the stone, so it's set beside the stone and not up on it.
		const { w, d } = spec('seiryu_stone').dims;
		expect(Math.hypot(copy.x, copy.z)).toBeGreaterThan(Math.max(w, d));
	});

	it('copies a locked piece unlocked, so the copy can be moved', () => {
		const layout = { ...empty(), items: [seat(empty(), piece('seiryu_stone', { id: 'stone', locked: true }))] };
		const result = duplicateItem(layout, 'stone')!;
		expect(result.layout.items.find((i) => i.id === 'stone')?.locked).toBe(true);
		expect(result.layout.items.find((i) => i.id === result.id)).not.toHaveProperty('locked');
	});

	it('keeps a glass piece on its pane however far it is pushed', () => {
		const layout = empty();
		const inner = innerSize(layout.size);
		const hammock = onPane(layout, piece('leaf_hammock'), 'back', 500, 500);
		expect(hammock.x).toBeLessThan(inner.width / 2);
		expect(hammock.z).toBe(-inner.depth / 2);
		expect(hammock.y).toBeLessThanOrEqual(waterLevel(layout.size) - 1);
	});
});

describe('locking', () => {
	it('locks a piece and frees it again, leaving the others as they were', () => {
		const layout = { ...empty(), items: [piece('lava_rock', { id: 'rock' }), piece('river_stone', { id: 'stone' })] };
		const locked = lockItem(layout, 'rock', true);
		expect(locked.items[0].locked).toBe(true);
		expect(locked.items[1]).toBe(layout.items[1]);
		const freed = lockItem(locked, 'rock', false);
		expect(freed.items[0]).not.toHaveProperty('locked');
		expect(freed.items[0]).toEqual(layout.items[0]);
	});

	it('carries a locked piece along with what it rests on, and with the tank', () => {
		const layout = empty();
		const wood = seat(layout, piece('malaysian_driftwood', { id: 'wood' }));
		const fern = piece('java_fern', { id: 'fern', x: 2, y: wood.y + 6, on: 'wood', locked: true });
		const moved = moveItem({ ...layout, items: [wood, fern] }, 'wood', { x: 5 });
		expect(moved.items.find((i) => i.id === 'fern')?.x).toBeCloseTo(7);
		const resized = resizeTank({ ...layout, items: [piece('lava_rock', { id: 'rock', x: 10, locked: true })] }, '20', presetSize('20'));
		expect(resized.items[0].x).toBeGreaterThan(10);
		expect(resized.items[0].locked).toBe(true);
	});
});

describe('resizing', () => {
	it('keeps a heater small enough to stay under water', () => {
		const layout = starterLayout('planted', '10', presetSize('10'));
		const heater = layout.items.find((item) => item.kind === 'heater')!;
		const resized = resizeItem(layout, heater.id, 2.5).items.find((item) => item.id === heater.id)!;
		const half = (spec('heater').dims.h * resized.size) / 2;
		expect(resized.size).toBeLessThan(2.5);
		expect(resized.y + half).toBeLessThanOrEqual(waterLevel(layout.size) - 2 + 1e-9);
	});

	it('gives a piece a new shape and sets what rests on it down again', () => {
		const layout = empty();
		const wood = piece('malaysian_driftwood', { y: 4 });
		const fern = piece('java_fern', { y: 12, on: wood.id });
		const next = reshapeItem({ ...layout, items: [wood, fern] }, wood.id);
		expect(next.items[0].seed).not.toBe(wood.seed);
		expect(next.items[1].y).toBe(-1);
	});

	it('moves and scales every piece with the tank', () => {
		const layout = starterLayout('planted', '10', presetSize('10'));
		const next = resizeTank(layout, '20', presetSize('20'));
		const from = innerSize(layout.size);
		const to = innerSize(next.size);
		expect(next.preset).toBe('20');
		expect(next.substrate.columns).toBeGreaterThan(layout.substrate.columns);
		for (const item of next.items) {
			expect(Math.abs(item.x)).toBeLessThanOrEqual(to.width / 2);
			expect(Math.abs(item.z)).toBeLessThanOrEqual(to.depth / 2);
			const before = layout.items.find((i) => i.id === item.id)!;
			if (!item.on && spec(item.kind).surface !== 'glass') {
				expect(item.x).toBeCloseTo(Math.max(-to.width / 2 + 1, Math.min(to.width / 2 - 1, (before.x / from.width) * to.width)));
			}
			if (spec(item.kind).surface === 'water') expect(item.y).toBe(waterLevel(next.size));
		}
	});

	it('shrinks a tank without leaving pieces outside it or a heater out of the water', () => {
		const layout = starterLayout('jungle', '20', presetSize('20'));
		const next = resizeTank(layout, '5', presetSize('5'));
		const inner = innerSize(next.size);
		for (const item of next.items) {
			expect(Math.abs(item.x)).toBeLessThanOrEqual(inner.width / 2 + 1e-9);
			expect(Math.abs(item.z)).toBeLessThanOrEqual(inner.depth / 2 + 1e-9);
		}
		const heater = next.items.find((item) => item.kind === 'heater')!;
		expect(heater.y + (spec('heater').dims.h * heater.size) / 2).toBeLessThanOrEqual(waterLevel(next.size) - 2 + 1e-9);
	});
});
