<script lang="ts">
	import FishSimpleIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import * as Avatar from './ui/avatar/index.js';
	import type { PairPhotos } from '#lib/spawns.js';
	import { cn } from '#lib/utils.js';

	let {
		photos,
		size = 'md',
		class: className
	}: {
		/** The sire's and the dam's latest photos. */
		photos: PairPhotos;
		/** 20, 28 or 36 pixels across. */
		size?: 'sm' | 'md' | 'lg';
		/** The ring that separates the two: `*:data-[slot=avatar]:ring-sidebar` on the sidebar. */
		class?: string;
	} = $props();

	const sizes = { sm: 'size-5', md: 'size-7', lg: 'size-9' };
</script>

<!-- The pair's faces, overlapping: decoration beside their name, so screen readers skip it. -->
<Avatar.Group
	aria-hidden="true"
	class={cn(
		'shrink-0 *:data-[slot=avatar]:ring-card',
		size === 'sm' ? '-space-x-1.5 *:data-[slot=avatar]:ring-[1.5px]' : '-space-x-2',
		className
	)}
>
	{#each photos as src, index (index)}
		<Avatar.Root class={sizes[size]}>
			{#if src}
				<Avatar.Image {src} alt="" class="object-[40%_50%]" />
			{/if}
			<Avatar.Fallback><FishSimpleIcon class="size-1/2" /></Avatar.Fallback>
		</Avatar.Root>
	{/each}
</Avatar.Group>
