<script lang="ts" module>
	type Shape =
		| { d: string; fill?: true }
		| { cx: number; cy: number; r: number; fill?: true }
		| { x: number; y: number; w: number; h: number; rx: number };

	/** The design system's line icons: 24px grid, 1.8 stroke, round caps and joins. */
	const icons = {
		home: [{ d: 'M4 11.5 12 5l8 6.5' }, { d: 'M6 10v9h12v-9' }, { d: 'M10 19v-5h4v5' }],
		fish: [
			{ d: 'M16.5 12c-1.6-3.6-4.3-5.5-7.3-5.5S4 8.7 3 12c1 3.3 3.2 5.5 6.2 5.5s5.7-1.9 7.3-5.5z' },
			{ d: 'm16.5 12 4.5-3.5v7z' },
			{ cx: 7, cy: 11, r: 0.6, fill: true }
		],
		spawns: [
			{ cx: 8, cy: 14, r: 3.2 },
			{ cx: 15, cy: 9.5, r: 3.2 },
			{ cx: 15.5, cy: 17, r: 2.5 },
			{ cx: 8.5, cy: 7, r: 2 }
		],
		logs: [{ x: 5, y: 3.5, w: 14, h: 17, rx: 3 }, { d: 'M9 8h6M9 12h6M9 16h4' }],
		settings: [{ d: 'M4 7h10M18 7h2M4 17h4M12 17h8' }, { cx: 16, cy: 7, r: 2 }, { cx: 10, cy: 17, r: 2 }],
		add: [{ d: 'M12 5v14M5 12h14' }],
		camera: [
			{
				d: 'M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z'
			},
			{ cx: 12, cy: 12.5, r: 3.5 }
		],
		library: [
			{ x: 3.5, y: 5, w: 17, h: 14, rx: 3 },
			{ cx: 9, cy: 10, r: 1.6 },
			{ d: 'm4 17 5-4.5 4 3.5 2.5-2 4.5 3.5' }
		],
		reminder: [{ d: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z' }, { d: 'M10 20.5a2.2 2.2 0 0 0 4 0' }],
		date: [{ x: 4, y: 5.5, w: 16, h: 14.5, rx: 3 }, { d: 'M4 10h16M8.5 3.5v4M15.5 3.5v4' }],
		done: [{ d: 'm5 12.5 4.5 4.5L19 7.5' }],
		close: [{ d: 'M6.5 6.5l11 11M17.5 6.5l-11 11' }],
		open: [{ d: 'm9.5 6 6 6-6 6' }],
		back: [{ d: 'm14.5 6-6 6 6 6' }],
		expand: [{ d: 'm6 9.5 6 6 6-6' }],
		edit: [
			{ d: 'M5 19l1-4.2 9.6-9.6a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L9.2 18z' },
			{ d: 'm13.6 7.2 3.2 3.2' }
		],
		suggest: [
			{ d: 'M11 4c.6 3.7 2.3 5.4 6 6-3.7.6-5.4 2.3-6 6-.6-3.7-2.3-5.4-6-6 3.7-.6 5.4-2.3 6-6z' },
			{ d: 'M18.5 15.5c.2 1.3.8 1.9 2 2-1.2.2-1.8.8-2 2-.2-1.2-.8-1.8-2-2 1.2-.1 1.8-.7 2-2z' }
		],
		filter: [{ d: 'M4 6h16l-6 7.5V19l-4-1.5v-4z' }],
		search: [{ cx: 11, cy: 11, r: 6.5 }, { d: 'm16 16 4 4' }],
		email: [{ x: 3.5, y: 5.5, w: 17, h: 13, rx: 3 }, { d: 'm4.5 7.5 7.5 5.5 7.5-5.5' }],
		drop: [{ d: 'M12 3.5s-5.5 6-5.5 10a5.5 5.5 0 0 0 11 0c0-4-5.5-10-5.5-10z' }],
		water: [
			{ d: 'M12 3.5s-5.5 6-5.5 10a5.5 5.5 0 0 0 11 0c0-4-5.5-10-5.5-10z' },
			{ d: 'M9.5 14.5c.9.8 1.7.8 2.5 0s1.6-.8 2.5 0' }
		],
		feeding: [
			{ d: 'm7 4.5 1.5 2M12 3.5v2.5M17 4.5l-1.5 2' },
			{ d: 'M4.5 10.5h15l-1.6 7.2a2 2 0 0 1-2 1.6H8.1a2 2 0 0 1-2-1.6z' }
		],
		health: [
			{ d: 'M12 19.5s-7.5-4.4-7.5-9.7A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4c0 5.3-7.5 9.7-7.5 9.7z' },
			{ d: 'M7.5 12.5H10l1.2-2 1.8 4 1.2-2h2.3' }
		],
		note: [{ d: 'M6 4h9l4 4v12H6z' }, { d: 'M15 4v4h4M9 13h7M9 16.5h5' }],
		male: [{ cx: 10, cy: 14, r: 5 }, { d: 'M13.6 10.4 19 5M14.5 5H19v4.5' }],
		female: [{ cx: 12, cy: 9.5, r: 5 }, { d: 'M12 14.5V21M9 18h6' }],
		warning: [
			{ d: 'M10.3 5.2a2 2 0 0 1 3.4 0l6.6 11.6a2 2 0 0 1-1.7 3H5.4a2 2 0 0 1-1.7-3z' },
			{ d: 'M12 10v4' },
			{ cx: 12, cy: 16.8, r: 0.5, fill: true }
		],
		upcoming: [{ cx: 12, cy: 12, r: 8 }, { d: 'M12 7.5V12l3 2' }],
		pedigree: [
			{ x: 9, y: 3.5, w: 6, h: 5, rx: 1.5 },
			{ x: 3.5, y: 15.5, w: 6, h: 5, rx: 1.5 },
			{ x: 14.5, y: 15.5, w: 6, h: 5, rx: 1.5 },
			{ d: 'M12 8.5V12M6.5 15.5V12h11v3.5' }
		],
		signOut: [{ d: 'M14 5h3.5A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5H14' }, { d: 'M10 8 6 12l4 4M6 12h9' }]
	} satisfies Record<string, Shape[]>;

	export type IconName = keyof typeof icons;

	const shapes: Record<IconName, Shape[]> = icons;
</script>

<script lang="ts">
	import type { ClassValue } from 'svelte/elements';

	let {
		name,
		size = 24,
		strokeWidth = 1.8,
		label,
		class: className
	}: {
		name: IconName;
		size?: number;
		strokeWidth?: number;
		/** Accessible name. Without one the icon is decorative and hidden from screen readers. */
		label?: string;
		class?: ClassValue;
	} = $props();
</script>

<svg
	viewBox="0 0 24 24"
	width={size}
	height={size}
	fill="none"
	stroke="currentColor"
	stroke-width={strokeWidth}
	stroke-linecap="round"
	stroke-linejoin="round"
	class={['shrink-0', className]}
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	{#each shapes[name] as shape, i (i)}
		{#if 'd' in shape}
			<path d={shape.d} fill={shape.fill ? 'currentColor' : undefined} />
		{:else if 'r' in shape}
			<circle cx={shape.cx} cy={shape.cy} r={shape.r} fill={shape.fill ? 'currentColor' : undefined} />
		{:else}
			<rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.rx} />
		{/if}
	{/each}
</svg>
