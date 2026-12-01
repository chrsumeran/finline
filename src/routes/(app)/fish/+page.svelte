<script lang="ts">
	import FishIcon from 'phosphor-svelte/lib/FishIcon';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
</script>

<PageHeader title="Fish" subtitle="Everyone in your fish room." />

<EmptyState
	icon={FishIcon}
	title="No fish yet"
	body="Each fish will get a profile with photos, traits, hidden genes and lineage."
/>
