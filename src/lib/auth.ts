import type { SupabaseClient } from '@supabase/supabase-js';

/** The signed-in user, as verified from the session JWT. */
export type AuthUser = { id: string; email: string | null };

/** Routes that work without a session: sign-in, the email link handler and share links. */
export function isPublicPath(pathname: string): boolean {
	return pathname === '/login' || pathname.startsWith('/auth/') || pathname.startsWith('/s/');
}

/**
 * Where to send the user after signing in. Only same-origin paths are allowed,
 * so a crafted `?next=` link can't bounce someone to another site.
 */
export function safeRedirectPath(value: string | null | undefined, fallback = '/'): string {
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
		return fallback;
	}
	try {
		const base = 'http://app.invalid';
		const url = new URL(value, base);
		if (url.origin !== base) return fallback;
		return url.pathname + url.search + url.hash;
	} catch {
		return fallback;
	}
}

/**
 * Verifies the session JWT with `getClaims()` (Supabase's recommended server-side check)
 * and returns the user, or null when signed out or the token is invalid.
 * May refresh an expiring session, which writes new auth cookies.
 */
export async function getVerifiedUser(supabase: Pick<SupabaseClient, 'auth'>): Promise<AuthUser | null> {
	const { data, error } = await supabase.auth.getClaims();
	if (error || !data?.claims?.sub) return null;
	return { id: data.claims.sub, email: data.claims.email ?? null };
}
