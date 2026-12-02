<script lang="ts">
	import { page } from '$app/state';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import NavUser from './NavUser.svelte';
	import * as Sidebar from './ui/sidebar/index.js';
	import { isActive, mainSections, settingsSection, type Section } from '#lib/nav.js';

	let { email }: { email: string } = $props();
</script>

<!-- From 768px: the main sections, Settings at the bottom and the account below it. It collapses
     to icons with the trigger above each page, or ⌘B / Ctrl+B. -->
<Sidebar.Root variant="inset" collapsible="icon">
	<Sidebar.Header>
		<Sidebar.Menu>
			<Sidebar.MenuItem>
				<Sidebar.MenuButton size="lg" tooltipContent="Betta Breeder">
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

	<Sidebar.Content>
		<Sidebar.Group>
			<Sidebar.Menu>
				{#each mainSections as section (section.href)}
					{@render navItem(section)}
				{/each}
			</Sidebar.Menu>
		</Sidebar.Group>

		<Sidebar.Group class="mt-auto">
			<Sidebar.Menu>
				{@render navItem(settingsSection)}
			</Sidebar.Menu>
		</Sidebar.Group>
	</Sidebar.Content>

	<Sidebar.Footer>
		<NavUser {email} />
	</Sidebar.Footer>
	<Sidebar.Rail />
</Sidebar.Root>

{#snippet navItem(section: Section)}
	{@const active = isActive(section.href, page.url.pathname)}
	<Sidebar.MenuItem>
		<Sidebar.MenuButton isActive={active} tooltipContent={section.label}>
			{#snippet child({ props })}
				<a href={section.href} aria-current={active ? 'page' : undefined} {...props}>
					<section.icon weight={active ? 'fill' : 'regular'} aria-hidden="true" />
					<span>{section.label}</span>
				</a>
			{/snippet}
		</Sidebar.MenuButton>
	</Sidebar.MenuItem>
{/snippet}
