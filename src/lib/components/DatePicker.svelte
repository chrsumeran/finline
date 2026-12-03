<script lang="ts">
	import { parseDate, type DateValue } from '@internationalized/date';
	import CalendarBlankIcon from 'phosphor-svelte/lib/CalendarBlankIcon';
	import { Button } from './ui/button/index.js';
	import { Calendar } from './ui/calendar/index.js';
	import * as Popover from './ui/popover/index.js';
	import { formatDay } from '#lib/format.js';
	import { cn } from '#lib/utils.js';

	let {
		id,
		name,
		value = $bindable(''),
		min,
		max,
		placeholder = 'Pick a date',
		class: className,
		onValueChange,
		...aria
	}: {
		id?: string;
		/** The form field it posts as, a day such as `2026-12-03`. */
		name?: string;
		/** A day such as `2026-12-03`, or '' for none. */
		value?: string;
		/** The first and last days that can be picked. */
		min?: string | null;
		max?: string | null;
		placeholder?: string;
		/** The trigger's classes. */
		class?: string;
		onValueChange?: (value: string) => void;
		'aria-invalid'?: boolean;
		'aria-describedby'?: string;
	} = $props();

	let open = $state(false);
	const day = (text: string | null | undefined): DateValue | undefined => {
		if (!text) return undefined;
		try {
			return parseDate(text);
		} catch {
			return undefined;
		}
	};
	const picked = $derived(day(value));
</script>

<!-- shadcn's date picker: a button that opens a calendar, posting the day through a hidden field. -->
<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				{id}
				variant="outline"
				class={cn('w-full justify-start gap-2 font-normal', !picked && 'text-muted-foreground', className)}
				{...aria}
			>
				<CalendarBlankIcon aria-hidden="true" />
				{picked ? formatDay(value) : placeholder}
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-auto overflow-hidden p-0" align="start">
		<Calendar
			type="single"
			value={picked}
			onValueChange={(next) => {
				value = next?.toString() ?? '';
				onValueChange?.(value);
				open = false;
			}}
			minValue={day(min)}
			maxValue={day(max)}
			captionLayout="dropdown"
		/>
	</Popover.Content>
</Popover.Root>
{#if name}<input type="hidden" {name} {value} />{/if}
