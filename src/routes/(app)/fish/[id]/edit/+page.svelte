<script lang="ts">
	import { enhance } from '$app/forms';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import CarrierDialog from '#lib/components/CarrierDialog.svelte';
	import FishForm from '#lib/components/FishForm.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let deleting = $state(false);
	let confirmOpen = $state(false);
	const photos = $derived(data.photoCount === 1 ? '1 photo' : `${data.photoCount} photos`);
</script>

<PageHeader
	title="Edit {data.fish.name}"
	documentTitle="Edit {data.fish.name}"
	back={{ href: `/fish/${data.fish.id}`, label: data.fish.name }}
/>

<div class="flex max-w-2xl flex-col gap-6">
	<FishForm
		action="?/save"
		values={form?.values ?? data.values}
		errors={form?.errors}
		spawns={data.spawns}
		submitLabel="Save changes"
		cancelHref="/fish/{data.fish.id}"
		seed={data.fish.id}
		showStatus
	>
		{#snippet message()}
			{#if form?.failed}
				<Alert.Root variant="destructive">
					<WarningCircleIcon aria-hidden="true" />
					<Alert.Title>Your changes weren't saved</Alert.Title>
					<Alert.Description>Something went wrong on our side. Try again.</Alert.Description>
				</Alert.Root>
			{/if}
		{/snippet}
	</FishForm>

	<Card.Root class="mt-4">
		<Card.Header>
			<Card.Title><h2>Delete fish</h2></Card.Title>
			<Card.Description>
				For a fish added by mistake. To record a fish you sold or lost, change its status instead.
			</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-col gap-4">
			{#if form?.deleteError}
				<Alert.Root variant="destructive">
					<WarningCircleIcon aria-hidden="true" />
					<Alert.Title>{data.fish.name} wasn't deleted</Alert.Title>
					<Alert.Description>{form.deleteError}</Alert.Description>
				</Alert.Root>
			{/if}
			<form
				id="delete-fish"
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
							<Button {...props} variant="destructive" class="w-full sm:w-auto">
								<TrashIcon aria-hidden="true" /> Delete {data.fish.name}
							</Button>
						{/snippet}
					</AlertDialog.Trigger>
					<AlertDialog.Content>
						<AlertDialog.Header>
							<AlertDialog.Title>Delete {data.fish.name}?</AlertDialog.Title>
							<AlertDialog.Description>
								This deletes {data.fish.name}, {photos} and its care log. You can't undo this.
							</AlertDialog.Description>
						</AlertDialog.Header>
						<AlertDialog.Footer>
							<AlertDialog.Cancel>Keep</AlertDialog.Cancel>
							<AlertDialog.Action type="submit" form="delete-fish" variant="destructive" disabled={deleting}>
								{#if deleting}<FishLoader size={16} mono /> Deleting…{:else}Delete{/if}
							</AlertDialog.Action>
						</AlertDialog.Footer>
					</AlertDialog.Content>
				</AlertDialog.Root>
			</form>
		</Card.Content>
	</Card.Root>
</div>

{#if form?.carrierCheck}
	<CarrierDialog check={form.carrierCheck} />
{/if}
