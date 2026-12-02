<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import TagIcon from 'phosphor-svelte/lib/TagIcon';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import CarrierDialog from '#lib/components/CarrierDialog.svelte';
	import FishPhoto from '#lib/components/FishPhoto.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import TagReview from '#lib/components/TagReview.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { reviewRows } from '#lib/analysis.js';
	import { formatDate } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let deleting = $state(false);
	let confirmOpen = $state(false);
	const taken = $derived(formatDate(data.photo.taken_at, data.timeZone));

	let analysis = $state<'idle' | 'running' | 'failed'>('idle');
	let analysisMessage = $state('');
	let announcement = $state('');
	let reviewAgain = $state(false);
	let tagsHeading = $state<HTMLElement>();
	const reviewing = $derived(data.tags !== null && (!data.photo.reviewed || reviewAgain));

	async function suggestTags() {
		analysis = 'running';
		announcement = 'Suggesting tags from the photo.';
		try {
			const response = await fetch('/api/analyze', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ photoId: data.photo.id })
			});
			if (!response.ok) {
				const body: unknown = await response.json().catch(() => null);
				analysisMessage =
					typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string'
						? body.message
						: "The tags couldn't be suggested. Try again.";
				analysis = 'failed';
				announcement = '';
				return;
			}
			await refreshAll();
			analysis = 'idle';
			announcement = 'Suggested tags are ready to check.';
			await tick();
			tagsHeading?.focus();
		} catch {
			analysisMessage = "Couldn't reach the server. Check your connection and try again.";
			analysis = 'failed';
			announcement = '';
		}
	}

	onMount(() => {
		// Straight after an upload, the suggestions start while the photo is still being looked at.
		if (page.state.suggestTags && !data.tags && data.analysisAvailable) suggestTags();
	});
</script>

<PageHeader
	title={taken}
	eyebrow={data.fish.name}
	documentTitle="Photo of {data.fish.name}, {taken}"
	back={{ href: `/fish/${data.fish.id}`, label: data.fish.name }}
/>

<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
	<div class="overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10">
		<FishPhoto
			src={data.photo.url}
			alt="{data.fish.name}, {taken}"
			class="max-h-[70svh] w-full object-contain"
			loading="eager"
		/>
	</div>

	<div class="flex flex-col gap-6">
		<p class="sr-only" role="status">{announcement}</p>

		<Card.Root>
			<Card.Header>
				<Card.Title>
					<h2 bind:this={tagsHeading} tabindex="-1" class="outline-none">Suggested tags</h2>
				</Card.Title>
				{#if reviewing}
					<Card.Description>Check each one. Only what you save changes {data.fish.name}.</Card.Description>
				{:else if data.tags}
					<Card.Description>What this photo suggested.</Card.Description>
					<Card.Action><Badge variant="secondary">Reviewed</Badge></Card.Action>
				{:else if analysis === 'running'}
					<!-- The status line above already says this to screen readers. -->
					<Card.Description class="flex items-center gap-2">
						<FishLoader size={24} />
						Looking at the photo. This takes a few seconds.
					</Card.Description>
				{:else if data.analysisAvailable}
					<Card.Description>
						Tail type, fin length, color and pattern from this photo. You check each one before anything changes.
					</Card.Description>
				{:else}
					<Card.Description>
						Suggestions are off on this server. Set ANTHROPIC_API_KEY to turn them on.
					</Card.Description>
				{/if}
			</Card.Header>

			{#if reviewing && data.tags}
				<Card.Content class="flex flex-col gap-6">
					{#if form?.reviewError}
						<Alert.Root variant="destructive">
							<WarningCircleIcon aria-hidden="true" />
							<Alert.Title>{form.reviewError}</Alert.Title>
						</Alert.Root>
					{/if}
					<TagReview
						tags={data.tags}
						fish={data.fish}
						onCancel={data.photo.reviewed ? () => (reviewAgain = false) : undefined}
					/>
				</Card.Content>
			{:else if data.tags}
				<Card.Content class="flex flex-col gap-6">
					<dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
						{#each reviewRows(data.tags, data.fish) as row (row.kind)}
							<dt class="text-muted-foreground">{row.label}</dt>
							<dd class="text-right">{row.suggestedLabel ?? 'Not sure'}</dd>
						{/each}
					</dl>
					<Button variant="outline" onclick={() => (reviewAgain = true)}>Review again</Button>
				</Card.Content>
			{:else if analysis === 'running'}
				<!-- The placeholders stay still: the fish is the only thing moving. -->
				<Card.Content class="flex flex-col gap-5" aria-hidden="true">
					{#each { length: 5 }, index (index)}
						<div class="flex flex-col gap-2">
							<Skeleton class="h-4 w-20 animate-none" />
							<Skeleton class="h-9 w-full animate-none" />
						</div>
					{/each}
				</Card.Content>
			{:else if analysis === 'failed'}
				<Card.Content class="flex flex-col gap-4">
					<Alert.Root variant="destructive">
						<WarningCircleIcon aria-hidden="true" />
						<Alert.Title>{analysisMessage}</Alert.Title>
					</Alert.Root>
					<Button onclick={suggestTags}>Try again</Button>
				</Card.Content>
			{:else if data.analysisAvailable}
				<Card.Content>
					<Button onclick={suggestTags} class="w-full"><TagIcon aria-hidden="true" /> Suggest tags</Button>
				</Card.Content>
			{/if}
		</Card.Root>

		{#if form?.deleteError}
			<Alert.Root variant="destructive">
				<WarningCircleIcon aria-hidden="true" />
				<Alert.Title>{form.deleteError}</Alert.Title>
			</Alert.Root>
		{/if}

		<form
			id="delete-photo"
			method="POST"
			action="?/delete"
			use:enhance={() => {
				deleting = true;
				return async ({ update }) => {
					confirmOpen = false;
					await update();
					deleting = false;
				};
			}}
		>
			<AlertDialog.Root bind:open={confirmOpen}>
				<AlertDialog.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="outline" class="w-full">
							<TrashIcon aria-hidden="true" /> Delete photo
						</Button>
					{/snippet}
				</AlertDialog.Trigger>
				<AlertDialog.Content>
					<AlertDialog.Header>
						<AlertDialog.Title>Delete this photo?</AlertDialog.Title>
						<AlertDialog.Description>
							It's removed from {data.fish.name}'s timeline. You can't undo this.
						</AlertDialog.Description>
					</AlertDialog.Header>
					<AlertDialog.Footer>
						<AlertDialog.Cancel>Keep</AlertDialog.Cancel>
						<AlertDialog.Action type="submit" form="delete-photo" variant="destructive" disabled={deleting}>
							{#if deleting}<FishLoader size={16} mono /> Deleting…{:else}Delete{/if}
						</AlertDialog.Action>
					</AlertDialog.Footer>
				</AlertDialog.Content>
			</AlertDialog.Root>
		</form>
	</div>
</div>

{#if form?.carrierCheck}
	<CarrierDialog check={form.carrierCheck} />
{/if}
