<script lang="ts">
	import * as Select from './ui/select/index.js';
	import { cn } from '#lib/utils.js';

	type Option = { value: string; label: string; disabled?: boolean };

	let {
		id,
		name,
		value = $bindable(''),
		options,
		placeholder = 'Choose…',
		disabled = false,
		size = 'default',
		class: className,
		onValueChange,
		...aria
	}: {
		id?: string;
		/** The form field it posts as. Leave out for a select that only drives the page. */
		name?: string;
		value?: string;
		options: Option[];
		/** Shown while nothing is chosen. */
		placeholder?: string;
		disabled?: boolean;
		size?: 'sm' | 'default';
		/** The trigger's classes. */
		class?: string;
		onValueChange?: (value: string) => void;
		'aria-label'?: string;
		'aria-invalid'?: boolean;
		'aria-describedby'?: string;
	} = $props();

	// shadcn's Select treats '' as "nothing chosen", but these forms post '' for real choices
	// ("Not set", "Whole setup"), so such an option goes by a stand-in while it's on screen.
	const EMPTY = '__empty__';
	const hasEmptyOption = $derived(options.some((option) => option.value === ''));
	const inner = $derived(value === '' && hasEmptyOption ? EMPTY : value);
	const selected = $derived(options.find((option) => option.value === value && (value !== '' || hasEmptyOption)));
</script>

<!-- shadcn's Select, posting through a hidden field so '' reaches the server as it is. -->
<Select.Root
	type="single"
	value={inner}
	onValueChange={(next) => {
		value = next === EMPTY ? '' : next;
		onValueChange?.(value);
	}}
	{disabled}
>
	<Select.Trigger {id} {size} class={cn('w-full', className)} {...aria}>
		<span data-slot="select-value" class={cn(!selected && 'text-muted-foreground')}>
			{selected?.label ?? placeholder}
		</span>
	</Select.Trigger>
	<Select.Content>
		{#each options as option (option.value)}
			<Select.Item value={option.value === '' ? EMPTY : option.value} label={option.label} disabled={option.disabled} />
		{/each}
	</Select.Content>
</Select.Root>
{#if name}<input type="hidden" {name} {value} />{/if}
