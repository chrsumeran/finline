<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import CubeTransparentIcon from 'phosphor-svelte/lib/CubeTransparentIcon';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import { isItemKind, type ItemKind } from '#lib/tanks/catalog.js';
	import type { TankLayout } from '#lib/tanks/layout.js';
	import type { EditorEvents, TankEditor } from '#lib/tanks3d/editor.js';
	import { cn } from '#lib/utils.js';
	import { PIECE_DRAG_TYPE } from './drag.js';

	let {
		layout,
		events,
		editor = $bindable(),
		label,
		ondroppiece,
		children,
		class: className
	}: {
		/** The tank as it is when the 3D view starts. Later changes go to the editor directly. */
		layout: TankLayout;
		events: EditorEvents;
		/** The editor, once three.js has loaded and the tank is built. */
		editor?: TankEditor;
		/** What the view shows and how to use it, for screen readers. */
		label: string;
		/** A piece from the library let go over the tank, at that point on the canvas. */
		ondroppiece?: (kind: ItemKind, point: { x: number; y: number }) => void;
		/** Controls laid over the view. */
		children?: Snippet;
		class?: string;
	} = $props();

	let frame: HTMLElement;
	let canvas = $state<HTMLCanvasElement>();
	let failed = $state(false);
	let dropping = $state(false);

	// three.js loads only on this page, and only in the browser.
	onMount(() => {
		let stopped = false;
		let stop = () => {};
		import('#lib/tanks3d/editor.js')
			.then(({ createTankEditor }) => {
				if (stopped || !canvas) return;
				const created = createTankEditor(
					canvas,
					untrack(() => layout),
					{
						change: (...args) => events.change(...args),
						select: (id) => events.select(id),
						anchor: (point) => events.anchor(point),
						view: (name) => events.view?.(name)
					}
				);
				const rect = frame.getBoundingClientRect();
				created.resize(rect.width, rect.height);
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
					editor = undefined;
				};
				editor = created;
			})
			.catch((error) => {
				// No WebGL here, or the 3D code didn't load.
				console.error('Could not start the tank editor', error);
				failed = true;
			});
		return () => {
			stopped = true;
			stop();
		};
	});

	$effect(() => editor?.setReducedMotion(prefersReducedMotion.current));

	const carriesPiece = (event: DragEvent) => event.dataTransfer?.types.includes(PIECE_DRAG_TYPE) ?? false;
</script>

<!-- The tank on a soft studio backdrop. Pieces dragged in from the library land where they're let go. -->
<div
	bind:this={frame}
	data-slot="tank-viewport"
	style:background="radial-gradient(ellipse 90% 80% at 50% 38%, var(--card), color-mix(in oklab, var(--muted), black 6%))"
	class={cn('relative overflow-hidden bg-muted', className)}
	role="presentation"
	ondragenter={(event) => {
		if (carriesPiece(event)) dropping = true;
	}}
	ondragover={(event) => {
		if (!carriesPiece(event) || !editor) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
	}}
	ondragleave={(event) => {
		if (!frame.contains(event.relatedTarget as Node | null)) dropping = false;
	}}
	ondrop={(event) => {
		dropping = false;
		const kind = event.dataTransfer?.getData(PIECE_DRAG_TYPE);
		if (!isItemKind(kind)) return;
		event.preventDefault();
		const rect = frame.getBoundingClientRect();
		ondroppiece?.(kind, { x: event.clientX - rect.left, y: event.clientY - rect.top });
	}}
>
	{#if failed}
		<div class="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
			<CubeTransparentIcon class="size-8 text-muted-foreground" aria-hidden="true" />
			<p class="font-medium">3D isn’t available in this browser</p>
			<p class="max-w-sm text-sm text-muted-foreground">
				The tank planner draws with WebGL. Try another browser, or turn on hardware acceleration in this one.
			</p>
		</div>
	{:else}
		<!-- Focusable, so the arrow keys can move the picked piece. An application handles its own keys,
		     which ARIA expects it to take focus for; Svelte's check counts the role as static. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			role="application"
			tabindex="0"
			aria-label={label}
			aria-roledescription="3D tank"
			onpointerdown={(event) => event.currentTarget.focus({ preventScroll: true })}
			class="absolute inset-0 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
		>
			<canvas
				bind:this={canvas}
				class={cn(
					'block size-full transition-opacity duration-300 motion-reduce:transition-none',
					!editor && 'opacity-0'
				)}
			></canvas>
		</div>
		{#if !editor}
			<div class="pointer-events-none absolute inset-0 flex items-center justify-center">
				<FishLoader size={48} label="Building the tank" class="flex-col gap-2 text-[13px]/[18px] text-muted-foreground" />
			</div>
		{/if}
		{#if dropping}
			<div
				class="pointer-events-none absolute inset-2 rounded-lg border-2 border-dashed border-primary/60 bg-primary/5"
				aria-hidden="true"
			></div>
		{/if}
		{#if editor}
			{@render children?.()}
		{/if}
	{/if}
</div>
