<script lang="ts">
	import { LOGO_STENCIL } from '#lib/logo.js';
	import { cn } from '#lib/utils.js';

	let { class: className }: { class?: string } = $props();
	const id = $props.id();
</script>

<!-- Finline's mark: a halfmoon betta on a tile. White on teal, and in dark mode teal on near-black.
     The fish is a stencil, so its seams and eye show the tile through them. The tile is a span so
     that its size holds where a parent sizes every svg inside it, as the sidebar's buttons do; the
     svg inside fills it whatever such a parent says. -->
<span
	aria-hidden="true"
	class={cn(
		'block shrink-0 overflow-hidden rounded-[22%] bg-[#00786f] text-white dark:bg-[#09090b] dark:text-[#2dd4bf] dark:ring-1 dark:ring-white/10',
		className
	)}
>
	<svg viewBox="0 0 64 64" class="block size-full!">
		<mask id="{id}-fish">{@html LOGO_STENCIL}</mask>
		<rect width="64" height="64" fill="currentColor" mask="url(#{id}-fish)" />
	</svg>
</span>
