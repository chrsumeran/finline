import { describe, expect, it } from 'vitest';
import { careLogSchema } from './care.js';

describe('careLogSchema', () => {
	it('logs for the whole setup when no fish is chosen', () => {
		expect(careLogSchema.parse({ kind: 'water_change', fish_id: '', note: '  ' })).toEqual({
			kind: 'water_change',
			fish_id: null,
			note: null
		});
	});

	it('needs the text of a note', () => {
		const result = careLogSchema.safeParse({ kind: 'note', fish_id: '', note: '' });
		expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['note'], message: 'Write the note.' })]);
	});

	it('rejects a fish id that is not a uuid', () => {
		expect(careLogSchema.safeParse({ kind: 'feeding', fish_id: 'abc', note: '' }).success).toBe(false);
	});
});
