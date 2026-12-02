<script lang="ts">
	import { cn, type WithElementRef, type WithoutChildren } from "#lib/utils.js";
	import type { HTMLTextareaAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		"data-slot": dataSlot = "textarea",
		...restProps
	}: WithoutChildren<WithElementRef<HTMLTextareaAttributes>> = $props();
</script>

<textarea
	bind:this={ref}
	data-slot={dataSlot}
	class={cn(
		"flex field-sizing-content min-h-24 w-full resize-none rounded-lg bg-card px-4 py-3.5 text-[17px]/6 font-bold text-foreground inset-ring-[1.5px] inset-ring-input outline-hidden transition-shadow duration-200 ease-water placeholder:text-muted-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-primary aria-invalid:inset-ring-2 aria-invalid:inset-ring-destructive disabled:cursor-not-allowed disabled:opacity-60",
		className
	)}
	bind:value
	{...restProps}></textarea>
