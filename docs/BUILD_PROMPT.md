# Build prompt: Betta breeding app

You are building a personal web app for a betta fish hobbyist who breeds his own fish. It tracks fish, photos, spawns and care, predicts *potential* breeding outcomes (not exact results), and uses AI to suggest color/fin tags from photos. Keep it simple. Do not add tables, services or dependencies beyond what is listed here without asking first.

## Stack

- SvelteKit (Svelte 5 runes) + TypeScript, `adapter-auto`, deployed on Vercel
- Tailwind CSS (latest)
- Supabase: Postgres, Auth (email magic link), Storage, Edge Functions, Cron
- `@supabase/supabase-js` + `@supabase/ssr` (session handled in `hooks.server.ts`)
- `@anthropic-ai/sdk` for photo analysis (server-side only)
- `zod` for validating AI output and form input
- `vitest` for unit tests (predictor + pedigree logic)
- Installable PWA: web manifest, icons, SvelteKit service worker

## Environment variables

```
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=      # server only
ANTHROPIC_API_KEY=              # server only, never sent to the browser
ANTHROPIC_MODEL=claude-sonnet-5-5
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
```

## Database

Use `schema.sql` (provided alongside this prompt) as `supabase/migrations/0001_init.sql`, unchanged. Generate TypeScript types with the Supabase CLI into `src/lib/database.types.ts`.

Key points of the schema:
- `fish` holds confirmed traits. Hidden genes go in `carries text[]` (e.g. `{double_tail}`).
- A bred fish's parents come from `fish.spawn_id → spawns.sire_id / dam_id`. Bought fish have `source` and no spawn.
- A planned pairing is a `spawns` row with `status = 'planned'`.
- `photos.ai_tags` stores the raw AI suggestion. Confirmed values are written to `fish` only after the user approves them.
- All tables use RLS (`user_id = auth.uid()`). Photos live in the private `fish-photos` bucket at `{user_id}/{fish_id}/{uuid}.jpg`; show them with signed URLs.

## Trait library — `src/lib/traits.ts`

Single source of truth for allowed trait values (the DB stores plain text). Each entry has `value`, `label`, and for genes an inheritance type: `mendelian`, `incomplete`, `polygenic` or `unstable`.

- tail_type: halfmoon, super_delta, delta, veiltail, crowntail, rosetail, round, plakat (traditional), halfmoon_plakat
- fin_length: long, short
- color: steel_blue, royal_blue, turquoise, red, black, white, yellow, orange, cambodian, copper, other
- pattern: solid, bicolor, butterfly, marble, koi, dragon, mask, grizzle, other
- double_tail: boolean

## Breeding predictor — `src/lib/predictor.ts`

Pure TypeScript, no network, fully unit-tested. Input: two fish (sire, dam) with their traits and `carries`. Output: a list of

```ts
type Outcome = {
  trait: string;
  result: string;          // e.g. "Double tail", "Royal blue"
  probability?: number;    // only for 'calculated'
  confidence: 'calculated' | 'estimate' | 'unpredictable';
  note: string;            // plain-language explanation
};
```

Rules:
- **Double tail (recessive, calculated).** DT fish = dt/dt. Fish with `double_tail` in `carries` = Dt/dt. Others are treated as non-carriers, and the note says "assuming no hidden double tail gene". Show the % of DT fry and the % of carriers.
- **Blue spread (incomplete dominance, calculated).** steel_blue = BB, royal_blue = Bb, turquoise = bb. Steel × turquoise → 100% royal. Royal × royal → 25% steel, 50% royal, 25% turquoise. Skip this gene if either parent isn't one of these three colors.
- **Fin length (estimate).** Long × short: first generation mostly short-to-medium fins carrying long fin; long fins return in the next generation. Do not show percentages.
- **Tail shape and spread (polygenic, estimate).** Qualitative only ("good spread likely", "mix of delta and super delta", etc.).
- **Marble / koi (unpredictable).** Always flag "colors may change over the fish's life; outcomes can't be predicted".
- Never present an estimate as a percentage.

Required tests: steel × turquoise, royal × royal, DT × non-carrier (0% DT, 100% carriers), DT × carrier (50% DT), carrier × carrier (25% DT), marble parent flagged unpredictable.

## Pedigree — `src/lib/pedigree.ts`

