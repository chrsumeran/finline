<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, subtitle, action }: { title: string; subtitle?: string; action?: Snippet } = $props();
</script>

<svelte:head>
	<title>{title} · Betta Breeder</title>
</svelte:head>

<header class="mb-7 flex items-end justify-between gap-4">
	<div class="min-w-0">
		<h1 class="text-3xl font-bold tracking-tight">{title}</h1>
		{#if subtitle}
			<p class="mt-1 text-ink-muted">{subtitle}</p>
		{/if}
	</div>
	{@render action?.()}
</header>
