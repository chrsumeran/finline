import { createBrowserClient } from '@supabase/ssr';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import type { Database } from './database.types.js';

/**
 * The browser Supabase client (a singleton that reads the session from cookies).
 * Call it only in the browser (event handlers, `onMount`), e.g. for direct uploads
 * to Storage. Server code uses `event.locals.supabase` instead.
 */
export function supabaseBrowser() {
	return createBrowserClient<Database>(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY);
}
