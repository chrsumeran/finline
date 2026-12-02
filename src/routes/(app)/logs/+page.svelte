<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
</script>

<PageHeader title="Logs" />

<EmptyState
	scene="logs"
	title="No logs yet"
	body="Water changes, feedings and health notes, for one fish or the whole rack, will collect here."
/>
