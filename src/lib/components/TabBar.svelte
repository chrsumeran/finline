<script lang="ts">
	import { page } from '$app/state';
	import ClipboardTextIcon from 'phosphor-svelte/lib/ClipboardTextIcon';
	import EggCrackIcon from 'phosphor-svelte/lib/EggCrackIcon';
	import FishIcon from 'phosphor-svelte/lib/FishIcon';
	import GearSixIcon from 'phosphor-svelte/lib/GearSixIcon';
	import HouseIcon from 'phosphor-svelte/lib/HouseIcon';

	const tabs = [
		{ href: '/', label: 'Home', icon: HouseIcon },
		{ href: '/fish', label: 'Fish', icon: FishIcon },
		{ href: '/spawns', label: 'Spawns', icon: EggCrackIcon },
		{ href: '/logs', label: 'Logs', icon: ClipboardTextIcon },
		{ href: '/settings', label: 'Settings', icon: GearSixIcon }
	];

	function isActive(href: string, pathname: string) {
		return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
	}
</script>

<nav
	aria-label="Main"
	class="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
>
	<ul class="mx-auto grid max-w-2xl grid-cols-5 px-1">
		{#each tabs as tab (tab.href)}
			{@const active = isActive(tab.href, page.url.pathname)}
			<li>
				<a
					href={tab.href}
					aria-current={active ? 'page' : undefined}
					class={[
						'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition-colors',
						active ? 'text-accent' : 'text-ink-muted hover:text-ink'
					]}
				>
					<span
						class={[
							'grid h-8 w-14 place-items-center rounded-full transition-colors',
							active && 'bg-accent-soft'
						]}
					>
						<tab.icon size={24} weight={active ? 'fill' : 'regular'} />
					</span>
					{tab.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
