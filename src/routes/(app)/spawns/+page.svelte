<script lang="ts">
	import EggCrackIcon from 'phosphor-svelte/lib/EggCrackIcon';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
</script>

<PageHeader title="Spawns" subtitle="Plan pairings and follow each spawn." />

<EmptyState
	icon={EggCrackIcon}
	title="No spawns yet"
	body="The pair planner and spawn timeline will live here."
/>
