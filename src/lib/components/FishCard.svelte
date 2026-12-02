<script lang="ts">
	import GenderFemaleIcon from 'phosphor-svelte/lib/GenderFemaleIcon';
	import GenderMaleIcon from 'phosphor-svelte/lib/GenderMaleIcon';
	import FishPhoto from '#lib/components/FishPhoto.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { carriesDoubleTail, statusLabel, traitSummary, type Fish } from '#lib/fish.js';

	let {
		fish,
		photoUrl
	}: {
		fish: Pick<Fish, 'id' | 'name' | 'sex' | 'status' | 'tail_type' | 'color' | 'pattern' | 'double_tail' | 'carries'>;
		photoUrl?: string;
	} = $props();

	const summary = $derived(traitSummary(fish));
</script>

<a href="/fish/{fish.id}" class="group block rounded-xl">
	<Card.Root class="h-full gap-0 py-0 transition-colors group-hover:bg-muted/40">
		<FishPhoto src={photoUrl} class="aspect-square w-full" />
		<div class="flex flex-1 flex-col gap-1 p-3">
			<p class="flex items-center gap-1.5 font-medium">
				<span class="truncate">{fish.name}</span>
				{#if fish.sex === 'male'}
					<GenderMaleIcon class="size-4 shrink-0 text-muted-foreground" aria-label="Male" />
				{:else if fish.sex === 'female'}
					<GenderFemaleIcon class="size-4 shrink-0 text-muted-foreground" aria-label="Female" />
				{/if}
			</p>
			<p class="line-clamp-2 text-muted-foreground">{summary || 'No traits yet'}</p>
			{#if fish.status !== 'active' || (!fish.double_tail && carriesDoubleTail(fish))}
				<div class="mt-1 flex flex-wrap gap-1">
					{#if fish.status !== 'active'}
						<Badge variant="secondary">{statusLabel(fish.status)}</Badge>
					{/if}
					{#if !fish.double_tail && carriesDoubleTail(fish)}
						<Badge variant="outline">Carries double tail</Badge>
					{/if}
				</div>
			{/if}
		</div>
	</Card.Root>
</a>
