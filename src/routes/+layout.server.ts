import { SIDEBAR_COOKIE_NAME } from '#lib/components/ui/sidebar/constants.js';
import { sectionNotes } from '#lib/server/sections.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, cookies, depends, route, untrack }) => {
	depends('supabase:auth');
	// No route means a page that doesn't exist. Its error page offers Fish, Spawns and Logs
	// instead, with where each one stands. (Untracked: other pages don't need this load again.)
	const missing = untrack(() => route.id === null);
	return {
		user: locals.user,
		timeZone: locals.timeZone,
		theme: locals.theme,
		// The sidebar remembers being collapsed to icons in a cookie, so it renders that way at once.
		sidebarOpen: cookies.get(SIDEBAR_COOKIE_NAME) !== 'false',
		sectionNotes: missing && locals.user ? await sectionNotes(locals.supabase, locals.timeZone) : undefined
	};
};
