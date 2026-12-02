<script lang="ts">
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import CheckCircleIcon from 'phosphor-svelte/lib/CheckCircleIcon';
	import SignOutIcon from 'phosphor-svelte/lib/SignOutIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { applyTheme, isTheme, type Theme } from '#lib/theme.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const email = $derived(data.user?.email ?? '');
	const initial = $derived(email.trim().charAt(0).toUpperCase() || '?');

	// A new theme shows at once; the server then keeps it in a cookie for later visits.
	let pendingTheme = $state<Theme>();
	let lastChoice = 0;
	const theme = $derived(pendingTheme ?? data.theme);

	const chooseTheme: SubmitFunction = ({ formData }) => {
		const choice = ++lastChoice;
		const next = formData.get('theme');
		if (isTheme(next)) {
			pendingTheme = next;
			applyTheme(next);
		}
		// Reload the data rather than `update()`: on success that treats the form like a page change
		// and moves focus to the top, away from the option a keyboard user just chose.
		return async ({ result }) => {
			if (result.type === 'success') await refreshAll();
			else await applyAction(result);
			if (choice !== lastChoice) return; // A later tap is still on its way.
			pendingTheme = undefined;
			applyTheme(data.theme);
		};
	};

	// Each preview paints its theme in that theme's own colors, whichever theme is showing.
	const palettes = {
		light: {
			window: 'border-[#e4e4e7] bg-[#ffffff]',
			sidebar: 'border-[#e4e4e7] bg-[#fafafa]',
			accent: 'bg-[#00786f]',
			line: 'bg-[#e4e4e7]',
			text: 'bg-[#3f3f46]'
		},
		dark: {
			window: 'border-[#27272a] bg-[#09090b]',
			sidebar: 'border-[#27272a] bg-[#18181b]',
			accent: 'bg-[#00bba7]',
			line: 'bg-[#27272a]',
			text: 'bg-[#d4d4d8]'
		}
	};
	type Palette = (typeof palettes)['light'];

	const themes: { value: Theme; label: string }[] = [
		{ value: 'system', label: 'System' },
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' }
	];

	// The theme options are submit buttons, so they work before JavaScript loads. bits-ui's toggle
	// group takes Enter and Space for itself and cancels them, which would stop the button from
	// submitting; leave those keys to the browser (it clicks the button) and keep bits-ui's arrows.
	function submitOnEnterOrSpace(onkeydown: unknown) {
		return (event: KeyboardEvent) => {
			if (event.key === 'Enter' || event.key === ' ') return;
			(onkeydown as (event: KeyboardEvent) => void)(event);
		};
	}
</script>

<PageHeader title="Settings" />

<div class="flex max-w-2xl flex-col gap-6">
	<Card.Root>
		<Card.Header>
			<Card.Title><h2>Account</h2></Card.Title>
			<Card.Description>You sign in with a link or a code sent to your email.</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="flex items-center gap-3">
				<Avatar.Root size="lg" aria-hidden="true">
					<Avatar.Fallback class="font-medium text-foreground">{initial}</Avatar.Fallback>
				</Avatar.Root>
				<p class="min-w-0 font-medium wrap-anywhere">{email}</p>
			</div>
		</Card.Content>
		<Card.Footer class="flex-col items-stretch gap-3 border-t sm:flex-row sm:items-center sm:justify-between">
			<p class="text-muted-foreground">Your fish stay saved. Sign back in with your email any time.</p>
			<form method="POST" action="?/signout" class="shrink-0">
				<Button type="submit" variant="outline" class="w-full sm:w-auto">
					<SignOutIcon aria-hidden="true" />
					Sign out
				</Button>
			</form>
		</Card.Footer>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title><h2 id="appearance-heading">Appearance</h2></Card.Title>
			<Card.Description>Pick a theme for this device, or follow its light or dark setting.</Card.Description>
		</Card.Header>
		<Card.Content>
			<form method="POST" action="?/theme" use:enhance={chooseTheme}>
				<!-- The selection follows the saved theme only; a click changes it by submitting the form. -->
				<ToggleGroup.Root
					type="single"
					bind:value={() => theme, () => {}}
					spacing={3}
					aria-labelledby="appearance-heading"
					class="grid w-full grid-cols-3"
				>
					{#each themes as option (option.value)}
						{@const selected = theme === option.value}
						<ToggleGroup.Item
							value={option.value}
							class="h-auto flex-col items-stretch gap-2 rounded-lg border bg-transparent p-2 text-center hover:bg-muted/50 data-[state=on]:border-primary data-[state=on]:bg-transparent data-[state=on]:ring-1 data-[state=on]:ring-primary"
						>
							{#snippet child({ props })}
								<button
									{...props}
									type="submit"
									name="theme"
									value={option.value}
									onkeydown={submitOnEnterOrSpace(props.onkeydown)}
								>
									<span aria-hidden="true" class="relative block h-16 overflow-hidden rounded-md">
										{#if option.value === 'dark'}
											{@render preview(palettes.dark)}
										{:else}
											{@render preview(palettes.light)}
										{/if}
										{#if option.value === 'system'}
											<span class="absolute inset-0 [clip-path:polygon(60%_0,100%_0,100%_100%,40%_100%)]">
												{@render preview(palettes.dark)}
											</span>
										{/if}
										<!-- On the preview rather than beside the label, so narrow phones have room for both. -->
										{#if selected}
											<CheckCircleIcon
												weight="fill"
												class="absolute top-1 right-1 size-4 rounded-full bg-background text-primary"
											/>
										{/if}
									</span>
									<span>{option.label}</span>
								</button>
							{/snippet}
						</ToggleGroup.Item>
					{/each}
				</ToggleGroup.Root>
			</form>
		</Card.Content>
	</Card.Root>
</div>

<!-- A tiny window: a sidebar with the active item, a title and a card. -->
{#snippet preview(colors: Palette)}
	<span class={['absolute inset-0 flex rounded-md border', colors.window]}>
		<span class={['flex w-1/4 flex-col gap-1 border-r p-1.5', colors.sidebar]}>
			<span class={['h-1.5 rounded-full', colors.accent]}></span>
			<span class={['h-1.5 rounded-full', colors.line]}></span>
			<span class={['h-1.5 rounded-full', colors.line]}></span>
		</span>
		<span class="flex flex-1 flex-col gap-1.5 p-2">
			<span class={['h-1.5 w-1/2 rounded-full', colors.text]}></span>
			<span class={['flex-1 rounded-sm border', colors.window]}></span>
		</span>
	</span>
{/snippet}
