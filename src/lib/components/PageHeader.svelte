<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		eyebrow,
		description,
		documentTitle,
		action
	}: {
		title: string;
		/** A short line above the title, e.g. today's date. */
		eyebrow?: string;
		/** A line under the title. */
		description?: string;
		/** The browser tab title, when it should differ from the heading. */
		documentTitle?: string;
		action?: Snippet;
	} = $props();
</script>

<svelte:head>
	<title>{documentTitle ?? title} · Betta Breeder</title>
</svelte:head>

<!-- Phones get a large title, as in iOS apps; from 768px it sits under the sidebar's header bar. -->
<header class="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
	<div class="flex min-w-0 flex-col gap-1">
		{#if eyebrow}
			<p class="text-sm text-muted-foreground tabular-nums">{eyebrow}</p>
		{/if}
		<h1 class="text-3xl font-bold tracking-tight md:text-2xl md:font-semibold">{title}</h1>
		{#if description}
			<p class="text-sm text-muted-foreground">{description}</p>
		{/if}
	</div>
	{@render action?.()}
</header>
