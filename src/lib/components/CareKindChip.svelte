<script lang="ts" module>
	import BowlFoodIcon from 'phosphor-svelte/lib/BowlFoodIcon';
	import DropIcon from 'phosphor-svelte/lib/DropIcon';
	import FirstAidKitIcon from 'phosphor-svelte/lib/FirstAidKitIcon';
	import NotePencilIcon from 'phosphor-svelte/lib/NotePencilIcon';

	/** Each kind of care entry has an icon and a color, kept the same wherever entries show. */
	const kinds = {
		water_change: { icon: DropIcon, class: 'bg-kind-water-tint text-kind-water-ink' },
		feeding: { icon: BowlFoodIcon, class: 'bg-kind-feeding-tint text-kind-feeding-ink' },
		health: { icon: FirstAidKitIcon, class: 'bg-kind-health-tint text-kind-health-ink' },
		note: { icon: NotePencilIcon, class: 'bg-kind-note-tint text-kind-note-ink' }
	} as const;
</script>

<script lang="ts">
	import { cn } from '#lib/utils.js';

	let { kind, class: className }: { kind: string; class?: string } = $props();

	const style = $derived(kinds[kind as keyof typeof kinds] ?? kinds.note);
</script>

<!-- The kind's label is always written beside it, so the chip is decoration. -->
<span class={cn('grid size-7 shrink-0 place-items-center rounded-lg', style.class, className)} aria-hidden="true">
	<style.icon class="size-4" />
</span>
