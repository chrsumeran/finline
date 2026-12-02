import { fail, redirect } from '@sveltejs/kit';
import { VAPID_PUBLIC_KEY } from '$app/env/private';
import { isTheme, THEME_COOKIE } from '#lib/theme.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	// The devices this account gets reminders on, so the page can tell whether this one is among them.
	const { data } = await supabase.from('push_subscriptions').select('endpoint');
	return { vapidPublicKey: VAPID_PUBLIC_KEY ?? null, pushEndpoints: data?.map((row) => row.endpoint) ?? [] };
};

export const actions = {
	theme: async ({ request, cookies, locals }) => {
		const theme = (await request.formData()).get('theme');
		if (!isTheme(theme)) return fail(400);

		// Per device, like sign-in: the phone can match its dark mode while the desktop stays Day.
		if (theme === 'system') cookies.delete(THEME_COOKIE, { path: '/' });
		else cookies.set(THEME_COOKIE, theme, { path: '/', maxAge: 60 * 60 * 24 * 365 });
		// Without JavaScript this same request renders the page, so it should use the new theme.
		locals.theme = theme;
	},

	signout: async ({ locals: { supabase } }) => {
		// Sign out this device only, so signing out on the phone doesn't sign out the laptop.
		await supabase.auth.signOut({ scope: 'local' });
		redirect(303, '/login');
	}
} satisfies Actions;
