<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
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
		return async ({ update }) => {
			await update();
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

	// Phones stack the groups; desktop gives each section a label column and a ruled top edge.
	const section = 'lg:flex lg:max-w-[57.5rem] lg:flex-wrap lg:gap-x-8 lg:gap-y-4 lg:border-t lg:border-line lg:py-7';
	const label = 'lg:flex lg:flex-[1_1_13.75rem] lg:flex-col lg:gap-1';
	const content = 'min-w-0 lg:flex-[2_1_27.5rem]';
</script>

<PageHeader title="Settings" />

<div class="flex flex-col gap-4 lg:gap-0">
	<section aria-labelledby="account-heading" class={section}>
		<div class={label}>
			<h2 id="account-heading" class="sr-only lg:not-sr-only lg:text-h2">Account</h2>
			<p class="hidden text-sm font-semibold text-fg-muted lg:block">You sign in with a link sent to your email.</p>
		</div>
		<div class={content}>
			<div class="card flex min-h-16 items-center gap-3 px-3.5 py-2.5 lg:min-h-[68px] lg:gap-3.5 lg:px-[18px]">
				<span
					aria-hidden="true"
					class="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-lg font-black text-on-primary lg:size-[46px] lg:text-[19px]"
				>
					{initial}
				</span>
				<span class="flex min-w-0 flex-col gap-px">
					<span class="font-black">Your fish room</span>
					<span class="truncate text-[13px]/[18px] font-semibold text-fg-muted lg:text-sm/[19px]">{email}</span>
				</span>
			</div>
		</div>
	</section>

	<section aria-labelledby="appearance-heading" class={section}>
		<div class={['mb-3 lg:mb-0', label]}>
			<h2
				id="appearance-heading"
				class="ml-1 text-caption text-fg-muted uppercase lg:ml-0 lg:text-h2 lg:tracking-normal lg:text-fg lg:normal-case"
			>
				Appearance
			</h2>
			<p class="hidden text-sm font-semibold text-fg-muted lg:block">
				Night tank is the dark theme, easy on the eyes beside a lit tank.
			</p>
		</div>
		<form method="POST" action="?/theme" use:enhance={chooseTheme} class={content}>
			<!-- Phones get a segmented control, desktop a card with a preview of each theme. -->
			<div
				role="group"
				aria-labelledby="appearance-heading"
				class="flex gap-1 rounded-lg bg-surface p-1 shadow-card lg:hidden"
			>
				{#each themes as option (option.value)}
					<button
						name="theme"
						value={option.value}
						aria-pressed={theme === option.value}
						class="h-11 flex-1 cursor-pointer rounded-md text-sm font-extrabold text-fg-muted transition-colors duration-200 ease-water aria-pressed:bg-primary-soft aria-pressed:font-black aria-pressed:text-primary"
					>
						{option.phone}
					</button>
				{/each}
			</div>
			<div role="group" aria-labelledby="appearance-heading" class="hidden grid-cols-3 gap-3 lg:grid">
				{#each themes as option (option.value)}
					<button
						name="theme"
						value={option.value}
						aria-pressed={theme === option.value}
						class="flex cursor-pointer flex-col gap-2.5 rounded-xl bg-surface px-2.5 pt-2.5 pb-3 text-left text-[15px] font-extrabold shadow-card transition-[color,box-shadow] duration-200 ease-water aria-pressed:font-black aria-pressed:text-primary aria-pressed:inset-ring-2 aria-pressed:inset-ring-primary"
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
				{/each}
			</div>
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
				<button
					class="btn btn-danger w-full lg:min-h-[50px] lg:w-auto lg:pr-[22px] lg:pl-[18px] lg:text-base"
				>
					<Icon name="signOut" size={20} />
					Sign out
				</button>
			</form>
			<p class="text-center text-[13px] font-semibold text-balance text-fg-muted lg:flex-[1_1_13.75rem] lg:text-left lg:text-sm lg:text-pretty">
				Your fish stay saved. Sign back in with your email any time.
			</p>
		</div>
	</section>
</div>
