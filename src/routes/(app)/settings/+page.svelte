<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const email = $derived(data.user?.email ?? '');
	const initial = $derived(email.trim().charAt(0).toUpperCase() || '·');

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
