import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthUser } from '#lib/auth.js';
import type { Database } from '#lib/database.types.js';
import type { FishListItem } from '#lib/fish.js';
import type { SpawnListItem } from '#lib/spawns.js';
import type { Theme } from '#lib/theme.js';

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
			/** The appearance from the `theme` cookie: `system` follows the device. */
			theme: Theme;
		}
		// interface Error {}
		interface PageData {
			/** Pages below a section (a fish, a spawn) name themselves for the desktop breadcrumb. */
			crumbs?: { label: string; href?: string }[];
			/** Every fish, loaded once for all pages under /fish: the Fish page and the sidebar's list. */
			fishList?: FishListItem[];
			/** Every spawn, loaded once for all pages under /spawns: the Spawns page and the sidebar's list. */
			spawnList?: SpawnListItem[];
			/** On a page that doesn't exist: how Fish, Spawns and Logs stand ("14 active"), by address. */
			sectionNotes?: Record<string, string>;
			/** A page that fills the window edge to edge, as the tank editor does, without the page's margins. */
			workspace?: boolean;
		}
		interface PageState {
			/** Set when arriving from an upload, so the photo page suggests tags straight away. */
			suggestTags?: boolean;
		}
		// interface Platform {}
	}
}

export {};
