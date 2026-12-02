<script lang="ts">
	import { page } from '$app/state';
	import AppSidebar from '#lib/components/AppSidebar.svelte';
	import TabBar from '#lib/components/TabBar.svelte';
	import * as Breadcrumb from '#lib/components/ui/breadcrumb/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { currentSection } from '#lib/nav.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const section = $derived(currentSection(page.url.pathname));
	const crumbs = $derived(page.data.crumbs ?? []);
</script>

<!-- The sidebar is the rail alone, except from 1024px in Fish and Spawns, where their list joins it. -->
<Sidebar.Provider
	open={data.sidebarOpen}
	style="--sidebar-width: var(--app-sidebar-width);"
	class={section?.panel
		? '[--app-sidebar-width:calc(var(--sidebar-width-icon)_+_1px)] lg:[--app-sidebar-width:22rem]'
		: '[--app-sidebar-width:calc(var(--sidebar-width-icon)_+_1px)]'}
>
	<AppSidebar email={data.user?.email ?? ''} />

	<Sidebar.Inset class="bg-page">
		<!-- From 768px: where you are, and beside Fish and Spawns, the toggle for their list. -->
		<header class="sticky top-0 z-10 hidden h-12 shrink-0 items-center gap-2 border-b bg-background px-4 md:flex">
			{#if section?.panel}
				<Sidebar.Trigger class="-ml-1 hidden lg:inline-flex" />
				<Separator orientation="vertical" class="mr-2 hidden data-vertical:h-4 data-vertical:self-auto lg:block" />
			{/if}
			{#if section}
				<Breadcrumb.Root>
					<Breadcrumb.List>
						<Breadcrumb.Item>
							{#if crumbs.length > 0}
								<Breadcrumb.Link href={section.href}>{section.label}</Breadcrumb.Link>
							{:else}
								<Breadcrumb.Page>{section.label}</Breadcrumb.Page>
							{/if}
						</Breadcrumb.Item>
						{#each crumbs as crumb, i (i)}
							<Breadcrumb.Separator />
							<Breadcrumb.Item class="min-w-0">
								{#if crumb.href && i < crumbs.length - 1}
									<Breadcrumb.Link href={crumb.href} class="max-w-48 truncate">{crumb.label}</Breadcrumb.Link>
								{:else}
									<Breadcrumb.Page class="max-w-64 truncate">{crumb.label}</Breadcrumb.Page>
								{/if}
							</Breadcrumb.Item>
						{/each}
					</Breadcrumb.List>
				</Breadcrumb.Root>
			{/if}
		</header>

		<!-- Phones keep clear of the notch, the rounded corners and the tab bar. Beside a list the
		     page is narrower, so it keeps a smaller gutter and measure. -->
		<div
			class={[
				'flex flex-1 flex-col pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] md:p-6',
				section?.panel ? 'lg:p-8' : 'lg:px-10 lg:pt-8 lg:pb-12'
			]}
		>
			<div class={['mx-auto flex w-full flex-1 flex-col', section?.panel ? 'max-w-5xl' : 'max-w-6xl']}>
				{@render children()}
			</div>
		</div>
	</Sidebar.Inset>

	<TabBar />
</Sidebar.Provider>
