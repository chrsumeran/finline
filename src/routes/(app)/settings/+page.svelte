<script lang="ts">
	import SignOutIcon from 'phosphor-svelte/lib/SignOutIcon';
	import UserCircleIcon from 'phosphor-svelte/lib/UserCircleIcon';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<PageHeader title="Settings" />

<section class="card p-5" aria-labelledby="account-heading">
	<h2 id="account-heading" class="sr-only">Account</h2>
	<div class="flex items-center gap-4">
		<span class="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
			<UserCircleIcon size={28} weight="duotone" />
		</span>
		<div class="min-w-0">
			<p class="text-sm text-ink-muted">Signed in as</p>
			<p class="truncate font-semibold">{data.user?.email}</p>
		</div>
	</div>
	<form method="POST" action="?/signout" class="mt-5">
		<button class="btn btn-quiet w-full">
			<SignOutIcon size={20} weight="bold" />
			Sign out
		</button>
	</form>
</section>
