/**
 * The new tank form, and the size fields it shares with the tank's own settings: a standard size
 * or a custom one in inches or cm, which has to hold at least 5 gallons.
 */

import { z } from 'zod';
import {
	CM_PER_INCH,
	formatGallons,
	gallons,
	LIMITS,
	MIN_GALLONS,
	presetSize,
	round,
	type PresetId,
	type TankSize
} from './layout.js';
import { isTemplate, type TemplateId } from './templates.js';

export type Unit = 'in' | 'cm';

export const UNITS: readonly { value: Unit; label: string }[] = [
	{ value: 'in', label: 'in' },
	{ value: 'cm', label: 'cm' }
];

/** A size in cm, given in `unit`. */
export function toCentimeters(value: number, unit: Unit): number {
	return unit === 'in' ? value * CM_PER_INCH : value;
}

/** A size in cm, shown in `unit`, to a quarter inch or a whole cm. */
export function fromCentimeters(cm: number, unit: Unit): number {
	return unit === 'in' ? Math.round((cm / CM_PER_INCH) * 4) / 4 : round(cm, 0);
}

export type SizeFields = { width: string; depth: string; height: string };

/** What's wrong with a custom size, if anything: a missing side, one out of range, or too few gallons. */
export function checkSize(fields: SizeFields, unit: Unit): { size?: TankSize; error?: string } {
	const sides = (['width', 'depth', 'height'] as const).map((side) => Number.parseFloat(fields[side]));
	if (sides.some((side) => !Number.isFinite(side) || side <= 0)) return { error: 'Enter the length, depth and height.' };
	const [width, depth, height] = sides.map((side) => toCentimeters(side, unit));
	const size = { width, depth, height };
	for (const side of ['width', 'depth', 'height'] as const) {
		const { min, max } = LIMITS[side];
		if (size[side] < min - 0.01 || size[side] > max + 0.01) {
			const label = side === 'width' ? 'Length' : side === 'depth' ? 'Depth' : 'Height';
			return {
				error: `${label} should be ${fromCentimeters(min, unit)} to ${fromCentimeters(max, unit)} ${unit}.`
			};
		}
	}
	const holds = gallons(size);
	if (holds < MIN_GALLONS - 0.01) {
		return {
			error: `That holds about ${formatGallons(holds)}. Bettas need at least ${MIN_GALLONS} gallons.`
		};
	}
	return { size };
}

export type NewTank = { name: string; preset: PresetId; size: TankSize; template: TemplateId; fish_id: string | null };
export type NewTankValues = Record<'name' | 'preset' | 'unit' | 'width' | 'depth' | 'height' | 'template' | 'fish_id', string>;
export type NewTankErrors = Partial<Record<'name' | 'size' | 'template' | 'fish_id', string>>;

const nameSchema = z
	.string()
	.trim()
	.min(1, 'Name your tank.')
	.max(60, 'Keep the name to 60 characters.');

export function newTankValues(): NewTankValues {
	return { name: '', preset: '10', unit: 'in', width: '', depth: '', height: '', template: 'planted', fish_id: '' };
}

/** What was typed into the new tank form, to show it again. */
export function newTankFormValues(form: FormData): NewTankValues {
	const text = (key: keyof NewTankValues) => {
		const value = form.get(key);
		return typeof value === 'string' ? value : '';
	};
	return {
		name: text('name'),
		preset: text('preset') || '10',
		unit: text('unit') === 'cm' ? 'cm' : 'in',
		width: text('width'),
		depth: text('depth'),
		height: text('height'),
		template: text('template') || 'planted',
		fish_id: text('fish_id')
	};
}

export function readNewTankForm(form: FormData): { data: NewTank } | { errors: NewTankErrors; values: NewTankValues } {
	const values = newTankFormValues(form);
	const errors: NewTankErrors = {};
	const name = nameSchema.safeParse(values.name);
	if (!name.success) errors.name = name.error.issues[0].message;

	let size: TankSize | undefined;
	const preset = values.preset as PresetId;
	if (preset === '5' || preset === '10' || preset === '20') size = presetSize(preset);
	else if (preset === 'custom') {
		const checked = checkSize(values, values.unit as Unit);
		if (checked.error) errors.size = checked.error;
		size = checked.size;
	} else errors.size = 'Choose a size.';

	if (!isTemplate(values.template)) errors.template = 'Choose how to start.';
	if (values.fish_id && !z.uuid().safeParse(values.fish_id).success) errors.fish_id = 'Choose a fish from the list.';

	if (Object.keys(errors).length > 0 || !name.success || !size) return { errors, values };
	return {
		data: {
			name: name.data,
			preset,
			size,
			template: values.template as TemplateId,
			fish_id: values.fish_id || null
		}
	};
}

/** The tank's own name, checked the same way, for renaming it in the editor. */
export function readTankName(value: unknown): { name: string } | { error: string } {
	const result = nameSchema.safeParse(value);
	return result.success ? { name: result.data } : { error: result.error.issues[0].message };
}
