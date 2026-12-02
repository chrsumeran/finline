<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { scale } from 'svelte/transition';
	import CareKindChip from '#lib/components/CareKindChip.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { KINDS, type Activity } from '#lib/logs.js';

	let { activity }: { activity: Activity } = $props();

	const DOTS = {
		water_change: 'bg-kind-water',
		feeding: 'bg-kind-feeding',
		health: 'bg-kind-health',
		note: 'bg-kind-note'
	} as const;

	// A day's dot grows out of the empty one when something is logged, and shrinks back when it's deleted.
	const dot = () => ({ start: 0.29, duration: prefersReducedMotion.current ? 0 : 200, easing: cubicOut });
</script>

<SectionCard title="Last 14 days" wrap class="@container/activity">
	{#snippet action()}
		<p class="flex flex-wrap gap-x-4 gap-y-1 text-[13px]/[18px] text-muted-foreground">
			{#each activity.rows as row (row.kind)}
				<span>
					<b class="font-medium text-ink-soft tabular-nums">{row.count}</b>
					{row.count === 1 ? KINDS[row.kind].one : KINDS[row.kind].many}
				</span>
			{/each}
		</p>
	{/snippet}

	<div class="px-5 pb-[18px]">
		<!-- A row for each kind, a column for each day. Hovering a dot shows what was logged; screen
		     readers get the summary under it instead. -->
		<div class="activity grid items-center gap-y-1.5" aria-hidden="true">
			{#each activity.rows as row (row.kind)}
				<span class="flex items-center gap-2 text-[13px]/[18px] whitespace-nowrap text-ink-soft">
					<CareKindChip kind={row.kind} class="size-6 rounded-[7px] [&_svg]:size-3.5" />
					<span class="label">{row.label}</span>
				</span>
				{#each row.cells as cell, index (cell.day)}
					<span class={['grid h-6 place-items-center', activity.days[index].today && 'rounded-md bg-muted']}>
						{#if cell.title}
							<span class="grid [grid-area:1/1]" in:scale={dot()} out:scale={dot()}>
								<Tooltip.Root>
									<Tooltip.Trigger>
										{#snippet child({ props })}
											<span {...props} tabindex="-1" class={['dot block rounded-full ring-2 ring-card', DOTS[row.kind]]}></span>
										{/snippet}
									</Tooltip.Trigger>
									<Tooltip.Content class="max-w-60 flex-col items-start gap-0.5">
										<span class="font-medium">{cell.title}</span>
										{#each cell.lines as line, lineIndex (lineIndex)}
											<span>{line}</span>
										{/each}
									</Tooltip.Content>
								</Tooltip.Root>
							</span>
						{:else}
							<span class="block size-1 rounded-full bg-line-strong [grid-area:1/1]"></span>
						{/if}
					</span>
				{/each}
			{/each}
			<span></span>
			{#each activity.days as day (day.day)}
				<span class={['text-center text-[11px]/4', day.today ? 'font-semibold text-foreground' : 'text-muted-foreground']}>
					{day.initial}
				</span>
			{/each}
		</div>
		<p class="sr-only">{activity.summary}</p>
	</div>
</SectionCard>

<style>
	.activity {
		grid-template-columns: 150px repeat(14, minmax(0, 1fr));
	}

	.dot {
		width: 14px;
		height: 14px;
	}

	/* On a phone the kinds are their chips alone, and the dots get smaller to fit fourteen across. */
	@container activity (max-width: 30rem) {
		.activity {
			grid-template-columns: 32px repeat(14, minmax(0, 1fr));
		}

		.label {
			display: none;
		}

		.dot {
			width: 10px;
			height: 10px;
		}
	}
</style>
