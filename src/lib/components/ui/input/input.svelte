<script lang="ts">
	import { cn, type WithElementRef } from "#lib/utils.js";
	import type { HTMLInputAttributes, HTMLInputTypeAttribute } from "svelte/elements";

	type InputType = Exclude<HTMLInputTypeAttribute, "file">;

	type Props = WithElementRef<
		Omit<HTMLInputAttributes, "type"> &
			({ type: "file"; files?: FileList | null } | { type?: InputType; files?: undefined })
	>;

	let {
		ref = $bindable(null),
		value = $bindable(),
		type,
		files = $bindable(),
		class: className,
		"data-slot": dataSlot = "input",
		...restProps
	}: Props = $props();
</script>

{#if type === "file"}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={cn(
			"h-13.5 w-full min-w-0 rounded-lg bg-card px-4 text-[17px]/6 font-bold text-foreground inset-ring-[1.5px] inset-ring-input outline-hidden transition-shadow duration-200 ease-water placeholder:text-muted-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-primary aria-invalid:inset-ring-2 aria-invalid:inset-ring-destructive disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 py-3 file:mr-3 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-black file:text-primary",
			className
		)}
		type="file"
		bind:files
		bind:value
		{...restProps}
	/>
{:else}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={cn(
			"h-13.5 w-full min-w-0 rounded-lg bg-card px-4 text-[17px]/6 font-bold text-foreground inset-ring-[1.5px] inset-ring-input outline-hidden transition-shadow duration-200 ease-water placeholder:text-muted-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-primary aria-invalid:inset-ring-2 aria-invalid:inset-ring-destructive disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60",
			className
		)}
		{type}
		bind:value
		{...restProps}
	/>
{/if}
