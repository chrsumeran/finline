<script lang="ts">
	import type { Snippet } from 'svelte';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import type WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import { cn } from '#lib/utils.js';

	/**
	 * A page that can't show what was asked for: not found, failed to load. The betta's tile wears
	 * a badge that says which, then come the error code, what happened and what to do next.
	 */
	let {
		badge: Badge,
		tone = 'default',
		code,
		title,
		description,
		children,
		class: className
	}: {
		badge: typeof WarningCircleIcon;
		/** `bad` draws the badge in the destructive color, for something that failed. */
		tone?: 'default' | 'bad';
		/** "Error 404". */
		code?: string;
		title: string;
		description: string;
		/** What to do next: the actions, a status line, details. */
		children?: Snippet;
		class?: string;
	} = $props();
</script>

<!-- Upper third of the screen: about 164px below the header on a desktop, less on shorter screens. -->
<div class={cn('mx-auto flex w-full max-w-140 flex-col items-center pt-[clamp(1.5rem,15svh,10.25rem)] text-center', className)}>
	<div class="relative mb-7 size-18" aria-hidden="true">
		<span class="tile absolute inset-0 grid place-items-center overflow-hidden rounded-[18px] text-white">
			<FishIcon weight="fill" class="size-9" />
			<i class="absolute top-[13px] right-3.5 size-[5px] rounded-full bg-white opacity-45"></i>
			<i class="absolute top-2 right-2.5 size-[3px] rounded-full bg-white opacity-35"></i>
		</span>
		<span
			class={[
				'absolute -right-[9px] -bottom-[9px] grid size-[30px] place-items-center rounded-full bg-card shadow-[0_0_0_3px_var(--page),0_1px_2px_rgb(9_9_11/0.12)]',
				tone === 'bad' ? 'text-destructive' : 'text-ink-soft'
			]}
		>
			<Badge weight="bold" class="size-4" />
		</span>
	</div>
	{#if code}<p class="mb-2 font-mono text-xs text-muted-foreground">{code}</p>{/if}
	<h1 class="text-2xl/8 font-semibold tracking-[-0.02em] text-balance">{title}</h1>
	<p class="mt-2 max-w-110 text-[15px]/6 text-pretty text-ink-soft">{description}</p>
	{@render children?.()}
</div>

<style>
	/* The app's mark: a teal-to-deep-water tile, lit from the top left, the same in both themes. */
	.tile {
		background:
			radial-gradient(85% 85% at 28% 12%, rgb(255 255 255 / 0.3), rgb(255 255 255 / 0) 70%),
			linear-gradient(135deg, #23a9ab, #0b4a6f);
		box-shadow:
			0 1px 2px rgb(9 9 11 / 0.14),
			inset 0 0 0 1px rgb(255 255 255 / 0.1);
	}
</style>
