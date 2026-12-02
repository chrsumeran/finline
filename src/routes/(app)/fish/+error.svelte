<script lang="ts">
	import { page } from '$app/state';
	import ErrorState from '#lib/components/ErrorState.svelte';

	// A missing photo leads back to its fish's other photos; a missing fish, to the rest of them.
	const photo = $derived(page.error?.message === 'Photo not found' && page.params.id);
</script>

<!-- Here, rather than above /fish, so the list of fish stays beside it. -->
<ErrorState
	notFound={photo
		? {
				title: 'Photo not found',
				description: 'It may have been deleted, or this link is out of date. The fish’s other photos are on its page.',
				href: `/fish/${photo}`,
				label: 'Go to the fish'
			}
		: {
				title: 'Fish not found',
				description: 'It may have been deleted, or this link is out of date. Your other fish are in the list.',
				href: '/fish',
				label: 'Go to Fish'
			}}
/>
