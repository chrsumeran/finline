<script lang="ts">
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { slide } from 'svelte/transition';
	import GenderFemaleIcon from 'phosphor-svelte/lib/GenderFemaleIcon';
	import GenderMaleIcon from 'phosphor-svelte/lib/GenderMaleIcon';
	import { page } from '$app/state';
	import FishPhoto from './FishPhoto.svelte';
	import PanelHeader from './PanelHeader.svelte';
	import { Button } from './ui/button/index.js';
	import * as Sidebar from './ui/sidebar/index.js';
	import { statusLabel, traitSummary, type FishListItem } from '#lib/fish.js';

	let { fish }: { fish: FishListItem[] } = $props();

	// Kept while moving between pages, like a mail app's folder view.
	let activeOnly = $state(true);
	let query = $state('');

	const currentId = $derived(page.params.id);
	const search = $derived(query.trim().toLocaleLowerCase());
	// Turning off Active only opens room for the other fish rather than dropping them in.
	const reveal = (status: string) =>
		status === 'active' ? { duration: 0 } : { duration: prefersReducedMotion.current ? 0 : 200, easing: cubicInOut };

	// The open fish stays in the list even when the filter would hide it.
	const shown = $derived(
		fish.filter(
			(item) =>
				(!activeOnly || item.status === 'active' || item.id === currentId) &&
				item.name.toLocaleLowerCase().includes(search)
		)
	);
</script>

<PanelHeader
	title="Fish"
	filterLabel="Active only"
	bind:filter={activeOnly}
	bind:query
	searchLabel="Search fish"
	add={{ href: '/fish/new', label: 'Add fish' }}
/>

<Sidebar.Content>
	<Sidebar.Group class="p-0">
		<Sidebar.GroupContent>
			{#each shown as item (item.id)}
				{@const summary = traitSummary(item)}
				<a
					href="/fish/{item.id}"
					in:slide={reveal(item.status)}
					aria-current={item.id === currentId ? 'page' : undefined}
					class="flex items-center gap-3 border-b px-4 py-3 text-sm leading-tight last:border-b-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground"
				>
					<FishPhoto src={item.photoUrl} class="size-10 shrink-0 rounded-md" />
					<span class="flex min-w-0 flex-1 flex-col gap-1">
						<span class="flex items-center gap-1.5">
							<span class="truncate font-medium">{item.name}</span>
							{#if item.sex === 'male'}
								<GenderMaleIcon class="size-3.5 shrink-0 text-muted-foreground" aria-label="Male" />
							{:else if item.sex === 'female'}
								<GenderFemaleIcon class="size-3.5 shrink-0 text-muted-foreground" aria-label="Female" />
							{/if}
							{#if item.status !== 'active'}
								<span class="ms-auto shrink-0 text-xs text-muted-foreground">{statusLabel(item.status)}</span>
							{/if}
						</span>
						<span class="truncate text-xs text-muted-foreground">{summary || 'No traits yet'}</span>
					</span>
				</a>
			{:else}
				<div class="flex flex-col items-start gap-3 p-4 text-sm text-muted-foreground">
					{#if fish.length === 0}
						<p>No fish yet.</p>
						<Button href="/fish/new" size="sm" variant="outline">Add fish</Button>
					{:else if search}
						<p>No {activeOnly ? 'active ' : ''}fish match “{query.trim()}”.</p>
					{:else}
						<p>No active fish. Turn off Active only to see the rest.</p>
					{/if}
				</div>
			{/each}
		</Sidebar.GroupContent>
	</Sidebar.Group>
</Sidebar.Content>
