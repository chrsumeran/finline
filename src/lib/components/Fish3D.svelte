<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import FishSimpleIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import { bettaLook, type BettaTraits } from '#lib/fish3d/look.js';
	import type { BettaView } from '#lib/fish3d/view.js';
	import { cn } from '#lib/utils.js';

	let {
		traits,
		seed = '',
		label,
		class: className
	}: {
		traits: BettaTraits;
		/** Keeps a marble or koi fish's patches the same each time: its id. */
		seed?: string;
		/** What the model shows, for screen readers: "3D model of Ember". */
		label: string;
		/** The frame: its size, shape and corners. */
		class?: string;
	} = $props();

	let frame: HTMLElement;
	let canvas = $state<HTMLCanvasElement>();
	let view = $state<BettaView>();
	let failed = $state(false);

	const look = $derived(bettaLook(traits, seed));

	// three.js loads only where a fish is shown in 3D, and only in the browser.
	onMount(() => {
		let stopped = false;
		let stop = () => {};
		import('#lib/fish3d/view.js')
			.then(({ createBettaView }) => {
				if (stopped || !canvas) return;
				const created = createBettaView(canvas);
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

	$effect(() => view?.show(look));
	$effect(() => view?.setReducedMotion(prefersReducedMotion.current));
</script>

<!-- The same grey frame as a photo, so a 3D fish and a photo can take each other's place, shaded a
     little toward its edges like a studio backdrop, so white fins and white fish still show. -->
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
