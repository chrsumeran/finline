<script lang="ts">
	import EggIcon from 'phosphor-svelte/lib/EggIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SpawnList from '#lib/components/SpawnList.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { isInProgress } from '#lib/spawns.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const sections = $derived(
		[
			{ title: 'In progress', spawns: data.spawnList.filter((spawn) => isInProgress(spawn.status)) },
			{ title: 'Planned', spawns: data.spawnList.filter((spawn) => spawn.status === 'planned') },
			{ title: 'Finished', spawns: data.spawnList.filter((spawn) => spawn.status === 'done' || spawn.status === 'failed') }
		].filter((section) => section.spawns.length > 0)
	);
</script>

<PageHeader title="Spawns">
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
	<div class="flex max-w-2xl flex-col gap-6">
		{#each sections as section (section.title)}
			<Card.Root>
				<Card.Header>
					<Card.Title><h2>{section.title}</h2></Card.Title>
					<Card.Description class="tabular-nums">
						{section.spawns.length === 1 ? '1 spawn' : `${section.spawns.length} spawns`}
					</Card.Description>
				</Card.Header>
				<Card.Content>
					<SpawnList spawns={section.spawns} />
				</Card.Content>
			</Card.Root>
		{/each}
	</div>
{/if}
