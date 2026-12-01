<script lang="ts">
	import type { Snippet } from 'svelte';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';

	let { children }: { children: Snippet } = $props();
</script>

<p role="alert" class="flex items-start gap-2.5 rounded-2xl bg-coral-soft px-4 py-3 text-sm font-medium text-coral">
	<WarningCircleIcon size={20} weight="fill" class="mt-px shrink-0" />
	<span>{@render children()}</span>
</p>
