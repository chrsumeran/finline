<script lang="ts">
	import { applyAction, enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { applyTheme, isTheme, type Theme } from '#lib/theme.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const email = $derived(data.user?.email ?? '');
	const initial = $derived(email.trim().charAt(0).toUpperCase() || '·');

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

	// The desktop previews paint each theme in its own colors, whichever theme is showing.
	const themes = [
		{
			value: 'system',
			phone: 'Match phone',
			desktop: 'Match device',
			preview: 'bg-[linear-gradient(135deg,#f4f1e9_0_50%,#0a1a20_50%_100%)]',
			shapes: [
				'top-3 left-2.5 h-3 w-[44%] bg-[#1b7278]',
				'top-8 left-2.5 h-9 w-[40%] bg-[#fffdf8]',
				'top-3 right-2.5 h-3 w-[22%] bg-[#5dc6bf]',
				'right-2.5 bottom-3 h-9 w-[34%] bg-[#17323b]'
			]
		},
		{
			value: 'light',
			phone: 'Day',
			desktop: 'Day',
			preview: 'bg-[#f4f1e9]',
			shapes: ['top-3 left-2.5 h-3 w-1/2 bg-[#1b7278]', 'inset-x-2.5 top-8 h-10 bg-[#fffdf8]']
		},
		{
			value: 'dark',
			phone: 'Night tank',
			desktop: 'Night tank',
			preview: 'bg-[#0a1a20]',
			shapes: ['top-3 left-2.5 h-3 w-1/2 bg-[#5dc6bf]', 'inset-x-2.5 top-8 h-10 bg-[#17323b]']
		}
	] satisfies { value: Theme; phone: string; desktop: string; preview: string; shapes: string[] }[];

	// The theme options are submit buttons, so they work before JavaScript loads. bits-ui's toggle
	// group takes Enter and Space for itself and cancels them, which would stop the button from
	// submitting; leave those keys to the browser (it clicks the button) and keep bits-ui's arrows.
	function submitOnEnterOrSpace(onkeydown: unknown) {
		return (event: KeyboardEvent) => {
			if (event.key === 'Enter' || event.key === ' ') return;
			(onkeydown as (event: KeyboardEvent) => void)(event);
		};
	}

	// Phones stack the groups; desktop gives each section a label column and a ruled top edge.
	const section = 'lg:flex lg:max-w-[57.5rem] lg:flex-wrap lg:gap-x-8 lg:gap-y-4 lg:border-t lg:border-border lg:py-7';
	const label = 'lg:flex lg:flex-[1_1_13.75rem] lg:flex-col lg:gap-1';
	const content = 'min-w-0 lg:flex-[2_1_27.5rem]';
</script>

<PageHeader title="Settings" />

<div class="flex flex-col gap-4 lg:gap-0">
	<section aria-labelledby="account-heading" class={section}>
		<div class={label}>
			<h2 id="account-heading" class="sr-only lg:not-sr-only lg:text-h2">Account</h2>
			<p class="hidden text-sm font-semibold text-muted-foreground lg:block">You sign in with a link sent to your email.</p>
		</div>
		<div class={content}>
			<Item.Root variant="card" class="min-h-16 px-3.5 lg:min-h-[68px] lg:gap-3.5 lg:px-[18px]">
				<Avatar.Root aria-hidden="true" class="lg:size-[46px]">
					<Avatar.Fallback class="lg:text-[19px]">{initial}</Avatar.Fallback>
				</Avatar.Root>
				<Item.Content>
					<Item.Title class="text-base font-black">Your fish room</Item.Title>
					<Item.Description class="truncate text-nowrap lg:text-sm/[19px]">{email}</Item.Description>
				</Item.Content>
			</Item.Root>
		</div>
	</section>

	<section aria-labelledby="appearance-heading" class={section}>
		<div class={['mb-3 lg:mb-0', label]}>
			<h2
				id="appearance-heading"
				class="ml-1 text-caption text-muted-foreground uppercase lg:ml-0 lg:text-h2 lg:tracking-normal lg:text-foreground lg:normal-case"
			>
				Appearance
			</h2>
			<p class="hidden text-sm font-semibold text-muted-foreground lg:block">
				Night tank is the dark theme, easy on the eyes beside a lit tank.
			</p>
		</div>
		<form method="POST" action="?/theme" use:enhance={chooseTheme} class={content}>
			<!-- Phones get a segmented control, desktop a card with a preview of each theme. The
			     selection follows the saved theme only; a tap changes it by submitting the form. -->
			<ToggleGroup.Root
				type="single"
				bind:value={() => theme, () => {}}
				spacing={1}
				aria-labelledby="appearance-heading"
				class="w-full rounded-lg bg-card p-1 shadow-card lg:hidden"
			>
				{#each themes as option (option.value)}
					<ToggleGroup.Item value={option.value} class="flex-1">
						{#snippet child({ props })}
							<button
								{...props}
								type="submit"
								name="theme"
								value={option.value}
								onkeydown={submitOnEnterOrSpace(props.onkeydown)}
							>
								{option.phone}
							</button>
						{/snippet}
					</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
			<ToggleGroup.Root
				type="single"
				bind:value={() => theme, () => {}}
				spacing={3}
				aria-labelledby="appearance-heading"
				class="hidden w-full grid-cols-3 items-stretch lg:grid"
			>
				{#each themes as option (option.value)}
					<ToggleGroup.Item
						value={option.value}
						class="h-auto flex-col items-stretch justify-start gap-2.5 rounded-xl bg-card px-2.5 pt-2.5 pb-3 text-left text-[15px] whitespace-normal text-foreground shadow-card data-[state=on]:bg-card data-[state=on]:inset-ring-2 data-[state=on]:inset-ring-primary"
					>
						{#snippet child({ props })}
							<button
								{...props}
								type="submit"
								name="theme"
								value={option.value}
								onkeydown={submitOnEnterOrSpace(props.onkeydown)}
							>
								<span
									aria-hidden="true"
									class={['relative h-21 overflow-hidden rounded-tile inset-ring inset-ring-black/8', option.preview]}
								>
									{#each option.shapes as shape (shape)}
										<span class={['absolute rounded-[6px]', shape]}></span>
									{/each}
								</span>
								{option.desktop}
							</button>
						{/snippet}
					</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</form>
	</section>

	<section aria-label="Sign out" class={['mt-1.5 lg:mt-0', section]}>
		<div class={['hidden', label]}></div>
		<div
			class={[
				'flex flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-4 lg:gap-y-3',
				content
			]}
		>
			<form method="POST" action="?/signout">
				<Button
					type="submit"
					variant="destructive"
					class="w-full lg:min-h-[50px] lg:w-auto lg:pr-5.5 lg:pl-4.5 lg:text-base"
				>
					<Icon name="signOut" size={20} />
					Sign out
				</Button>
			</form>
			<p class="text-center text-[13px] font-semibold text-balance text-muted-foreground lg:flex-[1_1_13.75rem] lg:text-left lg:text-sm lg:text-pretty">
				Your fish stay saved. Sign back in with your email any time.
			</p>
		</div>
	</section>
</div>
