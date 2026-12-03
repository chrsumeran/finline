import { describe, expect, it } from 'vitest';
import {
	compactLayout,
	formatInches,
	gallons,
	heightAt,
	innerSize,
	layoutSchema,
	MIN_GALLONS,
	PRESETS,
	presetSize,
	resampleSubstrate,
	shapeSubstrate,
	substrateGrid,
	substrateLiters,
	waterLevel,
	waterLiters,
	type TankLayout
} from './layout.js';
import { starterLayout, TEMPLATES } from './templates.js';

describe('tank sizes', () => {
	it('sizes the standard tanks as sold', () => {
		expect(gallons(presetSize('5'))).toBeCloseTo(5.5, 1);
		expect(gallons(presetSize('10'))).toBeCloseTo(10.4, 1);
		// A 20 long is a little under 20 gallons by its outside measurements.
		expect(gallons(presetSize('20'))).toBeCloseTo(18.7, 1);
		expect(formatInches(presetSize('20'))).toBe('30 × 12 × 12 in');
	});

	it('keeps every preset at or above the 5 gallon minimum', () => {
		for (const preset of PRESETS) expect(gallons(presetSize(preset.id))).toBeGreaterThanOrEqual(MIN_GALLONS);
	});

	it('fills the water to an inch below the rim', () => {
		const size = presetSize('10');
		expect(waterLevel(size)).toBeCloseTo(innerSize(size).height - 2.5);
	});
});

describe('substrate', () => {
	const size = presetSize('10');

	it('slopes from the front up to the back', () => {
		const layout = { size, substrate: shapeSubstrate(size, 'slope') };
		const depth = innerSize(size).depth;
		const back = heightAt(layout, 0, -depth / 2);
		const front = heightAt(layout, 0, depth / 2);
		expect(back).toBeGreaterThan(front + 3);
		expect(front).toBeGreaterThanOrEqual(2);
	});

	it('reads heights between grid points', () => {
		const { columns, rows } = substrateGrid(size);
		const heights = Array.from({ length: columns * rows }, (_, i) => (i % columns === 0 ? 0 : 4));
		const layout = { size, substrate: { kind: 'soil' as const, columns, rows, heights } };
		const inner = innerSize(size);
		const step = inner.width / (columns - 1);
		expect(heightAt(layout, -inner.width / 2, 0)).toBe(0);
		expect(heightAt(layout, -inner.width / 2 + step / 2, 0)).toBeCloseTo(2);
		expect(heightAt(layout, 0, 0)).toBe(4);
	});

	it('measures the substrate and the water left above it', () => {
		const { columns, rows } = substrateGrid(size);
		const flat = { size, substrate: { kind: 'sand' as const, columns, rows, heights: Array(columns * rows).fill(5) } };
		const inner = innerSize(size);
		expect(substrateLiters(flat)).toBeCloseTo((inner.width * inner.depth * 5) / 1000);
		expect(waterLiters(flat)).toBeCloseTo((inner.width * inner.depth * (waterLevel(size) - 5)) / 1000);
	});

	it('keeps its shape on a bigger tank', () => {
		const layout = { size, substrate: shapeSubstrate(size, 'slope') };
		const bigger = presetSize('20');
		const resampled = { size: bigger, substrate: resampleSubstrate(layout, bigger) };
		expect(resampled.substrate.heights).toHaveLength(resampled.substrate.columns * resampled.substrate.rows);
		const z = innerSize(bigger).depth / 2;
		expect(heightAt(resampled, 0, -z)).toBeCloseTo(heightAt(layout, 0, -innerSize(size).depth / 2), 0);
	});
});

describe('starter layouts', () => {
	it('lays out every template validly in every standard size', () => {
		for (const preset of PRESETS) {
			for (const template of TEMPLATES) {
				const layout = starterLayout(template.value, preset.id, presetSize(preset.id));
				const result = layoutSchema.safeParse(layout);
				expect(result.success, `${template.value} in ${preset.label}`).toBe(true);
			}
		}
	});

	it('keeps everything inside the glass', () => {
		const size = presetSize('5');
		const inner = innerSize(size);
		const layout = starterLayout('planted', '5', size);
		for (const item of layout.items) {
			expect(Math.abs(item.x)).toBeLessThanOrEqual(inner.width / 2);
			expect(Math.abs(item.z)).toBeLessThanOrEqual(inner.depth / 2);
		}
	});

	it('ties plants to the wood they grow on', () => {
		const layout = starterLayout('planted', '10', presetSize('10'));
		const anubias = layout.items.find((item) => item.kind === 'anubias_nana');
		const wood = layout.items.find((item) => item.kind === 'malaysian_driftwood');
		expect(anubias?.on).toBe(wood?.id);
	});

	it('adds more to a long tank', () => {
		const ten = starterLayout('planted', '10', presetSize('10'));
		const twenty = starterLayout('planted', '20', presetSize('20'));
		expect(twenty.items.length).toBeGreaterThan(ten.items.length);
	});
});

describe('layoutSchema', () => {
	const valid = (): TankLayout => starterLayout('empty', '10', presetSize('10'));

	it('refuses a tank under 5 gallons', () => {
		const layout = { ...valid(), preset: 'custom' as const, size: { width: 30, depth: 20, height: 25 } };
		expect(layoutSchema.safeParse(layout).success).toBe(false);
	});

	it('refuses items it does not know', () => {
		const layout = valid();
		const item = { id: 'a', kind: 'plastic_castle', seed: 1, x: 0, y: 0, z: 0, turn: 0, size: 1 };
		expect(layoutSchema.safeParse({ ...layout, items: [item] }).success).toBe(false);
	});

	it('refuses a substrate that does not fill its grid', () => {
		const layout = valid();
		expect(
			layoutSchema.safeParse({ ...layout, substrate: { ...layout.substrate, heights: layout.substrate.heights.slice(1) } }).success
		).toBe(false);
	});

	it('keeps a locked piece locked through a save', () => {
		const item = { id: 'a', kind: 'lava_rock' as const, seed: 1, x: 0, y: 0, z: 0, turn: 0, size: 1 };
		const layout = compactLayout({ ...valid(), items: [{ ...item, locked: true }, { ...item, id: 'b', locked: false }] });
		const parsed = layoutSchema.parse(JSON.parse(JSON.stringify(layout)));
		expect(parsed.items[0].locked).toBe(true);
		// Unlocked is left out, rather than stored.
		expect(parsed.items[1]).not.toHaveProperty('locked');
	});
});