- Build ancestors by walking `fish → spawn → sire/dam`, up to 3 generations.
- Pair planner: if the two fish share an ancestor, show a warning naming the relationship (parent–child, full siblings, half siblings, cousins).
- **Carrier inference.** When a fish bred from a spawn is marked `double_tail = true`, show a confirm dialog: "Both parents must carry double tail — mark them as carriers?" On confirm, add `double_tail` to `carries` for any parent that isn't already DT. Offspring of a DT parent are automatically marked as carriers when created from a spawn.

## Photo analysis

Client:
1. Pick or capture a photo (`<input type="file" accept="image/*" capture="environment">`), with a short tips panel: plain background, consistent light, flash off, side profile.
2. Resize in the browser to a max of 1024px on the longest side (JPEG, ~0.85 quality).
3. Upload to Storage, insert a `photos` row, then `POST /api/analyze { photoId }`.

Server (`src/routes/api/analyze/+server.ts`):
- Verify the user owns the photo. Download it with the user's session, send it as base64 to the Anthropic Messages API using `ANTHROPIC_MODEL`.
- The prompt includes the allowed values from `traits.ts` and asks for **JSON only** in this shape:

```json
{
  "tail_type": { "value": "halfmoon", "confidence": "high" },
  "fin_length": { "value": "long", "confidence": "high" },
  "double_tail": { "value": false, "confidence": "high" },
  "color": { "value": "royal_blue", "alternatives": ["steel_blue"], "confidence": "medium" },
  "pattern": { "value": "solid", "confidence": "high" },
  "palette": { "body": "#1f4fa8", "fins": "#2a5fc4", "accent": "#c43a2a", "iridescence": "#7fd3ff" },
  "notes": "Blue tone varies with lighting; steel vs royal uncertain."
}
```

- `value` may be `"unsure"`. Strip code fences, validate with zod, store in `photos.ai_tags` and `photos.ai_model`.
- Never write to `fish` from the server.

Review UI: show each suggested tag with its confidence and any alternatives. The user accepts, edits or skips each one, then saves. Saving updates `fish` and sets `photos.reviewed = true`.

## Pages (mobile-first, bottom tab bar)

- `/` **Home:** due and upcoming reminders, active spawns with their current stage, grid of active fish.
- `/fish`, `/fish/new`, `/fish/[id]`: fish profile with the latest photo, a dated photo timeline, traits, carries, parents/pedigree, care logs, and "Add photo".
- `/spawns`, `/spawns/new`: **Pair planner** — pick sire and dam, see predictor outcomes grouped by confidence, plus any inbreeding warning. Save as a planned spawn.
- `/spawns/[id]`: stage timeline. Each tap advances the status and sets the date. "Add fry" creates a batch of fish linked to the spawn.
- `/logs`: quick-add a care log (water change, feeding, health, note), for one fish or general.
- `/settings`: enable notifications, sign out.

## Reminders

When a spawn advances, create reminders from editable defaults in `src/lib/spawnDefaults.ts`:
- spawned → "Check for hatching" in 2 days
- hatched → "Fry should be free-swimming — remove the male" in 3 days
- free_swimming → "Start live/small foods" in 2 days
- growing_out → "Check fry for jarring males" in 8 weeks

Reminders show in-app immediately. Push sending is phase 5.

## Build in phases (stop for review after each)

1. Project setup, Tailwind, Supabase auth + SSR session, migration, generated types, PWA shell.
2. Fish CRUD, photo upload to Storage, photo timeline.
3. `/api/analyze` + tag review UI.
4. Spawns, pair planner, `predictor.ts` + `pedigree.ts` with tests, carrier inference.
5. Reminders, plus web push: store subscriptions in `push_subscriptions`; Supabase Edge Function `send-reminders` (using `npm:web-push`) runs every 10 minutes via Supabase Cron, sends due unsent reminders, and sets `sent_at`.

## Design

Calm, cozy aquarium feel: soft blues and teals, rounded cards, generous spacing, works in light and dark mode. Fish photos are the hero of every fish card. Large tap targets for one-handed use at the fish rack.

## Future feature (do NOT build now, but don't block it)

**Aquarium view:** a cute animated tank where each active fish appears as a stylized replica, drawn procedurally (SVG or canvas) from its confirmed traits and the `palette` colors from its latest reviewed photo. Tail type picks the fin shape, double tail splits the caudal fin, plakats get short fins, and patterns are drawn as overlays. Fish swim with a gentle body wave and flowing fins; tapping one opens its profile. Males are shown in divided sections, like a real setup. This is why the AI output includes `palette` — keep storing it.
