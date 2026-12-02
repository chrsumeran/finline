<script lang="ts">
	import ClipboardTextIcon from 'phosphor-svelte/lib/ClipboardTextIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import * as Empty from '#lib/components/ui/empty/index.js';
</script>

<PageHeader title="Logs" />

<Empty.Root class="border">
	<Empty.Header>
		<Empty.Media variant="icon"><ClipboardTextIcon aria-hidden="true" /></Empty.Media>
		<Empty.Title><h2>No logs yet</h2></Empty.Title>
		<Empty.Description>
			Water changes, feedings and health notes, for one fish or the whole rack, will collect here.
		</Empty.Description>
	</Empty.Header>
</Empty.Root>
