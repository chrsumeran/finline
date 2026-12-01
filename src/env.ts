import { defineEnvVars } from '@sveltejs/kit/env';
import { z } from 'zod';

// Typed, validated environment variables (read via `$app/env/public` and `$app/env/private`).
// Variables for later phases (Anthropic, VAPID) are added here when they are first used.
export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		static: true,
		schema: z.url(),
		description: 'Supabase project URL, e.g. https://<ref>.supabase.co (local: http://127.0.0.1:54321).'
	},
	PUBLIC_SUPABASE_ANON_KEY: {
		public: true,
		static: true,
		schema: z.string().min(1),
		description:
			'Supabase anon (or publishable) key. Safe to expose: row level security limits every user to their own rows.'
	}
});
