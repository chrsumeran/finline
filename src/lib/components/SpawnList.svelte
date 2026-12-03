<script lang="ts">
	import CaretRightIcon from 'phosphor-svelte/lib/CaretRightIcon';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import { keyDate, pairName, stageLabel } from '#lib/spawns.js';

	type SpawnSummary = {
		id: string;
		status: string;
		conditioning_on: string | null;
		spawned_on: string | null;
		hatched_on: string | null;
		free_swimming_on: string | null;
		growing_out_on: string | null;
		sire: { name: string } | null;
		dam: { name: string } | null;
	};

	let { spawns }: { spawns: SpawnSummary[] } = $props();
</script>

<Item.Group class="gap-0">
	{#each spawns as spawn (spawn.id)}
		{@const date = keyDate(spawn)}
		<Item.Root size="sm" class="-mx-3 w-auto">
			{#snippet child({ props })}
				<a href="/spawns/{spawn.id}" {...props}>
					<Item.Content class="min-w-0">
						<Item.Title class="w-full truncate">{pairName(spawn.sire, spawn.dam)}</Item.Title>
						{#if date}
							<!-- Balanced, so a narrow card breaks before the date rather than inside it. -->
							<Item.Description class="text-balance tabular-nums">{date}</Item.Description>
						{/if}
					</Item.Content>
					<Item.Actions>
						<Badge variant={spawn.status === 'failed' ? 'destructive' : 'secondary'}>{stageLabel(spawn.status)}</Badge>
						<CaretRightIcon class="size-4 text-muted-foreground" aria-hidden="true" />
					</Item.Actions>
				</a>
			{/snippet}
		</Item.Root>
	{/each}
</Item.Group>
