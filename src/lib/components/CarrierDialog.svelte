<script lang="ts">
	import { applyAction, enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import FishLoader from './FishLoader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import type { CarrierCheck } from '#lib/pedigree.js';

	/**
	 * Asks to mark a double tail fish's parents as carriers: it got the gene from both. Either
	 * answer goes on to the fish's page, which keeps offering this until the parents are marked.
	 */
	let { check }: { check: CarrierCheck } = $props();

	let open = $state(true);
	let saving = $state(false);
	let failed = $state(false);

	const and = new Intl.ListFormat('en', { type: 'conjunction' });
	const names = $derived(and.format(check.parents.map((parent) => parent.name)));
	const fishHref = $derived(`/fish/${check.fish.id}`);
</script>

<AlertDialog.Root
	bind:open
	onOpenChange={(isOpen) => {
		if (!isOpen && !saving) goto(fishHref);
	}}
>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Both parents must carry double tail — mark them as carriers?</AlertDialog.Title>
			<AlertDialog.Description>
				{check.fish.name} is double tail, so it got the gene from each parent. This marks {names} as carrying it, which
				the pair planner then counts on.
			</AlertDialog.Description>
		</AlertDialog.Header>
		{#if failed}
			<Alert.Root variant="destructive">
				<WarningCircleIcon aria-hidden="true" />
				<Alert.Title>The parents weren't marked. Try again.</Alert.Title>
			</Alert.Root>
		{/if}
		<form
			id="mark-carriers"
			method="POST"
			action="{fishHref}?/markCarriers"
			class="hidden"
			use:enhance={() => {
				saving = true;
				failed = false;
				return async ({ result }) => {
					if (result.type === 'redirect') {
						await applyAction(result);
						return;
					}
					saving = false;
					failed = true;
				};
			}}
		></form>
		<AlertDialog.Footer>
			<AlertDialog.Cancel disabled={saving}>Not now</AlertDialog.Cancel>
			<AlertDialog.Action type="submit" form="mark-carriers" disabled={saving}>
				{#if saving}<FishLoader size={16} mono /> Marking…{:else}Mark as carriers{/if}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
