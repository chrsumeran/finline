<script lang="ts">
	import { cn, type WithElementRef } from "#lib/utils.js";
	import type { HTMLAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...props
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
	bind:this={ref}
	data-slot="input-group"
	role="group"
	class={cn(
		"group/input-group relative flex min-h-13.5 w-full min-w-0 items-center rounded-lg bg-card text-muted-foreground inset-ring-[1.5px] inset-ring-input transition-shadow duration-200 ease-water has-[[data-slot=input-group-control]:focus-visible]:inset-ring-2 has-[[data-slot=input-group-control]:focus-visible]:inset-ring-primary has-[[data-slot][aria-invalid=true]]:inset-ring-2 has-[[data-slot][aria-invalid=true]]:inset-ring-destructive has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-end]]:[&>input]:pt-3 has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=inline-end]]:[&>input]:pr-2.5 has-[>[data-align=inline-start]]:[&>input]:pl-2.5",
		className
	)}
	{...props}
>
	{@render children?.()}
</div>
