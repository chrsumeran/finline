<script lang="ts">
	import type { Snippet } from 'svelte';
	import Buddy from './Buddy.svelte';

	let { title, body, action }: { title: string; body: string; action?: Snippet } = $props();
</script>

<!-- An empty section inside a page (the full-page version is EmptyState). -->
<div class="flex items-center gap-4 rounded-2xl border-2 border-dashed border-line p-4">
	<div class="w-[132px] max-w-[38%] shrink-0"><Buddy /></div>
	<div class="flex min-w-0 flex-col items-start gap-1.5">
		<p class="text-[17px]/6 font-black">{title}</p>
		<p class="text-sm font-semibold text-pretty text-fg-muted">{body}</p>
		{#if action}
			<div class="mt-1">{@render action()}</div>
		{/if}
	</div>
</div>
