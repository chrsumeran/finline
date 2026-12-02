<script lang="ts">
	import EggIcon from 'phosphor-svelte/lib/EggIcon';
	import GenderFemaleIcon from 'phosphor-svelte/lib/GenderFemaleIcon';
	import GenderMaleIcon from 'phosphor-svelte/lib/GenderMaleIcon';
	import FishPhoto from './FishPhoto.svelte';
	import { Badge } from './ui/badge/index.js';
	import { carriesDoubleTail, statusLabel, traitSummary, type FishListItem } from '#lib/fish.js';
	import { shortAge } from '#lib/format.js';
	import { cn } from '#lib/utils.js';

	let {
		fish,
		today,
		class: className
	}: {
		fish: FishListItem;
		/** Today's calendar day where the breeder is, for the fish's age. */
		today: string;
		class?: string;
	} = $props();

	const summary = $derived(traitSummary(fish));
	const age = $derived(fish.birth_date ? shortAge(fish.birth_date, today) : undefined);
	const active = $derived(fish.status === 'active');
	const carrier = $derived(!fish.double_tail && carriesDoubleTail(fish));
</script>

<!-- Sold, deceased and culled fish sit back a little: the page's own color, a greyer photo. -->
<a
	href="/fish/{fish.id}"
	class={cn(
		'group flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border shadow-xs transition-colors duration-100 hover:border-line-strong dark:shadow-none',
		active ? 'bg-card' : 'bg-page',
		className
	)}
>
	<FishPhoto
		src={fish.photoUrl}
		class="aspect-[4/3] w-full rounded-none after:shadow-[inset_0_-1px_0_var(--border)]"
		imageClass={cn('motion-safe:group-hover:scale-103', !active && 'grayscale-65')}
		emptyLabel="No photo yet"
	/>
	<span class="flex flex-1 flex-col gap-1 px-3.5 pt-3 pb-3.5">
		<span class="flex min-w-0 items-center gap-1.5">
			<span class="truncate font-semibold">{fish.name}</span>
			{#if fish.sex === 'male'}
				<GenderMaleIcon class="size-3.5 shrink-0 text-muted-foreground" aria-label="Male" />
			{:else if fish.sex === 'female'}
				<GenderFemaleIcon class="size-3.5 shrink-0 text-muted-foreground" aria-label="Female" />
			{/if}
			{#if age && active}
				<span class="ms-auto shrink-0 font-mono text-xs text-muted-foreground">{age}</span>
			{/if}
		</span>
		<span class="line-clamp-2 text-[13px]/[18px] text-muted-foreground">{summary || 'No traits yet'}</span>
		{#if !active || carrier}
			<span class="mt-1 flex flex-wrap gap-1.5">
				{#if !active}
					<Badge variant="outline">{statusLabel(fish.status)}</Badge>
				{/if}
				{#if carrier}
					<Badge variant="gene">Carries double tail</Badge>
				{/if}
			</span>
		{/if}
		{#if fish.from || fish.source}
			<span class="mt-auto flex min-w-0 items-center gap-1.5 pt-2 text-xs text-muted-foreground">
				{#if fish.from}
					<EggIcon class="size-3.5 shrink-0" aria-hidden="true" />
					<span class="truncate">From {fish.from}</span>
				{:else}
					<span class="truncate">{fish.source}</span>
				{/if}
			</span>
		{/if}
	</span>
</a>
