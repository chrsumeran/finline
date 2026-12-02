import { z } from 'zod';
import type { Tables } from './database.types.js';

export type CareLog = Tables<'care_logs'>;

export const CARE_KINDS = [
	{ value: 'water_change', label: 'Water change' },
	{ value: 'feeding', label: 'Feeding' },
	{ value: 'health', label: 'Health' },
	{ value: 'note', label: 'Note' }
] as const;
export type CareKind = (typeof CARE_KINDS)[number]['value'];

export function careKindLabel(kind: string): string {
	return CARE_KINDS.find((option) => option.value === kind)?.label ?? kind;
}

const blankToNull = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? null : value);

export const careLogSchema = z
	.object({
		kind: z.enum(['water_change', 'feeding', 'health', 'note'], { error: 'Choose what you did.' }),
		fish_id: z.preprocess(blankToNull, z.uuid().nullable()),
		note: z.preprocess(blankToNull, z.string().trim().max(1000, 'Use 1,000 characters or fewer.').nullable())
	})
	.refine((log) => log.kind !== 'note' || log.note !== null, {
		path: ['note'],
		message: 'Write the note.'
	});
