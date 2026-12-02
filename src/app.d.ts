import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthUser } from '#lib/auth.js';
import type { Database } from '#lib/database.types.js';

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			/** Request-scoped Supabase client acting as the signed-in user (RLS applies). */
			supabase: SupabaseClient<Database>;
			/** The signed-in user, verified in `hooks.server.ts`; null when signed out. */
			user: AuthUser | null;
			/** The browser's time zone from the `tz` cookie, or `UTC` until the browser has sent it. */
			timeZone: string;
		}
		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
