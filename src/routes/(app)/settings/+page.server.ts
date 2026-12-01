import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

export const actions = {
	signout: async ({ locals: { supabase } }) => {
		// Sign out this device only, so signing out on the phone doesn't sign out the laptop.
		await supabase.auth.signOut({ scope: 'local' });
		redirect(303, '/login');
	}
} satisfies Actions;
