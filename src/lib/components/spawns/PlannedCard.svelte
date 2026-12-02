<script lang="ts">
	import { tick } from 'svelte';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import PairAvatars from '#lib/components/PairAvatars.svelte';
	import SectionCard from '#lib/components/SectionCard.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PairPhotos } from '#lib/spawns.js';

	type Planned = {
		id: string;
		name: string;
		photos: PairPhotos;
		/** "Added Tue, Dec 1 · waiting on Onyx". */
		line: string;
		notes?: string;
	};

	let { spawns }: { spawns: Planned[] } = $props();

	let pending = $state<string>();
	let problem = $state<string>();
	let announcement = $state('');

	// Starting conditioning moves the pair up into the timeline, and the keyboard follows it there.
	function start(id: string): SubmitFunction {
		return ({ cancel }) => {
			const spawn = spawns.find((candidate) => candidate.id === id);
			if (!spawn || pending) return cancel();
			pending = id;
			problem = undefined;
			return async ({ result }) => {
				try {
					if (result.type === 'success') {
						await refreshAll();
						announcement = `${spawn.name} moved to Conditioning.`;
						await tick();
						document.querySelector<HTMLElement>(`[data-spawn="${id}"] a`)?.focus();
						return;
					}
					if (result.type === 'redirect') return await applyAction(result);
					const message = result.type === 'failure' ? result.data?.stageError : undefined;
					problem = `${spawn.name}: ${typeof message === 'string' ? message : 'That didn’t save. Check your connection and try again.'}`;
					await refreshAll();
				} finally {
					pending = undefined;
				}
			};
		};
	}
</script>

<SectionCard title="Planned">
	{#snippet meta()}{spawns.length}{/snippet}

	{#if problem}
		<Alert.Root variant="destructive" class="mx-5 mb-3 w-auto">
			<WarningCircleIcon aria-hidden="true" />
			<Alert.Title>{problem}</Alert.Title>
		</Alert.Root>
	{/if}

	{#if spawns.length === 0}
		<p class="px-5 pb-5 text-sm text-muted-foreground">
			No pairs planned. Plan a pairing to see what their fry could look like.
		</p>
	{:else}
		<ul class="flex flex-col px-5 pb-5">
			{#each spawns as spawn (spawn.id)}
				<li class="flex flex-col gap-3.5 border-t py-4 first:border-t-0 first:pt-0 last:pb-0">
					<!-- On a narrow phone the button moves under the pair rather than squeeze its name. -->
					<div class="flex flex-wrap items-center gap-x-3.5 gap-y-3">
						<a
							href="/spawns/{spawn.id}"
							class="group/name flex min-w-0 flex-1 basis-50 items-center gap-3.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
						>
							<PairAvatars photos={spawn.photos} size="lg" />
							<span class="flex min-w-0 flex-col gap-0.5">
								<span
									class="truncate font-medium decoration-line-strong underline-offset-3 group-hover/name:underline"
									>{spawn.name}</span
								>
								<span class="text-[13px]/[18px] text-muted-foreground">{spawn.line}</span>
							</span>
						</a>
						<form
							method="POST"
							action="/spawns/{spawn.id}?/advance"
							use:enhance={start(spawn.id)}
							class="ms-auto shrink-0"
						>
							<input type="hidden" name="from" value="planned" />
							<Button type="submit" size="sm" variant="outline" disabled={pending !== undefined}>
								{#if pending === spawn.id}<FishLoader size={16} mono /> Starting…{:else}Start conditioning{/if}<span
									class="sr-only">: {spawn.name}</span
								>
							</Button>
						</form>
					</div>
					{#if spawn.notes}
						<p class="line-clamp-3 rounded-lg bg-muted px-3 py-2.5 text-[13px]/5 whitespace-pre-line text-ink-soft">
							{spawn.notes}
						</p>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}

	<p class="sr-only" role="status">{announcement}</p>
</SectionCard>
