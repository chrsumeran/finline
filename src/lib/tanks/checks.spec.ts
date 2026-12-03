import { describe, expect, it } from 'vitest';
import type { ItemKind } from './catalog.js';
import { bettaChecks, hasLongFins, partsList } from './checks.js';
import { innerSize, presetSize, waterLevel, type PlacedItem, type TankLayout } from './layout.js';
import { starterLayout } from './templates.js';

function tank(kinds: ItemKind[] = [], options: Partial<TankLayout> = {}): TankLayout {
	const layout = starterLayout('empty', '10', presetSize('10'));
	const items: PlacedItem[] = kinds.map((kind, i) => ({ id: `i${i}`, kind, seed: i, x: 0, y: 3, z: 0, turn: 0, size: 1 }));
	return { ...layout, items, ...options };
}

const find = (layout: TankLayout, id: string, resident?: Parameters<typeof bettaChecks>[1]) =>
	bettaChecks(layout, resident).find((check) => check.id === id);

describe('bettaChecks', () => {
	it('names a standard tank as it is sold, and a custom one by what it holds', () => {
		expect(find(tank([], { preset: '20', size: presetSize('20') }), 'size')?.title).toBe('20 gallon long, plenty of room');
		expect(find(tank([], { preset: '5', size: presetSize('5') }), 'size')?.title).toBe('5 gallon, enough for one betta');
		expect(find(tank([], { preset: 'custom', size: { width: 50, depth: 30, height: 30 } }), 'size')?.title).toBe(
			'12 gal, plenty of room'
		);
	});

	it('asks for a heater and a filter until there are both', () => {
		expect(find(tank(), 'heater')?.status).toBe('warn');
		expect(find(tank(), 'filter')?.status).toBe('warn');
		expect(find(tank(['heater', 'sponge_filter']), 'heater')?.status).toBe('good');
		expect(find(tank(['heater', 'sponge_filter']), 'filter')?.status).toBe('good');
	});

	it('warns without a lid', () => {
		expect(find(tank([], { lid: false }), 'lid')?.status).toBe('warn');
		expect(find(tank([], { lid: true }), 'lid')?.status).toBe('good');
	});

	it('warns when floating plants cover most of the surface', () => {
		const layout = tank();
		const water = waterLevel(layout.size);
		const floaters = Array.from({ length: 6 }, (_, i) => ({
			id: `f${i}`,
			kind: 'frogbit' as const,
			seed: i,
			x: 0,
			y: water,
			z: 0,
			turn: 0,
			size: 1.2
		}));
		const air = find({ ...layout, items: floaters }, 'air');
		expect(air?.status).toBe('warn');
		expect(find({ ...layout, items: floaters.slice(0, 1) }, 'air')?.status).toBe('good');
	});

	it('names resting spots near the surface, but not a short plant on the floor', () => {
		expect(find(tank(['leaf_hammock']), 'rest')?.status).toBe('good');
		expect(find(tank(['anubias_nana']), 'rest')?.status).toBe('tip');
	});

	it("warns about sharp stone for a long-finned betta, by the fish's name", () => {
		const check = find(tank(['lava_rock']), 'fins', { name: 'Sapphire', tail_type: 'halfmoon', fin_length: 'long' });
		expect(check?.status).toBe('warn');
		expect(check?.title).toContain('Sapphire');
		expect(find(tank(['lava_rock']), 'fins', { name: 'Kite', tail_type: 'plakat' })?.status).toBe('tip');
		expect(find(tank(['river_stone']), 'fins')).toBeUndefined();
	});

	it('points out carpets that need CO2', () => {
		expect(find(tank(['monte_carlo']), 'carpet')?.status).toBe('tip');
		expect(find(tank(['pygmy_chain_sword']), 'carpet')).toBeUndefined();
	});

	it('lists warnings first', () => {
		const statuses = bettaChecks(tank(['anubias_nana'], { lid: false })).map((check) => check.status);
		expect(statuses.indexOf('warn')).toBe(0);
		expect(statuses.lastIndexOf('warn')).toBeLessThan(statuses.indexOf('good'));
	});

	it('warns when the tank is too crowded to swim in', () => {
		const layout = tank(Array<ItemKind>(14).fill('malaysian_driftwood'));
		expect(find(layout, 'space')?.status).toBe('warn');
		expect(find(tank(['malaysian_driftwood']), 'space')).toBeUndefined();
	});
});

describe('hasLongFins', () => {
	it('goes by fin length, then by tail type', () => {
		expect(hasLongFins({ name: 'a', tail_type: 'halfmoon' })).toBe(true);
		expect(hasLongFins({ name: 'a', tail_type: 'plakat' })).toBe(false);
		expect(hasLongFins({ name: 'a', tail_type: 'halfmoon', fin_length: 'short' })).toBe(false);
	});
});

describe('partsList', () => {
	it('counts each kind and measures the substrate and water', () => {
		const layout = tank(['anubias_nana', 'anubias_nana', 'dragon_stone']);
		const parts = partsList(layout);
		const plants = parts.groups.find((group) => group.category === 'plant');
		expect(plants?.lines).toEqual([{ kind: 'anubias_nana', name: 'Anubias nana', count: 2 }]);
		expect(parts.groups.find((group) => group.category === 'stone')?.lines[0].count).toBe(1);
		expect(parts.substrate.label).toBe('Aqua soil');
		expect(parts.water).toMatch(/gal/);
		expect(innerSize(layout.size).width).toBeGreaterThan(0);
	});
});
