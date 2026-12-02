<script lang="ts">
	import { Input } from "#lib/components/ui/input/index.js";
	import { cn } from "#lib/utils.js";
	import type { ComponentProps } from "svelte";

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		...props
	}: ComponentProps<typeof Input> = $props();
</script>

<Input
	bind:ref
	data-slot="input-group-control"
	class={cn("h-auto flex-1 self-stretch rounded-none bg-transparent inset-ring-0 focus-visible:inset-ring-0 aria-invalid:inset-ring-0", className)}
	bind:value
	{...props}
/>
