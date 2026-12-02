<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from './ui/button/index.js';

	// Going back only helps when there's somewhere to go: not in a tab a reminder just opened.
	let canGoBack = $state(false);
	onMount(() => {
		canGoBack = history.length > 1;
	});
</script>

{#if canGoBack}
	<Button variant="outline" class="min-w-28" onclick={() => history.back()}>Go back</Button>
{/if}
