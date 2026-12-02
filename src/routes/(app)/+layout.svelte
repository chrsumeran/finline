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
</script>

<Sidebar.Provider open={data.sidebarOpen}>
	<AppSidebar email={data.user?.email ?? ''} />

	<Sidebar.Inset>
		<!-- From 768px: the sidebar toggle and where you are. -->
		<header class="hidden h-12 shrink-0 items-center gap-2 border-b px-4 md:flex">
			<Sidebar.Trigger class="-ml-1" />
			<Separator orientation="vertical" class="mr-2 data-vertical:h-4 data-vertical:self-auto" />
			{#if section}
				<Breadcrumb.Root>
					<Breadcrumb.List>
						<Breadcrumb.Item>
							<Breadcrumb.Page>{section.label}</Breadcrumb.Page>
						</Breadcrumb.Item>
					</Breadcrumb.List>
				</Breadcrumb.Root>
			{/if}
		</header>

		<!-- Phones keep clear of the notch, the rounded corners and the tab bar. -->
		<div
			class="flex flex-1 flex-col pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] md:p-6 lg:p-8"
		>
			<div class="mx-auto flex w-full max-w-5xl flex-1 flex-col">
				{@render children()}
			</div>
		</div>
	</Sidebar.Inset>

	<TabBar />
</Sidebar.Provider>
