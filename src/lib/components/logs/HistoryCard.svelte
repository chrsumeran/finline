<script lang="ts">
	import { tick } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, slide } from 'svelte/transition';
	import { enhance } from '$app/forms';
	import { goto, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import ClipboardTextIcon from 'phosphor-svelte/lib/ClipboardTextIcon';
	import DotsThreeIcon from 'phosphor-svelte/lib/DotsThreeIcon';
	import FishSimpleIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import CareKindChip from '#lib/components/CareKindChip.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import { CARE_KINDS, careKindLabel, type CareKind } from '#lib/care.js';
	import { dayKey, formatTime } from '#lib/format.js';
	import { entryCount, HISTORY_PAGE, historyDays, KINDS } from '#lib/logs.js';

	type Log = {
		id: string;
		kind: string;
		note: string | null;
		logged_at: string;
		fish: { id: string; name: string; photoUrl?: string } | null;
	};

	let {
		logs,
		more,
		size,
		timeZone,
		fresh
	}: {
		/** The newest entries, newest first, in whole days. */
		logs: Log[];
		/** Whether there are earlier entries than these. */
		more: boolean;
		/** How many entries were asked for. */
		size: number;
		timeZone: string;
		/** The entry just added, to bring in and light up. */
		fresh?: string;
	} = $props();

	type Filter = 'all' | CareKind;
	const FILTERS: { value: Filter; label: string; long: string }[] = [
		{ value: 'all', label: 'All', long: 'All entries' },
		...CARE_KINDS.map(({ value }) => ({
			value,
			label: KINDS[value].filter,
			long: `${KINDS[value].many.charAt(0).toUpperCase()}${KINDS[value].many.slice(1)}`
		}))
	];
	let filter = $state<Filter>('all');
	const shows = (log: Log) => filter === 'all' || log.kind === filter;

	const today = $derived(dayKey(new Date(), timeZone));
	const days = $derived(historyDays(logs, today, timeZone));
	const shown = $derived(logs.filter(shows));

	let status = $state('');

	// An entry or a day opens out when it's added and closes up when it's deleted. Entries that
	// arrive with Show earlier just appear.
	function grow(node: Element, { animate = true }: { animate?: boolean } = {}) {
		if (!animate) return { duration: 0 };
		if (prefersReducedMotion.current) return fade(node, { duration: 100 });
		const opening = slide(node, { duration: 200, easing: cubicInOut });
		return { ...opening, css: (t: number, u: number) => `${opening.css?.(t, u)}; opacity: ${t};` };
	}

	let deleteForm = $state<HTMLFormElement>();
	let deleteId = $state('');
	let deleteFailed = $state(false);
	/** Where focus goes once an entry is gone: the next one's options, else the one before. */
	let focusAfter: string | undefined;

	async function remove(id: string) {
		const index = shown.findIndex((log) => log.id === id);
		focusAfter = (shown[index + 1] ?? shown[index - 1])?.id;
		deleteId = id;
		await tick();
		deleteForm?.requestSubmit();
	}

	const earlier = $derived.by(() => {
		const params = new URLSearchParams(page.url.search);
		params.set('show', String(size + HISTORY_PAGE));
		return `?${params}`;
	});
	let loadingEarlier = $state(false);
	let end = $state<HTMLElement>();

	async function showEarlier(event: MouseEvent) {
		event.preventDefault();
		if (loadingEarlier) return;
		loadingEarlier = true;
		status = '';
		const before = logs.length;
		// Stay where you are: the entries arrive under the ones you've read.
		await goto(earlier, { replace: true, reset: false });
		loadingEarlier = false;
		const added = logs.length - before;
		status =
			added > 0
				? `${added} more ${added === 1 ? 'entry' : 'entries'}, back to ${days.at(-1)?.title}.`
				: 'No earlier entries.';
		// The button goes once there's nothing left to show, so focus moves to the line that says so.
		if (!more) {
			await tick();
			end?.focus();
		}
	}
</script>

<SectionCard title="History" wrap class="@container/history">
	{#snippet action()}
		{#if logs.length > 0}
			<!-- Five labels don't fit across a small phone, so there the filter is a menu. -->
			<Segmented bind:value={filter} label="Show" options={FILTERS} class="@max-[21rem]/history:hidden" />
			<NativeSelect.Root
				bind:value={filter}
				aria-label="Show"
				size="sm"
				class="hidden @max-[21rem]/history:block"
			>
				{#each FILTERS as option (option.value)}
					<NativeSelect.Option value={option.value}>{option.long}</NativeSelect.Option>
				{/each}
			</NativeSelect.Root>
		{/if}
	{/snippet}

	{#if deleteFailed}
		<div class="px-5 pb-4">
			<Alert.Root variant="destructive">
				<WarningCircleIcon aria-hidden="true" />
				<Alert.Title>That entry wasn’t deleted. Try again.</Alert.Title>
			</Alert.Root>
		</div>
	{/if}

	{#if logs.length === 0}
		<Empty.Root class="border-t">
			<Empty.Header>
				<Empty.Media variant="icon"><ClipboardTextIcon aria-hidden="true" /></Empty.Media>
				<Empty.Title>Nothing logged yet</Empty.Title>
				<Empty.Description>Water changes, feedings and health checks show up here, newest first.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		{#each days as group (group.day)}
			{@const count = group.logs.filter(shows).length}
			<div
				class="collapse-row"
				data-hidden={count === 0 || undefined}
				in:grow={{ animate: group.logs.some((log) => log.id === fresh) }}
				out:grow
			>
				<div class="min-h-0 overflow-hidden">
					<h3 class="flex items-baseline gap-2 border-t bg-page px-5 py-2.5 text-[13px]/[18px]">
						<span class="font-semibold">{group.title}</span>
						{#if group.date}<span class="font-mono text-xs text-muted-foreground">{group.date}</span>{/if}
						<span class="ms-auto text-xs text-muted-foreground">{entryCount(count)}</span>
					</h3>
					<ul class="entries">
						{#each group.logs as log (log.id)}
							<li
								class={['collapse-row', log.id === fresh && 'fresh']}
								data-entry={log.id}
								data-hidden={!shows(log) || undefined}
								in:grow={{ animate: log.id === fresh }}
								out:grow
							>
								<div class="min-h-0 overflow-hidden">
									<div class="entry group/entry">
										<time class="time font-mono" datetime={log.logged_at}>{formatTime(log.logged_at, timeZone)}</time>
										<CareKindChip kind={log.kind} class="relative z-1 ring-4 ring-card" />
										<div class="min-w-0">
											<div class="flex flex-wrap items-center gap-1.5 pt-1 leading-5 font-medium">
												<span>{careKindLabel(log.kind)}</span>
												{#if log.fish}
													<span class="font-normal text-muted-foreground" aria-hidden="true">·</span>
													<a
														href="/fish/{log.fish.id}"
														class="inline-flex items-center gap-1.5 font-normal text-muted-foreground underline decoration-line-strong underline-offset-3 transition-colors duration-100 hover:text-foreground hover:decoration-current"
													>
														<Avatar.Root class="size-[18px]">
															{#if log.fish.photoUrl}
																<Avatar.Image src={log.fish.photoUrl} alt="" class="object-[40%_50%]" />
															{/if}
															<Avatar.Fallback><FishSimpleIcon class="size-2.5" /></Avatar.Fallback>
														</Avatar.Root>
														{log.fish.name}
													</a>
												{/if}
												<time class="time-inline font-mono" datetime={log.logged_at}>
													{formatTime(log.logged_at, timeZone)}
												</time>
											</div>
											{#if log.note}
												<p class="mt-0.5 text-[13px]/[19px] whitespace-pre-line text-ink-soft">{log.note}</p>
											{/if}
										</div>
										<DropdownMenu.Root>
											<DropdownMenu.Trigger>
												{#snippet child({ props })}
													<Button
														{...props}
														variant="ghost"
														size="icon-xs"
														data-options
														class="opacity-75 group-hover/entry:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:size-9"
														aria-label="Options for {careKindLabel(log.kind)} at {formatTime(log.logged_at, timeZone)}"
													>
														<DotsThreeIcon weight="bold" aria-hidden="true" />
													</Button>
												{/snippet}
											</DropdownMenu.Trigger>
											<DropdownMenu.Content align="end">
												<DropdownMenu.Item variant="destructive" onSelect={() => remove(log.id)}>
													<TrashIcon aria-hidden="true" /> Delete
												</DropdownMenu.Item>
											</DropdownMenu.Content>
										</DropdownMenu.Root>
									</div>
								</div>
							</li>
						{/each}
					</ul>
				</div>
			</div>
		{/each}

		{#if shown.length === 0 && filter !== 'all'}
			<p class="border-t px-5 py-6 text-center text-sm text-muted-foreground">
				{#if more}
					No {KINDS[filter].many} in these entries. Show earlier to look further back.
				{:else}
					No {KINDS[filter].many} logged yet.
				{/if}
			</p>
		{/if}

		{#if more}
			<div class="flex justify-center border-t p-3">
				<Button variant="outline" size="sm" href={earlier} onclick={showEarlier}>
					{#if loadingEarlier}<FishLoader size={14} mono /> Loading…{:else}Show earlier{/if}
				</Button>
			</div>
		{:else if size > HISTORY_PAGE}
			<p class="border-t p-3 text-center text-[13px]/[18px] text-muted-foreground outline-none" tabindex="-1" bind:this={end}>
				That’s everything you’ve logged.
			</p>
		{/if}
	{/if}
	<p class="sr-only" role="status">{status}</p>
</SectionCard>

<form
	method="POST"
	action="?/delete"
	bind:this={deleteForm}
	hidden
	use:enhance={() => {
		deleteFailed = false;
		status = '';
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				deleteFailed = true;
				return;
			}
			if (result.type !== 'success') return update();
			await refreshAll();
			status = 'Entry deleted.';
			await tick();
			if (focusAfter) document.querySelector<HTMLElement>(`[data-entry="${focusAfter}"] [data-options]`)?.focus();
		};
	}}
>
	<input type="hidden" name="id" value={deleteId} />
</form>

<style>
	/* Rows that close up when the filter leaves nothing of theirs to show. */
	.collapse-row {
		display: grid;
		grid-template-rows: 1fr;
		opacity: 1;
		transition:
			grid-template-rows 200ms var(--ease-move),
			opacity 150ms linear,
			visibility 0s;
	}

	.collapse-row[data-hidden] {
		grid-template-rows: 0fr;
		opacity: 0;
		visibility: hidden;
		transition:
			grid-template-rows 200ms var(--ease-move),
			opacity 150ms linear,
			visibility 0s 200ms;
	}

	/* The line the kind chips sit on, through each day. */
	.entries {
		position: relative;
		padding-block: 6px;
	}

	.entries::before {
		content: '';
		position: absolute;
		top: 14px;
		bottom: 14px;
		left: 124px;
		width: 1px;
		background: var(--border);
	}

	.entry {
		display: grid;
		grid-template-columns: 78px 28px minmax(0, 1fr) auto;
		gap: 12px;
		align-items: start;
		padding: 10px 12px 10px 20px;
	}

	.time {
		padding-top: 6px;
		text-align: right;
		font-size: 12px;
		line-height: 16px;
		color: var(--muted-foreground);
	}

	.time-inline {
		display: none;
	}

	.fresh .entry {
		animation: light-up 1800ms linear both;
	}

	@keyframes light-up {
		0%,
		35% {
			background: var(--accent-soft);
		}
		100% {
			background: transparent;
		}
	}

	/* On a phone the time moves to the end of the entry's first line. */
	@container history (max-width: 30rem) {
		.entries::before {
			left: 30px;
		}

		.entry {
			grid-template-columns: 28px minmax(0, 1fr) auto;
			padding: 10px 8px 10px 16px;
		}

		.time {
			display: none;
		}

		.time-inline {
			display: inline;
			margin-inline-start: auto;
			font-size: 12px;
			font-weight: 400;
			color: var(--muted-foreground);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.collapse-row {
			transition: opacity 100ms linear;
		}

		.collapse-row[data-hidden] {
			transition:
				opacity 100ms linear,
				visibility 0s 100ms;
		}
	}
</style>
