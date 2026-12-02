import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, depends }) => {
	depends('supabase:auth');
	return { user: locals.user, timeZone: locals.timeZone, theme: locals.theme };
};
