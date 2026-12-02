<script lang="ts">
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, slide } from 'svelte/transition';
	import { page } from '$app/state';
	import PairAvatars from './PairAvatars.svelte';
	import PanelHeader from './PanelHeader.svelte';
	import StageMark from './StageMark.svelte';
	import { Button } from './ui/button/index.js';
	import * as Sidebar from './ui/sidebar/index.js';
	import { dayKey } from '#lib/format.js';
	import { pairName, spawnDateLine, stageLabel, type SpawnListItem } from '#lib/spawns.js';

	let { spawns }: { spawns: SpawnListItem[] } = $props();

	// Kept while moving between pages, like a mail app's folder view.
	let hideFinished = $state(true);
	let query = $state('');

	const currentId = $derived(page.params.id);
	const timeZone = $derived<string>(page.data.timeZone ?? 'UTC');
	const today = $derived(dayKey(new Date(), timeZone));
	const search = $derived(query.trim().toLocaleLowerCase());
	const finished = (status: string) => status === 'done' || status === 'failed';
	// The open spawn stays in the list even when the filter would hide it.
	const shown = $derived(
		spawns.filter(
			(spawn) =>
				(!hideFinished || !finished(spawn.status) || spawn.id === currentId) &&
				pairName(spawn.sire, spawn.dam).toLocaleLowerCase().includes(search)
		)
	);
	// Turning off Hide finished opens room for the finished spawns rather than dropping them in.
	const reveal = (status: string) =>
		finished(status) ? { duration: prefersReducedMotion.current ? 0 : 200, easing: cubicInOut } : { duration: 0 };
	const swap = () => ({ duration: prefersReducedMotion.current ? 100 : 150 });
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
				<a
					href="/spawns/{spawn.id}"
					in:slide={reveal(spawn.status)}
					aria-current={spawn.id === currentId ? 'page' : undefined}
					class="flex flex-col gap-1.5 border-b px-4 py-3 text-sm leading-tight last:border-b-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground"
				>
					<span class="flex items-center gap-2.5">
						<PairAvatars photos={spawn.photos} class="*:data-[slot=avatar]:ring-sidebar" />
						<span class="min-w-0 flex-1 truncate font-medium">{pairName(spawn.sire, spawn.dam)}</span>
						<span class="inline-grid shrink-0 text-xs text-muted-foreground">
							{#key spawn.status}
								<span class="inline-flex items-center gap-1.5 [grid-area:1/1]" in:fade={swap()} out:fade={swap()}>
									<StageMark status={spawn.status} />{stageLabel(spawn.status)}
								</span>
							{/key}
						</span>
					</span>
					<span class="ps-[58px] text-xs text-muted-foreground">{spawnDateLine(spawn, today, timeZone)}</span>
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
