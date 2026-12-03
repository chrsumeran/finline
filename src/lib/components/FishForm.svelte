<script lang="ts">
	import type { Snippet } from 'svelte';
	import { enhance } from '$app/forms';
	import Fish3D from './Fish3D.svelte';
	import FishLoader from './FishLoader.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import ChoiceGroup from '#lib/components/ChoiceGroup.svelte';
	import { SEXES, STATUSES, type FishFormErrors, type FishFormValues } from '#lib/fish.js';
	import { TRAIT_KINDS, TRAITS, type TraitKind } from '#lib/traits.js';

	let {
		values,
		errors = {},
		action,
		submitLabel,
		cancelHref,
		showStatus = false,
		spawns,
		message,
		seed
	}: {
		values: FishFormValues;
		errors?: FishFormErrors;
		action?: string;
		submitLabel: string;
		cancelHref: string;
		/** Only existing fish change status: new fish start out active. */
		showStatus?: boolean;
		/** Spawns this fish can come from; leave out to keep the current one. */
		spawns?: { id: string; label: string }[];
		/** A problem saving that isn't about one field. */
		message?: Snippet;
		/** The fish's id when editing, so the 3D preview matches the one on its page. */
		seed?: string;
	} = $props();

	let pending = $state(false);
	// A double tail fish always passes the gene on, so "carries" only applies to the others.
	let doubleTail = $derived(values.double_tail);
	const today = new Date().toISOString().slice(0, 10);

	// The 3D preview follows the traits as they're picked.
	let sex = $derived(values.sex);
	let picked = $state<Partial<Record<TraitKind, string>>>({});
	const preview = $derived({
		sex,
		tail_type: picked.tail_type ?? values.tail_type,
		fin_length: picked.fin_length ?? values.fin_length,
		color: picked.color ?? values.color,
		pattern: picked.pattern ?? values.pattern,
		double_tail: doubleTail
	});
	const pick = (event: Event) => {
		const select = event.target;
		if (select instanceof HTMLSelectElement && (TRAIT_KINDS as string[]).includes(select.name)) {
			picked = { ...picked, [select.name]: select.value };
		}
	};
</script>

<form
	method="POST"
	{action}
	class="flex max-w-2xl flex-col gap-6"
	onchange={pick}
	use:enhance={() => {
		pending = true;
		return async ({ update }) => {
			await update({ reset: false });
			pending = false;
		};
	}}
