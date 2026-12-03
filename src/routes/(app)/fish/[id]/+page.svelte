<script lang="ts">
	import { enhance } from '$app/forms';
	import CameraIcon from 'phosphor-svelte/lib/CameraIcon';
	import HeartIcon from 'phosphor-svelte/lib/HeartIcon';
	import InfoIcon from 'phosphor-svelte/lib/InfoIcon';
	import ClipboardTextIcon from 'phosphor-svelte/lib/ClipboardTextIcon';
	import ImagesIcon from 'phosphor-svelte/lib/ImagesIcon';
	import PencilSimpleIcon from 'phosphor-svelte/lib/PencilSimpleIcon';
	import CareLogList from '#lib/components/CareLogList.svelte';
	import ShareFishDialog from '#lib/components/ShareFishDialog.svelte';
	import SpawnList from '#lib/components/SpawnList.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import Fish3D from '#lib/components/Fish3D.svelte';
	import FishPhoto from '#lib/components/FishPhoto.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { carriesDoubleTail, sexLabel, statusLabel } from '#lib/fish.js';
	import { ageFrom, dayKey, formatDate, formatDay } from '#lib/format.js';
	import type { PedigreeNode } from '#lib/pedigree.js';
	import { pairName } from '#lib/spawns.js';
	import { TRAIT_KINDS, TRAITS, traitLabel } from '#lib/traits.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const fish = $derived(data.fish);
	const latest = $derived(data.photos[0]);
	const today = $derived(dayKey(new Date(), data.timeZone));
	const age = $derived(fish.birth_date ? ageFrom(fish.birth_date, today) : undefined);
	const eyebrow = $derived(
		[sexLabel(fish.sex), fish.status === 'active' ? undefined : statusLabel(fish.status), age]
			.filter(Boolean)
			.join(' · ')
	);
	// The planner starts with this fish picked, on the side its sex allows.
	const planHref = $derived(
		fish.sex === 'male' ? `/spawns/new?sire=${fish.id}` : fish.sex === 'female' ? `/spawns/new?dam=${fish.id}` : '/spawns/new'
	);
	// The pair this fish was bred from. Without the family tree (it failed to load) the link still leads to the spawn.
	const parents = $derived(
		data.pedigree ? pairName(data.pedigree.sire?.fish ?? null, data.pedigree.dam?.fish ?? null) : 'View spawn'
	);
	const and = new Intl.ListFormat('en', { type: 'conjunction' });
	let marking = $state(false);
	// The latest photo, or the fish in 3D from its traits. Kept while moving between fish.
	let hero = $state<'photo' | '3d'>('photo');
</script>

