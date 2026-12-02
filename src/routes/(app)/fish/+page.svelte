<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
</script>

<PageHeader title="Fish" />

<EmptyState
	scene="fish"
	title="No fish yet"
	body="Each betta will get a profile with its photos. The app will suggest color and fin tags, and you pick the right ones."
/>
