<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import CareKindChip from '#lib/components/CareKindChip.svelte';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as Kbd from '#lib/components/ui/kbd/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import * as RadioGroup from '#lib/components/ui/radio-group/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { CARE_KINDS, careKindLabel, type CareKind } from '#lib/care.js';
	import { addPhrase, isCareKind, KINDS } from '#lib/logs.js';

	type Values = { kind: string; fish_id: string; note: string };

	let {
		fish,
		values,
		errors,
		failed,
		onadded
	}: {
		fish: { id: string; name: string }[];
		/**
		 * What the form starts with: a fish picked on its page, or, without JavaScript, what was sent
		 * when it failed and why.
		 */
		values: Values;
		errors: Partial<Record<keyof Values, string>>;
		failed: boolean;
		/** Called with the new entry's id just before the page shows it. */
		onadded: (id: string) => void;
	} = $props();

	// From here on the form keeps its own state: what's picked stays between entries, only the note
	// clears, and the results of sending it land here.
	const initial = () => ({ values, errors, failed });
	let kind = $state<CareKind>(isCareKind(initial().values.kind) ? (initial().values.kind as CareKind) : 'water_change');
	let fishId = $state(initial().values.fish_id);
	let note = $state(initial().values.note);
	let problems = $state(initial().errors);
	let notSaved = $state(initial().failed);
	let noteField = $state<HTMLTextAreaElement | null>(null);
	let pending = $state(false);
	let said = $state('');
	let shortcut = $state('⌘ ↵');

	onMount(() => {
		if (!/Mac|iPhone|iPad|iPod/.test(navigator.platform)) shortcut = 'Ctrl ↵';
	});

	/** ⌘↵ (Ctrl↵ off a Mac) adds the entry from the note. */
	function submitOnShortcut(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || event.isComposing) return;
		event.preventDefault();
		if (!pending) event.currentTarget.form?.requestSubmit();
	}
</script>

<SectionCard title="Log care" class="@container/log">
	<form
		method="POST"
		action="?/add"
		class="px-5 pb-5"
		use:enhance={() => {
			pending = true;
			said = '';
			return async ({ result, update }) => {
				if (result.type === 'success') {
					if (typeof result.data?.added === 'string') onadded(result.data.added);
					// Refreshing rather than applying the result keeps focus where it is, ready for the next.
					await refreshAll();
					problems = {};
					notSaved = false;
					note = '';
					said = `${careKindLabel(kind)} added to the log.`;
				} else if (result.type === 'failure') {
					problems = result.data?.errors ?? {};
					notSaved = Boolean(result.data?.failed);
					if (problems.note) {
						await tick();
						noteField?.focus();
					}
				} else {
					await update();
				}
				pending = false;
			};
		}}
	>
		<Field.Group class="gap-[18px]">
			{#if notSaved}
				<Alert.Root variant="destructive">
					<WarningCircleIcon aria-hidden="true" />
					<Alert.Title>That wasn’t logged. Try again.</Alert.Title>
				</Alert.Root>
			{/if}

			<Field.Set>
				<Field.Legend variant="label" class="mb-2">What you did</Field.Legend>
				<!-- Two by two beside the history; in a row when the form has the page's width. -->
				<RadioGroup.Root name="kind" bind:value={kind} class="grid grid-cols-2 gap-2 @min-[36rem]/log:grid-cols-4">
					{#each CARE_KINDS as option (option.value)}
						<!-- The picked tile gets a thicker teal edge too, so it doesn't rely on color alone. -->
						<Field.Label
							for="kind-{option.value}"
							class="has-[>[data-slot=field]]:rounded-[10px] has-data-checked:border-primary has-data-checked:bg-accent-soft has-data-checked:shadow-[inset_0_0_0_1px_var(--primary)] dark:has-data-checked:border-primary dark:has-data-checked:bg-accent-soft"
						>
							<Field.Field orientation="horizontal" class="h-[46px] items-center gap-2.5 px-2.5! py-0!">
								<RadioGroup.Item value={option.value} id="kind-{option.value}" class="absolute sr-only" />
								<CareKindChip kind={option.value} />
								<Field.Title class="font-medium">{option.label}</Field.Title>
							</Field.Field>
						</Field.Label>
					{/each}
				</RadioGroup.Root>
			</Field.Set>

			<Field.Field>
				<Field.Label for="fish_id">Fish</Field.Label>
				<NativeSelect.Root id="fish_id" name="fish_id" bind:value={fishId} class="w-full">
					<NativeSelect.Option value="">Whole setup</NativeSelect.Option>
					{#each fish as one (one.id)}
						<NativeSelect.Option value={one.id}>{one.name}</NativeSelect.Option>
					{/each}
				</NativeSelect.Root>
			</Field.Field>

			<Field.Field data-invalid={problems.note ? true : undefined}>
				<div class="flex items-center justify-between gap-2">
					<Field.Label for="note">Note</Field.Label>
					<span class="text-xs text-muted-foreground">{kind === 'note' ? 'Required' : 'Optional'}</span>
				</div>
				<Textarea
					id="note"
					name="note"
					bind:value={note}
					bind:ref={noteField}
					rows={3}
					maxlength={1000}
					placeholder={KINDS[kind].placeholder}
					onkeydown={submitOnShortcut}
					class="min-h-21"
					aria-invalid={problems.note ? true : undefined}
					aria-describedby={problems.note ? 'note-error' : undefined}
				/>
				{#if problems.note}<Field.Error id="note-error">{problems.note}</Field.Error>{/if}
				<div class="flex flex-wrap gap-1.5" role="group" aria-label="Add a common note">
					{#each KINDS[kind].phrases as phrase (phrase)}
						<Button
							variant="outline"
							size="xs"
							class="rounded-full px-2.5 text-xs text-ink-soft"
							onclick={() => (note = addPhrase(note, phrase))}
						>
							<PlusIcon aria-hidden="true" />{phrase}
						</Button>
					{/each}
				</div>
			</Field.Field>

			<Button type="submit" class="w-full" disabled={pending} aria-keyshortcuts="Meta+Enter Control+Enter">
				{#if pending}
					<FishLoader size={16} mono /> Adding…
				{:else}
					Add to log
					<Kbd.Root class="text-current shadow-[inset_0_0_0_1px_rgb(255_255_255/0.35)] pointer-coarse:hidden" aria-hidden="true">
						{shortcut}
					</Kbd.Root>
				{/if}
			</Button>
			<p class="sr-only" role="status">{said}</p>
		</Field.Group>
	</form>
</SectionCard>
