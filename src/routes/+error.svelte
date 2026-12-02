<script lang="ts">
	import { page } from '$app/state';
	import CompassIcon from 'phosphor-svelte/lib/CompassIcon';
	import LinkBreakIcon from 'phosphor-svelte/lib/LinkBreakIcon';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import GoBackButton from '#lib/components/GoBackButton.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import * as Breadcrumb from '#lib/components/ui/breadcrumb/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import { mainSections } from '#lib/nav.js';

	const notFound = $derived(page.status === 404);
	// Instead of the sidebar, the sections themselves, with where each one stands.
	const elsewhere = mainSections.filter((section) => section.href !== '/');
	const notes: Record<string, string> = $derived(page.data.sectionNotes ?? {});
</script>

<svelte:head>
	<!-- Any other error names the page itself, in ErrorState. -->
	{#if notFound}<title>Page not found · Betta Breeder</title>{/if}
</svelte:head>

<!-- Outside the app's pages: an address that matches none of them, or the sign-in pages failing.
     Without the sidebar, the header bar just says where you are. -->
<div class="flex min-h-svh flex-col">
	<header class="sticky top-0 z-10 hidden h-12 shrink-0 items-center border-b bg-background px-4 md:flex">
		<Breadcrumb.Root>
			<Breadcrumb.List>
				<Breadcrumb.Item>
					<Breadcrumb.Page>{notFound ? 'Page not found' : 'Error'}</Breadcrumb.Page>
				</Breadcrumb.Item>
			</Breadcrumb.List>
		</Breadcrumb.Root>
	</header>

	<main
		class="flex-1 pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(3rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] md:p-6 lg:px-10 lg:pt-8 lg:pb-16"
	>
		{#if notFound}
			<StateMessage
				badge={CompassIcon}
				code="Error 404"
				title="Page not found"
				description="This page doesn’t exist or was moved. Check the address, or go back to Home."
			>
				<p
					class="mt-3.5 inline-flex h-6.5 max-w-full items-center gap-1.5 rounded-md bg-muted px-2.5 font-mono text-xs text-ink-soft"
				>
					<LinkBreakIcon class="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
					<span class="truncate">{page.url.pathname}</span>
				</p>
				<div class="mt-7 flex gap-2">
					<Button href="/" class="min-w-28">Go to Home</Button>
					<GoBackButton />
				</div>

				{#if page.data.user}
					<nav aria-label="Other pages" class="mt-14 flex w-full flex-col gap-3 border-t pt-6 text-left">
						<p class="text-[13px]/[18px] text-muted-foreground">Or open</p>
						<ul class="grid gap-3 sm:grid-cols-3">
							{#each elsewhere as section (section.href)}
								<li>
									<Item.Root
										variant="outline"
										class="gap-3 rounded-[10px] bg-card p-3 shadow-xs hover:border-line-strong [a]:hover:bg-card"
									>
										{#snippet child({ props })}
											<a href={section.href} {...props}>
												<Item.Media variant="icon" class="size-8 rounded-lg bg-accent-soft text-primary">
													<section.icon aria-hidden="true" />
												</Item.Media>
												<Item.Content class="min-w-0 gap-0">
													<Item.Title class="text-sm/5">{section.label}</Item.Title>
													{#if notes[section.href]}
														<Item.Description class="line-clamp-1 text-xs/4">{notes[section.href]}</Item.Description>
													{/if}
												</Item.Content>
											</a>
										{/snippet}
									</Item.Root>
								</li>
							{/each}
						</ul>
					</nav>
				{/if}
			</StateMessage>
		{:else}
			<ErrorState />
		{/if}
	</main>
</div>
