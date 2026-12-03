<script lang="ts">
	import ArrowClockwiseIcon from 'phosphor-svelte/lib/ArrowClockwiseIcon';
	import ArrowCounterClockwiseIcon from 'phosphor-svelte/lib/ArrowCounterClockwiseIcon';
	import ArrowsOutSimpleIcon from 'phosphor-svelte/lib/ArrowsOutSimpleIcon';
	import CopyIcon from 'phosphor-svelte/lib/CopyIcon';
	import DotsThreeIcon from 'phosphor-svelte/lib/DotsThreeIcon';
	import InfoIcon from 'phosphor-svelte/lib/InfoIcon';
	import LockSimpleIcon from 'phosphor-svelte/lib/LockSimpleIcon';
	import LockSimpleOpenIcon from 'phosphor-svelte/lib/LockSimpleOpenIcon';
	import ShuffleIcon from 'phosphor-svelte/lib/ShuffleIcon';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import type { Snippet } from 'svelte';
	import PieceFacts from './PieceFacts.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Kbd from '#lib/components/ui/kbd/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import { Toggle } from '#lib/components/ui/toggle/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { spec } from '#lib/tanks/catalog.js';
	import { SIZE_RANGE, type PlacedItem } from '#lib/tanks/layout.js';
	import { cn } from '#lib/utils.js';

	let {
		item,
		restingOn,
		maxSize,
		mod,
		onturn,
		onsize,
		onreshape,
		onduplicate,
		ondelete,
		onlock,
		class: className,
		style
	}: {
		item: PlacedItem;
		/** The wood or stone it's tied to, if any. */
		restingOn?: string;
		/** The largest it can be, as a share of its catalog size. */
		maxSize: number;
		/** The shortcut key: ⌘ on Apple devices, Ctrl elsewhere. */
		mod: string;
		onturn: (by: number) => void;
		onsize: (size: number) => void;
		onreshape: () => void;
		onduplicate: () => void;
		ondelete: () => void;
		/** Locks it in place, or unlocks it. */
		onlock: () => void;
		class?: string;
		style?: string;
	} = $props();

	const piece = $derived(spec(item.kind));
	const glass = $derived(piece.surface === 'glass');
	const locked = $derived(!!item.locked);
	const percent = $derived(Math.round(item.size * 100));
	const STEP = Math.PI / 12;

	let about = $state(false);
	/** On a phone the facts open from the More menu, so they show over its button. */
	let aboutFromMenu = $state(false);
	let more = $state<HTMLElement | null>(null);
</script>

