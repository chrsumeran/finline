<script lang="ts">
	import ChoiceGroup from '#lib/components/ChoiceGroup.svelte';
	import FormSelect from '#lib/components/FormSelect.svelte';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { checkSize, fromCentimeters, toCentimeters, UNITS, type SizeFields, type Unit } from '#lib/tanks/form.js';
	import {
		formatCentimeters,
		formatGallons,
		formatInches,
		formatLiters,
		gallons,
		LITERS_PER_GALLON,
		PRESETS,
		presetSize,
		type PresetId
	} from '#lib/tanks/layout.js';

	let {
		id,
		post = false,
		preset = $bindable(),
		unit = $bindable(),
		fields = $bindable(),
		error,
		onpresetchange
	}: {
		/** Starts the ids of its fields, so two pickers can share a page. */
		id: string;
		/** Posts the choice and the custom size with its form, as preset, width, depth, height and unit. */
		post?: boolean;
		preset: PresetId;
		unit: Unit;
		fields: SizeFields;
		/** What's wrong with the size, from the server. */
		error?: string;
		onpresetchange?: (preset: PresetId) => void;
	} = $props();

	const OPTIONS = [
		{ value: '5', label: '5 gal' },
		{ value: '10', label: '10 gal' },
		{ value: '20', label: '20 long' },
		{ value: 'custom', label: 'Custom' }
	];

	const chosen = $derived(PRESETS.find((p) => p.id === preset));
	const checked = $derived(preset === 'custom' ? checkSize(fields, unit) : undefined);
	const shown = $derived(checked?.error && fields.width && fields.depth && fields.height ? checked.error : undefined);
	const message = $derived(error ?? shown);

	function choose(next: string) {
		const value = next as PresetId;
		// Custom starts from the size picked before it, to adjust.
		if (value === 'custom' && preset !== 'custom') {
			const from = presetSize(preset === '5' || preset === '20' ? preset : '10');
			fields = {
				width: String(fromCentimeters(from.width, unit)),
				depth: String(fromCentimeters(from.depth, unit)),
				height: String(fromCentimeters(from.height, unit))
			};
		}
		preset = value;
		onpresetchange?.(value);
	}

	// Switching units converts what's typed, rather than reading inches as cm.
	function changeUnit(next: string) {
		const to = next as Unit;
		if (to === unit) return;
		const convert = (value: string) => {
			const number = Number.parseFloat(value);
			return Number.isFinite(number) ? String(fromCentimeters(toCentimeters(number, unit), to)) : value;
		};
		fields = { width: convert(fields.width), depth: convert(fields.depth), height: convert(fields.height) };
		unit = to;
	}

	const SIDES = [
		{ key: 'width', label: 'Length' },
		{ key: 'depth', label: 'Depth' },
		{ key: 'height', label: 'Height' }
	] as const;
</script>

<!-- Four across where there's room for them, as in the dialog; two by two in the editor's panel. -->
<div class="@container flex flex-col gap-3">
	<ChoiceGroup
		name={post ? 'preset' : `${id}-preset`}
		value={preset}
		options={OPTIONS}
		onchange={choose}
		class="grid-cols-2 @xs:grid-cols-4"
	/>

	{#if chosen}
		{@const size = presetSize(chosen.id)}
		<p class="text-[13px]/[18px] text-muted-foreground">
			<span class="text-ink-soft tabular-nums">{formatInches(size)}</span>&ensp;·&ensp;{chosen.note}
		</p>
	{:else}
		<Field.Field data-invalid={message ? true : undefined}>
			<div class="flex items-end gap-2">
				{#each SIDES as side (side.key)}
					<div class="flex min-w-0 flex-1 flex-col gap-1.5">
						<Field.Label for="{id}-{side.key}" class="text-xs font-normal text-muted-foreground">{side.label}</Field.Label>
						<Input
							id="{id}-{side.key}"
							name={post ? side.key : undefined}
							type="text"
							inputmode="decimal"
							autocomplete="off"
							value={fields[side.key]}
							oninput={(event) => (fields = { ...fields, [side.key]: event.currentTarget.value })}
							aria-invalid={message ? true : undefined}
							aria-describedby="{id}-size-note"
							class="tabular-nums"
						/>
					</div>
				{/each}
				<div class="flex w-18 shrink-0 flex-col gap-1.5">
					<Field.Label for="{id}-unit" class="text-xs font-normal text-muted-foreground">Unit</Field.Label>
					<FormSelect
						id="{id}-unit"
						name={post ? 'unit' : undefined}
						value={unit}
						options={UNITS.map((u) => ({ value: u.value, label: u.label }))}
						onValueChange={changeUnit}
					/>
				</div>
			</div>
			{#if message}
				<Field.Error id="{id}-size-note">{message}</Field.Error>
			{:else if checked?.size}
				{@const holds = gallons(checked.size)}
				<Field.Description id="{id}-size-note" class="tabular-nums">
					Holds about {formatGallons(holds)} ({formatLiters(holds * LITERS_PER_GALLON)})&ensp;·&ensp;{unit === 'in'
						? formatCentimeters(checked.size)
						: formatInches(checked.size)}
				</Field.Description>
			{:else}
				<Field.Description id="{id}-size-note">Outside measurements, as tanks are sold. At least 5 gallons.</Field.Description>
			{/if}
		</Field.Field>
	{/if}
</div>
