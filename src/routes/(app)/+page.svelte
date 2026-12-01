<script lang="ts">
	import BellSimpleIcon from 'phosphor-svelte/lib/BellSimpleIcon';
	import EggCrackIcon from 'phosphor-svelte/lib/EggCrackIcon';
	import FishIcon from 'phosphor-svelte/lib/FishIcon';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
</script>

<PageHeader title="Home" subtitle="What needs doing at the fish rack." />

<div class="flex flex-col gap-9">
	<section aria-labelledby="reminders-heading">
		<h2 id="reminders-heading" class="mb-3 text-lg font-semibold">Reminders</h2>
		<EmptyState icon={BellSimpleIcon} title="Nothing due" body="Reminders from your spawns will show up here." />
	</section>

	<section aria-labelledby="spawns-heading">
		<h2 id="spawns-heading" class="mb-3 text-lg font-semibold">Active spawns</h2>
		<EmptyState
			icon={EggCrackIcon}
			title="No spawns in progress"
			body="Spawns you're following will show their current stage here."
		/>
	</section>

	<section aria-labelledby="fish-heading">
		<h2 id="fish-heading" class="mb-3 text-lg font-semibold">Your fish</h2>
		<EmptyState icon={FishIcon} title="No fish yet" body="Your active fish will appear here with their latest photo." />
	</section>
</div>
