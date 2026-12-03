<script lang="ts">
	import { page } from '$app/state';
	import FinlineLogo from '#lib/components/FinlineLogo.svelte';
	import Fish3D from '#lib/components/Fish3D.svelte';
	import FishPhoto from '#lib/components/FishPhoto.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { sexLabel, traitSummary } from '#lib/fish.js';
	import { ageFrom, dayKey } from '#lib/format.js';
	import { bannerPath, shareDescription } from '#lib/share.js';
	import { DOUBLE_TAIL, TRAIT_KINDS, TRAITS, traitLabel } from '#lib/traits.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const fish = $derived(data.fish);
	const latest = $derived(data.photos[0]);
	const today = $derived(dayKey(new Date(), data.timeZone));
	const age = $derived(fish.birth_date ? ageFrom(fish.birth_date, today) : undefined);
	const eyebrow = $derived([fish.sex === 'unknown' ? undefined : sexLabel(fish.sex), age].filter(Boolean).join(' · '));
	const description = $derived(shareDescription(fish));
	const banner = $derived(new URL(bannerPath(data.token), page.url.origin).href);
	// The latest photo, or the fish in 3D from its traits.
	let hero = $state<'photo' | '3d'>('photo');
</script>

<svelte:head>
	<title>{fish.name} · Finline</title>
	<meta name="description" content={description} />
	<!-- Shared by its owner, not published: keep it out of search results. -->
	<meta name="robots" content="noindex, nofollow" />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Finline" />
	<meta property="og:title" content={fish.name} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={page.url.href} />
	<meta property="og:image" content={banner} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="{fish.name}, a betta, on Finline" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={fish.name} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={banner} />
</svelte:head>

<div
	class="min-h-svh bg-muted pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] dark:bg-background"
>
	<header class="mx-auto flex h-16 max-w-4xl items-center px-4 md:px-6">
		<a href="/" class="flex items-center gap-2.5 rounded-md font-semibold">
			<FinlineLogo class="size-7" />
			Finline
		</a>
	</header>

	<main class="mx-auto flex max-w-4xl flex-col gap-6 px-4 pb-12 md:px-6">
		<div class="flex flex-col gap-1">
			{#if eyebrow}<p class="text-sm text-muted-foreground">{eyebrow}</p>{/if}
			<h1 class="text-3xl font-semibold tracking-tight text-balance">{fish.name}</h1>
			{#if traitSummary(fish)}<p class="text-muted-foreground">{traitSummary(fish)}</p>{/if}
		</div>

		<div class="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
			<div class="flex min-w-0 flex-col gap-6">
				<div class="relative">
					{#if latest && hero === 'photo'}
						<FishPhoto src={latest} alt="{fish.name}, the latest photo" class="aspect-[4/3] w-full rounded-xl" loading="eager" />
					{:else}
						<Fish3D traits={fish} seed={fish.id} label="3D model of {fish.name}" class="aspect-[4/3] w-full rounded-xl" />
					{/if}
					{#if latest}
						<Segmented
							bind:value={hero}
							options={[
								{ value: 'photo', label: 'Photo' },
								{ value: '3d', label: '3D' }
							]}
							label="Show"
							class="absolute top-3 right-3 shadow-xs ring-1 ring-foreground/5"
						/>
					{/if}
				</div>

				{#if data.photos.length > 1}
					<section aria-labelledby="photos-heading" class="flex flex-col gap-3">
						<h2 id="photos-heading" class="font-semibold">
							Photos <span class="font-normal text-muted-foreground tabular-nums">{data.photos.length}</span>
						</h2>
						<ul class="grid grid-cols-3 gap-2 sm:grid-cols-4">
							{#each data.photos as src, i (src)}
								<li><FishPhoto {src} alt="{fish.name}, photo {i + 1}" class="aspect-square w-full rounded-lg" /></li>
							{/each}
						</ul>
					</section>
				{/if}
			</div>

			<div class="flex flex-col gap-6">
				<Card.Root>
					<Card.Header>
						<Card.Title><h2>Traits</h2></Card.Title>
					</Card.Header>
					<Card.Content>
						<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5">
							{#each TRAIT_KINDS as kind (kind)}
								{@render row(TRAITS[kind].label, traitLabel(kind, fish[kind]))}
							{/each}
							{@render row(DOUBLE_TAIL.label, fish.double_tail ? 'Yes' : 'No')}
						</dl>
					</Card.Content>
				</Card.Root>

				{#if fish.parents}
					<Card.Root>
						<Card.Header>
							<Card.Title><h2>Parents</h2></Card.Title>
						</Card.Header>
						<Card.Content>
							<dl class="flex flex-col gap-3">
								{@render parent('Sire', fish.parents.sire)}
								{@render parent('Dam', fish.parents.dam)}
							</dl>
						</Card.Content>
					</Card.Root>
				{/if}
			</div>
		</div>

		<p class="text-center text-sm text-muted-foreground">
			Shared from <a href="/" class="font-medium text-foreground underline-offset-4 hover:underline">Finline</a>, a record
			of bettas, spawns and bloodlines.
		</p>
	</main>
</div>

{#snippet row(label: string, value: string | undefined)}
	<dt class="text-muted-foreground">{label}</dt>
	<dd class={['text-right', value ? 'font-medium' : 'text-muted-foreground']}>{value ?? 'Not set'}</dd>
{/snippet}

{#snippet parent(role: string, fish: { name: string; tail_type: string | null; color: string | null; pattern: string | null })}
	<div class="flex flex-col gap-0.5">
		<dt class="text-xs text-muted-foreground">{role}</dt>
		<dd>
			<span class="font-medium">{fish.name}</span>
			{#if traitSummary({ ...fish, double_tail: false })}
				<span class="block text-sm text-muted-foreground">{traitSummary({ ...fish, double_tail: false })}</span>
			{/if}
		</dd>
	</div>
{/snippet}
