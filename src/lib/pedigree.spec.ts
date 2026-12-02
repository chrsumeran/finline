import { describe, expect, it } from 'vitest';
import {
	ancestors,
	fryCarries,
	kinship,
	kinshipDetail,
	lineage,
	parentsToMarkAsCarriers,
	pedigree,
	type LineageFish,
	type LineageSpawn
} from './pedigree.js';

// Four generations:
//   gg1 × gg2 → g1 (and g1's mate g2 is bought)
//   g1 × g2 → p1, p2 (full siblings)     g1 × g3 → p3 (half sibling of p1 and p2)
//   p1 × x → c1                          p2 × y → c2 (c1 and c2 are cousins)
//   c1 × z → d1
const bought = (id: string): LineageFish => ({ id, name: id.toUpperCase(), spawn_id: null });
const bred = (id: string, spawn: string): LineageFish => ({ id, name: id.toUpperCase(), spawn_id: spawn });

const family = lineage(
	[
		bought('gg1'),
		bought('gg2'),
		bred('g1', 's-g'),
		bought('g2'),
		bought('g3'),
		bred('p1', 's-p'),
		bred('p2', 's-p'),
		bred('p3', 's-p3'),
		bought('x'),
		bought('y'),
		bought('z'),
		bred('c1', 's-c1'),
		bred('c2', 's-c2'),
		bred('d1', 's-d1')
	],
	[
		{ id: 's-g', sire_id: 'gg1', dam_id: 'gg2' },
		{ id: 's-p', sire_id: 'g1', dam_id: 'g2' },
		{ id: 's-p3', sire_id: 'g1', dam_id: 'g3' },
		{ id: 's-c1', sire_id: 'p1', dam_id: 'x' },
		{ id: 's-c2', sire_id: 'y', dam_id: 'p2' },
		{ id: 's-d1', sire_id: 'c1', dam_id: 'z' }
	] satisfies LineageSpawn[]
);

const related = (a: string, b: string) => {
	const found = kinship(a, b, family);
	return found && { relationship: found.relationship, shared: found.shared.map((fish) => fish.id).sort() };
};

describe('ancestors', () => {
	it('walks up to three generations, nearest line first', () => {
		expect(Object.fromEntries(ancestors('d1', family))).toEqual({ c1: 1, z: 1, p1: 2, x: 2, g1: 3, g2: 3 });
	});

	it('has none for a bought fish', () => {
		expect(ancestors('x', family).size).toBe(0);
	});
});

describe('pedigree', () => {
	it('builds the tree from spawns', () => {
		const tree = pedigree('c1', family);
		expect(tree?.sire?.fish.id).toBe('p1');
		expect(tree?.dam).toEqual({ fish: family.fish.get('x') });
		expect(tree?.sire?.sire?.fish.id).toBe('g1');
		expect(tree?.sire?.sire?.sire?.fish.id).toBe('gg1');
	});

	it('stops after three generations', () => {
		expect(pedigree('d1', family)?.sire?.sire?.sire).toEqual({ fish: family.fish.get('g1') });
	});
});

describe('kinship', () => {
	it('finds parent and child', () => {
		expect(related('p1', 'c1')).toEqual({ relationship: 'parent–child', shared: ['p1'] });
		expect(related('c1', 'p1')).toEqual({ relationship: 'parent–child', shared: ['p1'] });
	});

	it('finds full siblings', () => {
		expect(related('p1', 'p2')).toEqual({ relationship: 'full siblings', shared: ['g1', 'g2'] });
	});

	it('finds half siblings', () => {
		expect(related('p1', 'p3')).toEqual({ relationship: 'half siblings', shared: ['g1'] });
	});

	it('finds cousins', () => {
		expect(related('c1', 'c2')).toEqual({ relationship: 'cousins', shared: ['g1', 'g2'] });
	});

	it('names other close relations', () => {
		expect(related('g1', 'c1')?.relationship).toBe('grandparent–grandchild');
		expect(related('p3', 'c1')?.relationship).toBe('aunt or uncle and niece or nephew');
	});

	it('only looks three generations back', () => {
		// d1 meets gg1 four generations up, past the limit; g1 and g2 are three up.
		expect(related('d1', 'gg1')).toBeNull();
		expect(related('d1', 'g2')?.relationship).toBe('great-grandparent–great-grandchild');
	});

	it('says who links the pair', () => {
		const fish = (id: string) => family.fish.get(id)!;
		const detail = (a: string, b: string) => kinshipDetail(kinship(a, b, family)!, [fish(a), fish(b)]);
		expect(detail('c1', 'p1')).toBe("P1 is C1's parent.");
		expect(detail('d1', 'g2')).toBe("G2 is D1's great-grandparent.");
		expect(detail('p1', 'p2')).toBe('Both descend from G1 and G2.');
		expect(detail('p1', 'p3')).toBe('Both descend from G1.');
	});

	it('finds nothing between unrelated fish', () => {
		expect(related('x', 'y')).toBeNull();
		expect(related('c1', 'z')).toBeNull();
	});
});

describe('double tail carriers', () => {
	const dt = { double_tail: true, carries: [] };
	const carrier = { double_tail: false, carries: ['double_tail'] };
	const plain = { double_tail: false, carries: [] };

	it('marks only the parents not already known to carry', () => {
		expect(parentsToMarkAsCarriers([plain, carrier])).toEqual([plain]);
		expect(parentsToMarkAsCarriers([dt, carrier])).toEqual([]);
	});

	it('marks fry of a double tail parent as carriers', () => {
		expect(fryCarries(dt, plain)).toEqual(['double_tail']);
		expect(fryCarries(plain, dt)).toEqual(['double_tail']);
		expect(fryCarries(carrier, carrier)).toEqual([]);
	});
});
