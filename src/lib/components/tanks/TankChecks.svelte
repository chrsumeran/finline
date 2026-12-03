<script lang="ts">
	import { onDestroy } from 'svelte';
	import CheckCircleIcon from 'phosphor-svelte/lib/CheckCircleIcon';
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';
	import CopyIcon from 'phosphor-svelte/lib/CopyIcon';
	import LightbulbIcon from 'phosphor-svelte/lib/LightbulbIcon';
	import WarningIcon from 'phosphor-svelte/lib/WarningIcon';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { bettaChecks, partsList, type CheckStatus, type Resident } from '#lib/tanks/checks.js';
	import { formatInches, sizeLabel, type TankLayout } from '#lib/tanks/layout.js';

	let {
		layout,
		name,
		resident
	}: {
		layout: TankLayout;
		/** The tank's name, for the copied list. */
		name: string;
		resident?: Resident;
	} = $props();

	const checks = $derived(bettaChecks(layout, resident));
	const parts = $derived(partsList(layout));
	const toFix = $derived(checks.filter((check) => check.status === 'warn').length);
	const tips = $derived(checks.filter((check) => check.status === 'tip').length);

	const ICONS: Record<CheckStatus, { icon: typeof CheckCircleIcon; class: string; label: string }> = {
		good: { icon: CheckCircleIcon, class: 'text-primary', label: 'Good' },
		tip: { icon: LightbulbIcon, class: 'text-muted-foreground', label: 'Tip' },
		warn: { icon: WarningIcon, class: 'text-warning', label: 'To fix' }
	};

	// Copying says how it went: some browsers refuse the clipboard, as on a page without focus.
	let copied = $state<'yes' | 'no'>();
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(copiedTimer));

	async function copyList() {
		const lines = [`${name}, ${sizeLabel(layout).toLowerCase()} (${formatInches(layout.size)})`, ''];
		for (const group of parts.groups) {
			lines.push(group.label);
			for (const line of group.lines) lines.push(`- ${line.name}${line.count > 1 ? ` × ${line.count}` : ''}`);
			lines.push('');
		}
		lines.push(`Substrate: ${parts.substrate.label}, ${parts.substrate.amount}`);
		lines.push(`Water: about ${parts.water}`);
		try {
			await navigator.clipboard.writeText(lines.join('\n'));
			copied = 'yes';
		} catch {
			copied = 'no';
		}
		clearTimeout(copiedTimer);
		copiedTimer = setTimeout(() => (copied = undefined), copied === 'yes' ? 2000 : 4000);
	}
</script>

<div class="flex flex-col gap-6">
	<section class="flex flex-col gap-3" aria-labelledby="checks-title">
		<div class="flex flex-col gap-0.5">
			<h3 id="checks-title" class="font-medium">For {resident ? resident.name : 'a betta'}</h3>
			<p class="text-[13px]/[18px] text-muted-foreground">
				{#if toFix === 0}
					Nothing to fix{tips > 0 ? `, ${tips} ${tips === 1 ? 'tip' : 'tips'}` : ''}.
				{:else}
					{toFix} to fix{tips > 0 ? `, ${tips} ${tips === 1 ? 'tip' : 'tips'}` : ''}.
				{/if}
			</p>
		</div>
		<Item.Group class="gap-1">
			{#each checks as check (check.id)}
				{@const look = ICONS[check.status]}
				<Item.Root size="sm" variant={check.status === 'warn' ? 'outline' : 'default'} class="items-start px-2.5">
					<Item.Media variant="icon" class="mt-0.5">
						<look.icon class="size-[18px] {look.class}" weight={check.status === 'good' ? 'fill' : 'regular'} aria-label={look.label} />
					</Item.Media>
					<Item.Content class="gap-0.5">
						<Item.Title>{check.title}</Item.Title>
						<Item.Description class="line-clamp-none text-[13px]/[18px]">{check.detail}</Item.Description>
					</Item.Content>
				</Item.Root>
			{/each}
		</Item.Group>
	</section>

	<Separator />

	<section class="flex flex-col gap-3" aria-labelledby="parts-title">
		<div class="flex items-center justify-between gap-2">
			<h3 id="parts-title" class="font-medium">Shopping list</h3>
			<Button variant="outline" size="sm" onclick={copyList}>
				{#if copied === 'yes'}
					<CheckIcon aria-hidden="true" /> Copied
				{:else if copied === 'no'}
					<WarningIcon aria-hidden="true" /> Couldn't copy
				{:else}
					<CopyIcon aria-hidden="true" /> Copy
				{/if}
			</Button>
		</div>
		<p class="sr-only" role="status">
			{copied === 'yes' ? 'Shopping list copied' : copied === 'no' ? "Couldn't copy the shopping list. Select it to copy it instead." : ''}
		</p>
		<dl class="flex flex-col gap-4 text-sm">
			{#each parts.groups as group (group.category)}
				<div class="flex flex-col gap-1.5">
					<dt class="text-xs font-medium text-muted-foreground">{group.label}</dt>
					{#each group.lines as line (line.kind)}
						<dd class="flex items-baseline justify-between gap-3">
							<span class="min-w-0">{line.name}</span>
							<span class="shrink-0 text-muted-foreground tabular-nums">× {line.count}</span>
						</dd>
					{/each}
				</div>
			{/each}
			<div class="flex flex-col gap-1.5">
				<dt class="text-xs font-medium text-muted-foreground">Substrate</dt>
				<dd class="flex items-baseline justify-between gap-3">
					<span>{parts.substrate.label}</span>
					<span class="shrink-0 text-muted-foreground tabular-nums">{parts.substrate.amount}</span>
				</dd>
			</div>
			<div class="flex flex-col gap-1.5">
				<dt class="text-xs font-medium text-muted-foreground">Water</dt>
				<dd class="flex items-baseline justify-between gap-3">
					<span>To the water line</span>
					<span class="shrink-0 text-muted-foreground tabular-nums">{parts.water}</span>
				</dd>
			</div>
		</dl>
	</section>
</div>
