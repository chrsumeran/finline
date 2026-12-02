import { createServerClient } from '@supabase/ssr';
import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { getVerifiedUser, isPublicPath, safeRedirectPath } from '#lib/auth.js';
import type { Database } from '#lib/database.types.js';
import { parseTheme, THEME_COOKIE, themeClass } from '#lib/theme.js';
import { isTimeZone, TIME_ZONE_COOKIE } from '#lib/today.js';

export const handle: Handle = async ({ event, resolve }) => {
	const timeZone = event.cookies.get(TIME_ZONE_COOKIE);
	event.locals.timeZone = isTimeZone(timeZone) ? timeZone : 'UTC';
	event.locals.theme = parseTheme(event.cookies.get(THEME_COOKIE));

	// One client per request, acting as the signed-in user so RLS applies to every query.
	event.locals.supabase = createServerClient<Database>(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
		cookies: {
			getAll: () => event.cookies.getAll(),
			setAll: (cookiesToSet, headers) => {
				for (const { name, value, options } of cookiesToSet) {
					event.cookies.set(name, value, { ...options, path: '/' });
				}
				// Supabase sends no-store headers with the first auth cookie write, so a CDN
				// can never cache one user's session and serve it to someone else.
				if (Object.keys(headers).length > 0) event.setHeaders(headers);
			}
		}
	});

	// Verify the session before anything renders, so a token refresh can still set cookies.
	const user = await getVerifiedUser(event.locals.supabase);
	event.locals.user = user;

	const { pathname, search, searchParams } = event.url;

	if (!user && !isPublicPath(pathname)) {
		if (pathname.startsWith('/api/')) {
			return Response.json({ error: 'Not signed in' }, { status: 401 });
		}
		const next = pathname + search;
		redirect(303, next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`);
	}

	if (user && pathname === '/login') {
		redirect(303, safeRedirectPath(searchParams.get('next')));
	}

	// Put a pinned theme on <html> before the first paint. Read it late: the Settings
	// action may have just changed it for this very response.
	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%app.theme%', themeClass(event.locals.theme))
	});
};
