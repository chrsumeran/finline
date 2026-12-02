<script lang="ts">
	import { onMount } from 'svelte';
	import BellIcon from 'phosphor-svelte/lib/BellIcon';
	import EggIcon from 'phosphor-svelte/lib/EggIcon';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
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
		</Card.Header>
		<Card.Content>
			{@render empty(EggIcon, 'No spawns in progress', 'Spawns you follow will show their current stage here.')}
		</Card.Content>
	</Card.Root>

	<Card.Root class="md:col-span-2 xl:col-span-1">
		<Card.Header>
			<Card.Title><h2>Your fish</h2></Card.Title>
		</Card.Header>
		<Card.Content>
			{@render empty(FishIcon, 'No fish yet', 'Your active fish will appear here with their latest photo.')}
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
