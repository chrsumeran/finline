import { fail, redirect } from '@sveltejs/kit';
import type { AuthError } from '@supabase/supabase-js';
import { z } from 'zod';
import { safeRedirectPath } from '#lib/auth.js';
import type { Actions } from './$types';

const email = z.email('Enter a valid email address.');
const code = z.string().regex(/^\d{6,10}$/, 'Enter the code from the email.');

function sendErrorMessage(error: AuthError): string {
	if (error.status === 429) return 'Too many sign-in emails. Wait a minute, then try again.';
	if (error.code === 'otp_disabled' || error.code === 'signup_disabled') {
		return 'That email isn’t set up to sign in here.';
	}
	return 'We couldn’t send the email. Please try again.';
}

export const actions = {
	/** Emails a sign-in link plus a one-time code. */
	send: async ({ request, url, locals: { supabase } }) => {
		const form = await request.formData();
		const address = String(form.get('email') ?? '').trim();
		const next = safeRedirectPath(String(form.get('next') ?? ''));
		const resent = form.get('resend') === '1';

		// Results echo `next` back: after an enhanced submit the page URL becomes the action
		// URL (`/login?/send`), so `?next=` is no longer there to read.
		const parsed = email.safeParse(address);
		if (!parsed.success) {
			return fail(400, { step: 'email' as const, email: address, next, error: parsed.error.issues[0]?.message });
		}

		const { error } = await supabase.auth.signInWithOtp({
			email: parsed.data,
			options: { emailRedirectTo: `${url.origin}/auth/confirm?next=${encodeURIComponent(next)}` }
		});
		if (error) {
			return fail(error.status === 429 ? 429 : 400, {
				step: resent ? ('code' as const) : ('email' as const),
				email: parsed.data,
				next,
				error: sendErrorMessage(error)
			});
		}

		return { step: 'code' as const, email: parsed.data, next, resent };
	},

	/** Signs in with the code from the email (needed in the installed iOS app, where links open in Safari). */
	verify: async ({ request, locals: { supabase } }) => {
		const form = await request.formData();
		const address = String(form.get('email') ?? '').trim();
		const next = safeRedirectPath(String(form.get('next') ?? ''));

		const parsed = z
			.object({ email, code })
			.safeParse({ email: address, code: String(form.get('code') ?? '').replace(/\s+/g, '') });
		if (!parsed.success) {
			return fail(400, { step: 'code' as const, email: address, next, error: parsed.error.issues[0]?.message });
		}

		const { error } = await supabase.auth.verifyOtp({
			email: parsed.data.email,
			token: parsed.data.code,
			type: 'email'
		});
		if (error) {
			return fail(400, {
				step: 'code' as const,
				email: address,
				next,
				error: 'That code didn’t work. It may have expired, so request a new email if needed.'
			});
		}

		redirect(303, next);
	}
} satisfies Actions;
