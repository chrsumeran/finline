<script lang="ts">
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import CarrierDialog from '#lib/components/CarrierDialog.svelte';
	import FishForm from '#lib/components/FishForm.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<PageHeader title="Add fish" back={{ href: '/fish', label: 'Fish' }} />

<FishForm
	values={form?.values ?? data.values}
	errors={form?.errors}
	spawns={data.spawns}
	submitLabel="Add fish"
	cancelHref="/fish"
>
	{#snippet message()}
		{#if form?.failed}
			<Alert.Root variant="destructive">
				<WarningCircleIcon aria-hidden="true" />
				<Alert.Title>The fish wasn't saved</Alert.Title>
				<Alert.Description>Something went wrong on our side. Try again.</Alert.Description>
			</Alert.Root>
		{/if}
	{/snippet}
</FishForm>

{#if form?.carrierCheck}
	<CarrierDialog check={form.carrierCheck} />
{/if}
