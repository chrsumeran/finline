<script lang="ts">
	import CaretRightIcon from 'phosphor-svelte/lib/CaretRightIcon';
	import XCircleIcon from 'phosphor-svelte/lib/XCircleIcon';
	import PairAvatars from '#lib/components/PairAvatars.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import StageMark from '#lib/components/StageMark.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PairPhotos } from '#lib/spawns.js';

	type Finished = {
		id: string;
		name: string;
		photos: PairPhotos;
		failed: boolean;
		/** "64 fry · hatched Wed, May 13 · kept 4". */
		line: string;
	};

	let { spawns }: { spawns: Finished[] } = $props();

	// The latest few; the rest are a tap away, and always in the list beside the page.
	const FIRST = 5;
	let all = $state(false);
	const shown = $derived(all ? spawns : spawns.slice(0, FIRST));
</script>

<SectionCard title="Finished">
	{#snippet meta()}{spawns.length}{/snippet}

	{#if spawns.length === 0}
		<p class="px-5 pb-5 text-sm text-muted-foreground">Spawns you mark as done or failed end up here.</p>
	{:else}
		<ul class="flex flex-col px-2 pb-2">
			{#each shown as spawn (spawn.id)}
				<li>
					<a
						href="/spawns/{spawn.id}"
						class="flex items-center gap-3.5 rounded-lg p-3 outline-none transition-colors duration-100 hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
					>
						<PairAvatars photos={spawn.photos} size="lg" />
						<span class="flex min-w-0 flex-1 flex-col gap-0.5">
							<span class="truncate font-medium">{spawn.name}</span>
							<span class="line-clamp-2 text-[13px]/[18px] text-muted-foreground">{spawn.line}</span>
						</span>
						{#if spawn.failed}
							<Badge variant="destructive"><XCircleIcon aria-hidden="true" />Failed</Badge>
						{:else}
							<Badge variant="secondary"><StageMark status="done" />Done</Badge>
						{/if}
						<CaretRightIcon class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
					</a>
				</li>
			{/each}
		</ul>
		{#if !all && spawns.length > FIRST}
			<div class="px-5 pb-4">
				<Button variant="ghost" size="sm" onclick={() => (all = true)}>Show all {spawns.length}</Button>
			</div>
		{/if}
	{/if}
</SectionCard>
