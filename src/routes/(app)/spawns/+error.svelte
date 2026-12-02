<script lang="ts">
	import ErrorState from '#lib/components/ErrorState.svelte';
</script>

<!-- Here, rather than above /spawns, so the list of spawns stays beside it. -->
<ErrorState
	notFound={{
		title: 'Spawn not found',
		description: 'It may have been deleted, or this link came from an old reminder. Your other spawns are in the list.',
		href: '/spawns',
		label: 'Go to Spawns'
	}}
/>
