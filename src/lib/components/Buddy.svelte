<script lang="ts">
	import type { ClassValue } from 'svelte/elements';

	let {
		label,
		flip = false,
		class: className
	}: {
		/** Accessible name. Without one the fish is decorative and hidden from screen readers. */
		label?: string;
		/** Face right instead of left. */
		flip?: boolean;
		class?: ClassValue;
	} = $props();
</script>

<!-- The app's mascot: a small smiling betta. It keeps its colors in both themes. Size it with
     the parent's width; the height follows the 10:7 artwork. -->
<svg
	viewBox="0 0 200 140"
	class={['block h-auto w-full', flip && '-scale-x-100', className]}
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	<path d="M128 72 132 20a52 52 0 0 1 0 104z" fill="#F29479" />
	<path
		d="m132 72 20-44M132 72h50M132 72l20 44"
		stroke="#FFD2C2"
		stroke-width="2.5"
		stroke-linecap="round"
		opacity=".8"
		fill="none"
	/>
	<path d="M84 48c6-22 34-30 58-18-8 12-14 22-20 32z" fill="#F29479" />
	<path d="M70 96c8 20 38 30 64 16-6-10-12-20-16-30z" fill="#F29479" />
	<path d="M38 72c0-18 18-28 40-28 22 0 38 9 52 20v16c-14 11-30 20-52 20-22 0-40-10-40-28z" fill="#3AA7A1" />
	<path
		d="M54 56c12-7 34-8 52-1"
		stroke="#A8E6DF"
		stroke-opacity=".7"
		stroke-width="5"
		fill="none"
		stroke-linecap="round"
	/>
	<ellipse cx="66" cy="82" rx="7" ry="4" fill="#F29479" opacity=".55" />
	<circle cx="58" cy="66" r="8.5" fill="#0E2A2C" />
	<circle cx="55.5" cy="63" r="2.8" fill="#fff" />
	<circle cx="61" cy="69" r="1.2" fill="#fff" />
	<path d="M42 80c4 3.5 9 3.5 12 0" stroke="#0E2A2C" stroke-width="2.2" fill="none" stroke-linecap="round" />
</svg>