>
	{@render message?.()}

	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Basics</h2></Card.Title>
		</Card.Header>
		<Card.Content>
			<Field.Group>
				<Field.Field data-invalid={errors.name ? true : undefined}>
					<Field.Label for="name">Name</Field.Label>
					<Input
						id="name"
						name="name"
						value={values.name}
						required
						maxlength={80}
						autocomplete="off"
						autocapitalize="words"
						aria-invalid={errors.name ? true : undefined}
						aria-describedby={errors.name ? 'name-error' : undefined}
					/>
					{#if errors.name}<Field.Error id="name-error">{errors.name}</Field.Error>{/if}
				</Field.Field>

				<Field.Set>
					<Field.Legend variant="label">Sex</Field.Legend>
					<ChoiceGroup
						name="sex"
						value={values.sex}
						options={SEXES}
						onchange={(value) => (sex = value)}
						class="grid-cols-3"
					/>
				</Field.Set>

				{#if showStatus}
					<Field.Field>
						<Field.Label for="status">Status</Field.Label>
						<NativeSelect.Root id="status" name="status" value={values.status} class="w-full">
							{#each STATUSES as option (option.value)}
								<NativeSelect.Option value={option.value}>{option.label}</NativeSelect.Option>
							{/each}
						</NativeSelect.Root>
					</Field.Field>
				{:else}
					<input type="hidden" name="status" value={values.status} />
				{/if}
			</Field.Group>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Traits</h2></Card.Title>
			<Card.Description>What you can see now. Leave anything you're not sure of unset.</Card.Description>
		</Card.Header>
		<Card.Content>
			<Field.Group>
				<Fish3D
					traits={preview}
					{seed}
					label="3D preview of the traits picked"
					class="aspect-[16/9] w-full rounded-lg"
				/>

				<div class="grid gap-x-4 gap-y-6 sm:grid-cols-2">
					{#each TRAIT_KINDS as kind (kind)}
						<Field.Field data-invalid={errors[kind] ? true : undefined}>
							<Field.Label for={kind}>{TRAITS[kind].label}</Field.Label>
							<NativeSelect.Root
								id={kind}
								name={kind}
								value={values[kind]}
								class="w-full"
								aria-invalid={errors[kind] ? true : undefined}
							>
								<NativeSelect.Option value="">Not set</NativeSelect.Option>
								{#each TRAITS[kind].options as option (option.value)}
									<NativeSelect.Option value={option.value}>{option.label}</NativeSelect.Option>
								{/each}
							</NativeSelect.Root>
							{#if errors[kind]}<Field.Error>{errors[kind]}</Field.Error>{/if}
						</Field.Field>
					{/each}
				</div>

				<Field.Separator />

				<Field.Field orientation="horizontal">
					<Checkbox
						id="double_tail"
						name="double_tail"
						bind:checked={() => doubleTail, (checked) => (doubleTail = checked)}
					/>
					<Field.Content>
						<Field.Label for="double_tail">Double tail</Field.Label>
						<Field.Description>The tail fin is split in two.</Field.Description>
					</Field.Content>
				</Field.Field>

				<Field.Field orientation="horizontal" data-disabled={doubleTail ? true : undefined}>
					<Checkbox
						id="carries_double_tail"
						name="carries_double_tail"
						checked={values.carries_double_tail && !doubleTail}
						disabled={doubleTail}
					/>
					<Field.Content>
						<Field.Label for="carries_double_tail">Carries double tail</Field.Label>
						<Field.Description>
							{doubleTail
								? 'A double tail fish always passes the gene on.'
								: 'Single tail, but it can pass the gene on, e.g. it has double tail fry.'}
						</Field.Description>
					</Field.Content>
				</Field.Field>
			</Field.Group>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Origin and notes</h2></Card.Title>
		</Card.Header>
		<Card.Content>
			<Field.Group>
				{#if spawns && spawns.length > 0}
					<Field.Field data-invalid={errors.spawn_id ? true : undefined}>
						<Field.Label for="spawn_id">Bred from</Field.Label>
						<NativeSelect.Root id="spawn_id" name="spawn_id" value={values.spawn_id} class="w-full">
							<NativeSelect.Option value="">Not bred here</NativeSelect.Option>
							{#each spawns as spawn (spawn.id)}
								<NativeSelect.Option value={spawn.id}>{spawn.label}</NativeSelect.Option>
							{/each}
						</NativeSelect.Root>
						<Field.Description>Its parents come from the spawn.</Field.Description>
						{#if errors.spawn_id}<Field.Error>{errors.spawn_id}</Field.Error>{/if}
					</Field.Field>
				{:else}
					<input type="hidden" name="spawn_id" value={values.spawn_id} />
				{/if}

				<Field.Field data-invalid={errors.source ? true : undefined}>
					<Field.Label for="source">Bought from</Field.Label>
					<Input
						id="source"
						name="source"
						value={values.source}
						maxlength={120}
						placeholder="A breeder or a shop"
						aria-invalid={errors.source ? true : undefined}
					/>
					{#if errors.source}<Field.Error>{errors.source}</Field.Error>{/if}
				</Field.Field>

				<Field.Field data-invalid={errors.birth_date ? true : undefined}>
					<Field.Label for="birth_date">Birth date</Field.Label>
					<Input
						id="birth_date"
						name="birth_date"
						type="date"
						max={today}
						value={values.birth_date}
						class="w-full sm:w-56"
						aria-invalid={errors.birth_date ? true : undefined}
					/>
					{#if errors.birth_date}<Field.Error>{errors.birth_date}</Field.Error>{/if}
				</Field.Field>

				<Field.Field data-invalid={errors.notes ? true : undefined}>
					<Field.Label for="notes">Notes</Field.Label>
					<Textarea
						id="notes"
						name="notes"
						value={values.notes}
						maxlength={2000}
						rows={3}
						aria-invalid={errors.notes ? true : undefined}
					/>
					{#if errors.notes}<Field.Error>{errors.notes}</Field.Error>{/if}
				</Field.Field>
			</Field.Group>
		</Card.Content>
	</Card.Root>

	<div class="flex flex-col-reverse gap-3 sm:flex-row">
		<Button variant="outline" href={cancelHref}>Cancel</Button>
		<Button type="submit" disabled={pending}>{#if pending}<FishLoader size={16} mono /> Saving…{:else}{submitLabel}{/if}</Button>
	</div>
</form>
