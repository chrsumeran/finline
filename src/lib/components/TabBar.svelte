<script lang="ts">
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { isActive, sections } from '#lib/nav.js';
</script>

<!-- Phones and tablets: a floating tab bar above the home indicator. -->
<nav
	aria-label="Main"
	class="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] lg:hidden"
>
	<ul class="mx-auto grid max-w-xl grid-cols-5 rounded-[1.625rem] bg-popover px-1.5 pt-1.5 pb-2 shadow-float">
		{#each sections as section (section.href)}
			{@const active = isActive(section.href, page.url.pathname)}
			<li>
				<a
					href={section.href}
					aria-current={active ? 'page' : undefined}
					class={[
						'flex min-h-14 flex-col items-center justify-center gap-[3px] rounded-xl text-xs transition-colors duration-200 ease-water',
						active ? 'font-black text-primary' : 'font-bold text-muted-foreground hover:text-foreground'
					]}
				>
					<span
						class={[
							'grid h-[30px] w-[52px] place-items-center rounded-full transition-colors duration-200 ease-water',
							active && 'bg-primary-soft'
						]}
					>
						<Icon name={section.icon} size={22} />
					</span>
					{section.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
