<script lang="ts">
	import Sidebar from '#lib/components/Sidebar.svelte';
	import TabBar from '#lib/components/TabBar.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div class="lg:flex">
	<Sidebar />

	<!-- Phones: 20px gutters and room at the bottom for the floating tab bar.
	     Desktop: 48px gutters around a column of at most 1120px. -->
	<main
		class="flex min-h-dvh min-w-0 flex-1 flex-col pt-[max(1.625rem,env(safe-area-inset-top))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[calc(7rem_+_env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] lg:px-12 lg:pt-8 lg:pb-12"
	>
		<div class="mx-auto flex w-full max-w-2xl flex-1 flex-col lg:max-w-[70rem]">
			{@render children()}
		</div>
	</main>
</div>

<TabBar />
