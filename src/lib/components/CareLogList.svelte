<script lang="ts">
	import type { Snippet } from 'svelte';
	import BowlFoodIcon from 'phosphor-svelte/lib/BowlFoodIcon';
	import DropIcon from 'phosphor-svelte/lib/DropIcon';
	import FirstAidKitIcon from 'phosphor-svelte/lib/FirstAidKitIcon';
	import NotePencilIcon from 'phosphor-svelte/lib/NotePencilIcon';
	import * as Item from '#lib/components/ui/item/index.js';
	import { careKindLabel } from '#lib/care.js';
	import { formatDate, formatTime } from '#lib/format.js';

	type Log = {
		id: string;
		kind: string;
		note: string | null;
		logged_at: string;
		fish?: { id: string; name: string } | null;
	};

	let {
		logs,
		timeZone,
		dates = false,
		actions
	}: {
		logs: Log[];
		timeZone: string;
		/**
		 * Show the date with the time, under the title, when the list isn't grouped by day. A fish's
		 * Care log card sits in a 20rem column, with no room for the whole timestamp beside the entry.
		 */
		dates?: boolean;
		actions?: Snippet<[Log]>;
	} = $props();

	const icons = {
		water_change: DropIcon,
		feeding: BowlFoodIcon,
		health: FirstAidKitIcon,
		note: NotePencilIcon
	} as const;
</script>

<Item.Group class="gap-0">
	{#each logs as log (log.id)}
		{@const Icon = icons[log.kind as keyof typeof icons] ?? NotePencilIcon}
		<Item.Root size="sm" class="items-start px-0">
			<Item.Media variant="icon"><Icon aria-hidden="true" /></Item.Media>
			<Item.Content>
				<Item.Title class="flex-wrap">
					{careKindLabel(log.kind)}
					{#if log.fish}
						<span class="font-normal text-muted-foreground">·</span>
						<a href="/fish/{log.fish.id}" class="font-normal text-primary underline-offset-4 hover:underline">
							{log.fish.name}
						</a>
					{/if}
				</Item.Title>
				{#if dates}
					<p class="text-xs text-muted-foreground tabular-nums">
						<time datetime={log.logged_at}>
							{formatDate(log.logged_at, timeZone)}, {formatTime(log.logged_at, timeZone)}
						</time>
					</p>
				{/if}
				{#if log.note}
					<Item.Description class="line-clamp-none whitespace-pre-line">{log.note}</Item.Description>
				{/if}
			</Item.Content>
			{#if !dates || actions}
				<Item.Actions class="text-sm text-muted-foreground tabular-nums">
					{#if !dates}
						<time datetime={log.logged_at}>{formatTime(log.logged_at, timeZone)}</time>
					{/if}
					{@render actions?.(log)}
				</Item.Actions>
			{/if}
		</Item.Root>
	{/each}
</Item.Group>
