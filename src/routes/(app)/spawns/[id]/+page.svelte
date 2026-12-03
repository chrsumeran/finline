<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import ArrowCounterClockwiseIcon from 'phosphor-svelte/lib/ArrowCounterClockwiseIcon';
	import CaretRightIcon from 'phosphor-svelte/lib/CaretRightIcon';
	import CheckCircleIcon from 'phosphor-svelte/lib/CheckCircleIcon';
	import CircleIcon from 'phosphor-svelte/lib/CircleIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import XCircleIcon from 'phosphor-svelte/lib/XCircleIcon';
	import BettaPair3D from '#lib/components/BettaPair3D.svelte';
	import OutcomeList from '#lib/components/OutcomeList.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { breedingSummary, sexLabel, statusLabel } from '#lib/fish.js';
	import { dayKey, formatDay } from '#lib/format.js';
	import { predict } from '#lib/predictor.js';
	import {
		DATE_LABELS,
		earliestDay,
		hasFry,
		isInProgress,
		nextStage,
		pairName,
		previousStage,
		stageIndex,
		stageLabel,
		STAGES
	} from '#lib/spawns.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const spawn = $derived(data.spawn);
	const title = $derived(pairName(spawn.sire, spawn.dam));
	const today = $derived(dayKey(new Date(), data.timeZone));
	const failed = $derived(spawn.status === 'failed');
	const next = $derived(nextStage(spawn.status));
	const previous = $derived(previousStage(spawn.status));
	const outcomes = $derived(predict(spawn.sire, spawn.dam));

	// A failed spawn reached the last stage it recorded a day for.
	const reached = $derived(
		failed ? Math.max(0, ...STAGES.map((stage, index) => (stage.date && spawn[stage.date] ? index : 0))) : stageIndex(spawn.status)
	);
	function stageState(index: number): 'done' | 'current' | 'upcoming' {
		const finished = failed || spawn.status === 'done';
		if (index < reached || (finished && index === reached)) return 'done';
		return index === reached ? 'current' : 'upcoming';
	}
	const STATE_TEXT = { done: 'completed', current: 'current stage', upcoming: 'not yet' } as const;
	// A failed spawn won't reach the later stages, so its list stops where it got to.
	const stages = $derived(failed ? STAGES.slice(0, reached + 1) : STAGES);

	let pending = $state<string>();
	let failOpen = $state(false);
	let deleteOpen = $state(false);

	/**
	 * Disables the buttons while a form saves. Fields keep what was typed: the add fry name
	 * stays for the next batch, and the numbering carries on from it.
	 */
	function submit(name: string): SubmitFunction {
		return () => {
			pending = name;
			return async ({ update }) => {
				await update({ reset: false });
				pending = undefined;
				failOpen = false;
				deleteOpen = false;
			};
		};
	}
</script>

<PageHeader {title} eyebrow={stageLabel(spawn.status)} back={{ href: '/spawns', label: 'Spawns' }} />

