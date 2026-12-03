<script lang="ts">
	import ErrorState from '#lib/components/ErrorState.svelte';
</script>

<ErrorState
	notFound={{
		title: 'Tank not found',
		description: 'It may have been deleted, or this link is out of date. Your other tanks are on Tanks.',
		href: '/tanks',
		label: 'Go to Tanks'
	}}
/>
