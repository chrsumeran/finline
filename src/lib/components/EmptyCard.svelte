<script lang="ts">
	import type { Snippet } from 'svelte';
	import Buddy from './Buddy.svelte';
	import * as Empty from './ui/empty/index.js';

	let { title, body, action }: { title: string; body: string; action?: Snippet } = $props();
</script>

<!-- An empty section inside a page (the full-page version is EmptyState): Buddy beside the text. -->
<Empty.Root class="flex-none flex-row justify-start gap-4 border-2 p-4 text-left">
	<Empty.Media class="mb-0 w-[132px] max-w-[38%]"><Buddy /></Empty.Media>
	<Empty.Header class="min-w-0 items-start gap-1.5">
		<Empty.Title class="text-[17px]/6 font-black">{title}</Empty.Title>
		<Empty.Description class="text-sm text-pretty lg:text-sm">{body}</Empty.Description>
		{#if action}
			<Empty.Content class="mt-1 items-start">{@render action()}</Empty.Content>
		{/if}
	</Empty.Header>
</Empty.Root>
