<script lang="ts">
	import { page } from '$app/state';
	import Buddy from './Buddy.svelte';
	import Icon from './Icon.svelte';
	import { isActive, sections } from '#lib/nav.js';
</script>

<!-- Desktop (lg and up): a sidebar in place of the tab bar. -->
<aside
	class="sticky top-0 hidden h-dvh w-58 shrink-0 flex-col gap-5 overflow-y-auto border-r border-border bg-card px-4 py-6 lg:flex"
>
	<div class="flex items-center gap-2.5 px-1.5">
		<span class="w-13 shrink-0"><Buddy /></span>
		<span class="text-[19px] leading-6 font-black">Fish room</span>
	</div>

	<nav aria-label="Main">
		<ul class="flex flex-col gap-1">
			{#each sections as section (section.href)}
				{@const active = isActive(section.href, page.url.pathname)}
				<li>
					<a
						href={section.href}
						aria-current={active ? 'page' : undefined}
						class={[
							'flex min-h-[46px] items-center gap-3 rounded-tile px-3.5 text-[15px] transition-colors duration-200 ease-water',
							active
								? 'bg-primary-soft font-black text-primary'
								: 'font-extrabold text-muted-foreground hover:bg-background hover:text-foreground'
						]}
					>
						<Icon name={section.icon} size={22} />
						{section.label}
					</a>
				</li>
			{/each}
		</ul>
	</nav>
</aside>