<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
	<div class="flex min-w-0 flex-col gap-6">
		<BettaPair3D sire={spawn.sire} dam={spawn.dam} class="aspect-[16/9] w-full rounded-xl" />

		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Stages</h2></Card.Title>
			</Card.Header>
			<Card.Content class="flex flex-col gap-6">
				{#if form?.stageError}
					<Alert.Root variant="destructive">
						<WarningCircleIcon aria-hidden="true" />
						<Alert.Title>{form.stageError}</Alert.Title>
					</Alert.Root>
				{/if}

				<ol class="flex flex-col">
					{#each stages as stage, index (stage.value)}
						{@const state = stageState(index)}
						{@const day = stage.date ? spawn[stage.date] : null}
						<li
							class="relative flex gap-3 pb-4 last:pb-0"
							aria-current={index === reached && !failed ? 'step' : undefined}
						>
							{#if index < stages.length - 1 || failed}
								<span class="absolute top-6 bottom-0 left-3 w-px -translate-x-1/2 bg-border" aria-hidden="true"></span>
							{/if}
							<span class="flex size-6 shrink-0 items-center justify-center" aria-hidden="true">
								{#if state === 'done'}
									<CheckCircleIcon weight="fill" class="size-6 text-primary" />
								{:else if state === 'current'}
									<span class="size-3 rounded-full bg-primary ring-4 ring-primary/20"></span>
								{:else}
									<CircleIcon class="size-6 text-muted-foreground/40" />
								{/if}
							</span>
							<span class="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 pt-0.5">
								<span class={state === 'upcoming' ? 'text-muted-foreground' : 'font-medium'}>
									{stage.label}<span class="sr-only">, {STATE_TEXT[state]}</span>
								</span>
								{#if day}
									<span class="text-sm text-muted-foreground tabular-nums">{formatDay(day)}</span>
								{/if}
							</span>
						</li>
					{/each}
					{#if failed}
						<li class="flex gap-3" aria-current="step">
							<XCircleIcon weight="fill" class="size-6 shrink-0 text-destructive" aria-hidden="true" />
							<span class="pt-0.5 font-medium">Failed<span class="sr-only">, current stage</span></span>
						</li>
					{/if}
				</ol>

				{#if next && !failed}
					<!-- Keyed, so each stage's day starts out as today rather than the last one picked. -->
					{#key spawn.status}
						<form
							method="POST"
							action="?/advance"
							class={['flex flex-col gap-2', next.date && 'rounded-lg bg-muted/50 p-4']}
							use:enhance={submit('advance')}
						>
							<input type="hidden" name="from" value={spawn.status} />
							<div class="flex flex-wrap items-end gap-4">
								{#if next.date}
									<Field.Field data-invalid={form?.dayError ? true : undefined} class="sm:w-auto">
										<Field.Label for="day">{DATE_LABELS[next.date]}</Field.Label>
										<Input
											id="day"
											name="day"
											type="date"
											value={form?.day ?? today}
											min={earliestDay(spawn, next.date)}
											max={today}
											required
											class="w-full sm:w-44"
											aria-invalid={form?.dayError ? true : undefined}
											aria-describedby={form?.dayError ? 'day-error' : undefined}
										/>
									</Field.Field>
								{/if}
								<Button type="submit" disabled={pending !== undefined}>
									{#if pending === 'advance'}<FishLoader size={16} mono /> Saving…{:else}{next.action}{/if}
								</Button>
							</div>
							{#if form?.dayError}<Field.Error id="day-error">{form.dayError}</Field.Error>{/if}
						</form>
					{/key}
				{/if}

				{#if spawn.spawned_on && !failed && spawn.status !== 'done'}
					{@render maleRemoval()}
				{/if}
			</Card.Content>
			{#if (previous && !failed) || isInProgress(spawn.status)}
				<Card.Footer class="flex flex-wrap gap-2 border-t">
					{#if previous && !failed}
						<form method="POST" action="?/undo" use:enhance={submit('undo')}>
							<input type="hidden" name="from" value={spawn.status} />
							<Button type="submit" variant="ghost" size="sm" disabled={pending !== undefined}>
								<ArrowCounterClockwiseIcon aria-hidden="true" /> Back to {previous.label.toLowerCase()}
							</Button>
						</form>
					{/if}
					{#if isInProgress(spawn.status)}
						<form id="mark-failed" method="POST" action="?/markFailed" use:enhance={submit('markFailed')}>
							<AlertDialog.Root bind:open={failOpen}>
								<AlertDialog.Trigger>
									{#snippet child({ props })}
										<Button {...props} variant="ghost" size="sm" class="text-destructive hover:text-destructive">
											<XCircleIcon aria-hidden="true" /> Mark as failed
										</Button>
									{/snippet}
								</AlertDialog.Trigger>
								<AlertDialog.Content>
									<AlertDialog.Header>
										<AlertDialog.Title>Mark {title} as failed?</AlertDialog.Title>
										<AlertDialog.Description>
											For a pair that didn't spawn, eggs that didn't hatch or fry that didn't make it. The spawn
											moves to Finished, and you can't undo this.
										</AlertDialog.Description>
									</AlertDialog.Header>
									<AlertDialog.Footer>
										<AlertDialog.Cancel>Keep going</AlertDialog.Cancel>
										<AlertDialog.Action
											type="submit"
											form="mark-failed"
											variant="destructive"
											disabled={pending !== undefined}
										>
											{#if pending === 'markFailed'}<FishLoader size={16} mono /> Saving…{:else}Mark as failed{/if}
										</AlertDialog.Action>
									</AlertDialog.Footer>
								</AlertDialog.Content>
							</AlertDialog.Root>
						</form>
					{/if}
				</Card.Footer>
			{/if}
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Fry</h2></Card.Title>
				{#if data.fry.length > 0}
					<Card.Description class="tabular-nums">
						{data.fry.length === 1 ? '1 fish' : `${data.fry.length} fish`}
					</Card.Description>
				{/if}
			</Card.Header>
			<Card.Content class="flex flex-col gap-6">
				{#if data.fry.length > 0}
					<Item.Group class="gap-0">
						{#each data.fry as fish (fish.id)}
							<Item.Root size="sm" class="-mx-3 w-auto">
								{#snippet child({ props })}
									<a href="/fish/{fish.id}" {...props}>
										<Item.Content class="min-w-0">
											<Item.Title class="w-full truncate">{fish.name}</Item.Title>
											<Item.Description>
												{[sexLabel(fish.sex), fish.status === 'active' ? undefined : statusLabel(fish.status)]
													.filter(Boolean)
													.join(' · ')}
											</Item.Description>
										</Item.Content>
										<Item.Actions>
											<CaretRightIcon class="size-4 text-muted-foreground" aria-hidden="true" />
										</Item.Actions>
									</a>
								{/snippet}
							</Item.Root>
						{/each}
					</Item.Group>
				{/if}

				{#if hasFry(spawn.status)}
					{@render addFry()}
				{:else if data.fry.length === 0}
					<p class="text-muted-foreground">
						{failed ? 'No fry from this spawn.' : 'Once the eggs hatch, add the fry here to give each one a record.'}
					</p>
				{/if}
			</Card.Content>
		</Card.Root>

		{@render details()}
	</div>

	<div class="flex min-w-0 flex-col gap-6">
		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Parents</h2></Card.Title>
			</Card.Header>
			<Card.Content>
				<Item.Group class="gap-0">
					{#each [{ role: 'Sire', fish: spawn.sire }, { role: 'Dam', fish: spawn.dam }] as parent (parent.role)}
						<Item.Root size="sm" class="-mx-3 w-auto">
							{#snippet child({ props })}
								<a href="/fish/{parent.fish.id}" {...props}>
									<Item.Content class="min-w-0">
										<Item.Description class="text-xs">{parent.role}</Item.Description>
										<Item.Title class="w-full truncate">{parent.fish.name}</Item.Title>
										<Item.Description class="line-clamp-none">{breedingSummary(parent.fish)}</Item.Description>
									</Item.Content>
									<Item.Actions>
										<CaretRightIcon class="size-4 text-muted-foreground" aria-hidden="true" />
									</Item.Actions>
								</a>
							{/snippet}
						</Item.Root>
					{/each}
				</Item.Group>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Possible outcomes</h2></Card.Title>
				<Card.Description>What the fry could look like. Real spawns vary.</Card.Description>
			</Card.Header>
			<Card.Content>
				<OutcomeList {outcomes} />
			</Card.Content>
		</Card.Root>

		{#if data.fry.length === 0}
			{@render remove()}
		{/if}
	</div>
</div>

{#snippet maleRemoval()}
	<form method="POST" action="?/maleRemoved" class="flex flex-col gap-2 border-t pt-6" use:enhance={submit('maleRemoved')}>
		{#if spawn.male_removed_on}
			<div class="flex items-center justify-between gap-3">
				<p>
					Male removed <span class="text-muted-foreground tabular-nums">{formatDay(spawn.male_removed_on)}</span>
				</p>
				<Button type="submit" name="clear" value="true" variant="ghost" size="sm" disabled={pending !== undefined}>
					<ArrowCounterClockwiseIcon aria-hidden="true" /> Undo
				</Button>
			</div>
		{:else}
			<div class="flex flex-wrap items-end gap-4">
				<Field.Field data-invalid={form?.maleError ? true : undefined} class="sm:w-auto">
					<Field.Label for="male-day">Male removed on</Field.Label>
					<Input
						id="male-day"
						name="day"
						type="date"
						value={form?.maleDay ?? today}
						min={spawn.spawned_on}
						max={today}
						required
						class="w-full sm:w-44"
						aria-invalid={form?.maleError ? true : undefined}
						aria-describedby="male-hint{form?.maleError ? ' male-error' : ''}"
					/>
				</Field.Field>
				<Button type="submit" variant="outline" disabled={pending !== undefined}>
					{#if pending === 'maleRemoved'}<FishLoader size={16} mono /> Saving…{:else}Save{/if}
				</Button>
			</div>
			<p id="male-hint" class="text-sm text-muted-foreground">The male tends the nest until the fry swim freely.</p>
		{/if}
		{#if form?.maleError}<Field.Error id="male-error">{form.maleError}</Field.Error>{/if}
	</form>
{/snippet}

{#snippet addFry()}
	<form
		method="POST"
		action="?/addFry"
		class="flex flex-col gap-4 rounded-lg bg-muted/50 p-4"
		use:enhance={submit('addFry')}
	>
		<div class="flex flex-col gap-0.5">
			<h3 class="font-medium">Add fry</h3>
			<p class="text-sm text-muted-foreground">
				Each one gets a record with a numbered name and unknown sex{spawn.sire.double_tail || spawn.dam.double_tail
					? ', marked as carrying double tail'
					: ''}.
			</p>
		</div>
		{#if form?.fryError}
			<Alert.Root variant="destructive">
				<WarningCircleIcon aria-hidden="true" />
				<Alert.Title>{form.fryError}</Alert.Title>
			</Alert.Root>
		{/if}
		{#if form?.fryAdded}
			<p class="text-sm" role="status">Added {form.fryAdded === 1 ? '1 fish' : `${form.fryAdded} fish`}.</p>
		{/if}
		<div class="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
			<Field.Field data-invalid={form?.fryErrors?.count ? true : undefined}>
				<Field.Label for="count">How many</Field.Label>
				<Input
					id="count"
					name="count"
					type="number"
					inputmode="numeric"
					min={1}
					max={100}
					value={form?.fryValues?.count ?? '1'}
					required
					aria-invalid={form?.fryErrors?.count ? true : undefined}
				/>
				{#if form?.fryErrors?.count}<Field.Error>{form.fryErrors.count}</Field.Error>{/if}
			</Field.Field>
			<Field.Field data-invalid={form?.fryErrors?.prefix ? true : undefined}>
				<Field.Label for="prefix">Name</Field.Label>
				<Input
					id="prefix"
					name="prefix"
					value={form?.fryValues?.prefix ?? title}
					maxlength={60}
					required
					autocomplete="off"
					aria-invalid={form?.fryErrors?.prefix ? true : undefined}
					aria-describedby="prefix-hint"
				/>
				<Field.Description id="prefix-hint">Numbers follow the name: {title} 1, {title} 2…</Field.Description>
				{#if form?.fryErrors?.prefix}<Field.Error>{form.fryErrors.prefix}</Field.Error>{/if}
			</Field.Field>
		</div>
		<Button type="submit" disabled={pending !== undefined} class="self-start">
			{#if pending === 'addFry'}<FishLoader size={16} mono /> Adding…{:else}<PlusIcon aria-hidden="true" /> Add fry{/if}
		</Button>
	</form>
{/snippet}

{#snippet details()}
	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Details</h2></Card.Title>
		</Card.Header>
		<Card.Content>
			<form method="POST" action="?/details" class="flex flex-col gap-6" use:enhance={submit('details')}>
				{#if form?.detailsError}
					<Alert.Root variant="destructive">
						<WarningCircleIcon aria-hidden="true" />
						<Alert.Title>{form.detailsError}</Alert.Title>
					</Alert.Root>
				{/if}
				<Field.Group>
					<Field.Field data-invalid={form?.detailsErrors?.fry_count ? true : undefined}>
						<Field.Label for="fry_count">Fry count</Field.Label>
						<Input
							id="fry_count"
							name="fry_count"
							type="number"
							inputmode="numeric"
							min={0}
							max={5000}
							value={form?.detailsValues?.fry_count ?? spawn.fry_count ?? ''}
							class="w-full sm:w-32"
							aria-invalid={form?.detailsErrors?.fry_count ? true : undefined}
							aria-describedby="fry-count-hint"
						/>
						<Field.Description id="fry-count-hint">Your rough count, e.g. after hatching.</Field.Description>
						{#if form?.detailsErrors?.fry_count}<Field.Error>{form.detailsErrors.fry_count}</Field.Error>{/if}
					</Field.Field>
					<Field.Field data-invalid={form?.detailsErrors?.notes ? true : undefined}>
						<Field.Label for="notes">Notes</Field.Label>
						<Textarea
							id="notes"
							name="notes"
							value={form?.detailsValues?.notes ?? spawn.notes ?? ''}
							maxlength={2000}
							rows={3}
							aria-invalid={form?.detailsErrors?.notes ? true : undefined}
						/>
						{#if form?.detailsErrors?.notes}<Field.Error>{form.detailsErrors.notes}</Field.Error>{/if}
					</Field.Field>
				</Field.Group>
				<div class="flex items-center gap-3">
					<Button type="submit" variant="outline" disabled={pending !== undefined}>
						{#if pending === 'details'}<FishLoader size={16} mono /> Saving…{:else}Save details{/if}
					</Button>
					{#if form?.detailsSaved}<p class="text-sm text-muted-foreground" role="status">Saved.</p>{/if}
				</div>
			</form>
		</Card.Content>
	</Card.Root>
{/snippet}

{#snippet remove()}
	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Delete spawn</h2></Card.Title>
			<Card.Description>For a pairing you won't go ahead with, or one added by mistake.</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-col gap-4">
			{#if form?.deleteError}
				<Alert.Root variant="destructive">
					<WarningCircleIcon aria-hidden="true" />
					<Alert.Title>The spawn wasn't deleted</Alert.Title>
					<Alert.Description>{form.deleteError}</Alert.Description>
				</Alert.Root>
			{/if}
			<form id="delete-spawn" method="POST" action="?/delete" use:enhance={submit('delete')}>
				<AlertDialog.Root bind:open={deleteOpen}>
					<AlertDialog.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="destructive" class="w-full sm:w-auto">
								<TrashIcon aria-hidden="true" /> Delete spawn
							</Button>
						{/snippet}
					</AlertDialog.Trigger>
					<AlertDialog.Content>
						<AlertDialog.Header>
							<AlertDialog.Title>Delete {title}?</AlertDialog.Title>
							<AlertDialog.Description>
								This deletes the spawn, its notes and its reminders. The parents stay. You can't undo this.
							</AlertDialog.Description>
						</AlertDialog.Header>
						<AlertDialog.Footer>
							<AlertDialog.Cancel>Keep</AlertDialog.Cancel>
							<AlertDialog.Action type="submit" form="delete-spawn" variant="destructive" disabled={pending !== undefined}>
								{#if pending === 'delete'}<FishLoader size={16} mono /> Deleting…{:else}Delete{/if}
							</AlertDialog.Action>
						</AlertDialog.Footer>
					</AlertDialog.Content>
				</AlertDialog.Root>
			</form>
		</Card.Content>
	</Card.Root>
{/snippet}
