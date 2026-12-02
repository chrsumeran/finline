<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { MediaQuery } from 'svelte/reactivity';
	import { scale } from 'svelte/transition';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import { goto } from '$app/navigation';
	import FishCard from '#lib/components/FishCard.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { dayKey } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const active = $derived(data.fishList.filter((fish) => fish.status === 'active'));
	const inactive = $derived(data.fishList.filter((fish) => fish.status !== 'active'));
	let view = $state<'active' | 'all'>('active');
	// All adds the sold, deceased and culled fish after the active ones, so the active ones stay put.
	const shown = $derived(view === 'all' ? [...active, ...inactive] : active);
	const today = $derived(dayKey(new Date(), data.timeZone));

	// The active fish by sex, for the line beside the switch.
	const mix = $derived(
		[
			{ count: active.filter((fish) => fish.sex === 'male').length, label: 'male' },
			{ count: active.filter((fish) => fish.sex === 'female').length, label: 'female' },
			{ count: active.filter((fish) => fish.sex !== 'male' && fish.sex !== 'female').length, label: 'not sexed yet' }
		].filter((group) => group.count > 0)
	);

	// The fish that All adds come in and go out with a small scale and fade.
	const extraIn = () =>
		prefersReducedMotion.current ? { duration: 100, start: 1 } : { duration: 200, start: 0.98, easing: cubicOut };
	const extraOut = () =>
		prefersReducedMotion.current ? { duration: 100, start: 1 } : { duration: 150, start: 0.98 };

	// From 1024px the list beside the page already shows every fish, so Fish opens the one at
	// the top of it instead of listing them all again. Phones and tablets, and a desktop with the
	// list hidden, keep this page. The URL is replaced, so Back skips it.
	const sidebar = Sidebar.useSidebar();
	const listBeside = new MediaQuery('min-width: 64rem', false);
	const first = $derived(active[0] ?? data.fishList[0]);
	$effect(() => {
		if (listBeside.current && sidebar.open && first) goto(`/fish/${first.id}`, { replace: true });
	});
</script>

<!-- While it opens the first fish, a page loaded at that width shows nothing rather than flashing. -->
<div class={['flex flex-col', sidebar.open && first && 'lg:hidden']}>
	<PageHeader title="Fish" description="Every betta you keep, with its newest photo.">
		{#snippet action()}
			{#if data.fishList.length > 0}
				<Button href="/fish/new"><PlusIcon aria-hidden="true" /> Add fish</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if data.fishList.length === 0}
		<Empty.Root class="border">
			<Empty.Header>
				<Empty.Media variant="icon"><FishIcon aria-hidden="true" /></Empty.Media>
				<Empty.Title><h2>No fish yet</h2></Empty.Title>
				<Empty.Description>
					Each betta gets a profile with its photos. The app suggests color and fin tags, and you pick the right
					ones.
				</Empty.Description>
			</Empty.Header>
			<Empty.Content>
				<Button href="/fish/new"><PlusIcon aria-hidden="true" /> Add your first fish</Button>
			</Empty.Content>
		</Empty.Root>
	{:else}
		<div class="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
			<Segmented
				bind:value={view}
				label="Which fish"
				options={[
					{ value: 'active', label: 'Active', count: active.length },
					{ value: 'all', label: 'All', count: data.fishList.length }
				]}
			/>
			{#if mix.length > 0}
				<p class="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px]/[18px] text-muted-foreground">
					{#each mix as group (group.label)}
						<span><b class="font-medium text-ink-soft tabular-nums">{group.count}</b> {group.label}</span>
					{/each}
				</p>
			{/if}
		</div>

		{#if shown.length > 0}
			<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4" aria-label="Fish">
				{#each shown as fish (fish.id)}
					{#if fish.status === 'active'}
						<li class="flex min-w-0"><FishCard {fish} {today} /></li>
					{:else}
						<li class="flex min-w-0" in:scale={extraIn()} out:scale={extraOut()}>
							<FishCard {fish} {today} />
						</li>
					{/if}
				{/each}
			</ul>
		{:else}
			<p class="py-8 text-center text-muted-foreground">
				No active fish. Sold, deceased and culled fish are under All.
			</p>
		{/if}
	{/if}
</div>
