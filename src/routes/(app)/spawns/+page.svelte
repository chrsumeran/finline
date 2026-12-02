<script lang="ts">
	import EggIcon from 'phosphor-svelte/lib/EggIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import * as Empty from '#lib/components/ui/empty/index.js';
</script>

<PageHeader title="Spawns" />

<Empty.Root class="border">
	<Empty.Header>
		<Empty.Media variant="icon"><EggIcon aria-hidden="true" /></Empty.Media>
		<Empty.Title><h2>No spawns yet</h2></Empty.Title>
		<Empty.Description>
			Pairs you plan will land here and move through each stage, from conditioning to growing out.
		</Empty.Description>
	</Empty.Header>
</Empty.Root>
