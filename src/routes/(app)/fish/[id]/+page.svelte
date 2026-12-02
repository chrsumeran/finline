<script lang="ts">
	import CameraIcon from 'phosphor-svelte/lib/CameraIcon';
	import ClipboardTextIcon from 'phosphor-svelte/lib/ClipboardTextIcon';
	import ImagesIcon from 'phosphor-svelte/lib/ImagesIcon';
	import PencilSimpleIcon from 'phosphor-svelte/lib/PencilSimpleIcon';
	import CareLogList from '#lib/components/CareLogList.svelte';
	import FishPhoto from '#lib/components/FishPhoto.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { carriesDoubleTail, sexLabel, statusLabel } from '#lib/fish.js';
	import { ageFrom, dayKey, formatDate, formatDay } from '#lib/format.js';
	import { TRAIT_KINDS, TRAITS, traitLabel } from '#lib/traits.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const fish = $derived(data.fish);
	const latest = $derived(data.photos[0]);
	const today = $derived(dayKey(new Date(), data.timeZone));
	const age = $derived(fish.birth_date ? ageFrom(fish.birth_date, today) : undefined);
	const eyebrow = $derived(
		[sexLabel(fish.sex), fish.status === 'active' ? undefined : statusLabel(fish.status), age]
			.filter(Boolean)
			.join(' · ')
	);
</script>

<PageHeader title={fish.name} {eyebrow} back={{ href: '/fish', label: 'Fish' }}>
	{#snippet action()}
		<div class="flex w-full gap-2 sm:w-auto">
			<Button variant="outline" href="/fish/{fish.id}/edit" class="flex-1 sm:flex-none">
				<PencilSimpleIcon aria-hidden="true" /> Edit
			</Button>
			<Button href="/fish/{fish.id}/photos/new" class="flex-1 sm:flex-none">
				<CameraIcon aria-hidden="true" /> Add photo
			</Button>
		</div>
	{/snippet}
</PageHeader>

<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
	<div class="flex min-w-0 flex-col gap-6">
		{#if latest}
			<a
				href="/fish/{fish.id}/photos/{latest.id}"
				class="block overflow-hidden rounded-xl ring-1 ring-foreground/10"
				aria-label="Latest photo, {formatDate(latest.takenAt, data.timeZone)}"
			>
				<FishPhoto src={latest.url} class="aspect-[4/3] w-full" loading="eager" />
			</a>

			<section aria-labelledby="photos-heading" class="flex flex-col gap-3">
				<h2 id="photos-heading" class="font-semibold">
					Photos <span class="font-normal text-muted-foreground tabular-nums">{data.photos.length}</span>
				</h2>
				<ol class="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-4">
					{#each data.photos as photo (photo.id)}
						<li>
							<a href="/fish/{fish.id}/photos/{photo.id}" class="group flex flex-col gap-1.5 rounded-lg">
								<span class="relative block">
									<FishPhoto
										src={photo.url}
										class="aspect-square w-full rounded-lg transition-opacity group-hover:opacity-90"
									/>
									{#if photo.toReview}
										<Badge class="absolute top-1.5 left-1.5">To review</Badge>
									{/if}
								</span>
								<span class="text-xs text-muted-foreground tabular-nums">
									{formatDate(photo.takenAt, data.timeZone)}
								</span>
							</a>
						</li>
					{/each}
				</ol>
			</section>
		{:else}
			<Empty.Root class="border">
				<Empty.Header>
					<Empty.Media variant="icon"><ImagesIcon aria-hidden="true" /></Empty.Media>
					<Empty.Title><h2>No photos yet</h2></Empty.Title>
					<Empty.Description>
						A dated photo now and then shows how {fish.name} grows and colors up.
					</Empty.Description>
				</Empty.Header>
				<Empty.Content>
					<Button href="/fish/{fish.id}/photos/new"><CameraIcon aria-hidden="true" /> Add photo</Button>
				</Empty.Content>
			</Empty.Root>
		{/if}
	</div>

	<div class="flex flex-col gap-6">
		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Traits</h2></Card.Title>
			</Card.Header>
			<Card.Content>
				<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5">
					{#each TRAIT_KINDS as kind (kind)}
						{@render row(TRAITS[kind].label, traitLabel(kind, fish[kind]))}
					{/each}
					{@render row('Double tail', fish.double_tail ? 'Yes' : 'No')}
					{@render row(
						'Carries',
						!fish.double_tail && carriesDoubleTail(fish) ? 'Double tail' : undefined,
						'None known'
					)}
				</dl>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title><h2>About</h2></Card.Title>
			</Card.Header>
			<Card.Content class="flex flex-col gap-4">
				<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5">
					{@render row('Bought from', fish.source ?? undefined)}
					{@render row('Born', fish.birth_date ? formatDay(fish.birth_date) : undefined)}
					{@render row('Status', statusLabel(fish.status))}
				</dl>
				{#if fish.notes}
					<p class="whitespace-pre-line text-muted-foreground">{fish.notes}</p>
				{/if}
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Care log</h2></Card.Title>
				<Card.Action>
					<Button variant="outline" size="sm" href="/logs?fish={fish.id}">
						<ClipboardTextIcon aria-hidden="true" /> Log care
					</Button>
				</Card.Action>
			</Card.Header>
			<Card.Content>
				{#if data.logs.length > 0}
					<CareLogList logs={data.logs} timeZone={data.timeZone} dates />
				{:else}
					<p class="text-muted-foreground">Nothing logged for {fish.name} yet.</p>
				{/if}
			</Card.Content>
		</Card.Root>
	</div>
</div>

{#snippet row(label: string, value: string | undefined, empty = 'Not set')}
	<dt class="text-muted-foreground">{label}</dt>
	<dd class={['text-right', value ? 'font-medium' : 'text-muted-foreground']}>{value ?? empty}</dd>
{/snippet}
