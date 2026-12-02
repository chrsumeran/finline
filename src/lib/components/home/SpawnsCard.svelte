<script lang="ts">
	import ArrowRightIcon from 'phosphor-svelte/lib/ArrowRightIcon';
	import CaretRightIcon from 'phosphor-svelte/lib/CaretRightIcon';
	import EggIcon from 'phosphor-svelte/lib/EggIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import PairAvatars from '#lib/components/PairAvatars.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import StageTracker from '#lib/components/StageTracker.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import type { HomeReminder, HomeSpawn } from '#lib/home.js';
	import { shortReminderTitle } from '#lib/reminders.js';

	let {
		spawns,
		next
	}: {
		spawns: HomeSpawn[];
		/** Each spawn's next open reminder. */
		next: Map<string, HomeReminder>;
	} = $props();
</script>

<SectionCard title="Spawns in progress">
	{#snippet meta()}
		{#if spawns.length > 0}{spawns.length}{/if}
	{/snippet}
	{#snippet action()}
		<Button href="/spawns" variant="ghost" size="xs">
			View all <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
		</Button>
	{/snippet}

	{#if spawns.length > 0}
		<ul class="px-2 pb-2">
			{#each spawns as spawn (spawn.id)}
				{@const reminder = next.get(spawn.id)}
				<li>
					<!-- Phones list the stage and the next reminder under the name; from 768px they get columns. -->
					<a
						href="/spawns/{spawn.id}"
						class="grid grid-cols-[64px_minmax(0,1fr)_16px] items-center gap-x-3 gap-y-2.5 rounded-lg p-3 transition-colors duration-100 hover:bg-muted md:grid-cols-[64px_minmax(0,1fr)_128px_164px_16px] md:gap-4"
					>
						<PairAvatars photos={spawn.photos} size="lg" />
						<span class="flex min-w-0 flex-col gap-0.5">
							<span class="truncate font-medium">{spawn.name}</span>
							{#if spawn.progress}
								<span class="truncate text-[13px]/[18px] text-muted-foreground">{spawn.progress}</span>
							{/if}
						</span>
						<span class="col-span-2 col-start-2 flex min-w-0 flex-col gap-2 md:contents">
							<StageTracker status={spawn.status} class="flex-row items-center gap-2.5 md:flex-col md:items-start md:gap-[7px]" />
							<span class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 md:flex-col md:flex-nowrap md:items-start md:gap-[3px]">
								{#if reminder}
									<span class="max-w-full truncate text-[13px]/[18px] text-ink-soft">{shortReminderTitle(reminder.title)}</span>
									{#if reminder.overdue}
										<Badge variant="destructive"><WarningCircleIcon aria-hidden="true" /> Overdue</Badge>
									{:else if reminder.due}
										<Badge variant="warning">Today</Badge>
									{:else}
										<span class="font-mono text-xs text-muted-foreground">{reminder.when}</span>
									{/if}
								{:else if spawn.status === 'conditioning'}
									<!-- Phones keep just the hint. -->
									<span class="hidden text-[13px]/[18px] text-ink-soft md:inline">No reminders</span>
									<span class="max-w-full truncate text-[13px]/[18px] text-ink-soft md:text-xs md:text-muted-foreground">
										Spawn when she’s ready
									</span>
								{:else}
									<span class="text-[13px]/[18px] text-ink-soft">No reminders</span>
								{/if}
							</span>
						</span>
						<CaretRightIcon
							class="col-start-3 row-start-1 size-4 text-muted-foreground md:col-start-auto md:row-start-auto"
							aria-hidden="true"
						/>
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<Empty.Root class="gap-3 px-5 pt-2 pb-8">
			<Empty.Header>
				<Empty.Media variant="icon"><EggIcon aria-hidden="true" /></Empty.Media>
				<Empty.Title class="text-sm font-medium tracking-normal">No spawns in progress</Empty.Title>
				<Empty.Description>Spawns you follow show their stage and next reminder here.</Empty.Description>
			</Empty.Header>
			<Empty.Content>
				<Button href="/spawns/new" size="sm" variant="outline">Plan a pairing</Button>
			</Empty.Content>
		</Empty.Root>
	{/if}
</SectionCard>
