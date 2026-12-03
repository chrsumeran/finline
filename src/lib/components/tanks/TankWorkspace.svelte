<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { invalidate } from '$app/navigation';
	import ArrowUUpLeftIcon from 'phosphor-svelte/lib/ArrowUUpLeftIcon';
	import ArrowUUpRightIcon from 'phosphor-svelte/lib/ArrowUUpRightIcon';
	import CaretLeftIcon from 'phosphor-svelte/lib/CaretLeftIcon';
	import CloudCheckIcon from 'phosphor-svelte/lib/CloudCheckIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import ItemLibrary from './ItemLibrary.svelte';
	import PieceList from './PieceList.svelte';
	import PieceToolbar from './PieceToolbar.svelte';
	import { drawPictures } from './pictures.svelte.js';
	import TankChecks from './TankChecks.svelte';
	import TankSettings from './TankSettings.svelte';
	import TankViewport from './TankViewport.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Kbd from '#lib/components/ui/kbd/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { bettaLook, type BettaTraits } from '#lib/fish3d/look.js';
	import { spec, type ItemKind } from '#lib/tanks/catalog.js';
	import { bettaChecks } from '#lib/tanks/checks.js';
	import { readTankName } from '#lib/tanks/form.js';
	import {
		clamp,
		compactLayout,
		formatInches,
		MAX_ITEMS,
		SIZE_RANGE,
		sizeLabel,
		type SculptMode,
		type TankLayout
	} from '#lib/tanks/layout.js';
	import { duplicateItem, heaterSize, lockItem, moveItem, removeItem, reshapeItem, resizeItem } from '#lib/tanks/placement.js';
	import type { TankEditor, ViewName } from '#lib/tanks3d/editor.js';

	type Fish = BettaTraits & { id: string; name: string };

	let {
		tank,
		fish,
		deleteError
	}: {
		tank: { id: string; name: string; fish_id: string | null; layout: TankLayout };
		/** The fish that could live in it. */
		fish: Fish[];
		deleteError?: string;
	} = $props();

	// The page keys this by the tank, so what it was opened with is where it starts.
	const start = untrack(() => tank);
	const id = start.id;

	// ---------- Layout and undo ----------
	const MAX_STEPS = 100;
	let history = $state.raw<TankLayout[]>([start.layout]);
	let step = $state(0);
	const layout = $derived(history[step]);
	let lastKey: string | undefined;
	let lastAt = 0;

	/**
	 * Makes `next` the layout, as a step to undo. Changes with the same `key` in quick succession,
	 * such as dragging the size slider or holding an arrow key, make one step together. The pieces
	 * in `fit` are then moved as little as it takes to stay inside the glass and clear of the
	 * others, as part of the same step.
	 */
	function commit(next: TankLayout, key?: string, fit?: string[] | 'all') {
		if (next === layout) return;
		const now = performance.now();
		const merge = key !== undefined && key === lastKey && now - lastAt < 1200;
		lastKey = key;
		lastAt = now;
		const kept = merge ? history.slice(0, step) : history.slice(0, step + 1);
		const list = [...kept, next].slice(-MAX_STEPS);
		history = list;
		step = list.length - 1;
		editor?.setLayout(next, { fit });
	}

	function undo() {
		if (step === 0) return;
		step -= 1;
		lastKey = undefined;
		editor?.setLayout(history[step]);
	}

	function redo() {
		if (step >= history.length - 1) return;
		step += 1;
		lastKey = undefined;
		editor?.setLayout(history[step]);
	}

	// ---------- The 3D view ----------
	let editor = $state.raw<TankEditor>();
	let selected = $state<string | null>(null);
	let anchor = $state<{ x: number; y: number } | null>(null);
	let view = $state<ViewName>('free');
	let sculpting = $state(false);
	let sculptMode = $state<SculptMode>('raise');
	let brush = $state(5);

	const events = {
		change(next: TankLayout, { quiet }: { quiet: boolean }) {
			// Pieces settling onto wood finish the step that put them there.
			if (quiet) history = history.with(step, next);
			else commit(next);
		},
		select(next: string | null) {
			selected = next;
		},
		anchor(point: { x: number; y: number } | null) {
			anchor = point;
		},
		view(name: ViewName) {
			view = name;
		}
	};

	$effect(() => editor?.setSelected(selected));
	$effect(() => {
		editor?.setTool(sculpting ? { kind: 'sculpt', mode: sculptMode, radius: brush } : { kind: 'select' });
	});
	$effect(() => {
		if (sculpting) untrack(() => (selected = null));
	});

	// The pictures of the pieces, for the library and the list.
	$effect(() => {
		if (!editor) return;
		let stopped = false;
		drawPictures(editor, () => stopped);
		return () => {
			stopped = true;
		};
	});

	// ---------- The resident ----------
	let fishId = $state(start.fish_id ?? '');
	const resident = $derived(fish.find((one) => one.id === fishId));
	const look = $derived(resident ? bettaLook(resident, resident.id) : null);
	$effect(() => editor?.setResident(look));

	// ---------- The picked piece ----------
	const picked = $derived(selected ? layout.items.find((item) => item.id === selected) : undefined);
	const pickedOn = $derived.by(() => {
		const on = picked?.on ? layout.items.find((item) => item.id === picked.on) : undefined;
		return on ? spec(on.kind).name : undefined;
	});
	const support = $derived(picked && spec(picked.kind).support ? spec(picked.kind).name : undefined);
	const STEP = Math.PI / 12;

	function add(kind: ItemKind, point?: { x: number; y: number }) {
		if (!editor || layout.items.length >= MAX_ITEMS) return;
		sculpting = false;
		const item = editor.placeAt(kind, point);
		commit({ ...layout, items: [...layout.items, item] }, undefined, [item.id]);
		selected = item.id;
	}

	// A locked piece can be picked, copied and unlocked, and nothing else.
	const movable = $derived(picked && !picked.locked ? picked : undefined);

	function turn(by: number) {
		if (!movable || spec(movable.kind).surface === 'glass') return;
		commit(moveItem(layout, movable.id, { turn: movable.turn + by }), `turn:${movable.id}`, [movable.id]);
	}

	function resize(size: number) {
		if (!movable) return;
		commit(resizeItem(layout, movable.id, size), `size:${movable.id}`, [movable.id]);
	}

	function reshape() {
		if (movable) commit(reshapeItem(layout, movable.id), undefined, [movable.id]);
	}

	function duplicate() {
		if (!picked || layout.items.length >= MAX_ITEMS) return;
		const copy = duplicateItem(layout, picked.id);
		if (!copy) return;
		commit(copy.layout, undefined, [copy.id]);
		selected = copy.id;
	}

	function remove() {
		if (!movable) return;
		commit(removeItem(layout, movable.id));
		selected = null;
	}

	function nudge(right: number, up: number) {
		if (!movable || !editor) return;
		commit(editor.nudge(movable.id, right, up), `nudge:${movable.id}`);
	}

	function lock(id: string) {
		const item = layout.items.find((one) => one.id === id);
		if (item) commit(lockItem(layout, id, !item.locked));
	}

	const maxSize = $derived(picked?.kind === 'heater' ? heaterSize(layout, picked.x, picked.z) : SIZE_RANGE.max);

	// ---------- The toolbar's place: above the piece, or along the bottom on narrow screens ----------
	let frameWidth = $state(0);
	let frameHeight = $state(0);
	let barWidth = $state(0);
	let barHeight = $state(0);
	const pinned = $derived(frameWidth < 560 || !anchor);
	const barStyle = $derived.by(() => {
		if (pinned || !anchor) return undefined;
		const x = clamp(anchor.x, barWidth / 2 + 12, frameWidth - barWidth / 2 - 12);
		const y = clamp(anchor.y - 14, barHeight + 60, frameHeight - 12);
		return `left: ${x}px; top: ${y}px; transform: translate(-50%, -100%);`;
	});

	// ---------- Saving ----------
	let name = $state(start.name);
	const nameCheck = $derived(readTankName(name));
	const nameError = $derived('error' in nameCheck ? nameCheck.error : undefined);
	let savedName = start.name;
	// The name to save: what's typed, while it's a name.
	let goodName = $state(start.name);
	$effect(() => {
		if ('name' in nameCheck) goodName = nameCheck.name;
	});

	const bodyOf = (layout: TankLayout, name: string, fishId: string) =>
		JSON.stringify({ name, fish_id: fishId || null, layout: compactLayout(layout) });

	type SaveState = 'saved' | 'pending' | 'saving' | 'failed';
	let saveState = $state<SaveState>('saved');
	let saveError = $state('');
	let lastSaved = untrack(() => bodyOf(start.layout, start.name, start.fish_id ?? ''));
	let deleting = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let running = false;
	let again = false;
	// The list shows a picture of each tank: the first save sends one, then one every so often.
	const PICTURE_EVERY = 15_000;
	let pictureAt = 0;
	let pictureDue = true;
	let pictureTimer: ReturnType<typeof setTimeout> | undefined;

	// Any change saves the tank a moment after it stops.
	$effect(() => {
		const body = bodyOf(layout, goodName, fishId);
		untrack(() => {
			if (body === lastSaved) {
				if (saveState === 'pending') saveState = 'saved';
				clearTimeout(timer);
				return;
			}
			if (saveState !== 'saving') saveState = 'pending';
			clearTimeout(timer);
			timer = setTimeout(save, 1200);
		});
	});

	async function save() {
		clearTimeout(timer);
		if (deleting) return;
		if (running) {
			again = true;
			return;
		}
		const body = bodyOf(layout, goodName, fishId);
		const sendPicture = !!editor && pictureDue && Date.now() - pictureAt >= PICTURE_EVERY;
		if (body === lastSaved && !sendPicture) {
			saveState = 'saved';
			return;
		}
		running = true;
		saveState = 'saving';
		const form = new FormData();
		form.set('tank', body);
		if (sendPicture && editor) {
			pictureAt = Date.now();
			const picture = await editor.snapshot();
			if (picture) form.set('preview', new File([picture], 'preview', { type: picture.type }));
		}
		try {
			const response = await fetch(`/api/tanks/${id}`, { method: 'PUT', body: form });
			if (!response.ok) {
				const reply = await response.json().catch(() => null);
				throw new Error(reply?.message ?? 'Could not save the tank.');
			}
			const changed = body !== lastSaved;
			const name = JSON.parse(body).name as string;
			const renamed = name !== savedName;
			lastSaved = body;
			savedName = name;
			saveError = '';
			if (sendPicture) pictureDue = false;
			else if (changed) {
				// The picture lags behind; it catches up as soon as it may.
				pictureDue = true;
				clearTimeout(pictureTimer);
				pictureTimer = setTimeout(save, Math.max(0, pictureAt + PICTURE_EVERY - Date.now()) + 50);
			}
			// The breadcrumb shows the name from the page's data.
			if (renamed) invalidate('app:tank');
		} catch (error) {
			saveError = error instanceof Error && error.message !== 'Failed to fetch' ? error.message : 'Check your connection.';
			running = false;
			saveState = 'failed';
			return;
		}
		running = false;
		if (again || bodyOf(layout, goodName, fishId) !== lastSaved) {
			again = false;
			saveState = 'pending';
			timer = setTimeout(save, 300);
		} else saveState = 'saved';
	}

	/** Sends what isn't saved yet as the page closes or hides: a request that outlives the page. */
	function flush() {
		if (deleting) return;
		const body = bodyOf(layout, goodName, fishId);
		if (body === lastSaved) return;
		clearTimeout(timer);
		lastSaved = body;
		fetch(`/api/tanks/${id}`, {
			method: 'PUT',
			body,
			headers: { 'content-type': 'application/json' },
			keepalive: true
		}).catch(() => {
			// The page is going away; there's no one left to tell.
		});
	}

	onMount(() => {
		const hidden = () => {
			if (document.visibilityState === 'hidden') flush();
		};
		// The browser asks before leaving only when a save has failed; otherwise flush() sends it.
		const unload = (event: BeforeUnloadEvent) => {
			if (saveState === 'failed') event.preventDefault();
		};
		document.addEventListener('visibilitychange', hidden);
		window.addEventListener('pagehide', flush);
		window.addEventListener('beforeunload', unload);
		return () => {
			document.removeEventListener('visibilitychange', hidden);
			window.removeEventListener('pagehide', flush);
			window.removeEventListener('beforeunload', unload);
			clearTimeout(timer);
			clearTimeout(pictureTimer);
			flush();
		};
	});

	// ---------- Keys ----------
	let mod = $state('Ctrl');
	onMount(() => {
		if (/Mac|iPhone|iPad/.test(navigator.userAgent)) mod = '⌘';
	});

	function onkeydown(event: KeyboardEvent) {
		if (event.defaultPrevented || deleting) return;
		const target = event.target instanceof HTMLElement ? event.target : null;
		if (target?.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [role="dialog"], [role="alertdialog"]')) return;
		const key = event.key;
		if (event.metaKey || event.ctrlKey) {
			const letter = key.toLowerCase();
			if (letter === 'z') {
				event.preventDefault();
				if (event.shiftKey) redo();
				else undo();
			} else if (letter === 'y') {
				event.preventDefault();
				redo();
			} else if (letter === 'd' && picked) {
				event.preventDefault();
				duplicate();
			}
			return;
		}
		if (event.altKey) return;
		if (key === 'Escape') {
			if (sculpting) sculpting = false;
			else selected = null;
			return;
		}
		if (!picked) return;
		if (key === 'Delete' || key === 'Backspace') {
			event.preventDefault();
			remove();
		} else if (key === 'r' || key === 'R') turn(event.shiftKey ? STEP : -STEP);
		else if (key === 'l' || key === 'L') lock(picked.id);
		else if (key === 's' || key === 'S') reshape();
		else if (key === '[') resize(picked.size - 0.1);
		else if (key === ']') resize(picked.size + 0.1);
		else if (key.startsWith('Arrow') && target?.closest('[data-slot="tank-viewport"]')) {
			// Only from the view: elsewhere the arrows move between tabs and options.
			event.preventDefault();
			const by = event.shiftKey ? 5 : 1;
			nudge(key === 'ArrowRight' ? by : key === 'ArrowLeft' ? -by : 0, key === 'ArrowUp' ? by : key === 'ArrowDown' ? -by : 0);
		}
	}

	// ---------- Panels ----------
	let tab = $state('add');
	// The panels share one scroller, and each comes back to where it was left.
	let scroller: HTMLElement | undefined;
	const scrolled = new Map<string, number>();
	function showTab(next: string) {
		if (next === tab) return;
		if (scroller) scrolled.set(tab, scroller.scrollTop);
		tab = next;
		tick().then(() => {
			if (scroller) scroller.scrollTop = scrolled.get(next) ?? 0;
		});
	}
	const warnings = $derived(bettaChecks(layout, resident).filter((check) => check.status === 'warn').length);
	const viewLabel = $derived(
		`3D view of ${goodName}. Drag a piece to move it, or the background to turn the view. With a piece picked, the arrow keys move it, R turns it, L locks it in place and Delete removes it.`
	);
</script>

<svelte:window {onkeydown} />

<svelte:head>
	<title>{goodName} · Finline</title>
</svelte:head>

{#snippet saveStatus(compact: boolean)}
	{#if saveState === 'failed'}
		<span class="flex shrink-0 items-center gap-1.5 text-[13px] text-destructive">
			<WarningCircleIcon class="size-4" aria-hidden="true" />
			<span class={compact ? 'sr-only' : ''}>Couldn't save</span>
			<Button variant="link" size="xs" class="h-auto px-0 text-destructive" onclick={save}>Retry</Button>
		</span>
	{:else if saveState === 'saved'}
		<span class="flex shrink-0 items-center gap-1.5 text-[13px] text-muted-foreground">
			<CloudCheckIcon class="size-4" aria-hidden="true" />
			<span class={compact ? 'sr-only' : ''}>Saved</span>
		</span>
	{:else}
		<span class="flex shrink-0 items-center gap-1.5 text-[13px] text-muted-foreground">
			<FishLoader size={16} mono />
			<span class={compact ? 'sr-only' : ''}>Saving…</span>
		</span>
	{/if}
{/snippet}

{#snippet historyButtons()}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon-sm" aria-label="Undo" disabled={step === 0} onclick={undo}>
					<ArrowUUpLeftIcon aria-hidden="true" />
				</Button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content class="flex items-center gap-2">
			Undo <Kbd.Group><Kbd.Root>{mod}</Kbd.Root><Kbd.Root>Z</Kbd.Root></Kbd.Group>
		</Tooltip.Content>
	</Tooltip.Root>
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon-sm" aria-label="Redo" disabled={step >= history.length - 1} onclick={redo}>
					<ArrowUUpRightIcon aria-hidden="true" />
				</Button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content class="flex items-center gap-2">
			Redo <Kbd.Group><Kbd.Root>⇧</Kbd.Root><Kbd.Root>{mod}</Kbd.Root><Kbd.Root>Z</Kbd.Root></Kbd.Group>
		</Tooltip.Content>
	</Tooltip.Root>
{/snippet}

<!-- Phones: a bar with the name, the view above and the panels below. From 768px: the view beside
     a panel, as in design tools. -->
<div
	class="flex min-h-0 flex-1 flex-col bg-background md:grid md:grid-cols-[minmax(0,1fr)_20rem] md:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_22rem]"
>
	<div
		class="flex h-12 shrink-0 items-center gap-1 border-b pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.25rem,env(safe-area-inset-left))] md:hidden"
	>
		<Button href="/tanks" variant="ghost" size="icon" class="text-primary" aria-label="Back to Tanks">
			<CaretLeftIcon class="size-5" aria-hidden="true" />
		</Button>
		<h1 class="min-w-0 flex-1 truncate text-[15px] font-semibold">{goodName}</h1>
		{@render saveStatus(true)}
		{@render historyButtons()}
	</div>

	<section
		class="relative min-h-52 flex-[1.15_1_0px] md:min-h-0"
		aria-label="Tank view"
		bind:clientWidth={frameWidth}
		bind:clientHeight={frameHeight}
	>
		<TankViewport
			{layout}
			{events}
			bind:editor
			label={viewLabel}
			ondroppiece={(kind, point) => add(kind, point)}
			class="absolute inset-0"
		>
			<div class="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
				<Segmented
					label="View"
					bind:value={
						() => view,
						(next: ViewName) => {
							view = next;
							editor?.setView(next);
						}
					}
					options={[
						{ value: 'front', label: 'Front' },
						{ value: 'side', label: 'Side' },
						{ value: 'top', label: 'Top' },
						{ value: 'free', label: '3D' }
					]}
					class="pointer-events-auto bg-muted/90 shadow-xs backdrop-blur-sm"
				/>
				<div class="pointer-events-auto hidden items-center gap-0.5 rounded-lg border bg-popover/90 p-0.5 shadow-xs backdrop-blur-sm md:flex">
					{@render historyButtons()}
				</div>
			</div>

			{#if sculpting}
				<div
					class="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-lg border bg-popover py-1 pr-1 pl-3 text-[13px] whitespace-nowrap shadow-md dark:shadow-none"
				>
					<span><span class="font-medium">Sculpting</span><span class="text-muted-foreground max-sm:hidden">: drag over the substrate</span></span>
					<Button size="sm" variant="secondary" onclick={() => (sculpting = false)}>Done</Button>
				</div>
			{:else if picked}
				<div
					bind:clientWidth={barWidth}
					bind:clientHeight={barHeight}
					class={pinned ? 'absolute bottom-3 left-1/2 -translate-x-1/2' : 'absolute'}
					style={barStyle}
				>
					<PieceToolbar
						item={picked}
						restingOn={pickedOn}
						{maxSize}
						{mod}
						onturn={turn}
						onsize={resize}
						onreshape={reshape}
						onduplicate={duplicate}
						ondelete={remove}
						onlock={() => lock(picked.id)}
					/>
				</div>
			{:else}
				<p class="pointer-events-none absolute bottom-3 left-3 text-xs text-muted-foreground" aria-hidden="true">
					<span class="pointer-coarse:hidden">Drag to turn · Right-drag to pan · Scroll to zoom</span>
					<span class="pointer-fine:hidden">Drag to turn · Pinch to zoom</span>
				</p>
			{/if}
		</TankViewport>
	</section>

	<aside class="relative flex min-h-0 flex-[1_1_0px] flex-col border-t md:border-t-0 md:border-l" aria-label="Tank tools">
		<div class="hidden items-start justify-between gap-3 border-b px-4 py-3 md:flex">
			<div class="flex min-w-0 flex-col gap-0.5">
				<h1 class="truncate font-semibold">{goodName}</h1>
				<p class="truncate text-[13px]/[18px] text-muted-foreground tabular-nums">
					{sizeLabel(layout)}&ensp;·&ensp;{formatInches(layout.size)}
				</p>
			</div>
			<div class="pt-0.5">{@render saveStatus(false)}</div>
		</div>
		<p class="sr-only" role="status">{saveState === 'failed' ? `Couldn't save. ${saveError}` : ''}</p>

		<Tabs.Root bind:value={() => tab, showTab} class="min-h-0 flex-1 gap-0">
			<Tabs.List variant="line" class="h-11! w-full shrink-0 justify-start gap-0 border-b px-2">
				<Tabs.Trigger value="add" class="flex-none px-3">Add</Tabs.Trigger>
				<Tabs.Trigger value="pieces" class="flex-none px-3">
					Pieces <span class="text-muted-foreground tabular-nums">{layout.items.length}</span>
				</Tabs.Trigger>
				<Tabs.Trigger value="tank" class="flex-none px-3">Tank</Tabs.Trigger>
				<Tabs.Trigger value="checks" class="flex-none px-3">
					Checks
					{#if warnings > 0}
						<span class="rounded-full bg-warning-soft px-1.5 text-[11px]/[16px] text-warning tabular-nums">
							{warnings}<span class="sr-only"> to fix</span>
						</span>
					{/if}
				</Tabs.Trigger>
			</Tabs.List>
			<!-- Positioned, so hidden headings inside scroll with it rather than stretching the page. -->
			<div bind:this={scroller} class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
				<Tabs.Content value="add" class="px-4 pt-3 pb-6">
					<ItemLibrary {support} full={layout.items.length >= MAX_ITEMS} onadd={(kind) => add(kind)} />
				</Tabs.Content>
				<Tabs.Content value="pieces" class="px-2 pt-3 pb-6">
					<PieceList
						{layout}
						{selected}
						onselect={(next) => {
							sculpting = false;
							selected = next;
						}}
						onlock={lock}
					/>
				</Tabs.Content>
				<Tabs.Content value="tank" class="px-4 pt-4 pb-6">
					<TankSettings
						{layout}
						bind:name
						{nameError}
						bind:fishId
						fish={fish.map((one) => ({ id: one.id, name: one.name }))}
						bind:sculpting
						bind:sculptMode
						bind:brush
						{deleteError}
						onchange={(next) => commit(next, undefined, next.size !== layout.size ? 'all' : undefined)}
						ondeleting={(value) => {
							deleting = value;
							if (value) clearTimeout(timer);
						}}
					/>
				</Tabs.Content>
				<Tabs.Content value="checks" class="px-4 pt-4 pb-6">
					<TankChecks {layout} name={goodName} resident={resident ?? undefined} />
				</Tabs.Content>
			</div>
		</Tabs.Root>
	</aside>
</div>
