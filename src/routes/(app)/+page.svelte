<script lang="ts">
	import { onMount } from 'svelte';
	import BellIcon from 'phosphor-svelte/lib/BellIcon';
	import EggIcon from 'phosphor-svelte/lib/EggIcon';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import FishPhoto from '#lib/components/FishPhoto.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SpawnList from '#lib/components/SpawnList.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { describeDay, localTimeZone } from '#lib/today.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The server greets in the time zone the browser reported last visit; once the page is
	// running, the browser's own zone takes over (they only differ on a first visit or a trip).
	let browserTimeZone = $state<string>();
	onMount(() => {
		browserTimeZone = localTimeZone();
	});
	const day = $derived(describeDay(new Date(), browserTimeZone ?? data.timeZone));
</script>

<PageHeader title={day.greeting} eyebrow={day.date} documentTitle="Home" />

<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Today</h2></Card.Title>
		</Card.Header>
		<Card.Content>
			{@render empty(BellIcon, 'Nothing due today', 'Reminders from your spawns will show up here.')}
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Spawns</h2></Card.Title>
			{#if data.spawns.length > 0}
				<Card.Description class="tabular-nums">{data.spawns.length} in progress</Card.Description>
				<Card.Action>
					<Button variant="outline" size="sm" href="/spawns">View all</Button>
				</Card.Action>
			{/if}
		</Card.Header>
		<Card.Content>
			{#if data.spawns.length > 0}
				<SpawnList spawns={data.spawns} />
			{:else}
				{@render empty(EggIcon, 'No spawns in progress', 'Spawns you follow will show their current stage here.')}
				<div class="flex justify-center">
					<Button href="/spawns/new" size="sm" variant="outline">Plan a pairing</Button>
				</div>
			{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root class="md:col-span-2 xl:col-span-1">
		<Card.Header>
			<Card.Title><h2>Your fish</h2></Card.Title>
			{#if data.fish.length > 0}
				<Card.Description class="tabular-nums">{data.fish.length} active</Card.Description>
				<Card.Action>
					<Button variant="outline" size="sm" href="/fish">View all</Button>
				</Card.Action>
			{/if}
		</Card.Header>
		<Card.Content>
			{#if data.fish.length > 0}
				<ul class="grid grid-cols-3 gap-x-2 gap-y-3">
					{#each data.fish.slice(0, 6) as fish (fish.id)}
						<li>
							<a href="/fish/{fish.id}" class="group flex flex-col gap-1.5 rounded-lg">
								<FishPhoto
									src={fish.photoUrl}
									class="aspect-square w-full rounded-lg transition-opacity group-hover:opacity-90"
								/>
								<span class="truncate text-sm font-medium">{fish.name}</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				{@render empty(FishIcon, 'No fish yet', 'Your active fish will appear here with their latest photo.')}
				<div class="flex justify-center">
					<Button href="/fish/new" size="sm"><PlusIcon aria-hidden="true" /> Add fish</Button>
				</div>
			{/if}
		</Card.Content>
	</Card.Root>
</div>

{#snippet empty(Icon: typeof BellIcon, title: string, body: string)}
	<Empty.Root class="gap-3 px-0 py-2 md:py-6">
		<Empty.Header>
			<Empty.Media variant="icon"><Icon aria-hidden="true" /></Empty.Media>
			<Empty.Title class="text-sm font-medium tracking-normal">{title}</Empty.Title>
			<Empty.Description>{body}</Empty.Description>
		</Empty.Header>
	</Empty.Root>
{/snippet}
