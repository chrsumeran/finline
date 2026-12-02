<script lang="ts">
	import { page } from '$app/state';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import FishPanel from './FishPanel.svelte';
	import NavUser from './NavUser.svelte';
	import SpawnPanel from './SpawnPanel.svelte';
	import * as Sidebar from './ui/sidebar/index.js';
	import { currentSection, isActive, mainSections, settingsSection, type Section } from '#lib/nav.js';

	let { email }: { email: string } = $props();

	const sidebar = Sidebar.useSidebar();
	const section = $derived(currentSection(page.url.pathname));
</script>

<!-- From 768px, after shadcn's sidebar-09: a rail of sections, and from 1024px, for Fish and
     Spawns, the section's list beside it. The trigger above each page (or ⌘B / Ctrl+B) hides the
     list; picking Fish or Spawns in the rail shows it again. -->
<Sidebar.Root collapsible="icon" class="overflow-hidden *:data-[sidebar=sidebar]:flex-row">
	<Sidebar.Root collapsible="none" class="w-[calc(var(--sidebar-width-icon)_+_1px)]! border-e">
		<Sidebar.Header>
			<Sidebar.Menu>
				<Sidebar.MenuItem>
					<Sidebar.MenuButton
						size="lg"
						class="md:h-8 md:p-0"
						tooltipContent="Betta Breeder"
						tooltipContentProps={{ hidden: false }}
					>
						{#snippet child({ props })}
							<a href="/" {...props}>
								<span
									class="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
								>
									<FishIcon weight="fill" class="size-4.5!" aria-hidden="true" />
								</span>
								<span class="truncate font-semibold">Betta Breeder</span>
							</a>
						{/snippet}
					</Sidebar.MenuButton>
				</Sidebar.MenuItem>
			</Sidebar.Menu>
		</Sidebar.Header>

		<Sidebar.Content role="navigation" aria-label="Main">
			<Sidebar.Group>
				<Sidebar.GroupContent class="px-1.5 md:px-0">
					<Sidebar.Menu>
						{#each mainSections as item (item.href)}
							{@render navItem(item)}
						{/each}
					</Sidebar.Menu>
				</Sidebar.GroupContent>
			</Sidebar.Group>

			<Sidebar.Group class="mt-auto">
				<Sidebar.GroupContent class="px-1.5 md:px-0">
					<Sidebar.Menu>
						{@render navItem(settingsSection)}
					</Sidebar.Menu>
				</Sidebar.GroupContent>
			</Sidebar.Group>
		</Sidebar.Content>

		<Sidebar.Footer>
			<NavUser {email} />
		</Sidebar.Footer>
	</Sidebar.Root>

	{#if section?.panel}
		<Sidebar.Root collapsible="none" class="hidden flex-1 lg:flex" role="navigation" aria-label={section.label}>
			{#if section.href === '/fish' && page.data.fishList}
				<FishPanel fish={page.data.fishList} />
			{:else if section.href === '/spawns' && page.data.spawnList}
				<SpawnPanel spawns={page.data.spawnList} />
			{/if}
		</Sidebar.Root>
	{/if}
</Sidebar.Root>

{#snippet navItem(item: Section)}
	{@const active = isActive(item.href, page.url.pathname)}
	<Sidebar.MenuItem>
		<!-- The rail is always icons, so its tooltips show whether or not the list is open. -->
		<Sidebar.MenuButton
			isActive={active}
			tooltipContent={item.label}
			tooltipContentProps={{ hidden: false }}
			class="px-2.5 md:px-2"
			onclick={() => {
				if (item.panel) sidebar.setOpen(true);
			}}
		>
			{#snippet child({ props })}
				<a href={item.href} aria-current={active ? 'page' : undefined} {...props}>
					<item.icon weight={active ? 'fill' : 'regular'} aria-hidden="true" />
					<span>{item.label}</span>
				</a>
			{/snippet}
		</Sidebar.MenuButton>
	</Sidebar.MenuItem>
{/snippet}
