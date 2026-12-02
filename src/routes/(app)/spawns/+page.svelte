<script lang="ts">
	import EggIcon from 'phosphor-svelte/lib/EggIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FinishedCard from '#lib/components/spawns/FinishedCard.svelte';
	import PlannedCard from '#lib/components/spawns/PlannedCard.svelte';
	import TimelineCard from '#lib/components/spawns/TimelineCard.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// "5 in progress, 1 planned and 2 finished."
	const description = $derived.by(() => {
		const parts = [
			{ count: data.inProgress.length, label: 'in progress' },
			{ count: data.planned.length, label: 'planned' },
			{ count: data.finished.length, label: 'finished' }
		]
			.filter((part) => part.count > 0)
			.map((part) => `${part.count} ${part.label}`);
		const last = parts.pop();
		if (!last) return undefined;
		return parts.length > 0 ? `${parts.join(', ')} and ${last}.` : `${last}.`;
	});
</script>

<PageHeader title="Spawns" {description}>
	{#snippet action()}
		{#if data.spawnList.length > 0}
			<Button href="/spawns/new"><PlusIcon aria-hidden="true" /> Plan a pairing</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if data.spawnList.length === 0}
	<Empty.Root class="border">
		<Empty.Header>
			<Empty.Media variant="icon"><EggIcon aria-hidden="true" /></Empty.Media>
			<Empty.Title><h2>No spawns yet</h2></Empty.Title>
			<Empty.Description>
				Pick a pair to see what their fry could look like. Save it, then follow it from conditioning to growing out.
			</Empty.Description>
		</Empty.Header>
		<Empty.Content>
			<Button href="/spawns/new"><PlusIcon aria-hidden="true" /> Plan a pairing</Button>
		</Empty.Content>
	</Empty.Root>
{:else}
	<div class="flex flex-col gap-6">
		<TimelineCard
			spawns={data.inProgress}
			now={data.now}
			timeZone={data.timeZone}
			empty={data.planned.length > 0
				? 'Nothing in progress. Start conditioning a planned pair when they’re ready.'
				: 'Nothing in progress. Plan a pairing to start one.'}
		/>
		<!-- Side by side once each card has room for a pair and its button. -->
		<div class="@container">
			<div class="grid items-start gap-6 @min-[40rem]:grid-cols-2">
				<PlannedCard spawns={data.planned} />
				<FinishedCard spawns={data.finished} />
			</div>
		</div>
	</div>
{/if}
