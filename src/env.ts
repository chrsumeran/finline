import { defineEnvVars } from '@sveltejs/kit/env';
import { z } from 'zod';

// Typed, validated environment variables (read via `$app/env/public` and `$app/env/private`).
// Variables for later phases (VAPID) are added here when they are first used.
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
	},
	ANTHROPIC_API_KEY: {
		schema: (value) => value || undefined,
		description:
			'Anthropic API key for suggesting tags from photos. Server only, never sent to the browser. Leave it unset to turn the suggestions off.'
	},
	ANTHROPIC_MODEL: {
		schema: (value) => value || 'claude-sonnet-5-5',
		description: 'The Claude model that suggests tags from photos. Defaults to claude-sonnet-5-5.'
	}
});
