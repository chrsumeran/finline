<script lang="ts">
	import { enhance } from '$app/forms';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import WarningIcon from 'phosphor-svelte/lib/WarningIcon';
	import BettaPair3D from '#lib/components/BettaPair3D.svelte';
	import OutcomeList from '#lib/components/OutcomeList.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { breedingSummary } from '#lib/fish.js';
	import { kinship, kinshipDetail, lineage } from '#lib/pedigree.js';
	import { predict } from '#lib/predictor.js';
	import type { PairErrors } from '#lib/spawns.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const values = $derived(form?.values ?? data.values);
	const errors: PairErrors = $derived(form?.errors ?? {});
	let sireId = $derived(values.sire_id);
	let damId = $derived(values.dam_id);
	let pending = $state(false);

	// Fish of unknown sex, such as young fry, can go either way.
	const sires = $derived(data.fish.filter((fish) => fish.sex !== 'female'));
	const dams = $derived(data.fish.filter((fish) => fish.sex !== 'male'));
	const sire = $derived(sires.find((fish) => fish.id === sireId));
	const dam = $derived(dams.find((fish) => fish.id === damId));
	const samePick = $derived(sire !== undefined && sire.id === dam?.id);
	const pair = $derived(sire && dam && !samePick ? ([sire, dam] as const) : undefined);

	const family = $derived(lineage(data.family.fish, data.family.spawns));
	const related = $derived(pair ? kinship(pair[0].id, pair[1].id, family) : null);
	const outcomes = $derived(pair ? predict(...pair) : []);
	const damError = $derived(samePick ? 'Choose two different fish.' : errors.dam_id);
</script>

<PageHeader title="Plan a pairing" back={{ href: '/spawns', label: 'Spawns' }} />

{#if sires.length === 0 || dams.length === 0}
	<Empty.Root class="border">
		<Empty.Header>
			<Empty.Media variant="icon"><FishIcon aria-hidden="true" /></Empty.Media>
			<Empty.Title><h2>You need a male and a female</h2></Empty.Title>
			<Empty.Description>
				Pairs come from your active fish. Add the fish you want to pair, or set their sex on their profile.
			</Empty.Description>
		</Empty.Header>
		<Empty.Content>
			<Button href="/fish/new"><PlusIcon aria-hidden="true" /> Add fish</Button>
		</Empty.Content>
	</Empty.Root>
{:else}
	<form
		method="POST"
		class="flex max-w-2xl flex-col gap-6"
		use:enhance={() => {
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
				<Alert.Title>The pairing wasn't saved</Alert.Title>
				<Alert.Description>Something went wrong on our side. Try again.</Alert.Description>
			</Alert.Root>
		{/if}

		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Pair</h2></Card.Title>
				<Card.Description>Fish of unknown sex are in both lists.</Card.Description>
			</Card.Header>
			<Card.Content>
				<Field.Group>
					<div class="grid gap-x-4 gap-y-6 sm:grid-cols-2">
						<Field.Field data-invalid={errors.sire_id ? true : undefined}>
							<Field.Label for="sire_id">Male (sire)</Field.Label>
							<NativeSelect.Root
								id="sire_id"
								name="sire_id"
								bind:value={() => sireId, (id) => (sireId = id ?? '')}
								required
								class="w-full"
								aria-invalid={errors.sire_id ? true : undefined}
								aria-describedby="sire-summary"
							>
								<NativeSelect.Option value="" disabled>Choose the male</NativeSelect.Option>
								{#each sires as fish (fish.id)}
									<NativeSelect.Option value={fish.id}>{fish.name}</NativeSelect.Option>
								{/each}
							</NativeSelect.Root>
							<Field.Description id="sire-summary">{sire ? breedingSummary(sire) : ''}</Field.Description>
							{#if errors.sire_id}<Field.Error>{errors.sire_id}</Field.Error>{/if}
						</Field.Field>

						<Field.Field data-invalid={damError ? true : undefined}>
							<Field.Label for="dam_id">Female (dam)</Field.Label>
							<NativeSelect.Root
								id="dam_id"
								name="dam_id"
								bind:value={() => damId, (id) => (damId = id ?? '')}
								required
								class="w-full"
								aria-invalid={damError ? true : undefined}
								aria-describedby="dam-summary"
							>
								<NativeSelect.Option value="" disabled>Choose the female</NativeSelect.Option>
								{#each dams as fish (fish.id)}
									<NativeSelect.Option value={fish.id}>{fish.name}</NativeSelect.Option>
								{/each}
							</NativeSelect.Root>
							<Field.Description id="dam-summary">{dam ? breedingSummary(dam) : ''}</Field.Description>
							{#if damError}<Field.Error>{damError}</Field.Error>{/if}
						</Field.Field>
					</div>
				</Field.Group>
				{#if pair}
					<!-- The pair as they'd meet, once both are picked. -->
					<BettaPair3D sire={pair[0]} dam={pair[1]} class="mt-6 aspect-[16/9] w-full rounded-lg" />
				{/if}
			</Card.Content>
		</Card.Root>

		{#if pair && related}
			<Alert.Root>
				<WarningIcon aria-hidden="true" />
				<Alert.Title>Related: {related.relationship}</Alert.Title>
				<Alert.Description>
					{kinshipDetail(related, [pair[0], pair[1]])} Pairing relatives makes hidden genes, good and bad, more likely
					to show.
				</Alert.Description>
			</Alert.Root>
		{/if}

		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Possible outcomes</h2></Card.Title>
				<Card.Description>What the fry could look like. Real spawns vary.</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if outcomes.length > 0}
					<OutcomeList {outcomes} />
				{:else}
					<p class="text-muted-foreground">Choose a male and a female to see what their fry could look like.</p>
				{/if}
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title><h2><label for="notes">Notes</label></h2></Card.Title>
				<Card.Description id="notes-description">Optional, e.g. what you hope to get from this pair.</Card.Description>
			</Card.Header>
			<Card.Content>
				<Field.Field data-invalid={errors.notes ? true : undefined}>
					<Textarea
						id="notes"
						name="notes"
						value={values.notes}
						maxlength={2000}
						rows={3}
						aria-describedby="notes-description"
						aria-invalid={errors.notes ? true : undefined}
					/>
					{#if errors.notes}<Field.Error>{errors.notes}</Field.Error>{/if}
				</Field.Field>
			</Card.Content>
		</Card.Root>

		<div class="flex flex-col-reverse gap-3 sm:flex-row">
			<Button variant="outline" href="/spawns">Cancel</Button>
			<Button type="submit" disabled={pending || samePick}>{#if pending}<FishLoader size={16} mono /> Saving…{:else}Save as planned{/if}</Button>
		</div>
	</form>
{/if}
