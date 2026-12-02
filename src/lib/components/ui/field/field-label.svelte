<script lang="ts">
	import { Label } from "#lib/components/ui/label/index.js";
	import { cn } from "#lib/utils.js";
	import type { ComponentProps } from "svelte";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: ComponentProps<typeof Label> = $props();
</script>

<Label
	bind:ref
	data-slot="field-label"
	class={cn(
		"group/field-label peer/field-label flex w-fit gap-2 group-data-[disabled=true]/field:opacity-60 has-[>[data-slot=field]]:rounded-xl has-[>[data-slot=field]]:bg-card has-[>[data-slot=field]]:shadow-card has-[>[data-slot=field]]:transition-shadow has-[>[data-slot=field]]:duration-200 has-[>[data-slot=field]]:ease-water has-[>[data-slot=field]]:has-data-checked:inset-ring-2 has-[>[data-slot=field]]:has-data-checked:inset-ring-primary *:data-[slot=field]:p-4",
		"has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col",
		className
	)}
	{...restProps}
>
	{@render children?.()}
</Label>
