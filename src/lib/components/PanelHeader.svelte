<script lang="ts">
	import { Label } from './ui/label/index.js';
	import * as Sidebar from './ui/sidebar/index.js';
	import { Switch } from './ui/switch/index.js';

	let {
		title,
		filterLabel,
		filter = $bindable(),
		query = $bindable(),
		searchLabel
	}: {
		title: string;
		/** What the switch keeps in the list, e.g. "Active only". */
		filterLabel: string;
		filter: boolean;
		query: string;
		searchLabel: string;
	} = $props();
</script>

<!-- The top of a list beside the pages, as in shadcn's sidebar-09: title, filter and search. -->
<Sidebar.Header class="gap-3.5 border-b p-4">
	<div class="flex w-full items-center justify-between gap-2">
		<p class="text-base font-medium text-foreground">{title}</p>
		<Label class="flex items-center gap-2 text-sm font-normal">
			<span>{filterLabel}</span>
			<Switch class="shadow-none" bind:checked={filter} />
		</Label>
	</div>
	<Sidebar.Input type="search" bind:value={query} placeholder={searchLabel} aria-label={searchLabel} />
</Sidebar.Header>
