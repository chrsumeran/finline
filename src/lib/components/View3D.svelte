<script lang="ts" generics="V extends View">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import FishSimpleIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import type { View } from '#lib/fish3d/view.js';
	import { cn } from '#lib/utils.js';

	let {
		create,
		view = $bindable(),
		label,
		class: className
	}: {
		/** Loads the 3D code and makes the view on the canvas. */
		create: () => Promise<(canvas: HTMLCanvasElement) => V>;
		/** The view, once it's ready. */
		view?: V;
		/** What it shows, for screen readers. */
		label: string;
		/** The frame: its size, shape and corners. */
		class?: string;
	} = $props();

	let frame: HTMLElement;
	let canvas = $state<HTMLCanvasElement>();
	let failed = $state(false);

	// three.js loads only where something is shown in 3D, and only in the browser.
	onMount(() => {
		let stopped = false;
		let stop = () => {};
		create()
			.then((make) => {
				if (stopped || !canvas) return;
				const created = make(canvas);
				const resize = new ResizeObserver(([entry]) => {
					created.resize(entry.contentRect.width, entry.contentRect.height);
				});
				resize.observe(frame);
				const visible = new IntersectionObserver(([entry]) => created.setActive(entry.isIntersecting));
				visible.observe(frame);
				stop = () => {
					resize.disconnect();
					visible.disconnect();
					created.dispose();
					view = undefined;
				};
				view = created;
			})
			.catch(() => {
				// No WebGL here, or the 3D code didn't load.
				failed = true;
			});
		return () => {
			stopped = true;
			stop();
		};
	});

	$effect(() => view?.setReducedMotion(prefersReducedMotion.current));
</script>

<!-- The same grey frame as a photo, so 3D and a photo can take each other's place, shaded a little
     toward its edges like a studio backdrop, so white fins and white fish still show. -->
<div
	bind:this={frame}
	data-slot="fish-3d"
	role="img"
	aria-label={label}
	style:background="radial-gradient(ellipse at 50% 45%, color-mix(in oklab, var(--muted), black 3%) 25%, color-mix(in oklab, var(--muted), black 16%))"
	class={cn(
		'relative flex items-center justify-center overflow-hidden bg-muted text-muted-foreground after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_1px_var(--photo-ring)]',
		className
	)}
>
	{#if failed}
		<span class="flex flex-col items-center gap-1.5 px-4 text-center text-xs">
			<FishSimpleIcon class="size-7 opacity-55" aria-hidden="true" />
			3D isn't available in this browser
		</span>
	{:else}
		<canvas
			bind:this={canvas}
			class={cn(
				'absolute inset-0 block size-full cursor-grab transition-opacity duration-300 active:cursor-grabbing motion-reduce:transition-none',
				!view && 'opacity-0'
			)}
		></canvas>
		<span
			class={cn(
				'pointer-events-none absolute bottom-2.5 left-3 text-xs text-muted-foreground transition-opacity duration-300',
				!view && 'opacity-0'
			)}
			aria-hidden="true">Drag to turn</span
		>
	{/if}
</div>
