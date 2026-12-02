<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		eyebrow,
		documentTitle,
		action
	}: {
		title: string;
		/** A short line above the title, e.g. today's date. */
		eyebrow?: string;
		/** The browser tab title, when it should differ from the heading. */
		documentTitle?: string;
		action?: Snippet;
	} = $props();
</script>

<svelte:head>
	<title>{documentTitle ?? title} · Betta Breeder</title>
</svelte:head>

<header class="mb-5 flex items-start justify-between gap-4 lg:mb-6 lg:items-end">
	<div class="flex min-w-0 flex-col gap-0.5">
		{#if eyebrow}
			<p class="text-sm font-extrabold text-muted-foreground tabular-nums lg:text-[15px]">{eyebrow}</p>
		{/if}
		<h1 class="text-h1 lg:text-display">{title}</h1>
	</div>
	{@render action?.()}
</header>
