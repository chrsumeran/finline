<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { page } from '$app/state';
	import Buddy from '#lib/components/Buddy.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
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

<main class="flex min-h-dvh flex-col lg:flex-row">
	<!-- The tank: light rays, plants and bubbles around the mascot. -->
	<div
		class="relative h-[clamp(15rem,46dvh,24.125rem)] shrink-0 overflow-hidden rounded-b-[3rem] bg-primary-soft lg:h-auto lg:min-h-dvh lg:flex-[1_1_32.5rem] lg:rounded-r-[3rem] lg:rounded-bl-none"
	>
		<svg
			aria-hidden="true"
			viewBox="0 0 390 386"
			preserveAspectRatio="xMidYMax slice"
			class="absolute inset-0 size-full lg:hidden"
		>
			<path d="M70 0h46L60 386H0z" fill="#fff" opacity=".14" />
			<path d="M190 0h30l-40 386h-60z" fill="#fff" opacity=".1" />
			<path d="M300 0h40l40 386h-70z" fill="#fff" opacity=".12" />
			<g class="fill-primary" opacity=".24">
				<path d="M22 386c-6-60 2-118 30-160-4 56-6 108 0 160z" />
				<path d="M50 386c4-44 16-86 42-118-10 40-16 80-14 118z" />
				<path d="M8 386c-2-36 4-70 18-98-2 34 0 66 6 98z" />
				<path d="M352 386c-4-74 6-140 30-196 0 64-4 130-2 196z" />
				<path d="M330 386c-2-40 4-78 20-112 0 38-2 76 2 112z" />
				<path d="M300 386c6-30 18-56 36-76-8 26-12 52-10 76z" />
			</g>
			<g fill="none" class="stroke-primary" stroke-width="2" opacity=".5">
				<circle cx="292" cy="150" r="7" />
				<circle cx="306" cy="122" r="4.5" />
				<circle cx="298" cy="98" r="3" />
				<circle cx="96" cy="118" r="5" />
				<circle cx="104" cy="92" r="3" />
			</g>
			<g fill="none" class="stroke-primary" stroke-width="2" opacity=".35">
				<circle cx="170" cy="34" r="6" />
				<circle cx="184" cy="30" r="7.5" />
				<circle cx="200" cy="33" r="6" />
				<circle cx="214" cy="31" r="5" />
				<circle cx="177" cy="45" r="4.5" />
				<circle cx="193" cy="46" r="5" />
				<circle cx="207" cy="44" r="4" />
			</g>
		</svg>
		<svg
			aria-hidden="true"
			viewBox="0 0 720 900"
			preserveAspectRatio="xMidYMid slice"
			class="absolute inset-0 hidden size-full lg:block"
		>
			<path d="M120 0h90L110 900H0z" fill="#fff" opacity=".12" />
			<path d="M330 0h56L310 900H210z" fill="#fff" opacity=".09" />
			<path d="M540 0h80l80 900H560z" fill="#fff" opacity=".11" />
			<g class="fill-primary" opacity=".22">
				<path d="M40 900c-10-140 6-270 64-370-8 128-12 248 0 370z" />
				<path d="M96 900c8-100 34-196 92-268-20 92-32 182-28 268z" />
				<path d="M14 900c-4-84 8-160 40-224-4 78 0 152 12 224z" />
				<path d="M660 900c-8-170 12-320 60-450 0 148-8 300-4 450z" />
				<path d="M616 900c-4-92 8-178 40-256 0 88-4 174 4 256z" />
				<path d="M560 900c12-70 36-130 72-176-16 60-24 120-20 176z" />
			</g>
			<g fill="none" class="stroke-primary" stroke-width="2.5" opacity=".45">
				<circle cx="520" cy="330" r="12" />
				<circle cx="540" cy="284" r="8" />
				<circle cx="528" cy="246" r="5" />
				<circle cx="190" cy="300" r="9" />
				<circle cx="204" cy="258" r="5" />
			</g>
			<g fill="none" class="stroke-primary" stroke-width="2.5" opacity=".35">
				<circle cx="316" cy="70" r="11" />
				<circle cx="342" cy="64" r="14" />
				<circle cx="372" cy="68" r="11" />
				<circle cx="398" cy="66" r="9" />
				<circle cx="330" cy="90" r="8" />
				<circle cx="358" cy="92" r="9" />
				<circle cx="386" cy="88" r="7" />
			</g>
		</svg>

		<div
			class="absolute top-[34%] left-1/2 w-[min(13.375rem,55%)] -translate-x-1/2 lg:top-[46%] lg:w-[min(20rem,70%)] lg:-translate-y-1/2"
		>
			<div class="motion-safe:animate-drift"><Buddy /></div>
		</div>

		<p
			class="absolute inset-x-12 bottom-10 hidden text-lg leading-[26px] font-extrabold text-primary lg:block"
		>
			The same fish room on your phone and at your desk.
		</p>
	</div>

	<div
		class="flex flex-1 flex-col px-6 pt-[30px] pb-[max(1.75rem,env(safe-area-inset-bottom))] lg:flex-[1_1_27.5rem] lg:items-center lg:justify-center lg:px-8 lg:py-14"
	>
		<div class="mx-auto flex w-full max-w-md flex-col gap-[22px] lg:mx-0 lg:max-w-[400px] lg:gap-[26px]">
			{#if step === 'email'}
				<div class="flex flex-col gap-2 lg:gap-2.5">
					<h1 class="text-h1 lg:text-display">Welcome to your fish room</h1>
					<p class="text-body text-muted-foreground lg:text-lg lg:leading-[27px]">
						We'll email you a sign-in link. No password to remember.
					</p>
				</div>

				<form method="POST" action="?/send" use:enhance={submit} class="flex flex-col gap-3.5">
					<input type="hidden" name="next" value={next} />
					{#if linkFailed && !form}
						<Alert.Root variant="warning">
							<Icon name="warning" />
							<Alert.Description>
								That sign-in link has expired or was already used. Request a new one below.
							</Alert.Description>
						</Alert.Root>
					{/if}
					<Field.Field>
						<Field.Label for="email">Email</Field.Label>
						<InputGroup.Root>
							<InputGroup.Input
								id="email"
								type="email"
								name="email"
								value={form?.email ?? ''}
								autocomplete="email"
								inputmode="email"
								placeholder="you@example.com"
								required
							/>
							<InputGroup.Addon><Icon name="email" size={22} /></InputGroup.Addon>
						</InputGroup.Root>
					</Field.Field>
					{#if form?.error && form.step === 'email'}
						<Alert.Root variant="destructive">
							<Icon name="warning" />
							<Alert.Description>{form.error}</Alert.Description>
						</Alert.Root>
					{/if}
					<Button type="submit" class="w-full" disabled={pending}>
						{pending ? 'Sending…' : 'Send me a link'}
					</Button>
				</form>

				<p class="flex items-start gap-2.5 text-sm font-semibold text-muted-foreground lg:text-[15px] lg:leading-[22px]">
					<Icon name="drop" size={20} class="mt-px text-primary" />
					<span>
						<span class="lg:hidden">Open the email on this phone and tap the link.</span>
						<span class="hidden lg:inline">Open the email on this computer and click the link.</span>
						You'll land right back here.
					</span>
				</p>
			{:else}
				<div class="flex flex-col gap-2 lg:gap-2.5">
					<h1 class="text-h1 lg:text-display">Check your email</h1>
					<p class="text-body text-muted-foreground lg:text-lg lg:leading-[27px]">
						{form?.resent ? 'We sent a new link' : 'We sent a sign-in link'} to
						<strong class="font-extrabold wrap-anywhere text-foreground">{form?.email}</strong>. Open it on this device, or type
						the code from the email.
					</p>
				</div>

				<form method="POST" action="?/verify" use:enhance={submit} class="flex flex-col gap-3.5">
					<input type="hidden" name="email" value={form?.email} />
					<input type="hidden" name="next" value={next} />
					<Field.Field>
						<Field.Label for="code">Code</Field.Label>
						<Input
							id="code"
							name="code"
							class="text-center text-2xl font-black tracking-[0.35em] tabular-nums placeholder:text-input"
							inputmode="numeric"
							autocomplete="one-time-code"
							pattern="[0-9]*"
							maxlength={10}
							placeholder="000000"
							required
						/>
					</Field.Field>
					{#if form?.error}
						<Alert.Root variant="destructive">
							<Icon name="warning" />
							<Alert.Description>{form.error}</Alert.Description>
						</Alert.Root>
					{/if}
					<Button type="submit" class="w-full" disabled={pending}>
						{pending ? 'Checking…' : 'Sign in'}
					</Button>
				</form>

				<div class="grid grid-cols-2 gap-3">
					<form method="POST" action="?/send" use:enhance={submit}>
						<input type="hidden" name="email" value={form?.email} />
						<input type="hidden" name="next" value={next} />
						<input type="hidden" name="resend" value="1" />
						<Button type="submit" variant="secondary" size="sm" class="w-full" disabled={pending}>
							Send new email
						</Button>
					</form>
					<Button variant="secondary" size="sm" class="w-full" onclick={() => (changingEmail = true)}>
						Change email
					</Button>
				</div>
			{/if}
		</div>
	</div>
</main>
