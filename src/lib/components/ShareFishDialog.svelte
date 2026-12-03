<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';
	import CopyIcon from 'phosphor-svelte/lib/CopyIcon';
	import ExportIcon from 'phosphor-svelte/lib/ExportIcon';
	import ShareNetworkIcon from 'phosphor-svelte/lib/ShareNetworkIcon';
	import { onMount } from 'svelte';
	import FishLoader from './FishLoader.svelte';
	import * as Alert from './ui/alert/index.js';
	import { Button } from './ui/button/index.js';
	import * as Dialog from './ui/dialog/index.js';
	import * as InputGroup from './ui/input-group/index.js';
	import { bannerPath, sharePath } from '#lib/share.js';

	let {
		name,
		token,
		error,
		class: className
	}: {
		/** The fish's name. */
		name: string;
		/** Its share link's token, while it's shared. */
		token: string | null;
		/** Why creating or turning off the link failed. */
		error?: string;
		/** The Share button's classes. */
		class?: string;
	} = $props();

	let open = $state(false);
	let busy = $state(false);
	let copied = $state(false);
	let canShare = $state(false);
	onMount(() => (canShare = typeof navigator.share === 'function'));

	const link = $derived(token ? new URL(sharePath(token), page.url.origin).href : '');

	async function copy() {
		await navigator.clipboard.writeText(link);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}

	function shareSheet() {
		navigator.share({ title: name, url: link }).catch(() => {
			// Closing the share sheet counts as an error; there's nothing to tell.
		});
	}

	const submit = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
		};
	};
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="outline" class={className}>
				<!-- Just the icon on phones, where Edit and Add photo share the row. -->
				<ShareNetworkIcon aria-hidden="true" /> <span class="max-sm:sr-only">Share</span>
			</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Share {name}</Dialog.Title>
			<Dialog.Description>
				Anyone with the link can see {name}'s photos, traits and parents, without signing in. Notes, care logs and
				spawns stay private.
			</Dialog.Description>
		</Dialog.Header>

		{#if error}
			<Alert.Root variant="destructive"><Alert.Description>{error}</Alert.Description></Alert.Root>
		{/if}

		{#if token}
			<!-- The banner chats and feeds show for the link. -->
			<img
				src={bannerPath(token)}
				alt="The link's preview: {name}, with a photo and traits"
				width="1200"
				height="630"
				class="aspect-[1200/630] w-full rounded-lg bg-muted object-cover ring-1 ring-foreground/10"
			/>
			<InputGroup.Root>
				<InputGroup.Input value={link} readonly aria-label="Share link" />
				<InputGroup.Addon align="inline-end">
					<InputGroup.Button onclick={copy} aria-label={copied ? 'Copied' : 'Copy link'} size="icon-xs">
						{#if copied}<CheckIcon aria-hidden="true" />{:else}<CopyIcon aria-hidden="true" />{/if}
					</InputGroup.Button>
				</InputGroup.Addon>
			</InputGroup.Root>
			<p class="sr-only" role="status">{copied ? 'Link copied' : ''}</p>
			<Dialog.Footer class="gap-2 sm:justify-between">
				<form method="POST" action="?/unshare" use:enhance={submit}>
					<Button type="submit" variant="ghost" disabled={busy} class="w-full text-destructive hover:text-destructive sm:w-auto">
						Turn off link
					</Button>
				</form>
				<div class="flex flex-col-reverse gap-2 sm:flex-row">
					{#if canShare}
						<Button variant="outline" onclick={shareSheet}><ExportIcon aria-hidden="true" /> Share…</Button>
					{/if}
					<Button onclick={copy}>
						{#if copied}<CheckIcon aria-hidden="true" /> Copied{:else}<CopyIcon aria-hidden="true" /> Copy link{/if}
					</Button>
				</div>
			</Dialog.Footer>
		{:else}
			<Dialog.Footer>
				<form method="POST" action="?/share" use:enhance={submit} class="w-full sm:w-auto">
					<Button type="submit" disabled={busy} class="w-full sm:w-auto">
						{#if busy}<FishLoader size={16} mono /> Creating…{:else}Create link{/if}
					</Button>
				</form>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
