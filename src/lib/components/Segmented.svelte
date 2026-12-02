<script lang="ts" generics="T extends string">
	import * as ToggleGroup from './ui/toggle-group/index.js';
	import { cn } from '#lib/utils.js';

	let {
		value = $bindable(),
		options,
		label,
		class: className
	}: {
		value: T;
		options: readonly { value: T; label: string; count?: number }[];
		/** What the choice is about, for screen readers: "Which fish". */
		label: string;
		class?: string;
	} = $props();

	const index = $derived(Math.max(0, options.findIndex((option) => option.value === value)));
</script>

<!-- A few views of the same list. A raised thumb slides to the one picked; one is always picked. -->
<ToggleGroup.Root
	type="single"
	bind:value={
		() => value,
		(next: string) => {
			if (next) value = next as T;
		}
	}
	spacing={1}
	aria-label={label}
	class={cn('relative inline-grid auto-cols-fr grid-flow-col gap-0 rounded-[10px] bg-muted p-[3px]', className)}
>
	<span
		aria-hidden="true"
		class="absolute inset-y-[3px] left-[3px] rounded-[7px] bg-popover shadow-[0_1px_2px_rgb(9_9_11/0.1),0_0_0_1px_rgb(9_9_11/0.06)] transition-transform duration-200 ease-move motion-reduce:transition-none dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08)]"
		style:width="calc((100% - 6px) / {options.length})"
		style:transform="translateX({index * 100}%)"
	></span>
	{#each options as option (option.value)}
		<ToggleGroup.Item
			value={option.value}
			class="relative z-1 h-[30px] min-w-0 gap-1.5 rounded-[7px] bg-transparent px-3 text-muted-foreground transition-colors duration-150 hover:bg-transparent hover:text-foreground aria-pressed:bg-transparent data-[state=on]:bg-transparent data-[state=on]:text-foreground pointer-coarse:h-9"
		>
			{option.label}
			{#if option.count !== undefined}
				<span class="font-normal text-muted-foreground tabular-nums">{option.count}</span>
			{/if}
		</ToggleGroup.Item>
	{/each}
</ToggleGroup.Root>
