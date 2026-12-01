import { redirect } from '@sveltejs/kit';
import type { EmailOtpType } from '@supabase/supabase-js';
import { safeRedirectPath } from '#lib/auth.js';
import type { RequestHandler } from './$types';

const OTP_TYPES: readonly string[] = ['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change'];

/** Where the link in sign-in emails lands. Sets the session cookies, then continues into the app. */
export const GET: RequestHandler = async ({ url, locals: { supabase } }) => {
	const next = safeRedirectPath(url.searchParams.get('next'));
	const tokenHash = url.searchParams.get('token_hash');
	const type = url.searchParams.get('type');
	const code = url.searchParams.get('code');

	if (tokenHash && type && OTP_TYPES.includes(type)) {
		// Our email template: verify the one-time token directly. Works in any browser.
		const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
		if (!error) redirect(303, next);
	} else if (code) {
		// Supabase's default template: exchange the PKCE code. Only works in the browser that asked.
		const { error } = await supabase.auth.exchangeCodeForSession(code);
		if (!error) redirect(303, next);
	}

	redirect(303, '/login?error=link');
};
