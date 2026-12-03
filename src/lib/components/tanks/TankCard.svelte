<script lang="ts">
	import FishSimpleIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import PlantIcon from 'phosphor-svelte/lib/PlantIcon';
	import { dayKey, inSentence, relativeDay } from '#lib/format.js';
	import { fadeIn } from '#lib/photoFade.js';
	import { cn } from '#lib/utils.js';

	let {
		tank,
		today,
		timeZone,
		class: className
	}: {
		tank: {
			id: string;
			name: string;
			size?: string;
			dimensions?: string;
			pieces: number;
			fish: { id: string; name: string } | null;
			updatedAt: string;
			previewUrl?: string;
		};
		/** Today's calendar day where the breeder is. */
		today: string;
		timeZone: string;
		class?: string;
	} = $props();

	const edited = $derived(inSentence(relativeDay(dayKey(tank.updatedAt, timeZone), today)));
</script>

<!-- The tank's picture from the editor on the same studio backdrop, then its name, size and resident. -->
<a
	href="/tanks/{tank.id}"
	class={cn(
		'group flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-xs transition-colors duration-100 hover:border-line-strong dark:shadow-none',
		className
	)}
>
	<span
		class="relative flex aspect-[3/2] w-full items-center justify-center overflow-hidden bg-muted text-muted-foreground/60 after:pointer-events-none after:absolute after:inset-0 after:shadow-[inset_0_-1px_0_var(--border)]"
		style:background="radial-gradient(ellipse 90% 80% at 50% 38%, var(--card), color-mix(in oklab, var(--muted), black 6%))"
	>
		{#if tank.previewUrl}
			<img
				src={tank.previewUrl}
				alt=""
				loading="lazy"
				decoding="async"
				class="photo-fade block size-full object-cover motion-safe:group-hover:scale-103"
				{@attach fadeIn}
			/>
		{:else}
			<PlantIcon class="size-8" aria-hidden="true" />
		{/if}
	</span>
	<span class="flex flex-1 flex-col gap-1 px-3.5 pt-3 pb-3.5">
		<span class="truncate font-semibold">{tank.name}</span>
		{#if tank.size}
			<span class="truncate text-[13px]/[18px] text-muted-foreground tabular-nums">
				{tank.size}{#if tank.dimensions}&ensp;·&ensp;{tank.dimensions}{/if}
			</span>
		{/if}
		<span class="mt-auto flex min-w-0 items-center gap-1.5 pt-2 text-xs text-muted-foreground">
			{#if tank.fish}
				<FishSimpleIcon class="size-3.5 shrink-0" aria-hidden="true" />
				<span class="truncate">{tank.fish.name}</span>
				<span aria-hidden="true">·</span>
			{/if}
			<span class="shrink-0 tabular-nums">{tank.pieces} {tank.pieces === 1 ? 'piece' : 'pieces'}</span>
			<span class="ms-auto shrink-0">Edited {edited}</span>
		</span>
	</span>
</a>
