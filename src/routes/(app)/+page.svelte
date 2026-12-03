<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import ArrowRightIcon from 'phosphor-svelte/lib/ArrowRightIcon';
	import EggIcon from 'phosphor-svelte/lib/EggIcon';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import GearSixIcon from 'phosphor-svelte/lib/GearSixIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import CareKindChip from '#lib/components/CareKindChip.svelte';
	import FishPhoto from '#lib/components/FishPhoto.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import SpawnsCard from '#lib/components/home/SpawnsCard.svelte';
	import TodayCard from '#lib/components/home/TodayCard.svelte';
	import WaterCard from '#lib/components/home/WaterCard.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { careKindLabel } from '#lib/care.js';
	import type { HomeReminder } from '#lib/home.js';
	import { describeDay, localTimeZone } from '#lib/today.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The server greets in the time zone the browser reported last visit; once the page is
	// running, the browser's own zone takes over (they only differ on a first visit or a trip).
	let browserTimeZone = $state<string>();
	onMount(() => {
		browserTimeZone = localTimeZone();
	});
	const day = $derived(describeDay(new Date(), browserTimeZone ?? data.timeZone));

	// Reminders ticked off on this page. The spawns card reads them too, so a spawn's next
	// reminder moves on the moment the last one is ticked.
	const done = new SvelteSet<string>();
	const next = $derived.by(() => {
		const bySpawn = new Map<string, HomeReminder>();
		for (const reminder of data.reminders) {
			if (reminder.spawn && !done.has(reminder.id) && !bySpawn.has(reminder.spawn.id)) {
				bySpawn.set(reminder.spawn.id, reminder);
			}
		}
		return bySpawn;
	});
</script>

<!-- Phones: Settings opens from here, as the tab bar has Tanks in its place. -->
<Button
	href="/settings"
	variant="ghost"
	size="icon"
	aria-label="Settings"
	class="absolute top-[calc(max(1.5rem,env(safe-area-inset-top))-0.625rem)] right-[max(0.375rem,env(safe-area-inset-right))] text-muted-foreground md:hidden"
>
	<GearSixIcon class="size-6" aria-hidden="true" />
</Button>

<PageHeader title={day.greeting} eyebrow={day.date} documentTitle="Home">
	{#snippet action()}
		<div class="flex flex-wrap items-center gap-2">
			<Button href="/spawns/new" variant="outline"><EggIcon aria-hidden="true" /> Plan a pairing</Button>
			<Button href="/logs"><PlusIcon aria-hidden="true" /> Log care</Button>
		</div>
	{/snippet}
</PageHeader>

<!-- Two columns from 1280px: what needs doing on the left, the tanks and fish on the right. -->
<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_384px]">
	<div class="flex min-w-0 flex-col gap-6">
		<TodayCard reminders={data.reminders} {done} evening={day.greeting === 'Good evening'} />
		<SpawnsCard spawns={data.spawns} {next} />
	</div>

	<div class="grid min-w-0 gap-6 md:grid-cols-2 xl:grid-cols-1">
		<WaterCard water={data.water} />

		<SectionCard title="Your fish">
			{#snippet meta()}
				{#if data.activeFish > 0}
					<!-- Only the 384px column has room for the whole line. -->
					{data.activeFish} active <span class="hidden xl:inline">· newest photos</span>
				{/if}
			{/snippet}
			{#snippet action()}
				<Button href="/fish" variant="ghost" size="xs">
					View all <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
				</Button>
			{/snippet}
			{#if data.fish.length > 0}
				<ul class="grid grid-cols-3 gap-x-3 gap-y-3.5 px-5 pb-5">
					{#each data.fish as fish (fish.id)}
						<li class="min-w-0">
							<a href="/fish/{fish.id}" class="group flex flex-col gap-[7px] rounded-lg">
								<FishPhoto
									src={fish.photoUrl}
									class="aspect-[4/3] w-full rounded-lg"
									imageClass="motion-safe:group-hover:scale-103"
								/>
								<span class="truncate text-[13px]/[18px] font-medium">{fish.name}</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<Empty.Root class="gap-3 px-5 pt-2 pb-8">
					<Empty.Header>
						<Empty.Media variant="icon"><FishIcon aria-hidden="true" /></Empty.Media>
						<Empty.Title class="text-sm font-medium tracking-normal">No fish yet</Empty.Title>
						<Empty.Description>Your active fish show here with their latest photo.</Empty.Description>
					</Empty.Header>
					<Empty.Content>
						<Button href="/fish/new" size="sm"><PlusIcon aria-hidden="true" /> Add fish</Button>
					</Empty.Content>
				</Empty.Root>
			{/if}
		</SectionCard>

		<SectionCard title="Recent care" class="md:col-span-2 xl:col-span-1">
			{#snippet action()}
				<Button href="/logs" variant="ghost" size="xs">
					Open logs <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
				</Button>
			{/snippet}
			{#if data.care.length > 0}
				<ul class="px-5 pb-2">
					{#each data.care as log (log.id)}
						<li class="flex gap-3 border-t py-3 first:border-t-0 first:pt-0.5">
							<CareKindChip kind={log.kind} />
							<div class="min-w-0 flex-1">
								<p class="flex items-baseline gap-1.5 font-medium">
									<span class="min-w-0 truncate">
										{careKindLabel(log.kind)}
										{#if log.fish}<span class="font-normal text-muted-foreground">· {log.fish.name}</span>{/if}
									</span>
									<time
										datetime={log.logged_at}
										class="ms-auto shrink-0 font-mono text-xs font-normal text-muted-foreground">{log.when}</time
									>
								</p>
								{#if log.note}
									<p class="mt-0.5 line-clamp-2 text-[13px]/[18px] text-muted-foreground">{log.note}</p>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="px-5 pb-5 text-[13px]/[18px] text-muted-foreground">Nothing logged yet.</p>
			{/if}
		</SectionCard>
	</div>
</div>
