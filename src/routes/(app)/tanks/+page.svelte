<script lang="ts">
	import PlantIcon from 'phosphor-svelte/lib/PlantIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import NewTankDialog from '#lib/components/tanks/NewTankDialog.svelte';
	import TankCard from '#lib/components/tanks/TankCard.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { dayKey } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// A create that came back with a problem reopens the form to show it.
	let creating = $state(false);
	$effect(() => {
		if (form?.errors) creating = true;
	});
	const today = $derived(dayKey(new Date(), data.timeZone));
</script>

<PageHeader title="Tanks" description="Plan a tank for your bettas in 3D, with real wood, stone and plants.">
	{#snippet action()}
		{#if data.tanks.length > 0}
			<Button onclick={() => (creating = true)}><PlusIcon aria-hidden="true" /> New tank</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if data.tanks.length === 0}
	<Empty.Root class="border">
		<Empty.Header>
			<Empty.Media variant="icon"><PlantIcon aria-hidden="true" /></Empty.Media>
			<Empty.Title><h2>No tanks yet</h2></Empty.Title>
			<Empty.Description>
				Pick a size from 5 gallons up, then lay out driftwood, stone, plants and betta gear in 3D. Checks say whether
				it suits a betta, and the shopping list says what to buy.
			</Empty.Description>
		</Empty.Header>
		<Empty.Content>
			<Button onclick={() => (creating = true)}><PlusIcon aria-hidden="true" /> Plan your first tank</Button>
		</Empty.Content>
	</Empty.Root>
{:else}
	<ul class="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 lg:grid-cols-3" aria-label="Tanks">
		{#each data.tanks as tank (tank.id)}
			<li class="flex min-w-0"><TankCard {tank} {today} timeZone={data.timeZone} /></li>
		{/each}
	</ul>
{/if}

<NewTankDialog bind:open={creating} fish={data.fish} {form} />
