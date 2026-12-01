<script lang="ts">
	import type { Component } from 'svelte';
	import type { IconComponentProps } from 'phosphor-svelte';

	let {
		icon: Icon,
		title,
		body
	}: { icon: Component<IconComponentProps>; title: string; body?: string } = $props();
</script>

<div class="card flex flex-col items-center px-6 py-9 text-center">
	<span class="mb-4 grid size-16 place-items-center rounded-full bg-accent-soft text-accent">
		<Icon size={32} weight="duotone" />
	</span>
	<p class="text-lg font-semibold">{title}</p>
	{#if body}
		<p class="mt-1 max-w-sm text-ink-muted">{body}</p>
	{/if}
</div>
