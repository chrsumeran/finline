<script lang="ts">
	import LockSimpleIcon from 'phosphor-svelte/lib/LockSimpleIcon';
	import LockSimpleOpenIcon from 'phosphor-svelte/lib/LockSimpleOpenIcon';
	import PlantIcon from 'phosphor-svelte/lib/PlantIcon';
	import { pictures } from './pictures.svelte.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { Toggle } from '#lib/components/ui/toggle/index.js';
	import { CATEGORIES, spec } from '#lib/tanks/catalog.js';
	import type { PlacedItem, TankLayout } from '#lib/tanks/layout.js';
	import { cn } from '#lib/utils.js';

	let {
		layout,
		selected,
		onselect,
		onlock
	}: {
		layout: TankLayout;
		selected: string | null;
		onselect: (id: string) => void;
		/** Locks a piece in place, or unlocks it. */
		onlock: (id: string) => void;
	} = $props();

	type Row = { item: PlacedItem; depth: number; on?: string };

	// Wood and stone first, then plants, carpets, floaters and gear; what's tied to a piece sits
	// under it, indented.
	const order = (item: PlacedItem) => CATEGORIES.findIndex((category) => category.value === spec(item.kind).category);
	const byKind = (a: PlacedItem, b: PlacedItem) => order(a) - order(b) || spec(a.kind).name.localeCompare(spec(b.kind).name);
	const rows = $derived.by(() => {
		const ids = new Set(layout.items.map((item) => item.id));
		const list: Row[] = [];
		const seen = new Set<string>();
		const add = (item: PlacedItem, depth: number) => {
			if (seen.has(item.id)) return;
			seen.add(item.id);
			const on = item.on ? layout.items.find((other) => other.id === item.on) : undefined;
			list.push({ item, depth, on: on ? spec(on.kind).name : undefined });
			for (const child of layout.items.filter((other) => other.on === item.id).sort(byKind)) add(child, depth + 1);
		};
		for (const item of layout.items.filter((item) => !item.on || !ids.has(item.on)).sort(byKind)) add(item, 0);
		return list;
	});
</script>

{#if rows.length === 0}
	<Empty.Root class="border py-10">
		<Empty.Header>
			<Empty.Media variant="icon"><PlantIcon aria-hidden="true" /></Empty.Media>
			<Empty.Title><h3>Nothing in the tank yet</h3></Empty.Title>
			<Empty.Description>Add wood, stone and plants from the Add tab.</Empty.Description>
		</Empty.Header>
	</Empty.Root>
{:else}
	<p class="mb-2 text-[13px]/[18px] text-muted-foreground">
		{rows.length}
		{rows.length === 1 ? 'piece' : 'pieces'}. Pick one to change it, even where it's hidden in the view.
	</p>
	<ul class="flex flex-col gap-0.5" aria-label="Pieces in the tank">
		{#each rows as row (row.item.id)}
			{@const piece = spec(row.item.kind)}
			<li class="group/row relative" style:padding-left="{Math.min(row.depth, 3) * 1.25}rem">
				<button
					type="button"
					aria-pressed={selected === row.item.id}
					onclick={() => onselect(row.item.id)}
					class={cn(
						'flex w-full items-center gap-2.5 rounded-md py-1.5 pr-12 pl-2 text-left transition-colors duration-100 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
						selected === row.item.id && 'bg-accent-soft hover:bg-accent-soft'
					)}
				>
					<span class="piece-tile size-9 shrink-0 overflow-hidden rounded-md">
						{#if pictures.has(row.item.kind)}
							<img src={pictures.get(row.item.kind)} alt="" class="block size-full object-contain" />
						{:else}
							<Skeleton class="size-full rounded-md" />
						{/if}
					</span>
					<span class="flex min-w-0 flex-col">
						<span class={cn('truncate text-sm font-medium', selected === row.item.id && 'text-primary')}>{piece.name}</span>
						<span class="truncate text-xs text-muted-foreground">
							{#if row.on}On {row.on}{:else}{CATEGORIES.find((c) => c.value === piece.category)?.label}{/if}&ensp;·&ensp;{Math.round(
								row.item.size * 100
							)}%
						</span>
					</span>
				</button>
				<!-- Beside the row rather than in it, as a button can't hold another. Always there while
				     it's locked; otherwise on hover, or on a phone from the picked piece's toolbar. -->
				<Toggle
					pressed={!!row.item.locked}
					onPressedChange={() => onlock(row.item.id)}
					aria-label="Lock {piece.name}"
					class={cn(
						'absolute top-1/2 right-1.5 size-8 min-w-8 -translate-y-1/2 px-0 text-muted-foreground aria-pressed:bg-transparent aria-pressed:text-foreground hover:aria-pressed:bg-muted',
						!row.item.locked &&
							'pointer-coarse:hidden pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:focus-visible:opacity-100'
					)}
				>
					{#if row.item.locked}
						<LockSimpleIcon aria-hidden="true" />
					{:else}
						<LockSimpleOpenIcon aria-hidden="true" />
					{/if}
				</Toggle>
			</li>
		{/each}
	</ul>
{/if}
