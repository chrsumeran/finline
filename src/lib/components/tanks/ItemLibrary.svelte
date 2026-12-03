<script lang="ts">
	import MagnifyingGlassIcon from 'phosphor-svelte/lib/MagnifyingGlassIcon';
	import { PIECE_DRAG_TYPE } from './drag.js';
	import { pictures } from './pictures.svelte.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { CATEGORIES, LIGHT_LABELS, kindsIn, spec, type ItemKind } from '#lib/tanks/catalog.js';
	import { MAX_ITEMS } from '#lib/tanks/layout.js';

	let {
		support,
		full = false,
		onadd
	}: {
		/** The picked wood or stone, which plants that grow on wood are tied to. */
		support?: string;
		/** The tank holds as many pieces as it can. */
		full?: boolean;
		onadd: (kind: ItemKind) => void;
	} = $props();

	let query = $state('');

	const needle = $derived(query.trim().toLowerCase());
	const groups = $derived(
		CATEGORIES.map((category) => ({
			...category,
			kinds: kindsIn(category.value).filter(
				(kind) => !needle || `${spec(kind).name} ${category.label}`.toLowerCase().includes(needle)
			)
		})).filter((group) => group.kinds.length > 0)
	);

	function startDrag(event: DragEvent, kind: ItemKind) {
		if (!event.dataTransfer) return;
		event.dataTransfer.setData(PIECE_DRAG_TYPE, kind);
		event.dataTransfer.effectAllowed = 'copy';
		const picture = (event.currentTarget as HTMLElement).querySelector('img');
		if (picture) event.dataTransfer.setDragImage(picture, picture.clientWidth / 2, picture.clientHeight / 2);
	}
</script>

<div class="flex flex-col gap-4">
	<div class="flex flex-col gap-2">
		<InputGroup.Root>
			<InputGroup.Input type="search" bind:value={query} placeholder="Search plants, wood and stone" aria-label="Search pieces" />
			<InputGroup.Addon><MagnifyingGlassIcon aria-hidden="true" /></InputGroup.Addon>
		</InputGroup.Root>
		<p class="text-[13px]/[18px] text-muted-foreground">
			{#if full}
				<span class="text-warning">This tank holds as many pieces as it can, {MAX_ITEMS}. Delete some to add more.</span>
			{:else if support}
				Anubias, java fern and moss you add now are tied to the {support}.
			{:else}
				<!-- Touch screens can't drag from a list into the view. -->
				<span class="pointer-coarse:hidden">Click to add, or drag onto the tank.</span>
				<span class="pointer-fine:hidden">Tap to add.</span>
				Pick wood or stone first to tie plants to it.
			{/if}
		</p>
	</div>

	{#each groups as group (group.value)}
		<section class="flex flex-col gap-1.5" aria-labelledby="library-{group.value}">
			<h3 id="library-{group.value}" class="text-xs font-medium text-muted-foreground">{group.label}</h3>
			<ul class="grid grid-cols-3 gap-1 min-[480px]:grid-cols-4 md:grid-cols-3">
				{#each group.kinds as kind (kind)}
					{@const piece = spec(kind)}
					<li class="flex">
						<Tooltip.Root delayDuration={700}>
							<Tooltip.Trigger>
								{#snippet child({ props })}
									<button
										{...props}
										type="button"
										draggable="true"
										ondragstart={(event) => startDrag(event, kind)}
										disabled={full}
										onclick={() => onadd(kind)}
										class="flex w-full min-w-0 flex-col items-center gap-1.5 rounded-lg p-1.5 text-center transition-colors duration-100 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted disabled:pointer-events-none disabled:opacity-50"
									>
										<span class="piece-tile relative aspect-square w-full overflow-hidden rounded-md">
											{#if pictures.has(kind)}
												<img src={pictures.get(kind)} alt="" draggable="false" class="block size-full object-contain" />
											{:else}
												<Skeleton class="size-full rounded-md" />
											{/if}
										</span>
										<span class="line-clamp-2 text-xs/[15px] font-medium text-balance">{piece.name}</span>
									</button>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="left" class="max-w-64 flex-col items-start gap-1 text-pretty max-md:hidden">
								<span class="font-medium">{piece.name}{#if piece.light}&ensp;·&ensp;{LIGHT_LABELS[piece.light]}{/if}</span>
								<span class="opacity-80">{piece.note}</span>
							</Tooltip.Content>
						</Tooltip.Root>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<p class="py-6 text-center text-muted-foreground">Nothing matches “{query.trim()}”.</p>
	{/each}
</div>
