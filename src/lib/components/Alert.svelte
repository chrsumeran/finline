<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let {
		tone = 'danger',
		title,
		children
	}: { tone?: 'danger' | 'warning'; title?: string; children: Snippet } = $props();
</script>

<div
	role="alert"
	class={['flex items-start gap-3 rounded-xl px-4 py-3.5', tone === 'danger' ? 'bg-danger-soft' : 'bg-warning-soft']}
>
	<span
		class={[
			'grid size-9 shrink-0 place-items-center rounded-md bg-surface',
			tone === 'danger' ? 'text-danger' : 'text-warning'
		]}
	>
		<Icon name="warning" size={22} />
	</span>
	<div class="flex min-w-0 flex-col gap-[3px] self-center">
		{#if title}
			<p class={['text-[15px] font-black', tone === 'danger' ? 'text-danger' : 'text-warning']}>{title}</p>
		{/if}
		<p class="text-sm font-semibold text-fg">{@render children()}</p>
	</div>
</div>
