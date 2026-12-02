<script lang="ts">
	import CareKindChip from '#lib/components/CareKindChip.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { monthDay } from '#lib/format.js';
	import type { WaterSummary } from '#lib/home.js';

	let { water }: { water: WaterSummary } = $props();
</script>

<SectionCard title="Water changes">
	{#snippet action()}
		<CareKindChip kind="water_change" />
	{/snippet}

	<div class="px-5 pb-5">
		{#if water.last}
			<p class="text-[22px]/7 font-semibold tracking-[-0.015em]">
				{water.last.day}, <span class="tabular-nums">{water.last.time}</span>
			</p>
			{#if water.rhythm}
				<p class="mt-1 text-[13px]/[18px] text-muted-foreground">{water.rhythm}</p>
			{/if}
		{:else}
			<p class="text-[13px]/[18px] text-muted-foreground">
				No water changes logged yet. Log one and you’ll see how often you change it.
			</p>
		{/if}

		<!-- The last two weeks, a day per cell. Hovering a filled one shows its note; screen readers
		     get the summary under it instead. -->
		<div class="mt-4 grid grid-cols-14 gap-[3px]" aria-hidden="true">
			{#each water.days as entry (entry.day)}
				{#if entry.change}
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								<!-- The strip is hidden from screen readers, so its cells stay out of the tab order too. -->
								<span {...props} tabindex="-1" class="block h-7 rounded-[4px] bg-kind-water"></span>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content class="max-w-60 flex-col items-start gap-0.5">
							<span class="font-medium">{entry.change.label}</span>
							{#if entry.change.note}<span>{entry.change.note}</span>{/if}
						</Tooltip.Content>
					</Tooltip.Root>
				{:else}
					<span class="block h-7 rounded-[4px] bg-muted"></span>
				{/if}
			{/each}
		</div>
		<p class="sr-only">{water.summary}</p>
		<div class="mt-2 flex justify-between font-mono text-xs text-muted-foreground" aria-hidden="true">
			<span>{monthDay(water.days[0].day)}</span>
			<span>Today</span>
		</div>
	</div>
</SectionCard>
