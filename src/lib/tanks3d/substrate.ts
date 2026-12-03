import { BufferAttribute, BufferGeometry, Mesh, Vector2, type Texture } from 'three';
import { innerSize, type SubstrateKind, type TankLayout } from '#lib/tanks/layout.js';
import { tankMaterial, type Waterworks } from './materials.js';
import { substrateTextures, TILE_CM } from './textures.js';

/** Keeps the substrate's sides just inside the glass, so the two never flicker over each other. */
const INSET = 0.03;

export type SubstrateMesh = {
	mesh: Mesh;
	/** Takes a layout's substrate: rebuilds for a new grid, otherwise moves the surface. */
	update(layout: Pick<TankLayout, 'size' | 'substrate'>): void;
	dispose(): void;
};

/**
 * The substrate: its top, shaped by the grid of heights, and its sides against the glass, where the
 * soil or sand shows through the front.
 */
export function createSubstrate(waterworks: Waterworks): SubstrateMesh {
	const textures = new Map<SubstrateKind, { map: Texture; normalMap: Texture }>();
	const texturesFor = (kind: SubstrateKind) => {
		let set = textures.get(kind);
		if (!set) {
			set = substrateTextures(kind);
			textures.set(kind, set);
		}
		return set;
	};
	const material = tankMaterial(waterworks, { roughness: 0.96, normalScale: new Vector2(0.9, 0.9) });
	const mesh = new Mesh(new BufferGeometry(), material);
	mesh.receiveShadow = true;
	mesh.name = 'substrate';
	let grid = '';
	let kind: SubstrateKind | undefined;

	return {
		mesh,
		update(layout) {
			const { columns, rows } = layout.substrate;
			const inner = innerSize(layout.size);
			const key = `${columns}x${rows}:${inner.width}x${inner.depth}`;
			if (key !== grid) {
				mesh.geometry.dispose();
				mesh.geometry = buildGeometry(layout);
				grid = key;
			} else {
				moveSurface(mesh.geometry, layout);
			}
			if (layout.substrate.kind !== kind) {
				kind = layout.substrate.kind;
				const set = texturesFor(kind);
				material.map = set.map;
				material.normalMap = set.normalMap;
				material.needsUpdate = true;
			}
		},
		dispose() {
			mesh.geometry.dispose();
			material.dispose();
			for (const set of textures.values()) {
				set.map.dispose();
				set.normalMap.dispose();
			}
		}
	};
}

/** Where each vertex sits: the top grid first, then each side's pairs of top and bottom points. */
function positionsFor(layout: Pick<TankLayout, 'size' | 'substrate'>): { positions: Float32Array; uvs: Float32Array } {
	const { columns, rows, heights } = layout.substrate;
	const inner = innerSize(layout.size);
	const halfW = inner.width / 2 - INSET;
	const halfD = inner.depth / 2 - INSET;
	const xAt = (c: number) => -halfW + (c / (columns - 1)) * 2 * halfW;
	const zAt = (r: number) => -halfD + (r / (rows - 1)) * 2 * halfD;
	const h = (c: number, r: number) => heights[r * columns + c];
	const positions: number[] = [];
	const uvs: number[] = [];
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			positions.push(xAt(c), h(c, r), zAt(r));
			uvs.push(xAt(c) / TILE_CM, -zAt(r) / TILE_CM);
		}
	}
	const side = (count: number, point: (i: number) => [number, number, number], along: (i: number) => number) => {
		for (let i = 0; i < count; i++) {
			const [x, y, z] = point(i);
			positions.push(x, y, z, x, 0, z);
			uvs.push(along(i) / TILE_CM, y / TILE_CM, along(i) / TILE_CM, 0);
		}
	};
	side(columns, (c) => [xAt(c), h(c, rows - 1), halfD], (c) => xAt(c));
	side(columns, (c) => [xAt(c), h(c, 0), -halfD], (c) => -xAt(c));
	side(rows, (r) => [-halfW, h(0, r), zAt(r)], (r) => zAt(r));
	side(rows, (r) => [halfW, h(columns - 1, r), zAt(r)], (r) => -zAt(r));
	return { positions: new Float32Array(positions), uvs: new Float32Array(uvs) };
}

function buildGeometry(layout: Pick<TankLayout, 'size' | 'substrate'>): BufferGeometry {
	const { columns, rows } = layout.substrate;
	const { positions, uvs } = positionsFor(layout);
	const indices: number[] = [];
	const top = (c: number, r: number) => r * columns + c;
	for (let r = 0; r < rows - 1; r++) {
		for (let c = 0; c < columns - 1; c++) {
			const a = top(c, r);
			const b = top(c, r + 1);
			const cc = top(c + 1, r + 1);
			const d = top(c + 1, r);
			indices.push(a, b, cc, a, cc, d);
		}
	}
	let start = columns * rows;
	// Each side: pairs of (top, bottom). Front and left face out as built; back and right turn round.
	const side = (count: number, flip: boolean) => {
		for (let i = 0; i < count - 1; i++) {
			const t0 = start + 2 * i;
			const b0 = t0 + 1;
			const t1 = t0 + 2;
			const b1 = t0 + 3;
			if (flip) indices.push(t0, b1, b0, t0, t1, b1);
			else indices.push(t0, b0, b1, t0, b1, t1);
		}
		start += 2 * count;
	};
	side(columns, false);
	side(columns, true);
	side(rows, false);
	side(rows, true);

	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(positions, 3));
	geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	geometry.computeBoundingBox();
	geometry.computeBoundingSphere();
	return geometry;
}

function moveSurface(geometry: BufferGeometry, layout: Pick<TankLayout, 'size' | 'substrate'>) {
	const { positions, uvs } = positionsFor(layout);
	const position = geometry.getAttribute('position') as BufferAttribute;
	(position.array as Float32Array).set(positions);
	position.needsUpdate = true;
	const uv = geometry.getAttribute('uv') as BufferAttribute;
	(uv.array as Float32Array).set(uvs);
	uv.needsUpdate = true;
	geometry.computeVertexNormals();
	geometry.computeBoundingBox();
	geometry.computeBoundingSphere();
}
