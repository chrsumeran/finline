<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { supabaseBrowser } from '#lib/supabase.js';
	import { THEME_COLORS } from '#lib/theme.js';
	import { localTimeZone, TIME_ZONE_COOKIE } from '#lib/today.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	onMount(() => {
		// Tell the server our time zone, so it can say "Good morning" at the right time.
		const timeZone = localTimeZone();
		if (timeZone && timeZone !== data.timeZone) {
			document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(timeZone)}; path=/; max-age=31536000; samesite=lax`;
		}
	});

	onMount(() => {
		// The browser client keeps the session fresh. If it ends up signed in as someone else,
		// or signed out (e.g. an expired refresh token), re-run the root load so the server's
		// auth guard takes over.
		const {
			data: { subscription }
		} = supabaseBrowser().auth.onAuthStateChange((_event, session) => {
			if ((session?.user.id ?? null) !== (data.user?.id ?? null)) {
				void invalidate('supabase:auth');
			}
		});
		return () => subscription.unsubscribe();
	});
</script>

<svelte:head>
	<!-- Browser chrome follows the theme: both colors while matching the device, one when pinned. -->
	<meta name="color-scheme" content={data.theme === 'system' ? 'light dark' : data.theme} />
	{#if data.theme === 'system'}
		<meta name="theme-color" media="(prefers-color-scheme: light)" content={THEME_COLORS.light} />
		<meta name="theme-color" media="(prefers-color-scheme: dark)" content={THEME_COLORS.dark} />
	{:else}
		<meta name="theme-color" content={THEME_COLORS[data.theme]} />
	{/if}
</svelte:head>

{@render children()}
