<script lang="ts">
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import { Button } from './ui/button/index.js';
	import { Label } from './ui/label/index.js';
	import * as Sidebar from './ui/sidebar/index.js';
	import { Switch } from './ui/switch/index.js';
	import * as Tooltip from './ui/tooltip/index.js';

	let {
		title,
		filterLabel,
		filter = $bindable(),
		query = $bindable(),
		searchLabel,
		add
	}: {
		title: string;
		/** What the switch keeps in the list, e.g. "Active only". */
		filterLabel: string;
		filter: boolean;
		query: string;
		searchLabel: string;
		/** The page that adds one, e.g. a new fish. */
		add: { href: string; label: string };
	} = $props();
</script>

<!-- The top of a list beside the pages, as in shadcn's sidebar-09: title, filter and search, plus
     a button that adds one. -->
<Sidebar.Header class="gap-3.5 border-b p-4">
	<div class="flex w-full items-center justify-between gap-2">
		<p class="text-base font-medium text-foreground">{title}</p>
		<Label class="flex items-center gap-2 text-sm font-normal">
			<span>{filterLabel}</span>
			<Switch class="shadow-none" bind:checked={filter} />
		</Label>
	</div>
	<div class="flex items-center gap-2">
		<Sidebar.Input type="search" bind:value={query} placeholder={searchLabel} aria-label={searchLabel} />
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} href={add.href} variant="outline" size="icon-sm" class="shrink-0" aria-label={add.label}>
						<PlusIcon aria-hidden="true" />
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>{add.label}</Tooltip.Content>
		</Tooltip.Root>
	</div>
</Sidebar.Header>
