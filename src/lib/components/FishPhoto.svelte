<script lang="ts">
	import FishSimpleIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import { cn } from '#lib/utils.js';

	let {
		src,
		alt = '',
		class: className,
		loading = 'lazy'
	}: {
		src?: string;
		/** Leave empty when the fish's name is right next to the photo. */
		alt?: string;
		class?: string;
		loading?: 'lazy' | 'eager';
	} = $props();
</script>

{#if src}
	<img {src} {alt} {loading} decoding="async" class={cn('bg-muted object-cover', className)} />
{:else}
	<!-- No photo yet: a quiet stand-in with the same shape. -->
	<div class={cn('flex items-center justify-center bg-muted text-muted-foreground/60', className)} aria-hidden="true">
		<FishSimpleIcon class="size-1/4 max-h-16 max-w-16 min-h-6 min-w-6" />
	</div>
{/if}
