<script lang="ts">
	import { enhance } from '$app/forms';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import TankSizePicker from './TankSizePicker.svelte';
	import ChoiceGroup from '#lib/components/ChoiceGroup.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import FormSelect from '#lib/components/FormSelect.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { newTankValues, type NewTankErrors, type NewTankValues, type Unit } from '#lib/tanks/form.js';
	import type { PresetId } from '#lib/tanks/layout.js';
	import { TEMPLATES } from '#lib/tanks/templates.js';

	let {
		open = $bindable(false),
		fish,
		form
	}: {
		open?: boolean;
		/** The fish that could live in it. */
		fish: { id: string; name: string }[];
		/** What came back from a create that didn't go through. */
		form?: { values: NewTankValues; errors: NewTankErrors; failed?: boolean } | null;
	} = $props();

	const values = $derived(form?.values ?? newTankValues());
	const errors = $derived(form?.errors ?? {});
	let name = $derived(values.name);
	let preset = $derived(values.preset as PresetId);
	let unit = $derived(values.unit as Unit);
	let fields = $derived({ width: values.width, depth: values.depth, height: values.height });
	let template = $derived(values.template);
	let fishId = $derived(values.fish_id);
	let pending = $state(false);

	// A name to start from: the fish's tank, once one is picked.
	const resident = $derived(fish.find((one) => one.id === fishId));
	const suggestion = $derived(resident ? `${resident.name}'s tank` : 'My tank');
	const note = $derived(TEMPLATES.find((t) => t.value === template)?.note);
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>New tank</Dialog.Title>
			<Dialog.Description>Pick a size and a starting point. You can change both in the planner.</Dialog.Description>
		</Dialog.Header>

		<form
			method="POST"
			action="?/create"
			class="flex flex-col gap-6"
			use:enhance={({ formData }) => {
				// An empty name takes the one suggested in the field.
				if (!String(formData.get('name') ?? '').trim()) formData.set('name', suggestion);
				pending = true;
				return async ({ update }) => {
					await update({ reset: false });
					pending = false;
				};
			}}
		>
			{#if form?.failed}
				<Alert.Root variant="destructive">
					<WarningCircleIcon aria-hidden="true" />
					<Alert.Title>The tank wasn't added</Alert.Title>
					<Alert.Description>Something went wrong on our side. Try again.</Alert.Description>
				</Alert.Root>
			{/if}

			<Field.Group class="gap-6">
				<Field.Field data-invalid={errors.name ? true : undefined}>
					<Field.Label for="new-tank-name">Name</Field.Label>
					<Input
						id="new-tank-name"
						name="name"
						bind:value={name}
						placeholder={suggestion}
						maxlength={60}
						autocomplete="off"
						aria-invalid={errors.name ? true : undefined}
					/>
					{#if errors.name}<Field.Error>{errors.name}</Field.Error>{/if}
				</Field.Field>

				<Field.Set>
					<Field.Legend variant="label">Size</Field.Legend>
					<TankSizePicker id="new-tank-size" post bind:preset bind:unit bind:fields error={errors.size} />
				</Field.Set>

				<Field.Set>
					<Field.Legend variant="label">Start with</Field.Legend>
					<ChoiceGroup
						name="template"
						value={template}
						options={TEMPLATES}
						onchange={(next) => (template = next)}
						class="grid-cols-2"
					/>
					<Field.Description>{note}</Field.Description>
					{#if errors.template}<Field.Error>{errors.template}</Field.Error>{/if}
				</Field.Set>

				<Field.Field data-invalid={errors.fish_id ? true : undefined}>
					<Field.Label for="new-tank-fish">Betta</Field.Label>
					<FormSelect
						id="new-tank-fish"
						name="fish_id"
						bind:value={fishId}
						aria-describedby="new-tank-fish-note"
						options={[{ value: '', label: 'No fish yet' }, ...fish.map((one) => ({ value: one.id, label: one.name }))]}
					/>
					<Field.Description id="new-tank-fish-note">Swims in the tank. The checks look at its fins.</Field.Description>
					{#if errors.fish_id}<Field.Error>{errors.fish_id}</Field.Error>{/if}
				</Field.Field>
			</Field.Group>

			<Dialog.Footer>
				<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
				<Button type="submit" disabled={pending}>
					{#if pending}<FishLoader size={16} mono /> Creating…{:else}Create tank{/if}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
