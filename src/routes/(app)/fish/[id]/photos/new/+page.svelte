<script lang="ts">
	import { onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import CameraIcon from 'phosphor-svelte/lib/CameraIcon';
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';
	import ImageIcon from 'phosphor-svelte/lib/ImageIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { newPhotoPath, PHOTO_BUCKET, PHOTO_TIPS, resizePhoto, takenAtFromDay, toDateInput } from '#lib/photos.js';
	import { supabaseBrowser } from '#lib/supabase.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let cameraInput = $state<HTMLInputElement>();
	let libraryInput = $state<HTMLInputElement>();
	let photo = $state<{ blob: Blob; url: string }>();
	let takenOn = $state('');
	let step = $state<'pick' | 'preparing' | 'ready' | 'uploading'>('pick');
	let problem = $state<string>();
	const today = toDateInput(new Date());

	function release() {
		if (photo) URL.revokeObjectURL(photo.url);
		photo = undefined;
	}
	onDestroy(release);

	async function picked(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // so picking the same file again still counts
		if (!file) return;

		problem = undefined;
		step = 'preparing';
		try {
			const { blob } = await resizePhoto(file);
			release();
			photo = { blob, url: URL.createObjectURL(blob) };
			// A photo from the library keeps the day it was taken; a new one is today.
			const fileDay = toDateInput(new Date(file.lastModified || Date.now()));
			takenOn = fileDay > today ? today : fileDay;
			step = 'ready';
		} catch {
			problem = "That file couldn't be opened as a photo. Try a JPEG or PNG.";
			step = photo ? 'ready' : 'pick';
		}
	}

	async function upload() {
		if (!photo || !takenOn) return;
		problem = undefined;
		step = 'uploading';

		const supabase = supabaseBrowser();
		const path = newPhotoPath(data.userId, data.fish.id);
		const { error: uploadError } = await supabase.storage
			.from(PHOTO_BUCKET)
			.upload(path, photo.blob, { contentType: 'image/jpeg' });
		if (uploadError) {
			problem = "The photo didn't upload. Check your connection and try again.";
			step = 'ready';
			return;
		}

		const { data: row, error: insertError } = await supabase
			.from('photos')
			.insert({ fish_id: data.fish.id, storage_path: path, taken_at: takenAtFromDay(takenOn) })
			.select('id')
			.single();
		if (insertError) {
			await supabase.storage.from(PHOTO_BUCKET).remove([path]);
			problem = "The photo didn't save. Try again.";
			step = 'ready';
			return;
		}

		// The photo page starts suggesting tags for a new photo straight away. Page state, unlike
		// a query parameter, is gone after a reload, so a reload never asks twice. The upload went
		// straight to Supabase, so refresh everything: the fish list beside the page shows the
		// latest photo.
		await goto(`/fish/${data.fish.id}/photos/${row.id}`, {
			replace: true,
			refreshAll: true,
			state: { suggestTags: true }
		});
	}
</script>

<PageHeader
	title="Add photo"
	documentTitle="Add photo of {data.fish.name}"
	description={data.fish.name}
	back={{ href: `/fish/${data.fish.id}`, label: data.fish.name }}
/>

<!-- Taking a photo lets the camera open straight away; choosing one opens the library. -->
<input
	bind:this={cameraInput}
	type="file"
	accept="image/*"
	capture="environment"
	class="sr-only"
	tabindex="-1"
	aria-hidden="true"
	onchange={picked}
/>
<input
	bind:this={libraryInput}
	type="file"
	accept="image/*"
	class="sr-only"
	tabindex="-1"
	aria-hidden="true"
	onchange={picked}
/>

<div class="flex max-w-xl flex-col gap-6">
	{#if problem}
		<Alert.Root variant="destructive">
			<WarningCircleIcon aria-hidden="true" />
			<Alert.Title>{problem}</Alert.Title>
		</Alert.Root>
	{/if}

	{#if photo}
		<Card.Root class="gap-0 py-0">
			<img src={photo.url} alt="{data.fish.name}, ready to upload" class="max-h-[60svh] w-full bg-muted object-contain" />
		</Card.Root>

		<Field.Field class="sm:max-w-56">
			<Field.Label for="taken-on">Taken on</Field.Label>
			<Input id="taken-on" type="date" max={today} bind:value={takenOn} required />
		</Field.Field>

		<div class="flex flex-col-reverse gap-3 sm:flex-row">
			<Button variant="outline" onclick={() => libraryInput?.click()} disabled={step === 'uploading'}>
				Choose another
			</Button>
			<Button onclick={upload} disabled={step === 'uploading' || !takenOn}>
				{#if step === 'uploading'}
					<Spinner aria-hidden="true" /> Uploading…
				{:else}
					Upload photo
				{/if}
			</Button>
		</div>
	{:else}
		<Card.Root>
			<Card.Header>
				<Card.Title><h2>For photos you can compare</h2></Card.Title>
				<Card.Description>The suggested tags work best on clear, similar shots.</Card.Description>
			</Card.Header>
			<Card.Content>
				<ul class="flex flex-col gap-2">
					{#each PHOTO_TIPS as tip (tip)}
						<li class="flex items-center gap-2">
							<CheckIcon class="size-4 shrink-0 text-primary" aria-hidden="true" />
							{tip}
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>

		<div class="flex flex-col gap-3 sm:flex-row">
			<Button onclick={() => cameraInput?.click()} disabled={step === 'preparing'}>
				<CameraIcon aria-hidden="true" /> Take photo
			</Button>
			<Button variant="outline" onclick={() => libraryInput?.click()} disabled={step === 'preparing'}>
				{#if step === 'preparing'}
					<Spinner aria-hidden="true" /> Opening…
				{:else}
					<ImageIcon aria-hidden="true" /> Choose photo
				{/if}
			</Button>
		</div>
	{/if}
</div>
