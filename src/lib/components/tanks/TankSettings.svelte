<script lang="ts">
	import { enhance } from '$app/forms';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import TankSizePicker from './TankSizePicker.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import FormSelect from '#lib/components/FormSelect.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { checkSize, fromCentimeters, type SizeFields, type Unit } from '#lib/tanks/form.js';
	import {
		BACKDROPS,
		presetSize,
		shapeSubstrate,
		SUBSTRATE_SHAPES,
		SUBSTRATES,
		type Backdrop,
		type PresetId,
		type SculptMode,
		type SubstrateKind,
		type TankLayout,
		type TankSize
	} from '#lib/tanks/layout.js';
	import { reseat, resizeTank } from '#lib/tanks/placement.js';

	let {
		layout,
		name = $bindable(),
		nameError,
		fishId = $bindable(),
		fish,
		sculpting = $bindable(),
		sculptMode = $bindable(),
		brush = $bindable(),
		deleteError,
		onchange,
		ondeleting
	}: {
		layout: TankLayout;
		name: string;
		nameError?: string;
		fishId: string;
		fish: { id: string; name: string }[];
		sculpting: boolean;
		sculptMode: SculptMode;
		/** The sculpting brush's radius, in cm. */
		brush: number;
		deleteError?: string;
		/** A change to the layout, as a step to undo. */
		onchange: (next: TankLayout) => void;
		/** The tank is being deleted: stop saving it. */
		ondeleting: (deleting: boolean) => void;
	} = $props();

	// The size picked here, which is the tank's own until Custom is being typed in.
	const fieldsFor = (size: TankSize, unit: Unit): SizeFields => ({
		width: String(fromCentimeters(size.width, unit)),
		depth: String(fromCentimeters(size.depth, unit)),
		height: String(fromCentimeters(size.height, unit))
	});
	let unit = $state<Unit>('in');
	let preset = $derived<PresetId>(layout.preset);
	let fields = $derived(fieldsFor(layout.size, 'in'));
	const custom = $derived(preset === 'custom' ? checkSize(fields, unit) : undefined);
	const sameSize = $derived(
		!!custom?.size &&
			layout.preset === 'custom' &&
			(['width', 'depth', 'height'] as const).every((side) => Math.abs(custom.size![side] - layout.size[side]) < 0.05)
	);

	function choosePreset(next: PresetId) {
		if (next === 'custom' || next === layout.preset) return;
		onchange(resizeTank(layout, next, presetSize(next)));
	}

	let confirmOpen = $state(false);
	let deleting = $state(false);
</script>

