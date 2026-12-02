<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { SvelteSet } from 'svelte/reactivity';
	import { fly } from 'svelte/transition';
	import ArrowCounterClockwiseIcon from 'phosphor-svelte/lib/ArrowCounterClockwiseIcon';
	import CheckCircleIcon from 'phosphor-svelte/lib/CheckCircleIcon';
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import PairAvatars from '#lib/components/PairAvatars.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { HomeReminder } from '#lib/home.js';

	let {
		reminders,
		done,
		evening
	}: {
		/** Every open reminder, soonest first. */
		reminders: HomeReminder[];
		/** Reminders ticked off on this page, shared with the spawns card so it moves on at once. */
		done: SvelteSet<string>;
		/** Says "for tonight" rather than "for today". */
		evening: boolean;
	} = $props();

	/** A ticked row closes once its check and strike have played: 700 ms, then 250 ms to close. */
	const CLOSED_AFTER = 950;
	/** How long Undo is offered after ticking one off. */
	const UNDO_FOR = 5000;
	/** Coming up shows the next few. */
	const UPCOMING = 3;

	const due = $derived(reminders.filter((reminder) => reminder.due));
	const upcoming = $derived(reminders.filter((reminder) => !reminder.due).slice(0, UPCOMING));
	const left = $derived(due.filter((reminder) => !done.has(reminder.id)).length);
	const next = $derived(reminders.find((reminder) => !reminder.due && !done.has(reminder.id)));
	// The all-done note only rises in when the last one was ticked off here, not on page load.
	const tickedHere = $derived(due.some((reminder) => done.has(reminder.id)));

	// Rows that have finished closing, taken out of the way of the keyboard and screen readers.
	const closed = new SvelteSet<string>();
	const closing = new Map<string, ReturnType<typeof setTimeout>>();

	let undo = $state<{ id: string; title: string; key: number }>();
	let undoTimer: ReturnType<typeof setTimeout> | undefined;
	// The count rolls down as reminders are ticked off, and back up on Undo.
	let rising = $state(false);
	let problem = $state<string>();
	let announcement = $state('');
	let list = $state<HTMLElement>();

	onDestroy(() => {
		clearTimeout(undoTimer);
		for (const timer of closing.values()) clearTimeout(timer);
	});

	function markDone(reminder: HomeReminder) {
		rising = false;
		problem = undefined;
		done.add(reminder.id);
		announcement = `Done: ${reminder.title}`;
		undo = { id: reminder.id, title: reminder.title, key: (undo?.key ?? 0) + 1 };
		clearTimeout(undoTimer);
		undoTimer = setTimeout(endUndo, UNDO_FOR);
		clearTimeout(closing.get(reminder.id));
		closing.set(
			reminder.id,
			setTimeout(() => close(reminder.id), CLOSED_AFTER)
		);
	}

	function markOpen(reminder: HomeReminder) {
		rising = true;
		done.delete(reminder.id);
		closed.delete(reminder.id);
		clearTimeout(closing.get(reminder.id));
		announcement = `Back on the list: ${reminder.title}`;
		if (undo?.id === reminder.id) {
			clearTimeout(undoTimer);
			undo = undefined;
		}
	}

	/** The checks still on the list, in order. */
	function openChecks(): HTMLButtonElement[] {
		return [...(list?.querySelectorAll<HTMLButtonElement>('li:not([inert]) button[data-check]') ?? [])];
	}

	/** A ticked row has closed. If the keyboard was in it, move on to the next check rather than lose focus with it. */
	function close(id: string) {
		const row = list?.querySelector(`[data-reminder="${id}"]`);
		if (row?.contains(document.activeElement)) {
			const checks = openChecks().filter((check) => !row.contains(check));
			const after = checks.find((check) => row.compareDocumentPosition(check) & Node.DOCUMENT_POSITION_FOLLOWING);
			(after ?? checks.at(-1) ?? list?.querySelector<HTMLElement>('[data-undo]'))?.focus();
		}
		closed.add(id);
	}

	async function endUndo() {
		const hadFocus = list?.querySelector('[data-undo]')?.contains(document.activeElement);
		undo = undefined;
		if (!hadFocus) return;
		await tick();
		(openChecks()[0] ?? list?.querySelector<HTMLElement>('[data-all-done]'))?.focus();
	}

	// Ticking off works without JavaScript too, as a plain form post; this makes it instant and
	// adds Undo. The same form reopens a reminder when its check is pressed again.
	const submit: SubmitFunction = ({ formData, action, submitter }) => {
		const reminder = reminders.find((candidate) => candidate.id === formData.get('id'));
		const reopening = action.search === '?/reopenReminder';
		if (reminder) {
			if (reopening) markOpen(reminder);
			else markDone(reminder);
		}
		// Undo's button goes with its bar, so the keyboard goes back to the reminder's check.
		if (reminder && submitter?.hasAttribute('data-undo')) {
			tick().then(() => list?.querySelector<HTMLElement>(`[data-reminder="${reminder.id}"] [data-check]`)?.focus());
		}
		return async ({ result }) => {
			if (result.type === 'success') return;
			if (result.type === 'redirect') return applyAction(result);
			// Put the row back the way it was and say why.
			if (reminder && reopening) {
				done.add(reminder.id);
				closed.add(reminder.id);
			} else if (reminder) {
				markOpen(reminder);
			}
			const message = result.type === 'failure' ? result.data?.reminderError : undefined;
			problem = typeof message === 'string' ? message : 'That didn’t save. Check your connection and try again.';
		};
	};

	const roll = (entering: boolean) => ({
		y: (entering ? 18 : -18) * (rising ? -1 : 1),
		opacity: 1,
		duration: prefersReducedMotion.current ? 0 : 200,
		delay: 450,
		easing: cubicInOut
	});

	// "Next up on Sun, Dec 13: check fry for jarring males (Ember × Nova)."
	const nextUp = $derived.by(() => {
		if (!next) return 'Nothing else is scheduled.';
		const when = next.when === 'Tomorrow' ? 'tomorrow' : `on ${next.when}`;
		const title = next.title.charAt(0).toLowerCase() + next.title.slice(1);
		return `Next up ${when}: ${title}${next.spawn ? ` (${next.spawn.name})` : ''}.`;
	});
