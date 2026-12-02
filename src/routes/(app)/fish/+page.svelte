<script lang="ts">
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import * as Empty from '#lib/components/ui/empty/index.js';
</script>

<PageHeader title="Fish" />

<Empty.Root class="border">
	<Empty.Header>
		<Empty.Media variant="icon"><FishIcon aria-hidden="true" /></Empty.Media>
		<Empty.Title><h2>No fish yet</h2></Empty.Title>
		<Empty.Description>
			Each betta will get a profile with its photos. The app will suggest color and fin tags, and you pick the
			right ones.
		</Empty.Description>
	</Empty.Header>
</Empty.Root>
