<script lang="ts">
	import { page } from '$app/state';
	import PanelHeader from './PanelHeader.svelte';
	import { Button } from './ui/button/index.js';
	import * as Sidebar from './ui/sidebar/index.js';
	import { keyDate, pairName, stageLabel, type SpawnListItem } from '#lib/spawns.js';

	let { spawns }: { spawns: SpawnListItem[] } = $props();

	// Kept while moving between pages, like a mail app's folder view.
	let hideFinished = $state(true);
	let query = $state('');

	const currentId = $derived(page.params.id);
	const search = $derived(query.trim().toLocaleLowerCase());
	// The open spawn stays in the list even when the filter would hide it.
	const shown = $derived(
		spawns.filter(
			(spawn) =>
				(!hideFinished || !['done', 'failed'].includes(spawn.status) || spawn.id === currentId) &&
				pairName(spawn.sire, spawn.dam).toLocaleLowerCase().includes(search)
		)
	);
</script>

<PanelHeader
	title="Spawns"
	filterLabel="Hide finished"
	bind:filter={hideFinished}
	bind:query
	searchLabel="Search spawns"
	add={{ href: '/spawns/new', label: 'Plan a pairing' }}
/>

<Sidebar.Content>
	<Sidebar.Group class="p-0">
		<Sidebar.GroupContent>
			{#each shown as spawn (spawn.id)}
				{@const date = keyDate(spawn)}
				<a
					href="/spawns/{spawn.id}"
					aria-current={spawn.id === currentId ? 'page' : undefined}
					class="flex flex-col items-start gap-1.5 border-b px-4 py-3 text-sm leading-tight last:border-b-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground"
				>
					<span class="flex w-full items-center gap-2">
						<span class="truncate font-medium">{pairName(spawn.sire, spawn.dam)}</span>
						<span
							class={[
								'ms-auto shrink-0 text-xs',
								spawn.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'
							]}
						>
							{stageLabel(spawn.status)}
						</span>
					</span>
					<span class="text-xs text-muted-foreground tabular-nums">{date ?? 'No dates yet'}</span>
				</a>
			{:else}
				<div class="flex flex-col items-start gap-3 p-4 text-sm text-muted-foreground">
					{#if spawns.length === 0}
						<p>No spawns yet.</p>
						<Button href="/spawns/new" size="sm" variant="outline">Plan a pairing</Button>
					{:else if search}
						<p>No {hideFinished ? 'unfinished ' : ''}spawns match “{query.trim()}”.</p>
					{:else}
						<p>Every spawn is finished. Turn off Hide finished to see them.</p>
					{/if}
				</div>
			{/each}
		</Sidebar.GroupContent>
	</Sidebar.Group>
</Sidebar.Content>
