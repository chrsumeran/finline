<script lang="ts">
	import { page } from '$app/state';
	import { isActive, sections } from '#lib/nav.js';
</script>

<!-- Phones: a tab bar along the bottom edge, above the home indicator. From 768px the sidebar
     takes over. shadcn-svelte has no tab bar, so this one is built from the theme's tokens. -->
<nav
	aria-label="Main"
	class="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
>
	<ul class="mx-auto grid max-w-lg grid-cols-5 px-[max(0.25rem,env(safe-area-inset-left))]">
		{#each sections as section (section.href)}
			{@const active = isActive(section.href, page.url.pathname)}
			<li>
				<a
					href={section.href}
					aria-current={active ? 'page' : undefined}
					class={[
						'flex h-14 flex-col items-center justify-center gap-1 rounded-md text-[11px] font-medium transition-colors focus-visible:outline-offset-[-2px]',
						active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
					]}
				>
					<section.icon weight={active ? 'fill' : 'regular'} class="size-6" aria-hidden="true" />
					{section.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
