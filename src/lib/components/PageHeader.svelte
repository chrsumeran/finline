<script lang="ts">
	import type { Snippet } from 'svelte';
	import CaretLeftIcon from 'phosphor-svelte/lib/CaretLeftIcon';

	let {
		title,
		eyebrow,
		description,
		documentTitle,
		back,
		action
	}: {
		title: string;
		/** A short line above the title, e.g. today's date. */
		eyebrow?: string;
		/** A line under the title. */
		description?: string;
		/** The browser tab title, when it should differ from the heading. */
		documentTitle?: string;
		/** Where "back" goes on phones. From 768px the breadcrumb in the header bar does this job. */
		back?: { href: string; label: string };
		action?: Snippet;
	} = $props();
</script>

<svelte:head>
	<title>{documentTitle ?? title} · Betta Breeder</title>
</svelte:head>

<!-- Phones get a large title, as in iOS apps; from 768px it sits under the sidebar's header bar. -->
<header class="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
	<div class="flex min-w-0 flex-col gap-1">
		{#if back}
			<a
				href={back.href}
				class="-mt-2 -ml-2 inline-flex h-11 items-center gap-1 self-start rounded-md px-2 text-sm font-medium text-primary md:hidden"
			>
				<CaretLeftIcon class="size-4" aria-hidden="true" />
				{back.label}
			</a>
		{/if}
		{#if eyebrow}
			<p class="text-[13px]/[18px] text-muted-foreground tabular-nums">{eyebrow}</p>
		{/if}
		<h1 class="text-3xl font-semibold tracking-[-0.022em] wrap-anywhere md:text-[28px]/[34px]">{title}</h1>
		{#if description}
			<p class="text-sm text-muted-foreground">{description}</p>
		{/if}
	</div>
	{@render action?.()}
</header>
