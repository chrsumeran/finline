import { Box3, Mesh, MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { CATALOG } from '#lib/tanks/catalog.js';
import type { Materials } from '../materials.js';
import { buildStone, type StoneKind } from './stones.js';

const material = new MeshBasicMaterial();
const materials = new Proxy({}, { get: () => material }) as Materials;
const kinds: StoneKind[] = ['dragon_stone', 'seiryu_stone', 'lava_rock', 'river_stone'];

describe('stones', () => {
	it.each(kinds)('%s is its catalog size, and can be picked anywhere on it', (kind) => {
		const model = buildStone(kind, 7, { materials, ceiling: 20 });
		const mesh = model.object as Mesh;
		const fitted = new Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as never);
		const { w, h, d } = CATALOG[kind].dims;
		const size = fitted.getSize(fitted.min.clone());
		expect(size.x).toBeCloseTo(w, 5);
		expect(size.y).toBeCloseTo(h, 5);
		expect(size.z).toBeCloseTo(d, 5);
		// Picking skips a mesh where the pointer misses its bounds, so they're the fitted ones.
		expect(mesh.geometry.boundingBox?.equals(fitted)).toBe(true);
		model.dispose();
	});
});
