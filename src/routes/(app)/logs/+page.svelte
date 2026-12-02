<script lang="ts">
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ActivityCard from '#lib/components/logs/ActivityCard.svelte';
	import HistoryCard from '#lib/components/logs/HistoryCard.svelte';
	import LogForm from '#lib/components/logs/LogForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** The entry just added, which the history brings in and lights up. */
	let fresh = $state<string>();

	// Without JavaScript the page reloads after each entry: a failed one comes back as it was sent, an
	// added one keeps its kind and fish for the next. Otherwise the form starts on the fish picked on its page.
	const values = $derived.by(() => {
		if (form && 'values' in form && form.values) return form.values;
		if (form && 'added' in form) return { kind: form.kind ?? 'water_change', fish_id: form.fishId ?? '', note: '' };
		return { kind: 'water_change', fish_id: data.fishId, note: '' };
	});
	const errors = $derived<Partial<Record<'kind' | 'fish_id' | 'note', string>>>(
		form && 'errors' in form && form.errors ? form.errors : {}
	);
	const failed = $derived(Boolean(form && 'failed' in form && form.failed));
</script>

<PageHeader title="Logs" description="Water changes, feeding and health, for one fish or the whole setup." />

<div class="@container">
	<div class="grid items-start gap-6 @min-[52rem]:grid-cols-[22rem_minmax(0,1fr)]">
		<!-- Beside the history, the form stays in view as the history scrolls under the header. -->
		<div class="@min-[52rem]:sticky @min-[52rem]:top-18">
			<LogForm fish={data.fish} {values} {errors} {failed} onadded={(id) => (fresh = id)} />
		</div>
		<div class="flex min-w-0 flex-col gap-6">
			<ActivityCard activity={data.activity} />
			<HistoryCard logs={data.logs} more={data.more} size={data.size} timeZone={data.timeZone} {fresh} />
		</div>
	</div>
</div>
