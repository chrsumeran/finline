<script lang="ts">
	import { onDestroy } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import ArrowClockwiseIcon from 'phosphor-svelte/lib/ArrowClockwiseIcon';
	import CaretRightIcon from 'phosphor-svelte/lib/CaretRightIcon';
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';
	import CopyIcon from 'phosphor-svelte/lib/CopyIcon';
	import LinkBreakIcon from 'phosphor-svelte/lib/LinkBreakIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import FishLoader from './FishLoader.svelte';
	import GoBackButton from './GoBackButton.svelte';
	import StateMessage from './StateMessage.svelte';
	import { Button } from './ui/button/index.js';
	import * as Collapsible from './ui/collapsible/index.js';
	import { dayKey, formatTime, weekdayDate } from '#lib/format.js';

	/**
	 * An error page inside the app. A 404 says what's missing and leads back to its section; anything
	 * else failed to load, so it offers to try again and keeps the details for a bug report.
	 */
	let {
		notFound = {
			title: 'Page not found',
			description: 'This page doesn’t exist or was moved. Check the address, or go back to Home.',
			href: '/',
			label: 'Go to Home'
		}
	}: {
		/** What a 404 here says, and where its main button goes. */
		notFound?: { title: string; description: string; href: string; label: string };
	} = $props();

	const timeZone: string = $derived(page.data.timeZone ?? 'UTC');

	// SvelteKit hides unexpected errors behind "Internal Error"; the ones the app throws say what failed.
	const thrown = $derived(page.error?.message ?? 'Internal Error');
	const message = $derived(
		thrown === 'Internal Error' ? 'Could not load this page.' : /[.!?]$/.test(thrown) ? thrown : `${thrown}.`
	);

	// "Wed, Dec 2, 10:57 PM": when the page failed, for the details.
	const failedAt = new Date();
	const when = $derived(`${weekdayDate(dayKey(failedAt, timeZone), dayKey(new Date(), timeZone))}, ${formatTime(failedAt, timeZone)}`);

	let trying = $state(false);
	let tried = $state('');

	async function tryAgain() {
		if (trying) return;
		trying = true;
		tried = '';
		// The loader shows for at least 600 ms, so a quick answer doesn't flicker it. If the page
		// loads this time, it replaces this one as soon as it's ready.
		await Promise.all([refreshAll(), new Promise((resolve) => setTimeout(resolve, 600))]);
		trying = false;
		tried = `Tried again at ${formatTime(new Date(), timeZone)}. Still not loading.`;
	}

	let details = $state(false);
	let copied = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(copiedTimer));

	async function copy() {
		const text = [`Status: ${page.status}`, `Page: ${page.url.pathname}`, `Message: ${thrown}`, `When: ${when}`].join('\n');
		try {
			await navigator.clipboard.writeText(text);
		} catch {
			return;
		}
		copied = true;
		clearTimeout(copiedTimer);
		copiedTimer = setTimeout(() => (copied = false), 2000);
	}
</script>

<svelte:head>
	<title>{page.status === 404 ? notFound.title : 'Something went wrong'} · Betta Breeder</title>
</svelte:head>

{#if page.status === 404}
	<StateMessage badge={LinkBreakIcon} code="Error 404" title={notFound.title} description={notFound.description}>
		<div class="mt-7 flex gap-2">
			<Button href={notFound.href} class="min-w-28">{notFound.label}</Button>
			<GoBackButton />
		</div>
	</StateMessage>
{:else}
	<StateMessage
		badge={WarningCircleIcon}
		tone="bad"
		code="Error {page.status}"
		title="Something went wrong"
		description="{message} Nothing you saved is lost."
	>
		<div class="mt-7 flex gap-2">
			<!-- It stays focusable while it tries, so focus isn't lost to the page. -->
			<Button class="min-w-28" aria-disabled={trying} onclick={tryAgain}>
				{#if trying}
					<FishLoader size={16} mono /> Trying again…
				{:else}
					<ArrowClockwiseIcon weight="bold" aria-hidden="true" /> Try again
				{/if}
			</Button>
			{#if page.url.pathname !== '/'}
				<Button variant="outline" href="/" class="min-w-28">Go to Home</Button>
			{/if}
		</div>
		<p class="mt-3.5 min-h-[18px] text-[13px]/[18px] text-muted-foreground" role="status">{tried}</p>

		<Collapsible.Root bind:open={details} class="mt-9 flex w-full max-w-105 flex-col items-center">
			<Collapsible.Trigger>
				{#snippet child({ props })}
					<!-- A disclosure, not a menu: it stays plain while open, and the caret shows which. -->
					<Button
						{...props}
						variant="ghost"
						size="xs"
						class="text-muted-foreground aria-expanded:bg-transparent aria-expanded:text-muted-foreground aria-expanded:hover:bg-muted aria-expanded:hover:text-foreground"
					>
						<CaretRightIcon
							weight="bold"
							class="transition-transform duration-150 ease-enter group-aria-expanded/button:rotate-90 motion-reduce:transition-none"
							aria-hidden="true"
						/>
						Details
					</Button>
				{/snippet}
			</Collapsible.Trigger>
			<Collapsible.Content
				class="mt-2 flex w-full items-start justify-between gap-3 rounded-[10px] border bg-card py-3 pr-3 pl-3.5 text-left animate-in duration-150 fade-in-0"
			>
				<dl class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-[13px]/[18px]">
					<dt class="text-muted-foreground">Status</dt>
					<dd class="font-mono text-ink-soft">{page.status}</dd>
					<dt class="text-muted-foreground">Page</dt>
					<dd class="font-mono break-all text-ink-soft">{page.url.pathname}</dd>
					<dt class="text-muted-foreground">Message</dt>
					<dd class="text-ink-soft">{thrown}</dd>
					<dt class="text-muted-foreground">When</dt>
					<dd class="text-ink-soft">{when}</dd>
				</dl>
				<Button variant="outline" size="xs" class="shrink-0" onclick={copy}>
					{#if copied}
						<CheckIcon weight="bold" aria-hidden="true" /> Copied
					{:else}
						<CopyIcon aria-hidden="true" /> Copy
					{/if}
				</Button>
			</Collapsible.Content>
		</Collapsible.Root>
	</StateMessage>
{/if}
