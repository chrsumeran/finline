import { SIDEBAR_COOKIE_NAME } from '#lib/components/ui/sidebar/constants.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, cookies, depends }) => {
	depends('supabase:auth');
	return {
		user: locals.user,
		timeZone: locals.timeZone,
		theme: locals.theme,
		// The sidebar remembers being collapsed to icons in a cookie, so it renders that way at once.
		sidebarOpen: cookies.get(SIDEBAR_COOKIE_NAME) !== 'false'
	};
};
