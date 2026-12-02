<script lang="ts">
	import { page } from '$app/state';
	import Buddy from '#lib/components/Buddy.svelte';
	import { Button } from '#lib/components/ui/button/index.js';

	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? 'Not found' : 'Error'} · Betta Breeder</title>
</svelte:head>

<main class="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-[26px] px-6 py-12 text-center">
	<div class="relative aspect-[300/220] w-full max-w-[300px]" aria-hidden="true">
		<svg viewBox="0 0 300 220" class="absolute inset-0 size-full">
			<circle cx="150" cy="118" r="96" class="fill-primary-soft" />
			<path
				d="M54 64c16 6 32 6 48 0s32-6 48 0 32 6 48 0 32-6 48 0"
				fill="none"
				class="stroke-primary"
				stroke-width="2.5"
				stroke-linecap="round"
				opacity=".6"
			/>
			<g fill="none" class="stroke-primary" stroke-width="2" opacity=".55">
				<circle cx="88" cy="132" r="5" />
				<circle cx="78" cy="116" r="3.5" />
				<circle cx="84" cy="102" r="2.5" />
			</g>
		</svg>
		<!-- On a 404 the fish turns tail and swims off. -->
		<div class="absolute top-[42%] left-[30%] w-[46%] motion-safe:animate-drift">
			<Buddy flip={notFound} />
		</div>
	</div>

	<div class="flex flex-col gap-2">
		<h1 class="text-h1">{notFound ? 'This page swam away' : 'Something went wrong'}</h1>
		<p class="text-body text-balance text-muted-foreground">
			{notFound ? "There's nothing at this address in your fish room." : (page.error?.message ?? 'Please try again.')}
		</p>
	</div>

	<Button href="/" class="w-full max-w-xs">Back home</Button>
</main>
