<script lang="ts">
	import { page } from '$app/state';
	import CompassIcon from 'phosphor-svelte/lib/CompassIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';

	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? 'Page not found' : 'Error'} · Betta Breeder</title>
</svelte:head>

<main class="flex min-h-svh p-6">
	<Empty.Root>
		<Empty.Header>
			<Empty.Media variant="icon">
				{#if notFound}
					<CompassIcon aria-hidden="true" />
				{:else}
					<WarningCircleIcon aria-hidden="true" />
				{/if}
			</Empty.Media>
			<Empty.Title><h1>{notFound ? 'Page not found' : 'Something went wrong'}</h1></Empty.Title>
			<Empty.Description>
				{notFound
					? "This page doesn't exist or was moved. Check the address, or go back to Home."
					: (page.error?.message ?? 'Please try again.')}
			</Empty.Description>
		</Empty.Header>
		<Empty.Content class="flex-row justify-center gap-2">
			{#if !notFound}
				<Button variant="outline" onclick={() => location.reload()}>Try again</Button>
			{/if}
			<Button href="/">Go to Home</Button>
		</Empty.Content>
	</Empty.Root>
</main>
