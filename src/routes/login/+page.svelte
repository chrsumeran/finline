<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { page } from '$app/state';
	import { REGEXP_ONLY_DIGITS } from 'bits-ui';
	import FishIcon from 'phosphor-svelte/lib/FishSimpleIcon';
	import WarningCircleIcon from 'phosphor-svelte/lib/WarningCircleIcon';
	import FishLoader from '#lib/components/FishLoader.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as InputOTP from '#lib/components/ui/input-otp/index.js';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let pending = $state(false);
	let changingEmail = $state(false);
	// Kept outside the steps, so a code that didn't work is still there to correct.
	let code = $state('');
	// Which form sent the last request: on the code step, a failed resend shouldn't mark the code wrong.
	let lastAction = $state<string>();

	const next = $derived(form?.next ?? page.url.searchParams.get('next') ?? '');
	const linkFailed = $derived(page.url.searchParams.get('error') === 'link');
	const step = $derived(form?.step === 'code' && !changingEmail ? 'code' : 'email');
	const error = $derived(form?.error && form.step === step ? form.error : undefined);
	const codeInvalid = $derived(step === 'code' && !!error && lastAction !== 'send');

	const submit: SubmitFunction = ({ action }) => {
		pending = true;
		lastAction = action.search.includes('verify') ? 'verify' : 'send';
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

<main
	class="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] dark:bg-background"
>
	<div class="flex w-full max-w-sm flex-col gap-6">
		<p class="flex items-center gap-2 self-center font-medium">
			<span class="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
				<FishIcon weight="fill" class="size-4" aria-hidden="true" />
			</span>
			Betta Breeder
		</p>

		<Card.Root>
			{#if step === 'email'}
				<Card.Header class="text-center">
					<Card.Title><h1 class="text-xl font-semibold">Sign in</h1></Card.Title>
					<Card.Description class="text-balance">Enter your email and we'll send you a sign-in link.</Card.Description>
				</Card.Header>
				<Card.Content>
					<form method="POST" action="?/send" use:enhance={submit}>
						<input type="hidden" name="next" value={next} />
						<Field.Group>
							{#if linkFailed && !form}
								<Alert.Root>
									<WarningCircleIcon aria-hidden="true" />
									<Alert.Title>That link didn't work</Alert.Title>
									<Alert.Description>It has expired or was already used. Request a new one below.</Alert.Description>
								</Alert.Root>
							{/if}
							<Field.Field data-invalid={error ? true : undefined}>
								<Field.Label for="email">Email</Field.Label>
								<Input
									id="email"
									type="email"
									name="email"
									value={form?.email ?? ''}
									autocomplete="email"
									inputmode="email"
									placeholder="you@example.com"
									aria-invalid={error ? true : undefined}
									aria-describedby={error ? 'email-error' : undefined}
									required
								/>
								{#if error}
									<Field.Error id="email-error">{error}</Field.Error>
								{/if}
							</Field.Field>
							<Button type="submit" class="w-full" disabled={pending}>
								{#if pending}<FishLoader size={16} mono /> Sending…{:else}Send sign-in link{/if}
							</Button>
						</Field.Group>
					</form>
				</Card.Content>
			{:else}
				<Card.Header class="text-center">
					<Card.Title><h1 class="text-xl font-semibold">Check your email</h1></Card.Title>
					<Card.Description class="text-balance">
						{form?.resent ? 'We sent a new link' : 'We sent a sign-in link'} to
						<span class="inline-block max-w-full wrap-anywhere"><strong class="font-medium text-foreground">{form?.email}</strong>.</span> Open it on this
						device, or enter the 6-digit code from the email.
					</Card.Description>
				</Card.Header>
				<Card.Content>
					<form method="POST" action="?/verify" use:enhance={submit}>
						<input type="hidden" name="email" value={form?.email} />
						<input type="hidden" name="next" value={next} />
						<Field.Group>
							<Field.Field data-invalid={codeInvalid ? true : undefined} class="items-center">
								<Field.Label for="code" class="sr-only">Sign-in code</Field.Label>
								<InputOTP.Root
									inputId="code"
									name="code"
									maxlength={6}
									pattern={REGEXP_ONLY_DIGITS}
									bind:value={code}
									required
									aria-invalid={codeInvalid ? true : undefined}
									aria-describedby={error ? 'code-error' : undefined}
									class="justify-center"
								>
									{#snippet children({ cells })}
										<InputOTP.Group>
											{#each cells.slice(0, 3) as cell, i (i)}
												<InputOTP.Slot {cell} aria-invalid={codeInvalid ? true : undefined} />
											{/each}
										</InputOTP.Group>
										<InputOTP.Separator />
										<InputOTP.Group>
											{#each cells.slice(3) as cell, i (i)}
												<InputOTP.Slot {cell} aria-invalid={codeInvalid ? true : undefined} />
											{/each}
										</InputOTP.Group>
									{/snippet}
								</InputOTP.Root>
								{#if error}
									<Field.Error id="code-error" class="text-center">{error}</Field.Error>
								{/if}
							</Field.Field>
							<Button type="submit" class="w-full" disabled={pending}>
								{#if pending}<FishLoader size={16} mono /> Checking…{:else}Sign in{/if}
							</Button>
						</Field.Group>
					</form>
				</Card.Content>
				<Card.Footer class="flex-wrap justify-center gap-x-1 border-t text-muted-foreground">
					<form method="POST" action="?/send" use:enhance={submit}>
						<input type="hidden" name="email" value={form?.email} />
						<input type="hidden" name="next" value={next} />
						<input type="hidden" name="resend" value="1" />
						<Button type="submit" variant="link" size="sm" disabled={pending}>Resend email</Button>
					</form>
					<span aria-hidden="true">·</span>
					<Button variant="link" size="sm" onclick={() => (changingEmail = true)}>Change email</Button>
				</Card.Footer>
			{/if}
		</Card.Root>

		{#if step === 'email'}
			<p class="px-6 text-center text-sm text-balance text-muted-foreground">
				No password needed. Each email has a sign-in link and a code.
			</p>
		{/if}
	</div>
</main>
