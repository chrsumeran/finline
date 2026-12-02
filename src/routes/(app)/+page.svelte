<script lang="ts">
	import { onMount } from 'svelte';
	import EmptyCard from '#lib/components/EmptyCard.svelte';
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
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
</script>

<PageHeader title={day.greeting} eyebrow={day.date} documentTitle="Home" />

<div class="flex flex-col gap-[22px] lg:flex-row lg:flex-wrap lg:items-start lg:gap-8">
	<div class="flex min-w-0 flex-col gap-[22px] lg:flex-[3_1_32.5rem] lg:gap-7">
		<section aria-labelledby="today-heading" class="flex flex-col gap-2.5">
			<h2 id="today-heading" class="text-h2">Today</h2>
			{@render quietRow('reminder', 'Nothing due today', 'Reminders from your spawns will show up here.')}
		</section>

		<section aria-labelledby="spawns-heading" class="flex flex-col gap-2.5">
			<h2 id="spawns-heading" class="text-h2">Spawns</h2>
			{@render quietRow('spawns', 'No spawns in progress', 'Spawns you follow will show their current stage here.')}
		</section>
	</div>

	<section aria-labelledby="fish-heading" class="flex min-w-0 flex-col gap-2.5 lg:flex-[2_1_21.25rem]">
		<h2 id="fish-heading" class="text-h2">Your fish</h2>
		<EmptyCard title="No fish yet" body="Your active fish will appear here with their latest photo." />
	</section>
</div>

{#snippet quietRow(icon: IconName, title: string, body: string)}
	<div class="flex items-center gap-3 rounded-xl border border-line py-2.5 pr-3 pl-3.5">
		<span class="grid size-10 shrink-0 place-items-center rounded-tile bg-surface text-fg-muted">
			<Icon name={icon} size={22} />
		</span>
		<div class="flex min-w-0 flex-col gap-px">
			<p class="text-[15px]/5 font-extrabold">{title}</p>
			<p class="text-[13px]/[18px] font-semibold text-pretty text-fg-muted">{body}</p>
		</div>
	</div>
{/snippet}
