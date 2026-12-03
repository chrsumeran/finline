# Finline

A personal web app for breeding betta fish: track fish, photos, spawns and care, predict _potential_
breeding outcomes, get AI-suggested color and fin tags from photos, and get reminded of each spawn's
next step. Installable as a PWA.

The full spec is in [docs/BUILD_PROMPT.md](docs/BUILD_PROMPT.md). It was built in five phases, all
done:

1. Project setup, Tailwind, Supabase auth + SSR session, migration, generated types, PWA shell
2. Fish CRUD, photo upload to Storage, photo timeline, care logs
3. `/api/analyze` + tag review UI
4. Spawns, pair planner, `predictor.ts` + `pedigree.ts` with tests, carrier inference
5. Reminders and web push

**Stack:** SvelteKit 3 (Svelte 5 runes) + TypeScript · Tailwind CSS 4 · shadcn-svelte (bits-ui) · Supabase (Postgres, Auth,
Storage, Edge Functions, Cron) · zod · Vitest · Vercel

## Local development

Needs Node 22.17+, pnpm, Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development).

```sh
pnpm install
pnpm db:start           # local Supabase in Docker; applies supabase/migrations
cp .env.example .env    # fill PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY from `supabase status`
pnpm dev                # http://localhost:5173
```

`ANTHROPIC_API_KEY` and `VAPID_PUBLIC_KEY` are optional. Without them, tag suggestions and
notifications are off and the rest of the app works. See [Photo tags](#photo-tags) and
[Reminders and web push](#reminders-and-web-push).

Locally, sign-in emails never leave your machine. Open Mailpit at <http://127.0.0.1:54324> to click
the link or copy the code.

For something to look at, `pnpm db:seed` fills the account `sample@example.com` with sample data:
16 fish over three generations with drawn photos, a spawn at every stage, care logs, reminders due
today and later, and photos whose suggested tags are waiting for review. Sign in as that address. To
fill another account, pass `--email you@example.com`. `--reset` replaces what the account already
has. Dates are relative to the day you run it, and `pnpm db:reset` clears it all.

| Script                       | What it does                                              |
| ---------------------------- | --------------------------------------------------------- |
| `pnpm dev`                   | Dev server                                                |
| `pnpm check`                 | Type-check the app and the service worker                 |
| `pnpm test`                  | Unit tests                                                |
| `pnpm build`                 | Production build                                          |
| `pnpm db:start` / `db:stop`  | Start or stop local Supabase                              |
| `pnpm db:reset`              | Recreate the local database from the migrations           |
| `pnpm db:seed`               | Fill a local account with sample data (see above)         |
| `pnpm db:types`              | Regenerate `src/lib/database.types.ts` from the local DB |

## How sign-in works

Email only, no passwords. Every sign-in email contains a **link** and a **6-digit code**:

- The link (`/auth/confirm?token_hash=…`) works in any browser.
- The code is for the app installed on an iPhone home screen. iOS opens email links in Safari, which
  doesn't share cookies with the installed app, so you type the code into the app instead.

`src/hooks.server.ts` builds a Supabase client from each request's cookies, verifies the session with
`getClaims()`, and redirects signed-out visitors to `/login` (API routes get a 401 instead). All data
access goes through that client, so row level security applies to every query.

## Photo tags

After a photo is uploaded, `/api/analyze` sends it to Claude (`src/lib/server/analyze.ts`) and stores
the suggestion on the photo (`ai_tags`, `ai_model`). Nothing changes on the fish until you review the
tags and save them. Reopening a photo doesn't ask again.

- The model is `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`), at low effort: tagging one photo is a
  quick visual call. The answer has to fit a zod schema (`src/lib/analysis.ts`); one that doesn't is
  never stored.
- If the model declines a photo, the API retries it on its recommended fallback model, where it has
  one (`fallbacks: 'default'`, the `server-side-fallback-2026-07-01` beta). If that declines too, the
  photo page says the photo couldn't be tagged.
- Without `ANTHROPIC_API_KEY`, the photo page says suggestions are off, and you tag fish by hand.

## Reminders and web push

Moving a spawn to its next stage schedules that stage's reminders (`src/lib/spawnDefaults.ts`), for
example _Start live/small foods_ two days after the fry are free-swimming. Home lists them under Today
and Coming up. With notifications on, they also arrive on your devices:

- **Settings → Notifications** turns them on, one device at a time. On iPhone and iPad they need the
  installed app (Share → _Add to Home Screen_) and iOS 16.4 or later.
- Every 10 minutes, Supabase Cron calls the `send-reminders` Edge Function. It marks each due
  reminder as sent before sending it, so none goes out twice, pushes it to its owner's devices, and
  forgets devices the push service reports gone.
- Without `VAPID_PUBLIC_KEY`, Settings says notifications aren't set up, and reminders stay on Home.

**Keys.** Pushes are signed with a VAPID key pair. Generate one with Node, no packages needed:

```sh
node -e "crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']).then(async(k)=>{const j=await crypto.subtle.exportKey('jwk',k.privateKey);console.log('VAPID_PUBLIC_KEY='+Buffer.from(await crypto.subtle.exportKey('raw',k.publicKey)).toString('base64url'));console.log('VAPID_PRIVATE_KEY='+j.d)})"
```

The app needs only the public key. The function needs both halves and `VAPID_SUBJECT`, a `mailto:` or
`https:` address push services can contact you at. Keep the pair: after a change, each device has to
turn notifications off and on again.

**Locally:**

1. Put the public key in `.env`, and all three variables in `supabase/functions/.env` (gitignored).
2. Serve the function: `supabase functions serve --env-file supabase/functions/.env`
3. Send whatever is due:
   ```sh
   eval "$(supabase status -o env | grep '^SERVICE_ROLE_KEY=')"
   curl -X POST http://127.0.0.1:54321/functions/v1/send-reminders -H "Authorization: Bearer $SERVICE_ROLE_KEY"
   ```
   The local cron job does nothing until it has the Vault secrets from step 3 below. To have it run
   every 10 minutes, create them with `http://kong:8000` as `project_url` and the local
   `SERVICE_ROLE_KEY`.

**Hosted:**

1. Deploy the function and give it the keys:
   ```sh
   supabase functions deploy send-reminders
   supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:you@example.com
   ```
   `supabase/config.toml` turns off the gateway's JWT check for this function (`verify_jwt = false`):
   the function checks for the service role key itself.
2. `supabase db push` applies `supabase/migrations/0002_send_reminders_cron.sql`, which turns on
   `pg_cron` and `pg_net` and schedules the job.
3. Give the job the project URL and service role key, in the SQL editor:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   select vault.create_secret('<service role key>', 'service_role_key');
   ```
   Use the legacy `service_role` JWT (Project Settings → API Keys → _Legacy API keys_). The function
   compares it with its own `SUPABASE_SERVICE_ROLE_KEY`, so a new `sb_secret_…` key is refused.
4. Add `VAPID_PUBLIC_KEY` to Vercel.

To see whether it runs: `select status, return_message from cron.job_run_details order by start_time
desc limit 5;` shows the job's runs, and `select status_code, content from net._http_response order
by created desc limit 5;` shows what the function answered.

## Deploying (Supabase + Vercel)

1. **Create the database.** In a hosted Supabase project, push the schema:
   ```sh
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
2. **Authentication → URL Configuration.** Set _Site URL_ to the production URL (for example
   `https://your-app.vercel.app`) and add `https://your-app.vercel.app/**` to _Redirect URLs_.
3. **Authentication → Email Templates.** Paste `supabase/templates/magic_link.html` into _Magic Link_
   and `supabase/templates/confirmation.html` into _Confirm signup_. The default templates have no
   code and only work when the link is opened in the same browser. In the Email provider's
   settings, keep _Email OTP Length_ at 6: the app's code field has six boxes.
4. **Sign in once, then turn off sign-ups** (Authentication → Sign In / Providers → _Allow new users
   to sign up_). Otherwise anyone who finds the URL can create an account and spend your Anthropic
   credits on photo analysis.
5. **Vercel.** Import the repo and add the environment variables from `.env.example`.
6. **Reminders.** Deploy the Edge Function and give the cron job its secrets: see _Hosted_ under
   [Reminders and web push](#reminders-and-web-push).

Supabase's built-in email sender is rate-limited and only delivers to your project's team members,
which is fine for a personal app. Set up custom SMTP (Authentication → SMTP Settings) if you need more.

**Install the app:** on iPhone, open the site in Safari → Share → _Add to Home Screen_. On Android,
Chrome offers _Install app_. The service worker caches only the app shell (scripts, styles, icons).
Your data is always loaded fresh, and an offline page shows when there's no connection.

## Project layout

```
src/
  env.ts               typed, validated environment variables
  hooks.server.ts      per-request Supabase client, auth guard, theme and time zone cookies
  service-worker/      app-shell cache, offline page, reminder notifications
  lib/
    auth.ts            session check and safe post-login redirects
    supabase.ts        browser client (for direct uploads to Storage)
    database.types.ts  generated with `pnpm db:types`
    traits.ts          the trait library: tail types, fin lengths, colors, patterns, double tail
    fish.ts            fish form schema, trait summaries, list types
    photos.ts          resizing and storage paths for uploads
    analysis.ts        the tag suggestion schema, and reading the model's answer
    care.ts            care log kinds and form schema
    spawns.ts          spawn stages, key dates, stage forms
    spawnDefaults.ts   the reminders each stage schedules: titles and timings
    reminders.ts       scheduling and grouping reminders for Home
    predictor.ts       possible outcomes of a pairing
    pedigree.ts        pedigree trees from spawns
    push.ts            web push on this device: support check, turn on, turn off
    format.ts          dates, times and ages in the user's time zone
    tanks/             the tank planner: its pieces (catalog.ts), layouts, starting points, betta checks
    tanks3d/           the planner's 3D view in three.js: the tank, a model of each piece, the editor
    theme.ts, today.ts, nav.ts, ids.ts, utils.ts
    server/            analyze.ts (the Claude call), lineage.ts (pedigrees, carriers), photos.ts (signed URLs),
                       tanks.ts (tank previews)
    hooks/             IsMobile, which the sidebar uses to switch to a sheet under 768px
    components/        app components: AppSidebar with FishPanel and SpawnPanel, TabBar, TagReview, …
    components/ui/     shadcn-svelte components
  routes/
    login/, auth/      sign-in
    (app)/             signed-in pages: Home, fish/, spawns/, logs/, tanks/, settings/
    api/analyze/       tag suggestions for one photo
    api/push/          saves or forgets this device's push subscription
    api/tanks/         saves a tank as the planner changes it, with a preview picture
scripts/
  seed.mjs             sample data for a local account (`pnpm db:seed`)
  sample-photo.mjs     draws the sample photos from each fish's traits
supabase/
  migrations/0001_init.sql               the schema from the spec, unchanged
  migrations/0002_send_reminders_cron.sql   the cron job that calls send-reminders
  functions/send-reminders/              sends due reminders as web pushes
  templates/                             sign-in email templates
  config.toml                            local stack config
```

Unit tests sit beside the modules they cover (`*.spec.ts`).

## Conventions

- Import app code with `#lib/…` and a `.js` extension (SvelteKit 3 replaced `$lib`), e.g.
  `import { safeRedirectPath } from '#lib/auth.js'`.
- Declare environment variables in `src/env.ts` (validated with zod), then import them from
  `$app/env/public` or `$app/env/private`.
- The UI is built from shadcn-svelte components (`src/lib/components/ui`, "vega" style, Phosphor
  icons). Use one wherever shadcn-svelte has it, e.g. `import { Button } from
  '#lib/components/ui/button/index.js'`, `import * as Card from '#lib/components/ui/card/index.js'`.
  The tab bar is the only hand-built piece, because shadcn-svelte has no bottom navigation.
  - Add one with `pnpm dlx shadcn-svelte@1.8.2 add <name> -y --no-deps-install`. Never run
    `shadcn-svelte init`, which rewrites `layout.css`. Check `package.json` afterwards: the CLI may
    pin an older `tailwind-variants`.
  - The components are our code, so small changes are fine. Ours so far: buttons, text fields,
    selects and code slots grow to 44px on touch screens (`pointer-coarse:`), Apple's minimum tap
    size, and code slots shrink again on phones too narrow for six. Icons inside the components
    carry `aria-hidden="true"`, since Phosphor draws them as images.
- Navigation: phones get the bottom tab bar (Home, Fish, Spawns, Logs, Tanks), and Settings opens
  from a button on Home. From 768px, the sidebar follows shadcn's sidebar-09: a rail of section
  icons. From 1024px, Fish and Spawns add their list beside the pages (`FishPanel`, `SpawnPanel`);
  the header's toggle or Cmd/Ctrl+B hides it, and whether it's open is kept in the `sidebar_state`
  cookie, read in `src/routes/+layout.server.ts`. The tank planner fills the window instead of
  scrolling: its page data sets `workspace: true`, and the layout drops its padding.
- The fish and spawn lists are layout data (`fishList`, `spawnList`), shared by the list pages and
  the sidebar, and they don't reload when you move between fish. Form actions refresh them. Anything
  that changes fish, photos or spawns another way must refresh too (`goto(…, { refreshAll: true })`
  or `refreshAll()` from `$app/navigation`), as the photo upload does.
- The theme lives in `src/routes/layout.css` as shadcn-svelte's tokens: zinc neutrals, one teal
  accent (`primary`), the system font and a 0.5rem radius. Components use the role names
  (`bg-background`, `bg-card`, `text-muted-foreground`, `bg-primary`, `border-border`,
  `bg-sidebar`, …), which switch between light and dark, so pages rarely need `dark:` colors.
  Text field borders (`--input`) keep 3:1 contrast so fields stay easy to find.
- Icons are Phosphor components, imported one by one: `import FishSimpleIcon from
  'phosphor-svelte/lib/FishSimpleIcon'`. Pass `aria-hidden="true"` when an icon sits next to text.
- Join classes with `cn()` from `#lib/utils.js`.
- Dark mode follows the device unless Settings pins a theme. The choice is a per-device `theme`
  cookie that `hooks.server.ts` renders as `class="light"` or `class="dark"` on `<html>`.
