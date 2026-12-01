<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { page } from '$app/state';
	import EnvelopeSimpleOpenIcon from 'phosphor-svelte/lib/EnvelopeSimpleOpenIcon';
	import FishIcon from 'phosphor-svelte/lib/FishIcon';
	import PaperPlaneTiltIcon from 'phosphor-svelte/lib/PaperPlaneTiltIcon';
	import SignInIcon from 'phosphor-svelte/lib/SignInIcon';
	import Alert from '#lib/components/Alert.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let pending = $state(false);
	let changingEmail = $state(false);

	const next = $derived(form?.next ?? page.url.searchParams.get('next') ?? '');
	const linkFailed = $derived(page.url.searchParams.get('error') === 'link');
	const step = $derived(form?.step === 'code' && !changingEmail ? 'code' : 'email');

	const submit: SubmitFunction = () => {
		pending = true;
		return async ({ update }) => {
			await update({ reset: false });
			pending = false;
			changingEmail = false;
		};
	};
</script>

<svelte:head>
	<title>Sign in · Betta Breeder</title>
</svelte:head>

<main class="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12">
	<div class="mb-8 flex flex-col items-center text-center">
		<span
			class="mb-5 grid size-20 place-items-center rounded-[1.75rem] bg-accent text-accent-ink shadow-[0_12px_32px_-12px_var(--accent)]"
		>
			<FishIcon size={44} weight="fill" />
		</span>
		<h1 class="text-3xl font-bold tracking-tight">Betta Breeder</h1>
		<p class="mt-2 text-ink-muted">Your fish, spawns and care in one calm place.</p>
	</div>

	<div class="card p-6">
		{#if step === 'email'}
			<form method="POST" action="?/send" use:enhance={submit} class="flex flex-col gap-4">
				<input type="hidden" name="next" value={next} />
				{#if linkFailed && !form}
					<Alert>That sign-in link has expired or was already used. Request a new one below.</Alert>
				{/if}
				<label class="flex flex-col gap-2">
					<span class="font-medium">Email</span>
					<input
						class="field"
						type="email"
						name="email"
						value={form?.email ?? ''}
						autocomplete="email"
						inputmode="email"
						placeholder="you@example.com"
						required
					/>
				</label>
				{#if form?.error && form.step === 'email'}
					<Alert>{form.error}</Alert>
				{/if}
				<button class="btn btn-primary w-full" disabled={pending}>
					<PaperPlaneTiltIcon size={20} weight="bold" />
					{pending ? 'Sending…' : 'Email me a sign-in link'}
				</button>
			</form>
		{:else}
			<div class="flex flex-col items-center text-center">
				<span class="mb-3 grid size-14 place-items-center rounded-full bg-accent-soft text-accent">
					<EnvelopeSimpleOpenIcon size={28} weight="duotone" />
				</span>
				<h2 class="text-xl font-semibold">Check your email</h2>
				<p class="mt-1.5 text-ink-muted">
					{form?.resent ? 'We sent a new link' : 'We sent a sign-in link'} to
					<strong class="font-semibold break-all text-ink">{form?.email}</strong>. Open it on this
					device, or enter the code from the email.
				</p>
			</div>

			<form method="POST" action="?/verify" use:enhance={submit} class="mt-6 flex flex-col gap-4">
				<input type="hidden" name="email" value={form?.email} />
				<input type="hidden" name="next" value={next} />
				<label class="flex flex-col gap-2">
					<span class="font-medium">Code</span>
					<input
						class="field text-center text-2xl font-semibold tracking-[0.35em]"
						name="code"
						inputmode="numeric"
						autocomplete="one-time-code"
						pattern="[0-9]*"
						maxlength="10"
						placeholder="000000"
						required
					/>
				</label>
				{#if form?.error}
					<Alert>{form.error}</Alert>
				{/if}
				<button class="btn btn-primary w-full" disabled={pending}>
					<SignInIcon size={20} weight="bold" />
					{pending ? 'Checking…' : 'Sign in'}
				</button>
			</form>

			<div class="mt-3 grid grid-cols-2 gap-3">
				<form method="POST" action="?/send" use:enhance={submit}>
					<input type="hidden" name="email" value={form?.email} />
					<input type="hidden" name="next" value={next} />
					<input type="hidden" name="resend" value="1" />
					<button class="btn btn-quiet w-full text-sm" disabled={pending}>Send new email</button>
				</form>
				<button type="button" class="btn btn-quiet w-full text-sm" onclick={() => (changingEmail = true)}>
					Change email
				</button>
			</div>
		{/if}
	</div>
</main>
