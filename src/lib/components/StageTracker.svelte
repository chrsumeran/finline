<script lang="ts">
	import { IN_PROGRESS, stageLabel } from '#lib/spawns.js';
	import { cn } from '#lib/utils.js';

	let { status, class: className }: { status: string; class?: string } = $props();

	// Five segments for the stages between planning and done, darker teal as the spawn moves on.
	const fills = ['bg-stage-1', 'bg-stage-2', 'bg-stage-3', 'bg-stage-4', 'bg-stage-5'];
	const step = $derived((IN_PROGRESS as readonly string[]).indexOf(status) + 1);
</script>

<span class={cn('flex flex-col gap-[7px]', className)}>
	<!-- Shrinks before the label wraps, when it sits beside the label on a narrow phone. -->
	<span class="grid w-[100px] min-w-12 shrink grid-cols-5 gap-0.5" aria-hidden="true">
		{#each fills as fill, index (fill)}
			<span class={['h-1.5 rounded-[3px]', index < step ? fill : 'bg-stage-0']}></span>
		{/each}
	</span>
	<span class="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-ink-soft">
		<span class={['size-2 shrink-0 rounded-[2px]', fills[step - 1] ?? 'bg-stage-done']} aria-hidden="true"></span>
		{stageLabel(status)}{#if step > 0}<span class="sr-only">, stage {step} of {IN_PROGRESS.length}</span>{/if}
	</span>
</span>
