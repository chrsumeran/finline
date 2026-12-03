<script lang="ts">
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
		<mask id="{id}-fish"><g transform="translate(2.4 0)"><path d="M42,25.6 C38.5,19 31.5,14.6 23.5,14.4 Q23.6,25 27,32 C33,26.2 37.5,25 42,25.6 Z" fill="#fff"/><path d="M40.5,38.9 C37,46 31,50.5 23.5,50.6 Q23.6,39 27,32 C32,37.6 36,39 40.5,38.9 Z" fill="#fff"/><path d="M25.90,29.75 L18.01,13.57 Q15.53,16.60 11.93,18.11 Q10.72,21.83 7.90,24.54 Q8.13,28.45 6.50,32.00 Q8.13,35.55 7.90,39.46 Q10.72,42.17 11.93,45.89 Q15.53,47.40 18.01,50.43 L25.90,34.25 Z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linejoin="round" paint-order="stroke"/><path d="M18.62,28.73 L6.97,24.18" stroke="#000" stroke-width="1.5" stroke-linecap="round"/><path d="M18.62,35.27 L6.97,39.82" stroke="#000" stroke-width="1.5" stroke-linecap="round"/><path d="M45.6,36.3 C45.6,41.2 44,45.8 40.6,49.6 C41.8,45.2 42.4,41 42.2,37.3 Z" fill="#fff" stroke="#000" stroke-width="1.5" paint-order="stroke" stroke-linejoin="round"/><path d="M27,32 C30.5,24.6 41,23 50.2,27.6 C52.4,28.7 53.6,30.2 53.4,31.4 L51.6,31.9 L53.2,32.8 C52.8,34.6 51.2,35.6 49.6,36.3 C40.5,40.4 30.5,39.4 27,32 Z" fill="#fff" stroke="#000" stroke-width="1.5" paint-order="stroke" stroke-linejoin="round"/><path d="M33.6,25.4 Q30.6,20.6 27.2,17.6" stroke="#000" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M33.6,38.6 Q30.6,43.4 27.2,46.4" stroke="#000" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M43.4,27.3 Q41.6,31.6 43.6,36" stroke="#000" stroke-width="1.1" stroke-linecap="round" fill="none"/><circle cx="47.3" cy="30.1" r="1.85" fill="#000"/></g></mask>
	<rect width="64" height="64" fill="currentColor" mask="url(#{id}-fish)" />
	</svg>
</span>