{#snippet tip(label: string, keys: string[], trigger: Snippet<[Record<string, unknown>]>)}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}{@render trigger(props)}{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content class="flex items-center gap-2">
			{label}
			{#if keys.length > 0}
				<Kbd.Group>{#each keys as key (key)}<Kbd.Root>{key}</Kbd.Root>{/each}</Kbd.Group>
			{/if}
		</Tooltip.Content>
	</Tooltip.Root>
{/snippet}

<!-- What can be done to the picked piece, floating above it in the view. -->
<div
	role="group"
	aria-label="{piece.name}, picked{locked ? ', locked' : ''}"
	class={cn(
		'flex items-center gap-0.5 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md dark:shadow-none',
		className
	)}
	{style}
>
	<span class="max-w-40 truncate px-2 text-[13px] font-medium max-sm:sr-only">{piece.name}</span>
	<Separator orientation="vertical" class="mx-0.5 data-vertical:h-5 data-vertical:self-auto max-sm:hidden" />

	{#snippet turnLeft(props: Record<string, unknown>)}
		<Button {...props} variant="ghost" size="icon-sm" disabled={glass || locked} aria-label="Turn left" onclick={() => onturn(STEP)}>
			<ArrowCounterClockwiseIcon aria-hidden="true" />
		</Button>
	{/snippet}
	{@render tip('Turn left', ['⇧', 'R'], turnLeft)}

	{#snippet turnRight(props: Record<string, unknown>)}
		<Button {...props} variant="ghost" size="icon-sm" disabled={glass || locked} aria-label="Turn right" onclick={() => onturn(-STEP)}>
			<ArrowClockwiseIcon aria-hidden="true" />
		</Button>
	{/snippet}
	{@render tip('Turn right', ['R'], turnRight)}

	<Popover.Root>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					variant="ghost"
					size="sm"
					class="gap-1 px-2 font-normal tabular-nums"
					disabled={locked}
					aria-label="Size, {percent}%"
				>
					<ArrowsOutSimpleIcon aria-hidden="true" />
					{percent}%
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-64" side="top">
			<div class="flex items-center justify-between gap-2">
				<p id="piece-size" class="font-medium">Size</p>
				<span class="text-muted-foreground tabular-nums">{percent}%</span>
			</div>
			<Slider
				type="single"
				aria-labelledby="piece-size"
				value={percent}
				min={SIZE_RANGE.min * 100}
				max={Math.round(maxSize * 100)}
				step={5}
				onValueChange={(value: number) => onsize(value / 100)}
			/>
			<p class="text-[13px]/[18px] text-muted-foreground">
				{#if item.kind === 'heater'}
					As big as fits under the water, at most. Use [ and ] to step it.
				{:else}
					100% is its usual size for this tank. Use [ and ] to step it.
				{/if}
			</p>
		</Popover.Content>
	</Popover.Root>

	<!-- On a phone these three fold into the More menu, so the bar fits the screen. -->
	{#snippet reshape(props: Record<string, unknown>)}
		<Button {...props} variant="ghost" size="icon-sm" class="max-sm:hidden" disabled={locked} aria-label="Another shape" onclick={onreshape}>
			<ShuffleIcon aria-hidden="true" />
		</Button>
	{/snippet}
	{@render tip('Another shape', ['S'], reshape)}

	{#snippet duplicate(props: Record<string, unknown>)}
		<Button {...props} variant="ghost" size="icon-sm" class="max-sm:hidden" aria-label="Duplicate" onclick={onduplicate}>
			<CopyIcon aria-hidden="true" />
		</Button>
	{/snippet}
	{@render tip('Duplicate', [mod, 'D'], duplicate)}

	<Popover.Root bind:open={about} onOpenChange={(open) => !open && (aboutFromMenu = false)}>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon-sm" class="max-sm:hidden" aria-label="About {piece.name}">
					<InfoIcon aria-hidden="true" />
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content
			class="w-80 max-w-[calc(100vw-1rem)]"
			side="top"
			collisionPadding={8}
			customAnchor={aboutFromMenu ? more : null}
		>
			<PieceFacts kind={item.kind} {restingOn} />
		</Popover.Content>
	</Popover.Root>

	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} bind:ref={more} variant="ghost" size="icon-sm" class="sm:hidden" aria-label="More">
					<DotsThreeIcon aria-hidden="true" weight="bold" />
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content class="w-auto min-w-44" side="top" align="end">
			<DropdownMenu.Item disabled={locked} onSelect={onreshape}>
				<ShuffleIcon aria-hidden="true" />
				Another shape
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={onduplicate}>
				<CopyIcon aria-hidden="true" />
				Duplicate
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={() => {
					aboutFromMenu = true;
					about = true;
				}}
			>
				<InfoIcon aria-hidden="true" />
				About {piece.name}
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>

	<Separator orientation="vertical" class="mx-0.5 data-vertical:h-5 data-vertical:self-auto" />

	{#snippet lock(props: Record<string, unknown>)}
		<!-- Pressed while it's locked; the name stays the same either way, as a toggle's does. -->
		<Toggle {...props} pressed={locked} onPressedChange={onlock} aria-label="Lock" class="size-8 min-w-8 px-0 pointer-coarse:size-10">
			{#if locked}
				<LockSimpleIcon aria-hidden="true" />
			{:else}
				<LockSimpleOpenIcon aria-hidden="true" />
			{/if}
		</Toggle>
	{/snippet}
	{@render tip(locked ? 'Unlock' : 'Lock in place', ['L'], lock)}

	{#snippet remove(props: Record<string, unknown>)}
		<Button
			{...props}
			variant="ghost"
			size="icon-sm"
			class="text-destructive hover:bg-destructive-soft hover:text-destructive"
			disabled={locked}
			aria-label="Delete"
			onclick={ondelete}
		>
			<TrashIcon aria-hidden="true" />
		</Button>
	{/snippet}
	{@render tip('Delete', ['⌫'], remove)}
</div>
