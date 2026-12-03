<script lang="ts">
	import View3D from './View3D.svelte';
	import { bettaLook, type BettaTraits } from '#lib/fish3d/look.js';
	import type { BettaView } from '#lib/fish3d/view.js';

	let {
		traits,
		seed = '',
		label,
		class: className
	}: {
		traits: BettaTraits;
		/** Keeps a fish's fins and patches the same each time: its id. */
		seed?: string;
		/** What the model shows, for screen readers: "3D model of Ember". */
		label: string;
		/** The frame: its size, shape and corners. */
		class?: string;
	} = $props();

	let view = $state<BettaView>();
	const look = $derived(bettaLook(traits, seed));
	const create = async () => (await import('#lib/fish3d/view.js')).createBettaView;

	$effect(() => view?.show(look));
</script>

<View3D {create} bind:view {label} class={className} />
