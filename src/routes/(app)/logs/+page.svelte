<script lang="ts">
	import ClipboardTextIcon from 'phosphor-svelte/lib/ClipboardTextIcon';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
</script>

<PageHeader title="Logs" subtitle="Water changes, feeding and health notes." />

<EmptyState
	icon={ClipboardTextIcon}
	title="No logs yet"
	body="Quick care logs, for one fish or the whole setup, will live here."
/>
