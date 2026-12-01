<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { supabaseBrowser } from '#lib/supabase.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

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

{@render children()}
