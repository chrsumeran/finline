<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { onNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import AppSidebar from '#lib/components/AppSidebar.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import TabBar from '#lib/components/TabBar.svelte';
	import * as Breadcrumb from '#lib/components/ui/breadcrumb/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { currentSection } from '#lib/nav.js';
	import { growPhoto, rememberClicks } from '#lib/photoTransition.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const section = $derived(currentSection(page.url.pathname));
	// The tank editor fills the window below the header bar, above the tab bar on phones.
	const workspace = $derived(page.data.workspace === true && !page.error);
	// An error page has no crumbs of its own: a missing spawn reads "Spawns › Not found".
	const crumbs = $derived(
		page.error ? (page.status === 404 ? [{ label: 'Not found' }] : []) : (page.data.crumbs ?? [])
	);

	onMount(rememberClicks);
	onNavigate(growPhoto);

	// A page that takes over 400 ms to load fades back while the betta swims over it and says
	// what's loading. Once it shows, it stays at least 600 ms, so it never flickers.
	let slow = $state<string>();
	let shownAt = 0;
	$effect(() => {
		const to = navigating.to;
		if (to) {
			const timer = setTimeout(() => {
				slow = currentSection(to.url.pathname)?.loading ?? 'Loading';
				shownAt = performance.now();
			}, 400);
			return () => clearTimeout(timer);
		}
		if (slow) {
			const timer = setTimeout(() => (slow = undefined), 600 - (performance.now() - shownAt));
			return () => clearTimeout(timer);
		}
	});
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
		     page is narrower, so it keeps a smaller gutter and measure. A workspace goes edge to edge. -->
		<div
			class={[
				'relative flex flex-col',
				workspace
					? 'h-[calc(100svh-3.5rem-env(safe-area-inset-bottom))] flex-none pt-[env(safe-area-inset-top)] md:h-[calc(100svh-3rem)] md:pt-0'
					: [
							'flex-1 pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] md:p-6',
							section?.panel ? 'lg:p-8' : 'lg:px-10 lg:pt-8 lg:pb-12'
						]
			]}
		>
			<div
				class={[
					'mx-auto flex w-full flex-1 flex-col transition-opacity ease-linear',
					workspace ? 'min-h-0' : section?.panel ? 'max-w-5xl' : 'max-w-6xl',
					slow ? 'opacity-35 duration-150' : 'duration-100'
				]}
			>
				{@render children()}
			</div>

			{#if slow}
				<!-- The betta keeps to the middle of the screen, however far down the page is scrolled.
				     The rail and the header bar stay as they are. -->
				<div class="pointer-events-none absolute inset-0" in:fade={{ duration: 150 }} out:fade={{ duration: 100 }}>
					<div
						class="sticky top-0 flex h-[calc(100svh-5.5rem)] items-center justify-center md:top-12 md:h-[calc(100svh-3rem)]"
					>
						<FishLoader size={96} label={slow} class="flex-col gap-2.5 text-[13px]/[18px] text-ink-soft" />
					</div>
				</div>
			{/if}
		</div>
	</Sidebar.Inset>

	<TabBar />
</Sidebar.Provider>
