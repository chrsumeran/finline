<script lang="ts">
	import { enhance } from '$app/forms';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import FishPhoto from '#lib/components/FishPhoto.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatDate } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let deleting = $state(false);
	let confirmOpen = $state(false);
	const taken = $derived(formatDate(data.photo.taken_at, data.timeZone));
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
							{deleting ? 'Deleting…' : 'Delete'}
						</AlertDialog.Action>
					</AlertDialog.Footer>
				</AlertDialog.Content>
			</AlertDialog.Root>
		</form>
	</div>
</div>
