<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Card from './ui/card/index.js';
	import { cn } from '#lib/utils.js';

	let {
		title,
		meta,
		action,
		children,
		class: className
	}: {
		title: string;
		/** Beside the title, quietly: a count, "14 active · newest photos". */
		meta?: Snippet;
		/** At the end of the header: a View all link, a kind chip. */
		action?: Snippet;
		children: Snippet;
		class?: string;
	} = $props();

	const id = $props.id();
</script>

<!-- A card with a one-line header: the title, a quiet count beside it and an action at the end. -->
<Card.Root role="region" aria-labelledby="{id}-title" class={cn('gap-0 py-0', className)}>
	<Card.Header class="flex min-h-14 items-center gap-2.5 px-5">
		<Card.Title class="shrink-0 text-[15px]/[22px] font-semibold tracking-[-0.005em]">
			<h2 id="{id}-title">{title}</h2>
		</Card.Title>
		{#if meta}
			<span class="min-w-0 truncate text-[13px]/[18px] text-muted-foreground tabular-nums">{@render meta()}</span>
		{/if}
		{#if action}
			<div class="ms-auto flex shrink-0 items-center gap-2">{@render action()}</div>
		{/if}
	</Card.Header>
	{@render children()}
</Card.Root>
