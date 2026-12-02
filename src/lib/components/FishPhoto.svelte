<script lang="ts">
	import FishSimpleIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import type { Attachment } from 'svelte/attachments';
	import { cn } from '#lib/utils.js';

	let {
		src,
		alt = '',
		class: className,
		imageClass,
		loading = 'lazy'
	}: {
		src?: string;
		/** Leave empty when the fish's name is right next to the photo. */
		alt?: string;
		/** The frame: its size, shape and corners. */
		class?: string;
		/** The photo inside it, e.g. `object-contain` to show all of it. */
		imageClass?: string;
		loading?: 'lazy' | 'eager';
	} = $props();

	// The photo fades in over the grey frame once it has loaded, so a grid filling in doesn't
	// flicker. Without JavaScript, or when it's already cached, it simply shows.
	const fadeIn: Attachment<HTMLImageElement> = (img) => {
		if (img.complete) return;
		img.dataset.loading = '';
		const show = () => delete img.dataset.loading;
		img.addEventListener('load', show, { once: true });
		img.addEventListener('error', show, { once: true });
		return () => {
			img.removeEventListener('load', show);
			img.removeEventListener('error', show);
		};
	};
</script>

<!-- A grey frame with a hairline inside, so a pale fish keeps its edge on a white card. With no
     photo yet, a quiet fish stands in. -->
<span
	data-slot="fish-photo"
	class={cn(
		'relative flex items-center justify-center overflow-hidden bg-muted text-muted-foreground/60 after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_1px_var(--photo-ring)]',
		className
	)}
>
	{#if src}
		<img
			{src}
			{alt}
			{loading}
			decoding="async"
			class={cn('photo-fade block size-full object-cover', imageClass)}
			{@attach fadeIn}
		/>
	{:else}
		<FishSimpleIcon class="size-1/4 max-h-16 max-w-16 min-h-6 min-w-6" aria-hidden="true" />
	{/if}
</span>
