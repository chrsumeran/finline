<script lang="ts">
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import BowlFoodIcon from 'phosphor-svelte/lib/BowlFoodIcon';
	import ClipboardTextIcon from 'phosphor-svelte/lib/ClipboardTextIcon';
	import DotsThreeIcon from 'phosphor-svelte/lib/DotsThreeIcon';
	import DropIcon from 'phosphor-svelte/lib/DropIcon';
	import FirstAidKitIcon from 'phosphor-svelte/lib/FirstAidKitIcon';
	import NotePencilIcon from 'phosphor-svelte/lib/NotePencilIcon';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import CareLogList from '#lib/components/CareLogList.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import ChoiceGroup from '#lib/components/ChoiceGroup.svelte';
	import { CARE_KINDS, careKindLabel } from '#lib/care.js';
	import { dayKey, formatTime, relativeDay } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const icons = { water_change: DropIcon, feeding: BowlFoodIcon, health: FirstAidKitIcon, note: NotePencilIcon };

	let pending = $state(false);
	let deleteForm = $state<HTMLFormElement>();
	let deleteId = $state('');

	// After adding an entry, the form stays on the same fish for the next one.
	const values = $derived(
		form && 'values' in form && form.values
			? form.values
			: {
					kind: 'water_change',
					fish_id: form && 'added' in form ? (form.fishId ?? '') : data.fishId,
					note: ''
				}
	);
	const errors = $derived<Partial<Record<'kind' | 'fish_id' | 'note', string>>>(
		form && 'errors' in form && form.errors ? form.errors : {}
	);

	const today = $derived(dayKey(new Date(), data.timeZone));
	const days = $derived.by(() => {
		const groups: { day: string; logs: typeof data.logs }[] = [];
		for (const log of data.logs) {
			const day = dayKey(log.logged_at, data.timeZone);
			const last = groups.at(-1);
			if (last?.day === day) last.logs.push(log);
			else groups.push({ day, logs: [log] });
		}
		return groups;
	});

	async function remove(id: string) {
		deleteId = id;
		await tick();
		deleteForm?.requestSubmit();
	}
</script>

<PageHeader title="Logs" description="Water changes, feeding and health, for one fish or the whole setup." />

<div class="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Log care</h2></Card.Title>
		</Card.Header>
		<Card.Content>
			<form
				method="POST"
				action="?/add"
				use:enhance={() => {
					pending = true;
					return async ({ update }) => {
						await update();
						pending = false;
					};
				}}
			>
				<Field.Group>
					{#if form && 'failed' in form && form.failed}
						<Alert.Root variant="destructive">
							<WarningCircleIcon aria-hidden="true" />
							<Alert.Title>That wasn't logged. Try again.</Alert.Title>
						</Alert.Root>
					{/if}

					<Field.Set>
						<Field.Legend variant="label">What you did</Field.Legend>
						<ChoiceGroup
							name="kind"
							value={values.kind}
							options={CARE_KINDS.map((kind) => ({ ...kind, icon: icons[kind.value] }))}
							class="grid-cols-2 sm:grid-cols-4 lg:grid-cols-2"
						/>
					</Field.Set>

					<Field.Field>
						<Field.Label for="fish_id">Fish</Field.Label>
						<NativeSelect.Root id="fish_id" name="fish_id" value={values.fish_id} class="w-full">
							<NativeSelect.Option value="">Whole setup</NativeSelect.Option>
							{#each data.fish as fish (fish.id)}
								<NativeSelect.Option value={fish.id}>{fish.name}</NativeSelect.Option>
							{/each}
						</NativeSelect.Root>
					</Field.Field>

					<Field.Field data-invalid={errors.note ? true : undefined}>
						<Field.Label for="note">Note</Field.Label>
						<Textarea
							id="note"
							name="note"
							value={values.note}
							rows={2}
							maxlength={1000}
							placeholder="Optional, e.g. 30% change, gravel vac"
							aria-invalid={errors.note ? true : undefined}
							aria-describedby={errors.note ? 'note-error' : undefined}
						/>
						{#if errors.note}<Field.Error id="note-error">{errors.note}</Field.Error>{/if}
					</Field.Field>

					<Button type="submit" disabled={pending}>{#if pending}<FishLoader size={16} mono /> Adding…{:else}Add to log{/if}</Button>
					<p class="sr-only" role="status">{form && 'added' in form && form.added ? 'Added to the log.' : ''}</p>
				</Field.Group>
			</form>
		</Card.Content>
	</Card.Root>

	<section aria-labelledby="history-heading" class="flex min-w-0 flex-col gap-6">
		<h2 id="history-heading" class="sr-only">History</h2>
		{#if form && 'deleteFailed' in form && form.deleteFailed}
			<Alert.Root variant="destructive">
				<WarningCircleIcon aria-hidden="true" />
				<Alert.Title>That entry wasn't deleted. Try again.</Alert.Title>
			</Alert.Root>
		{/if}

		{#if data.logs.length === 0}
			<Empty.Root class="border">
				<Empty.Header>
					<Empty.Media variant="icon"><ClipboardTextIcon aria-hidden="true" /></Empty.Media>
					<Empty.Title>Nothing logged yet</Empty.Title>
					<Empty.Description>Water changes, feedings and health checks show up here, newest first.</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{:else}
			{#each days as group (group.day)}
				<div class="flex flex-col gap-1">
					<h3 class="text-sm font-medium text-muted-foreground">{relativeDay(group.day, today)}</h3>
					<CareLogList logs={group.logs} timeZone={data.timeZone}>
						{#snippet actions(log)}
							<DropdownMenu.Root>
								<DropdownMenu.Trigger>
									{#snippet child({ props })}
										<Button
											{...props}
											variant="ghost"
											size="icon-sm"
											aria-label="Options for {careKindLabel(log.kind)} at {formatTime(log.logged_at, data.timeZone)}"
										>
											<DotsThreeIcon weight="bold" aria-hidden="true" />
										</Button>
									{/snippet}
								</DropdownMenu.Trigger>
								<DropdownMenu.Content align="end">
									<DropdownMenu.Item variant="destructive" onSelect={() => remove(log.id)}>
										<TrashIcon aria-hidden="true" /> Delete
									</DropdownMenu.Item>
								</DropdownMenu.Content>
							</DropdownMenu.Root>
						{/snippet}
					</CareLogList>
				</div>
			{/each}
		{/if}
	</section>
</div>

<form method="POST" action="?/delete" bind:this={deleteForm} use:enhance hidden>
	<input type="hidden" name="id" value={deleteId} />
</form>
