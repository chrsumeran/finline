<script lang="ts">
	import View3D from './View3D.svelte';
	import { bettaLook, type BettaTraits } from '#lib/fish3d/look.js';
	import type { PairView } from '#lib/fish3d/view.js';

	type Fish = BettaTraits & { id: string; name: string };

	let {
		sire,
		dam,
		class: className
	}: {
		sire: Fish;
		dam: Fish;
		/** The frame: its size, shape and corners. */
		class?: string;
	} = $props();

	let view = $state<PairView>();
	// Each fish as it looks on its own page, its fins its own. Its sex is left as recorded: a fish
	// not yet sexed keeps the full fins it has there, even when picked as the dam.
	const male = $derived(bettaLook(sire, sire.id));
	const female = $derived(bettaLook(dam, dam.id));
	const create = async () => (await import('#lib/fish3d/view.js')).createPairView;

	$effect(() => view?.show(male, female));
</script>

<!-- Two bettas circling each other, as a pair does before spawning. -->
<View3D {create} bind:view label="{sire.name} and {dam.name} circling each other, in 3D" class={className} />