<div class="flex flex-col gap-6">
	<Field.Group class="gap-5">
		<Field.Field data-invalid={nameError ? true : undefined}>
			<Field.Label for="tank-name">Name</Field.Label>
			<Input id="tank-name" bind:value={name} maxlength={60} autocomplete="off" aria-invalid={nameError ? true : undefined} />
			{#if nameError}<Field.Error>{nameError}</Field.Error>{/if}
		</Field.Field>
		<Field.Field>
			<Field.Label for="tank-fish">Betta</Field.Label>
			<FormSelect
				id="tank-fish"
				bind:value={fishId}
				aria-describedby="tank-fish-note"
				options={[{ value: '', label: 'No fish' }, ...fish.map((one) => ({ value: one.id, label: one.name }))]}
			/>
			<Field.Description id="tank-fish-note">Swims in the tank. The checks look at its fins.</Field.Description>
		</Field.Field>
	</Field.Group>

	<Separator />

	<section class="flex flex-col gap-3" aria-labelledby="tank-size-title">
		<h3 id="tank-size-title" class="font-medium">Size</h3>
		<TankSizePicker id="tank-size" bind:preset bind:unit bind:fields onpresetchange={choosePreset} />
		{#if preset === 'custom'}
			<Button
				variant="outline"
				size="sm"
				class="self-start"
				disabled={!custom?.size || sameSize}
				onclick={() => custom?.size && onchange(resizeTank(layout, 'custom', custom.size))}
			>
				{sameSize ? 'This is the size' : 'Use this size'}
			</Button>
		{/if}
		<p class="text-[13px]/[18px] text-muted-foreground">Everything in the tank moves and scales with it.</p>
	</section>

	<Separator />

	<section class="flex flex-col gap-4" aria-labelledby="tank-substrate-title">
		<h3 id="tank-substrate-title" class="font-medium">Substrate</h3>
		<div class="flex flex-col gap-2">
			<Segmented
				label="Substrate"
				bind:value={
					() => layout.substrate.kind,
					(kind: SubstrateKind) => onchange({ ...layout, substrate: { ...layout.substrate, kind } })
				}
				options={SUBSTRATES}
				class="w-full"
			/>
			<p class="text-[13px]/[18px] text-muted-foreground">
				{SUBSTRATES.find((s) => s.value === layout.substrate.kind)?.note}
			</p>
		</div>

		<div class="flex flex-col gap-2">
			<p id="tank-shape-label" class="text-[13px]/[18px] text-muted-foreground">Start over with a shape</p>
			<div class="grid grid-cols-4 gap-1.5" role="group" aria-labelledby="tank-shape-label">
				{#each SUBSTRATE_SHAPES as shape (shape.value)}
					<Button
						variant="outline"
						size="sm"
						onclick={() =>
							onchange(reseat({ ...layout, substrate: shapeSubstrate(layout.size, shape.value, layout.substrate.kind) }))}
					>
						{shape.label}
					</Button>
				{/each}
			</div>
		</div>

		<div class="flex flex-col gap-3 rounded-lg border p-3">
			<Field.Field orientation="horizontal" class="items-center justify-between gap-3">
				<Field.Content>
					<Field.Label for="tank-sculpt">Sculpt by hand</Field.Label>
					<Field.Description>Drag over the substrate to shape hills and slopes.</Field.Description>
				</Field.Content>
				<Switch id="tank-sculpt" bind:checked={sculpting} />
			</Field.Field>
			{#if sculpting}
				<Segmented
					label="Brush"
					bind:value={sculptMode}
					options={[
						{ value: 'raise', label: 'Raise' },
						{ value: 'lower', label: 'Lower' },
						{ value: 'smooth', label: 'Smooth' }
					]}
					class="w-full"
				/>
				<div class="flex flex-col gap-2">
					<div class="flex items-center justify-between text-[13px]/[18px]">
						<span id="tank-brush-label" class="text-muted-foreground">Brush size</span>
						<span class="tabular-nums">{brush} cm</span>
					</div>
					<Slider type="single" aria-labelledby="tank-brush-label" bind:value={brush} min={2} max={12} step={1} />
				</div>
			{/if}
		</div>
	</section>

	<Separator />

	<section class="flex flex-col gap-4" aria-labelledby="tank-look-title">
		<h3 id="tank-look-title" class="font-medium">Glass</h3>
		<div class="flex flex-col gap-2">
			<p id="tank-backdrop-label" class="text-[13px]/[18px] text-muted-foreground">Background</p>
			<Segmented
				label="Background"
				bind:value={() => layout.backdrop, (backdrop: Backdrop) => onchange({ ...layout, backdrop })}
				options={BACKDROPS}
				class="w-full"
			/>
		</div>
		<Field.Field orientation="horizontal" class="items-center justify-between gap-3">
			<Field.Content>
				<Field.Label for="tank-lid">Lid</Field.Label>
				<Field.Description>Bettas jump. A lid also keeps the air above the water warm.</Field.Description>
			</Field.Content>
			<Switch id="tank-lid" bind:checked={() => layout.lid, (lid: boolean) => onchange({ ...layout, lid })} />
		</Field.Field>
	</section>

	<Separator />

	<section class="flex flex-col gap-3" aria-labelledby="tank-delete-title">
		<h3 id="tank-delete-title" class="sr-only">Delete</h3>
		{#if deleteError}
			<Alert.Root variant="destructive">
				<WarningCircleIcon aria-hidden="true" />
				<Alert.Title>The tank wasn't deleted</Alert.Title>
				<Alert.Description>{deleteError}</Alert.Description>
			</Alert.Root>
		{/if}
		<form
			id="delete-tank"
			method="POST"
			action="?/delete"
			use:enhance={() => {
				deleting = true;
				ondeleting(true);
				return async ({ result, update }) => {
					confirmOpen = false;
					if (result.type !== 'redirect') ondeleting(false);
					await update();
					deleting = false;
				};
			}}
		>
			<AlertDialog.Root bind:open={confirmOpen}>
				<AlertDialog.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="destructive" class="w-full">
							<TrashIcon aria-hidden="true" /> Delete tank
						</Button>
					{/snippet}
				</AlertDialog.Trigger>
				<AlertDialog.Content>
					<AlertDialog.Header>
						<AlertDialog.Title>Delete {name || 'this tank'}?</AlertDialog.Title>
						<AlertDialog.Description>
							This deletes the tank and its layout. Your fish stay as they are. You can't undo this.
						</AlertDialog.Description>
					</AlertDialog.Header>
					<AlertDialog.Footer>
						<AlertDialog.Cancel>Keep</AlertDialog.Cancel>
						<AlertDialog.Action type="submit" form="delete-tank" variant="destructive" disabled={deleting}>
							{#if deleting}<FishLoader size={16} mono /> Deleting…{:else}Delete{/if}
						</AlertDialog.Action>
					</AlertDialog.Footer>
				</AlertDialog.Content>
			</AlertDialog.Root>
		</form>
	</section>
</div>
