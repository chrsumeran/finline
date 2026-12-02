<script lang="ts">
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import FishCard from '#lib/components/FishCard.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const active = $derived(data.fishList.filter((fish) => fish.status === 'active'));
	let tab = $state('active');
</script>

<PageHeader title="Fish">
	{#snippet action()}
		{#if data.fishList.length > 0}
			<Button href="/fish/new"><PlusIcon aria-hidden="true" /> Add fish</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if data.fishList.length === 0}
	<Empty.Root class="border">
		<Empty.Header>
			<Empty.Media variant="icon"><FishIcon aria-hidden="true" /></Empty.Media>
			<Empty.Title><h2>No fish yet</h2></Empty.Title>
			<Empty.Description>
				Each betta gets a profile with its photos. The app suggests color and fin tags, and you pick the right
				ones.
			</Empty.Description>
		</Empty.Header>
		<Empty.Content>
			<Button href="/fish/new"><PlusIcon aria-hidden="true" /> Add your first fish</Button>
		</Empty.Content>
	</Empty.Root>
{:else}
	<Tabs.Root bind:value={tab} class="gap-4">
		<Tabs.List>
			<Tabs.Trigger value="active" class="px-3">
				Active <span class="text-muted-foreground tabular-nums">{active.length}</span>
			</Tabs.Trigger>
			<Tabs.Trigger value="all" class="px-3">
				All <span class="text-muted-foreground tabular-nums">{data.fishList.length}</span>
			</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="active">
			{#if active.length > 0}
				{@render grid(active)}
			{:else}
				<p class="py-8 text-center text-muted-foreground">
					No active fish. Sold, deceased and culled fish are under All.
				</p>
			{/if}
		</Tabs.Content>
		<Tabs.Content value="all">{@render grid(data.fishList)}</Tabs.Content>
	</Tabs.Root>
{/if}

{#snippet grid(fish: typeof data.fishList)}
	<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
		{#each fish as item (item.id)}
			<li><FishCard fish={item} photoUrl={item.photoUrl} /></li>
		{/each}
	</ul>
{/snippet}