</script>

<SectionCard title="Today">
	{#snippet meta()}
		<!-- The count rolls like an odometer once the check has drawn. -->
		<span class="inline-grid h-[18px] overflow-hidden align-top" aria-hidden="true">
			{#key left}
				<span class="[grid-area:1/1]" in:fly={roll(true)} out:fly={roll(false)}>{left}</span>
			{/key}
		</span>
		due<span class="sr-only">: {left} {left === 1 ? 'reminder' : 'reminders'}</span>
	{/snippet}

	<div bind:this={list}>
		<p class="sr-only" role="status">{announcement}</p>

		{#if problem}
			<Alert.Root variant="destructive" class="mx-5 mb-3 w-auto">
				<WarningCircleIcon aria-hidden="true" />
				<Alert.Title>{problem}</Alert.Title>
			</Alert.Root>
		{/if}

		{#if due.length > 0}
			<ul class="px-2 pb-1">
				{#each due as reminder (reminder.id)}
					{@render row(reminder, true)}
				{/each}
			</ul>
		{/if}

		{#if left === 0}
			<div
				data-all-done
				tabindex="-1"
				class={['mx-5 mt-1 mb-4 flex items-center gap-3 rounded-[10px] bg-accent-soft px-4 py-3.5 outline-none', tickedHere && 'rise-in']}
				style:animation-delay={tickedHere ? `${CLOSED_AFTER}ms` : undefined}
			>
				<span class="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
					<CheckIcon class="size-3.5" weight="bold" aria-hidden="true" />
				</span>
				<div class="min-w-0">
					{#if reminders.length === 0}
						<p class="font-semibold">Nothing due</p>
						<p class="text-[13px]/[18px] text-ink-soft">Spawns add reminders here as they reach each stage.</p>
					{:else}
						<p class="font-semibold">All caught up for {evening ? 'tonight' : 'today'}</p>
						<p class="text-[13px]/[18px] text-ink-soft">{nextUp}</p>
					{/if}
				</div>
			</div>
		{/if}

		{#if upcoming.some((reminder) => !closed.has(reminder.id))}
			<section class="border-t px-2 pt-3.5 pb-1">
				<h3 class="px-3 text-xs font-medium text-muted-foreground">Coming up</h3>
				<ul>
					{#each upcoming as reminder (reminder.id)}
						{@render row(reminder, false)}
					{/each}
				</ul>
			</section>
		{/if}

		{#if undo}
			<div
				class="rise-in relative mx-3 mb-3 flex items-center gap-3 overflow-hidden rounded-[10px] bg-foreground py-2 ps-3.5 pe-2 text-background"
			>
				<p class="flex min-w-0 flex-1 items-center gap-2 text-[13px]/[18px] whitespace-nowrap">
					<CheckCircleIcon class="size-4 shrink-0" aria-hidden="true" />
					<span>Done:</span>
					<b class="truncate font-medium">{undo.title}</b>
				</p>
				<form method="POST" action="?/reopenReminder" use:enhance={submit}>
					<input type="hidden" name="id" value={undo.id} />
					<Button
						type="submit"
						size="xs"
						variant="outline"
						data-undo
						class="border-background/30 bg-transparent text-background shadow-none hover:bg-background/15 hover:text-background"
					>
						<ArrowCounterClockwiseIcon aria-hidden="true" /> Undo<span class="sr-only">: {undo.title}</span>
					</Button>
				</form>
				<!-- Drains over the five seconds Undo is offered; a new tick starts it again. -->
				{#key undo.key}
					<span class="drain absolute inset-x-0 bottom-0 h-0.5 origin-left" aria-hidden="true"></span>
				{/key}
			</div>
		{/if}
	</div>
</SectionCard>

{#snippet row(reminder: HomeReminder, divided: boolean)}
	{@const isDone = done.has(reminder.id)}
	<li data-reminder={reminder.id} class={['reminder group/reminder grid', isDone && 'done']} inert={closed.has(reminder.id)}>
		<div class="min-h-0 overflow-hidden">
			<div
				class={[
					'grid grid-cols-[20px_minmax(0,1fr)] items-start gap-x-3.5 gap-y-2 px-3 py-3.5 sm:grid-cols-[20px_minmax(0,1fr)_auto]',
					divided && 'border-t group-first/reminder:border-t-0'
				]}
			>
				<form method="POST" action="?/completeReminder" use:enhance={submit} class="contents">
					<input type="hidden" name="id" value={reminder.id} />
					<button
						type="submit"
						data-check
						class="check"
						formaction={isDone ? '?/reopenReminder' : undefined}
						aria-pressed={isDone}
						aria-label="Mark done: {reminder.title}"
					>
						<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.75 10.25l2.75 2.75 5.75-6" /></svg>
					</button>
				</form>
				<div class="min-w-0">
					<p class="leading-5 font-medium"><span class="strike">{reminder.title}</span></p>
					{#if reminder.spawn}
						<p class="mt-[5px] flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px]/[18px] text-muted-foreground">
							<PairAvatars photos={reminder.spawn.photos} size="sm" class="me-0.5" />
							<a
								href="/spawns/{reminder.spawn.id}"
								class="text-ink-soft underline decoration-line-strong underline-offset-3 hover:text-foreground hover:decoration-current"
							>
								{reminder.spawn.name}
							</a>
							<!-- Phones give it a line of its own, so a dot never starts a line; from 640px it
							     follows the pair in the same sentence. -->
							{#if reminder.spawn.progress}
								<span class="flex w-full min-w-0 items-center gap-1.5 sm:w-auto">
									<span class="hidden sm:inline" aria-hidden="true">·</span>
									<span class="truncate sm:first-letter:lowercase">{reminder.spawn.progress}</span>
								</span>
							{/if}
						</p>
					{/if}
				</div>
				<div class="col-start-2 flex flex-wrap items-center gap-x-2 gap-y-1 sm:col-start-auto sm:flex-col sm:items-end sm:pt-px">
					{#if reminder.overdue}
						<Badge variant="destructive"><WarningCircleIcon aria-hidden="true" /> Overdue</Badge>
					{:else if reminder.due}
						<Badge variant="warning">Today</Badge>
					{/if}
					<span class="font-mono text-xs text-muted-foreground">{reminder.when}</span>
					{#if reminder.detail}
						<span class="text-xs text-muted-foreground">{reminder.detail}</span>
					{/if}
				</div>
			</div>
		</div>
	</li>
{/snippet}

<style>
	/* Ticking one off: the circle fills and its check draws, the title is struck through and
	   greys, then the row closes. Undo plays it back without the waits. */
	.reminder {
		grid-template-rows: 1fr;
		transition:
			grid-template-rows 200ms var(--ease-move),
			opacity 150ms linear;
	}
	.reminder.done {
		grid-template-rows: 0fr;
		opacity: 0;
		transition:
			grid-template-rows 250ms var(--ease-move) 700ms,
			opacity 200ms linear 520ms;
	}

	.check {
		position: relative;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		margin-top: 1px;
		border: 1.5px solid var(--input);
		border-radius: 999px;
		cursor: pointer;
		transition:
			background-color 150ms linear,
			border-color 150ms linear;
	}
	/* A 44 px target around the 20 px circle. */
	.check::before {
		content: '';
		position: absolute;
		inset: -12px;
		border-radius: 999px;
	}
	.check:hover {
		border-color: var(--primary);
		background: var(--accent-soft);
	}
	.check svg {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: var(--primary-foreground);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 13;
		stroke-dashoffset: 13;
		transition: stroke-dashoffset 150ms var(--ease-enter);
	}
	.done .check {
		border-color: var(--primary);
		background: var(--primary);
	}
	.done .check svg {
		stroke-dashoffset: 0;
		transition: stroke-dashoffset 200ms var(--ease-enter) 60ms;
	}

	.strike {
		background: linear-gradient(currentColor, currentColor) no-repeat 0 58% / 0% 1.5px;
		transition:
			background-size 200ms var(--ease-enter),
			color 150ms linear;
	}
	.done .strike {
		background-size: 100% 1.5px;
		color: var(--muted-foreground);
		transition:
			background-size 250ms var(--ease-enter) 160ms,
			color 200ms linear 160ms;
	}

	.drain {
		background: var(--accent-on-ink);
		animation: drain 5s linear both;
	}
	@keyframes drain {
		to {
			transform: scaleX(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		/* The check and strike appear at once; the row fades and then closes without moving. */
		.reminder.done {
			transition:
				grid-template-rows 0ms linear 800ms,
				opacity 100ms linear 600ms;
		}
		.done .strike,
		.done .check svg {
			transition-duration: 0ms;
		}
	}
</style>
