<script lang="ts">
	import { IN_PROGRESS } from '#lib/spawns.js';
	import { cn } from '#lib/utils.js';

	let { status, class: className }: { status: string; class?: string } = $props();

	// The stages in progress go from light to dark teal; planned is an empty square, done grey, failed red.
	const FILLS = ['bg-stage-1', 'bg-stage-2', 'bg-stage-3', 'bg-stage-4', 'bg-stage-5'];
	const fill = $derived.by(() => {
		if (status === 'planned') return 'shadow-[inset_0_0_0_1.5px_var(--stage-done)]';
		if (status === 'failed') return 'bg-destructive-mark';
		return FILLS[(IN_PROGRESS as readonly string[]).indexOf(status)] ?? 'bg-stage-done';
	});
</script>

<!-- A stage's color, beside its name. -->
<span class={cn('size-2 shrink-0 rounded-[2px]', fill, className)} aria-hidden="true"></span>
