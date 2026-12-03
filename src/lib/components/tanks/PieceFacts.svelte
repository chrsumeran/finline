<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { CATEGORIES, LIGHT_LABELS, spec, type ItemKind } from '#lib/tanks/catalog.js';
	import { toInches } from '#lib/tanks/layout.js';

	let {
		kind,
		size = 1,
		restingOn
	}: {
		kind: ItemKind;
		/** How big it is in the tank, as a share of its catalog size. */
		size?: number;
		/** The wood or stone it sits on, if any. */
		restingOn?: string;
	} = $props();

	const piece = $derived(spec(kind));
	const category = $derived(CATEGORIES.find((c) => c.value === piece.category)?.label ?? '');
	const floating = $derived(piece.surface === 'water');
	const across = $derived(piece.dims.w * size);
	const tall = $derived(piece.dims.h * size);
	const inches = (cm: number) => Math.max(0.5, Math.round(toInches(cm) * 2) / 2);
	const centimeters = (cm: number) => Math.max(1, Math.round(cm));

	// What matters to a betta, from the catalog: the good in grey, what to watch for in amber.
	const tags = $derived(
		[
			piece.betta?.hides && { label: 'Hiding spot', warn: false },
			piece.betta?.rests && { label: 'Resting spot', warn: false },
			piece.betta?.tannins && { label: 'Releases tannins', warn: false },
			piece.betta?.sharp && { label: 'Check for sharp edges', warn: true },
			piece.betta?.hardens && { label: 'Raises pH', warn: true },
			piece.betta?.demanding && { label: 'Needs CO2', warn: true }
		].filter((tag) => !!tag)
	);
</script>

<div class="flex flex-col gap-3 text-sm">
	<div class="flex flex-col gap-0.5">
		<p class="font-medium">{piece.name}</p>
		<p class="text-[13px]/[18px] text-muted-foreground">
			{category}{#if restingOn}&ensp;·&ensp;On {restingOn}{/if}
		</p>
	</div>
	<p class="text-[13px]/[19px] text-ink-soft">{piece.note}</p>
	<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]/[18px]">
		<dt class="text-muted-foreground">{floating ? 'Spreads' : 'Size'}</dt>
		<dd class="tabular-nums">
			{#if floating}
				About {inches(across)} in ({centimeters(across)} cm) across
			{:else}
				{inches(across)} × {inches(tall)} in ({centimeters(across)} × {centimeters(tall)} cm), across by tall
			{/if}
		</dd>
		{#if piece.height}
			<dt class="text-muted-foreground">Grows</dt>
			<dd>{piece.height}</dd>
		{/if}
		{#if piece.light}
			<dt class="text-muted-foreground">Light</dt>
			<dd>{LIGHT_LABELS[piece.light]}</dd>
		{/if}
	</dl>
	{#if tags.length > 0}
		<ul class="flex flex-wrap gap-1.5" aria-label="For a betta">
			{#each tags as tag (tag.label)}
				<li><Badge variant={tag.warn ? 'warning' : 'secondary'}>{tag.label}</Badge></li>
			{/each}
		</ul>
	{/if}
</div>
