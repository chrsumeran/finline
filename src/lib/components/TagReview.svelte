<script lang="ts">
	import { enhance } from '$app/forms';
	import FishLoader from './FishLoader.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import { KEEP, reviewRows, type AiTags, type ReviewedFish, type ReviewRow } from '#lib/analysis.js';

	/**
	 * The suggested tags as a form: each trait starts on the suggestion (or on keeping what's
	 * saved), and the breeder accepts, changes or keeps each one before saving.
	 */
	let { tags, fish, onCancel }: { tags: AiTags; fish: ReviewedFish; onCancel?: () => void } = $props();

	const rows = $derived(reviewRows(tags, fish));
	// Starts on each row's default; a new suggestion starts it over.
	let choices = $derived<Record<string, string>>(Object.fromEntries(rows.map((row) => [row.kind, row.initial])));
	const changeCount = $derived(rows.filter((row) => choices[row.kind] !== KEEP).length);
	let saving = $state(false);

	const or = new Intl.ListFormat('en', { type: 'disjunction' });

	function hint(row: ReviewRow): string {
		if (!row.suggestedLabel) return 'Not clear from this photo.';
		const same = row.suggested === row.current ? ', same as saved' : '';
		const alternatives = row.alternatives.length > 0 ? ` Could also be ${or.format(row.alternatives)}.` : '';
		return `Suggested ${row.suggestedLabel}, ${row.confidence} confidence${same}.${alternatives}`;
	}
</script>

<form
	method="POST"
	action="?/review"
	class="flex flex-col gap-6"
	use:enhance={() => {
		saving = true;
		return async ({ update }) => {
			await update();
			saving = false;
		};
	}}
>
	{#if tags.notes}
		<p class="text-sm text-muted-foreground">{tags.notes}</p>
	{/if}

	<Field.Group>
		{#each rows as row (row.kind)}
			<Field.Field>
				<Field.Label for="review-{row.kind}">{row.label}</Field.Label>
				<NativeSelect.Root
					id="review-{row.kind}"
					name={row.kind}
					bind:value={() => choices[row.kind], (value) => (choices = { ...choices, [row.kind]: String(value ?? KEEP) })}
					class="w-full"
					aria-describedby="review-{row.kind}-hint"
				>
					<NativeSelect.Option value={KEEP}>
						{row.suggested !== null && row.suggested === row.current ? `${row.keepLabel} (suggested)` : row.keepLabel}
					</NativeSelect.Option>
					<!-- The saved value is the "keep" choice above, so it isn't listed twice. -->
					{#each row.options.filter((option) => option.value !== row.current) as option (option.value)}
						<NativeSelect.Option value={option.value}>
							{option.value === row.suggested ? `${option.label} (suggested)` : option.label}
						</NativeSelect.Option>
					{/each}
				</NativeSelect.Root>
				<Field.Description id="review-{row.kind}-hint">{hint(row)}</Field.Description>
			</Field.Field>
		{/each}
	</Field.Group>

	<div class="flex flex-col gap-3">
		<Button type="submit" disabled={saving}>
			{#if saving}
				<FishLoader size={16} mono /> Saving…
			{:else if changeCount > 0}
				Save {changeCount} {changeCount === 1 ? 'change' : 'changes'}
			{:else}
				Mark as reviewed
			{/if}
		</Button>
		{#if onCancel}
			<Button variant="outline" onclick={onCancel}>Cancel</Button>
		{/if}
	</div>
</form>
