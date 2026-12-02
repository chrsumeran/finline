<script lang="ts">
	import { cubicInOut, cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { fade, scale } from 'svelte/transition';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import PairAvatars from '#lib/components/PairAvatars.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import StageMark from '#lib/components/StageMark.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { dayKey, monthDay } from '#lib/format.js';
	import { IN_PROGRESS, nextStage, stageLabel, type PairPhotos } from '#lib/spawns.js';
	import {
		advanced,
		settledBy,
		steppedBack,
		timelineRow,
		timelineWindow,
		type MarkerState,
		type TimelineRow,
		type TimelineSpawn
	} from '#lib/timeline.js';

	let {
		spawns,
		now,
		timeZone,
		empty
	}: {
		spawns: (TimelineSpawn & { name: string; photos: PairPhotos })[];
		/** When the page loaded, which is where the now line is drawn. */
		now: string;
		timeZone: string;
		/** What to say when nothing is in progress. */
		empty: string;
	} = $props();

	const clock = $derived({ today: dayKey(now, timeZone), now, timeZone });
	const weeks = $derived(timelineWindow(clock));

	/**
	 * A step taken with a row's button. The row shows it before the server answers; once it's
	 * saved, the button offers to undo it while the page is open.
	 */
	type Step = {
		from: string;
		to: string;
		day: string;
		at: string;
		/** The reminders the step closes, to open again on undo. */
		reopen: string[];
		phase: 'saving' | 'saved' | 'undoing';
	};
	const steps = new SvelteMap<string, Step>();
	const pending = new SvelteSet<string>();
	let problem = $state<string>();
	let announcement = $state('');

	function shown<T extends TimelineSpawn>(spawn: T): T {
		const step = steps.get(spawn.id);
		if (step?.phase === 'saving' && spawn.status === step.from) {
			return { ...spawn, ...advanced(spawn, step.day, step.at, timeZone) };
		}
		if (step?.phase === 'undoing' && spawn.status === step.to) return { ...spawn, ...steppedBack(spawn, step.reopen) };
		return spawn;
	}

	const rows = $derived(
		spawns.map((spawn) => ({ spawn, row: timelineRow(shown(spawn), weeks, clock), step: steps.get(spawn.id) }))
	);

	/** The row's button: the step its due check is about, or Undo straight after taking it. */
	function control(name: string, row: TimelineRow, step: Step | undefined) {
		if (step && step.phase !== 'undoing') {
			return { action: 'undo', label: 'Undo', context: `: move ${name} back to ${stageLabel(step.from)}` };
		}
		if (row.advance) return { action: 'advance', label: row.advance.label, context: `: ${name}` };
		return undefined;
	}

	const FAILED = 'That didn’t save. Check your connection and try again.';

	// Without JavaScript the button posts to the spawn's page like its own stage buttons do.
	// This shows the step at once, the way it will be saved, and keeps Undo on the same button.
	function submit(id: string): SubmitFunction {
		return ({ formData, cancel }) => {
			const spawn = spawns.find((candidate) => candidate.id === id);
			const step = steps.get(id);
			if (!spawn || pending.has(id)) return cancel();
			problem = undefined;
			const undoing = step?.phase === 'saved';
			if (undoing) {
				formData.set('from', step.to);
				formData.delete('day');
				for (const reminder of step.reopen) formData.append('reopen', reminder);
				steps.set(id, { ...step, phase: 'undoing' });
				announcement = `${spawn.name} is back where it was.`;
			} else {
				const to = nextStage(spawn.status);
				if (!to) return cancel();
				const day = dayKey(new Date(), timeZone);
				formData.set('from', spawn.status);
				formData.set('day', day);
				steps.set(id, {
					from: spawn.status,
					to: to.value,
					day,
					at: new Date().toISOString(),
					reopen: settledBy(spawn),
					phase: 'saving'
				});
				announcement = `${spawn.name} moved to ${to.label}.`;
			}
			pending.add(id);

			return async ({ result }) => {
				try {
					if (result.type === 'success') {
						// The list beside the page and Home need the change too. The row lets go of its
						// own copy once the fresh data has it.
						await refreshAll();
						const saved = steps.get(id);
						if (undoing) steps.delete(id);
						else if (saved) steps.set(id, { ...saved, phase: 'saved' });
						return;
					}
					if (result.type === 'redirect') return await applyAction(result);
					if (undoing) steps.set(id, { ...step, phase: 'saved' });
					else steps.delete(id);
					const data = result.type === 'failure' ? result.data : undefined;
					const message = data?.stageError ?? data?.dayError;
					problem = `${spawn.name}: ${typeof message === 'string' ? message : FAILED}`;
					await refreshAll();
				} finally {
					pending.delete(id);
				}
			};
		};
	}

	const FILLS = ['bg-stage-1', 'bg-stage-2', 'bg-stage-3', 'bg-stage-4', 'bg-stage-5'];
	const DOTS: Record<MarkerState, string> = {
		today: 'bg-warning-mark',
		overdue: 'bg-destructive-mark',
		later: 'border-2 border-ink-soft bg-card',
		done: 'bg-stage-3'
	};
	const LEGEND: { state: MarkerState; label: string }[] = [
		{ state: 'today', label: 'Due today' },
		{ state: 'overdue', label: 'Overdue' },
		{ state: 'later', label: 'Coming up' },
		{ state: 'done', label: 'Done' }
	];

	// A step's new bar grows from where it began, after the old one has stopped at today; its
	// reminder's dot pops in last. Undo runs it backwards. The words cross-fade.
	function grow(_node: Element, { delay = 0 }: { delay?: number } = {}) {
		const still = prefersReducedMotion.current;
		return {
			delay: still ? 0 : delay,
			duration: still ? 0 : 250,
			easing: cubicInOut,
			css: (t: number) => `width: calc(var(--w) * ${t})`
		};
	}
	const dotIn = () =>
		prefersReducedMotion.current
			? { start: 1, duration: 100 }
			: { start: 0.3, duration: 200, delay: 280, easing: cubicOut };
	const dotOut = () => (prefersReducedMotion.current ? { start: 1, duration: 100 } : { start: 0.3, duration: 150 });
	const swapIn = () => ({ duration: prefersReducedMotion.current ? 100 : 150, delay: prefersReducedMotion.current ? 0 : 120 });
	const swapOut = () => ({ duration: prefersReducedMotion.current ? 100 : 150 });
</script>

{#snippet stages(className: string)}
	<span class={className} aria-hidden="true">
		{#each IN_PROGRESS as stage (stage)}
			<span class="inline-flex items-center gap-1.5"><StageMark status={stage} />{stageLabel(stage)}</span>
		{/each}
	</span>
{/snippet}

{#snippet tip(title: string, detail: string)}
	<Tooltip.Content class="max-w-60 flex-col items-start gap-0.5">
		<span class="font-medium">{title}</span>
		<span>{detail}</span>
	</Tooltip.Content>
{/snippet}

<SectionCard title="In progress" class="@container/timeline">
	{#snippet meta()}{spawns.length}{/snippet}
	{#snippet action()}
		{@render stages('hidden items-center gap-3.5 text-xs/4 text-ink-soft @min-[50rem]/timeline:flex')}
	{/snippet}

	{#if problem}
		<Alert.Root variant="destructive" class="mx-5 mb-3 w-auto">
			<WarningCircleIcon aria-hidden="true" />
			<Alert.Title>{problem}</Alert.Title>
		</Alert.Root>
	{/if}

	{#if spawns.length === 0}
		<p class="px-5 pb-5 text-sm text-muted-foreground">{empty}</p>
	{:else}
		<div class="timeline px-5">
			<div class="axis" aria-hidden="true">
				<span></span>
				<div class="plot relative">
					{#each weeks.ticks as tick, index (tick.day)}
						<span
							class={[
								'tick absolute top-[7px] font-mono text-xs/4 whitespace-nowrap text-muted-foreground',
								index === 0 ? '' : index === weeks.ticks.length - 1 ? '-translate-x-full' : '-translate-x-1/2'
							]}
							style:left="{tick.at}%">{tick.label}</span
						>
					{/each}
					<span
						class="absolute top-[5px] h-5 -translate-x-1/2 rounded-full bg-primary px-2 text-[11px]/5 font-semibold text-primary-foreground"
						style:left="{weeks.now}%">Today</span
					>
				</div>
				<span class="text-xs/4 font-medium text-muted-foreground">Next</span>
			</div>

			<ul>
				{#each rows as { spawn, row, step } (spawn.id)}
					{@const button = control(spawn.name, row, step)}
					<li class="row" data-spawn={spawn.id}>
						<a
							href="/spawns/{spawn.id}"
							class="row-left group/name flex min-w-0 items-center gap-3 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
						>
							<!-- Smaller on phones, so the stage and its note keep their room. -->
							<PairAvatars
								photos={spawn.photos}
								size="lg"
								class="*:data-[slot=avatar]:size-7 @min-[35rem]/timeline:*:data-[slot=avatar]:size-9"
							/>
							<span class="flex min-w-0 flex-col gap-[5px]">
								<span
									class="truncate font-medium decoration-line-strong underline-offset-3 group-hover/name:underline"
									>{spawn.name}</span
								>
								<span class="flex min-w-0 items-center gap-2 text-xs/4 text-muted-foreground">
									<span class="inline-grid shrink-0">
										{#key row.status}
											<span class="[grid-area:1/1]" in:fade={swapIn()} out:fade={swapOut()}>
												<Badge variant="secondary"><StageMark status={row.status} />{stageLabel(row.status)}</Badge>
											</span>
										{/key}
									</span>
									<span class="inline-grid min-w-0">
										{#key row.note}
											<span class="truncate [grid-area:1/1]" in:fade={swapIn()} out:fade={swapOut()}>{row.note}</span>
										{/key}
									</span>
								</span>
							</span>
						</a>

						<div class="row-plot relative" aria-hidden="true">
							{#each weeks.ticks as tick (tick.day)}
								<span class="absolute inset-y-0 w-px bg-border" style:left="{tick.at}%"></span>
							{/each}
							{#each row.segments as segment (segment.stage)}
								<span
									class={['segment absolute top-1/2 -mt-1.5 h-3', segment.ended && 'ended']}
									style:left="{segment.left}%"
									style:--w="{segment.width}%"
									in:grow={{ delay: 60 }}
									out:grow
								>
									<Tooltip.Root>
										<Tooltip.Trigger>
											{#snippet child({ props })}
												<span
													{...props}
													tabindex="-1"
													class={[
														'block h-full rounded-[3px]',
														FILLS[segment.step - 1] ?? 'bg-stage-done',
														segment.open && 'rounded-l-none'
													]}
												></span>
											{/snippet}
										</Tooltip.Trigger>
										{@render tip(segment.label, segment.detail)}
									</Tooltip.Root>
								</span>
							{/each}
							{#each row.markers as marker (marker.key)}
								<span
									class="absolute top-1/2 z-2 -mt-1.5 -ml-1.5 size-3"
									style:left="{marker.at}%"
									in:scale={dotIn()}
									out:scale={dotOut()}
								>
									<Tooltip.Root>
										<Tooltip.Trigger>
											{#snippet child({ props })}
												<span
													{...props}
													tabindex="-1"
													class={[
														'block size-full rounded-full ring-2 ring-card transition-colors duration-150 ease-linear',
														DOTS[marker.state]
													]}
												></span>
											{/snippet}
										</Tooltip.Trigger>
										{@render tip(marker.title, marker.detail)}
									</Tooltip.Root>
								</span>
							{/each}
							<span class="absolute inset-y-0 -ml-px w-0.5 bg-primary/90" style:left="{weeks.now}%"></span>
						</div>

						<div class="row-next">
							<!-- Said in the row's summary below, so screen readers skip it. -->
							<span class="next-title inline-grid min-w-0 text-[13px]/[18px] text-ink-soft" aria-hidden="true">
								{#key row.next?.title}
									<span class="truncate [grid-area:1/1]" in:fade={swapIn()} out:fade={swapOut()}
										>{row.next?.title ?? 'Nothing due'}</span
									>
								{/key}
							</span>
							<span class="next-when flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs/4 text-muted-foreground">
								{#if row.next || row.idle}
									<span class="inline-grid min-w-0" aria-hidden="true">
										{#key `${row.next?.state} ${row.next?.when} ${row.idle} ${Boolean(button)}`}
											<span class="flex min-w-0 [grid-area:1/1]" in:fade={swapIn()} out:fade={swapOut()}>
												{#if row.next?.state === 'overdue'}
													<!-- Beside a button there's only room for the word; the dot's tooltip has the day. -->
													<Badge variant="destructive" class="h-5">{button ? 'Overdue' : row.next.when}</Badge>
												{:else if row.next?.state === 'today'}
													<Badge variant="warning" class="h-5">Today</Badge>
												{:else if row.next}
													<span class="font-mono whitespace-nowrap">{row.next.when}</span>
												{:else}
													<span class="truncate">{row.idle}</span>
												{/if}
											</span>
										{/key}
									</span>
								{/if}
								{#if button}
									<form method="POST" action="/spawns/{spawn.id}?/{button.action}" use:enhance={submit(spawn.id)}>
										<input type="hidden" name="from" value={row.status} />
										<input type="hidden" name="day" value={clock.today} />
										<Button type="submit" size="xs" variant="outline">
											{button.label}<span class="sr-only">{button.context}</span>
										</Button>
									</form>
								{/if}
							</span>
						</div>
						<p class="sr-only">{row.summary}</p>
					</li>
				{/each}
			</ul>
		</div>

		<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-3 py-2.5" aria-hidden="true">
			{@render stages('flex w-full flex-wrap gap-x-3.5 gap-y-1.5 text-xs/4 text-ink-soft @min-[50rem]/timeline:hidden')}
			<span class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs/4 text-ink-soft">
				{#each LEGEND as item (item.state)}
					<span class="inline-flex items-center gap-1.5">
						<span class={['size-3 shrink-0 rounded-full', DOTS[item.state]]}></span>{item.label}
					</span>
				{/each}
			</span>
			<span class="font-mono text-xs/4 text-muted-foreground">{monthDay(weeks.first)} – {monthDay(weeks.last)}</span>
		</div>
	{/if}

	<p class="sr-only" role="status">{announcement}</p>
</SectionCard>

<style>
	/* Phones: the pair, then the weeks, then what's next, each across the card. */
	.axis,
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		column-gap: 16px;
	}
	.axis {
		height: 30px;
	}
	.axis > :not(.plot) {
		display: none;
	}
	.axis > .plot {
		align-self: stretch;
		container-type: inline-size;
	}
	/* In a narrow plot, only the first and last week keep their dates beside Today. */
	@container (max-width: 340px) {
		.tick:not(:first-child):not(:nth-last-child(2)) {
			display: none;
		}
	}
	.row {
		grid-template-areas: 'left' 'plot' 'next';
		row-gap: 10px;
		padding-block: 14px;
		border-top: 1px solid var(--border);
	}
	.row-left {
		grid-area: left;
	}
	.row-plot {
		grid-area: plot;
		height: 24px;
	}
	/* The title keeps its words: when the badge and button don't fit beside it, they take the
	   next line. */
	.row-next {
		grid-area: next;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 8px;
		min-width: 0;
	}
	.next-title {
		flex: 1 1 auto;
	}
	.next-when {
		margin-inline-start: auto;
	}

	/* From 560px what's next moves up beside the pair. */
	@container timeline (min-width: 35rem) {
		.row {
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-areas: 'left next' 'plot plot';
		}
		.row-next {
			flex-direction: column;
			flex-wrap: nowrap;
			align-items: flex-end;
			gap: 4px;
		}
		.next-title {
			flex: none;
			max-width: 100%;
		}
		.next-when {
			justify-content: flex-end;
		}
	}

	/* From 800px, three columns: the pair, the weeks and what's next, shared by every row so the
	   week lines run straight down. What's next is as wide as its widest badge and button. */
	@container timeline (min-width: 50rem) {
		.timeline {
			display: grid;
			grid-template-columns: 260px minmax(0, 1fr) minmax(200px, max-content);
			column-gap: 16px;
		}
		.timeline > ul,
		.axis,
		.row {
			display: grid;
			grid-column: 1 / -1;
			grid-template-columns: subgrid;
			align-items: center;
		}
		.axis > :not(.plot) {
			display: block;
		}
		.row {
			grid-template-areas: none;
			grid-template-rows: minmax(64px, auto);
			row-gap: 0;
			padding-block: 0;
		}
		.row-left {
			grid-area: 1 / 1;
		}
		.row-plot {
			grid-area: 1 / 2;
			align-self: stretch;
			height: auto;
		}
		.row-next {
			grid-area: 1 / 3;
			align-items: flex-start;
		}
		.row-left,
		.row-next {
			padding-block: 6px;
		}
		.next-when {
			flex-wrap: nowrap;
			justify-content: flex-start;
			margin-inline-start: 0;
		}
	}

	.segment {
		width: var(--w);
		transition: width 250ms var(--ease-move);
	}
	.segment.ended {
		width: calc(var(--w) - 2px);
	}

	@media (prefers-reduced-motion: reduce) {
		.segment {
			transition: none;
		}
	}
</style>
