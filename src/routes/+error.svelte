<script lang="ts">
	import { page } from '$app/state';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
</script>

<svelte:head>
	<title>{page.status === 404 ? 'Not found' : 'Error'} · Betta Breeder</title>
</svelte:head>

<main class="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
	<span class="mb-5 grid size-16 place-items-center rounded-full bg-coral-soft text-coral">
		<WarningCircleIcon size={32} weight="duotone" />
	</span>
	<h1 class="text-2xl font-bold">
		{page.status === 404 ? 'This page swam away' : 'Something went wrong'}
	</h1>
	{#if page.status !== 404 && page.error?.message}
		<p class="mt-2 text-ink-muted">{page.error.message}</p>
	{/if}
	<a href="/" class="btn btn-primary mt-8">Back home</a>
</main>
