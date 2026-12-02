<script lang="ts">
	import CaretUpDownIcon from 'phosphor-svelte/lib/CaretUpDownIcon';
	import SignOutIcon from 'phosphor-svelte/lib/SignOutIcon';
	import { forgetDevice } from '#lib/push.js';
	import * as Avatar from './ui/avatar/index.js';
	import * as DropdownMenu from './ui/dropdown-menu/index.js';
	import * as Sidebar from './ui/sidebar/index.js';

	let { email }: { email: string } = $props();

	const initial = $derived(email.trim().charAt(0).toUpperCase() || '?');
	const sidebar = Sidebar.useSidebar();

	// "Sign out" in the menu posts the same form as the button in Settings, once this device has
	// stopped getting the account's reminders.
	let signOutForm = $state<HTMLFormElement>();
	async function signOut() {
		const form = signOutForm;
		await forgetDevice();
		form?.submit();
	}
</script>

<form method="POST" action="/settings?/signout" bind:this={signOutForm} hidden></form>

<Sidebar.Menu>
	<Sidebar.MenuItem>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<!-- Avatar-sized in the rail; the menu shows the full address. -->
					<Sidebar.MenuButton
						size="lg"
						class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground md:h-8 md:p-0"
						{...props}
					>
						{@render account()}
						<CaretUpDownIcon class="ml-auto" aria-hidden="true" />
					</Sidebar.MenuButton>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content
				class="w-auto max-w-80 min-w-56"
				side={sidebar.isMobile ? 'bottom' : 'right'}
				align="end"
			>
				<DropdownMenu.Label class="p-0 font-normal">
					<div class="flex items-center gap-2 px-1 py-1.5 text-left text-sm text-foreground">
						{@render account()}
					</div>
				</DropdownMenu.Label>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onSelect={signOut}>
					<SignOutIcon aria-hidden="true" />
					Sign out
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</Sidebar.MenuItem>
</Sidebar.Menu>

{#snippet account()}
	<Avatar.Root class="rounded-lg after:rounded-lg" aria-hidden="true">
		<Avatar.Fallback class="rounded-lg font-medium text-foreground">{initial}</Avatar.Fallback>
	</Avatar.Root>
	<span class="flex-1 truncate text-left text-sm font-medium">{email}</span>
{/snippet}
