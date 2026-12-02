<script lang="ts" module>
	export type Scene = 'fish' | 'spawns' | 'logs';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Buddy from './Buddy.svelte';
	import * as Empty from './ui/empty/index.js';

	let { scene, title, body, action }: { scene: Scene; title: string; body: string; action?: Snippet } = $props();

	// Where the fish swims in each 300×220 scene, as percentages so the scene can shrink.
	const buddy: Record<Scene, { left: string; top: string; width: string }> = {
		fish: { left: '17.33%', top: '37.27%', width: '42.67%' },
		spawns: { left: '26%', top: '47.27%', width: '48%' },
		logs: { left: '58.67%', top: '61.82%', width: '38.67%' }
	};
</script>

<!-- A whole page with nothing in it yet: an illustrated scene, a title and a line of help. -->
<Empty.Root class="px-0 pt-2 pb-6 lg:pb-10">
	<Empty.Header>
		<Empty.Media class="relative aspect-[300/220] w-full max-w-[300px]" aria-hidden="true">
			<svg viewBox="0 0 300 220" class="absolute inset-0 size-full">
				{#if scene === 'fish'}
					<rect x="30" y="30" width="240" height="176" rx="28" class="fill-primary-soft" />
					<path
						d="M30 70h240"
						class="stroke-primary"
						stroke-width="2"
						stroke-dasharray="2 8"
						stroke-linecap="round"
						opacity=".5"
					/>
					<path
						d="M30 178c40-10 80-10 120-2s80 8 120-2v4a28 28 0 0 1-28 28H58a28 28 0 0 1-28-28z"
						class="fill-sand"
					/>
					<g class="fill-primary" opacity=".35">
						<path d="M62 186c-4-34 2-64 18-86-2 30-4 58-2 86z" />
						<path d="M78 186c4-24 12-44 26-58-6 20-10 40-10 58z" />
						<path d="M236 186c-2-30 4-56 16-74 0 26-2 50 0 74z" />
					</g>
					<circle
						cx="210"
						cy="118"
						r="26"
						fill="none"
						class="stroke-primary"
						stroke-width="2.5"
						stroke-dasharray="6 6"
					/>
					<path d="M210 106v24M198 118h24" class="stroke-primary" stroke-width="3" stroke-linecap="round" />
					<g fill="none" class="stroke-primary" stroke-width="2" opacity=".55">
						<circle cx="128" cy="62" r="5" />
						<circle cx="138" cy="44" r="3.5" />
						<circle cx="132" cy="28" r="2.5" />
					</g>
				{:else if scene === 'spawns'}
					<circle cx="150" cy="118" r="96" class="fill-primary-soft" />
					<path
						d="M54 64c16 6 32 6 48 0s32-6 48 0 32 6 48 0 32-6 48 0"
						fill="none"
						class="stroke-primary"
						stroke-width="2.5"
						stroke-linecap="round"
						opacity=".6"
					/>
					<g fill="none" class="stroke-primary" stroke-width="2.2">
						<circle cx="122" cy="76" r="9" />
						<circle cx="140" cy="74" r="11" />
						<circle cx="160" cy="75" r="10" />
						<circle cx="178" cy="77" r="8" />
						<circle cx="131" cy="92" r="7" />
						<circle cx="150" cy="93" r="8" />
						<circle cx="168" cy="92" r="6.5" />
					</g>
					<path
						d="M226 150c-6-7-16-3-16 4 0 8 16 16 16 16s16-8 16-16c0-7-10-11-16-4z"
						class="fill-coral"
						opacity=".85"
					/>
					<g fill="none" class="stroke-primary" stroke-width="2" opacity=".55">
						<circle cx="98" cy="130" r="4" />
						<circle cx="92" cy="114" r="3" />
					</g>
				{:else}
					<!-- A care checklist on a clipboard, and food pellets drifting down. -->
					<rect x="58" y="36" width="184" height="166" rx="28" class="fill-primary-soft" />
					<rect x="116" y="24" width="68" height="24" rx="12" class="fill-card stroke-primary" stroke-width="2.5" />
					<circle cx="92" cy="84" r="10" class="fill-primary" />
					<path
						d="m87.5 84.5 3 3 6-6.5"
						fill="none"
						class="stroke-primary-soft"
						stroke-width="2.6"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
					<g fill="none" class="stroke-primary" stroke-linecap="round">
						<path d="M114 84h86" stroke-width="3" opacity=".45" />
						<circle cx="92" cy="116" r="9" stroke-width="2.2" stroke-dasharray="4 4" opacity=".7" />
						<path d="M114 116h58" stroke-width="3" opacity=".45" />
						<circle cx="92" cy="148" r="9" stroke-width="2.2" stroke-dasharray="4 4" opacity=".7" />
						<path d="M114 148h40" stroke-width="3" opacity=".45" />
					</g>
					<g class="fill-coral" opacity=".85">
						<circle cx="170" cy="176" r="3.5" />
						<circle cx="160" cy="186" r="3" />
						<circle cx="174" cy="190" r="2.5" />
					</g>
					<g fill="none" class="stroke-primary" stroke-width="2" opacity=".55">
						<circle cx="252" cy="112" r="5" />
						<circle cx="262" cy="96" r="3.5" />
						<circle cx="256" cy="82" r="2.5" />
					</g>
				{/if}
			</svg>
			<div
				class="absolute motion-safe:animate-drift"
				style:left={buddy[scene].left}
				style:top={buddy[scene].top}
				style:width={buddy[scene].width}
			>
				<Buddy />
			</div>
		</Empty.Media>
		<Empty.Title class="px-2.5"><h2>{title}</h2></Empty.Title>
		<Empty.Description class="px-2.5">{body}</Empty.Description>
	</Empty.Header>
	{#if action}
		<Empty.Content>{@render action()}</Empty.Content>
	{/if}
</Empty.Root>
