<script lang="ts">
	import type { Component } from 'svelte';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as RadioGroup from '#lib/components/ui/radio-group/index.js';
	import { cn } from '#lib/utils.js';

	/**
	 * A few large options in a row, like a segmented control, for choices made with a thumb:
	 * shadcn's radio group laid out as choice cards, with the label under an optional icon.
	 */
	let {
		name,
		value,
		options,
		onchange,
		class: className
	}: {
		name: string;
		value: string;
		options: readonly { value: string; label: string; icon?: Component<{ class?: string; 'aria-hidden'?: 'true' }> }[];
		/** Called with the new choice: radio cards don't send the form a change event. */
		onchange?: (value: string) => void;
		class?: string;
	} = $props();
</script>

<RadioGroup.Root {name} {value} onValueChange={onchange} class={cn('grid gap-2', className)}>
	{#each options as option (option.value)}
		<!-- The chosen card gets a thicker teal edge too, so it doesn't rely on color alone. -->
		<Field.Label
			for="{name}-{option.value}"
			class="has-data-checked:border-primary has-data-checked:ring-1 has-data-checked:ring-primary dark:has-data-checked:border-primary"
		>
			<!-- Fills the card, so a one-line label stays centered beside a neighbor that wraps. -->
			<Field.Field class="min-h-11 flex-1 items-center justify-center gap-1 px-2! text-center">
				<!-- The card shows the choice; the radio stays for keyboards and screen readers. -->
				<RadioGroup.Item value={option.value} id="{name}-{option.value}" class="absolute sr-only" />
				{#if option.icon}
					<option.icon
						class="size-5 text-muted-foreground group-has-data-checked/field-label:text-primary"
						aria-hidden="true"
					/>
				{/if}
				<Field.Title class="justify-center text-balance">{option.label}</Field.Title>
			</Field.Field>
		</Field.Label>
	{/each}
</RadioGroup.Root>