<PageHeader title={fish.name} {eyebrow} back={{ href: '/fish', label: 'Fish' }}>
	{#snippet action()}
		<div class="flex w-full gap-2 sm:w-auto">
			<Button variant="outline" href="/fish/{fish.id}/edit" class="flex-1 sm:flex-none">
				<PencilSimpleIcon aria-hidden="true" /> Edit
			</Button>
			<ShareFishDialog
				name={fish.name}
				token={data.shareToken}
				error={form && 'shareError' in form ? form.shareError : undefined}
				class="shrink-0"
			/>
			<Button href="/fish/{fish.id}/photos/new" class="flex-1 sm:flex-none">
				<CameraIcon aria-hidden="true" /> Add photo
			</Button>
		</div>
	{/snippet}
</PageHeader>

<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
	<div class="flex min-w-0 flex-col gap-6">
		<div class="relative">
			{#if latest && hero === 'photo'}
				<!-- data-fish-hero: the photo you opened this fish from grows into this one. -->
				<a
					href="/fish/{fish.id}/photos/{latest.id}"
					class="block rounded-xl"
					aria-label="Latest photo, {formatDate(latest.takenAt, data.timeZone)}"
					data-fish-hero
				>
					<FishPhoto src={latest.url} class="aspect-[4/3] w-full rounded-xl" loading="eager" />
				</a>
			{:else}
				<Fish3D traits={fish} seed={fish.id} label="3D model of {fish.name}" class="aspect-[4/3] w-full rounded-xl" />
			{/if}
			{#if latest}
				<Segmented
					bind:value={hero}
					options={[
						{ value: 'photo', label: 'Photo' },
						{ value: '3d', label: '3D' }
					]}
					label="Show"
					class="absolute top-3 right-3 shadow-xs ring-1 ring-foreground/5"
				/>
			{/if}
		</div>

		{#if latest}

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
					{#if fish.spawn_id}
						<dt class="text-muted-foreground">Bred from</dt>
						<dd class="text-right font-medium">
							<a href="/spawns/{fish.spawn_id}" class="text-primary underline-offset-4 hover:underline">{parents}</a>
						</dd>
					{/if}
					<!-- A fish bred here has nothing to buy from, unless a seller was noted too. -->
					{#if fish.source || !fish.spawn_id}
						{@render row('Bought from', fish.source ?? undefined)}
					{/if}
					{@render row('Born', fish.birth_date ? formatDay(fish.birth_date) : undefined)}
					{@render row('Status', statusLabel(fish.status))}
				</dl>
				{#if fish.notes}
					<p class="whitespace-pre-line text-muted-foreground">{fish.notes}</p>
				{/if}
			</Card.Content>
		</Card.Root>

		{#if data.pedigree?.sire || data.pedigree?.dam}
			{@render pedigreeCard(data.pedigree)}
		{/if}

		{#if fish.status === 'active' || data.spawns.length > 0}
			<Card.Root>
				<Card.Header>
					<Card.Title><h2>Breeding</h2></Card.Title>
					{#if fish.status === 'active'}
						<Card.Action>
							<Button variant="outline" size="sm" href={planHref}>
								<HeartIcon aria-hidden="true" /> Plan a pairing
							</Button>
						</Card.Action>
					{/if}
				</Card.Header>
				<Card.Content>
					{#if data.spawns.length > 0}
						<SpawnList spawns={data.spawns} />
					{:else}
						<p class="text-muted-foreground">{fish.name} hasn't been paired yet.</p>
					{/if}
				</Card.Content>
			</Card.Root>
		{/if}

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

{#snippet pedigreeCard(tree: PedigreeNode)}
	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Pedigree</h2></Card.Title>
			{#if fish.spawn_id}
				<Card.Description>
					From the <a href="/spawns/{fish.spawn_id}" class="text-primary underline-offset-4 hover:underline"
						>{pairName(tree.sire?.fish ?? null, tree.dam?.fish ?? null)}</a
					> spawn.
				</Card.Description>
			{/if}
		</Card.Header>
		<Card.Content class="flex flex-col gap-4">
			{#if data.unmarkedParents.length > 0}
				<Alert.Root>
					<InfoIcon aria-hidden="true" />
					<Alert.Title>Both parents must carry double tail</Alert.Title>
					<Alert.Description class="flex flex-col items-start gap-3">
						<p>
							{fish.name} is double tail, so it got the gene from each parent. {and.format(
								data.unmarkedParents.map((parent) => parent.name)
							)}
							{data.unmarkedParents.length === 1 ? "isn't" : "aren't"} marked as carrying it yet.
						</p>
						{#if form?.carrierError}<p class="text-destructive">{form.carrierError}</p>{/if}
						<form
							method="POST"
							action="?/markCarriers"
							use:enhance={() => {
								marking = true;
								return async ({ update }) => {
									await update();
									marking = false;
								};
							}}
						>
							<Button type="submit" size="sm" variant="outline" disabled={marking}>
								{#if marking}<FishLoader size={16} mono /> Marking…{:else}Mark as carriers{/if}
							</Button>
						</form>
					</Alert.Description>
				</Alert.Root>
			{/if}
			{@render ancestors(tree)}
		</Card.Content>
	</Card.Root>
{/snippet}

<!-- Up to three generations, each one indented under the fish it belongs to. -->
{#snippet ancestors(node: PedigreeNode)}
	<ul class="flex flex-col gap-2">
		{#each [{ role: 'Sire', parent: node.sire }, { role: 'Dam', parent: node.dam }] as { role, parent } (role)}
			{#if parent}
				<li class="flex flex-col gap-2">
					<p class="flex min-w-0 items-baseline gap-2">
						<span class="w-8 shrink-0 text-sm text-muted-foreground">{role}</span>
						<a href="/fish/{parent.fish.id}" class="truncate font-medium text-primary underline-offset-4 hover:underline">
							{parent.fish.name}
						</a>
					</p>
					{#if parent.sire || parent.dam}
						<div class="ml-3 border-l pl-3">{@render ancestors(parent)}</div>
					{/if}
				</li>
			{/if}
		{/each}
	</ul>
{/snippet}

{#snippet row(label: string, value: string | undefined, empty = 'Not set')}
	<dt class="text-muted-foreground">{label}</dt>
	<dd class={['text-right', value ? 'font-medium' : 'text-muted-foreground']}>{value ?? empty}</dd>
{/snippet}
