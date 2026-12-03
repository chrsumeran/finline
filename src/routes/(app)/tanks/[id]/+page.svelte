<script lang="ts">
	import TankWorkspace from '#lib/components/tanks/TankWorkspace.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<!-- A new editor for each tank, so one tank's undo steps and saves never reach another. -->
{#key data.tank.id}
	<TankWorkspace tank={data.tank} fish={data.fish} deleteError={form?.deleteError} />
{/key}
