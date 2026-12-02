# Betta Breeder

A personal web app for breeding betta fish: track fish, photos, spawns and care, predict _potential_
breeding outcomes, and get AI-suggested color and fin tags from photos. Installable as a PWA.

The full spec is in [docs/BUILD_PROMPT.md](docs/BUILD_PROMPT.md). It's built in phases, with a review
after each one:

1. **Done:** project setup, Tailwind, Supabase auth + SSR session, migration, generated types, PWA shell
2. Fish CRUD, photo upload to Storage, photo timeline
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

Locally, sign-in emails never leave your machine. Open Mailpit at <http://127.0.0.1:54324> to click
the link or copy the code.

| Script                       | What it does                                              |
| ---------------------------- | --------------------------------------------------------- |
| `pnpm dev`                   | Dev server                                                |
| `pnpm check`                 | Type-check the app and the service worker                 |
| `pnpm test`                  | Unit tests                                                |
| `pnpm build`                 | Production build                                          |
| `pnpm db:start` / `db:stop`  | Start or stop local Supabase                              |
| `pnpm db:reset`              | Recreate the local database from the migrations           |
| `pnpm db:types`              | Regenerate `src/lib/database.types.ts` from the local DB |

## How sign-in works

Email only, no passwords. Every sign-in email contains a **link** and a **6-digit code**:

- The link (`/auth/confirm?token_hash=…`) works in any browser.
- The code is for the app installed on an iPhone home screen. iOS opens email links in Safari, which
  doesn't share cookies with the installed app, so you type the code into the app instead.

`src/hooks.server.ts` builds a Supabase client from each request's cookies, verifies the session with
`getClaims()`, and redirects signed-out visitors to `/login` (API routes get a 401 instead). All data
access goes through that client, so row level security applies to every query.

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
   code and only work when the link is opened in the same browser.
4. **Sign in once, then turn off sign-ups** (Authentication → Sign In / Providers → _Allow new users
   to sign up_). Otherwise anyone who finds the URL can create an account and, from phase 3 on,
   spend your Anthropic credits on photo analysis.
5. **Vercel.** Import the repo and add the environment variables from `.env.example`.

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
  service-worker/      app-shell cache + offline page
  lib/
    auth.ts            session check and safe post-login redirects (unit tested)
    supabase.ts        browser client (for direct uploads to Storage)
    database.types.ts  generated with `pnpm db:types`
    theme.ts           the Appearance choice: Day, Night tank or match the device (unit tested)
    today.ts           greeting and date in the browser's time zone (unit tested)
    nav.ts             the five sections, shared by the tab bar and the sidebar
    utils.ts           cn(), which joins Tailwind classes and settles conflicts
    components/        Icon, Buddy, TabBar, Sidebar, PageHeader, EmptyState, EmptyCard
    components/ui/     shadcn-svelte components, restyled to the design
  routes/
    login/, auth/      sign-in
    (app)/             signed-in pages: bottom tab bar on phones, sidebar from 1024px
supabase/
  migrations/0001_init.sql   the schema from the spec, unchanged
  templates/                 sign-in email templates
  config.toml                local stack config
```

## Conventions

- Import app code with `#lib/…` and a `.js` extension (SvelteKit 3 replaced `$lib`), e.g.
  `import { safeRedirectPath } from '#lib/auth.js'`.
- Declare environment variables in `src/env.ts` (validated with zod), then import them from
  `$app/env/public` or `$app/env/private`.
- The look is the "Planted tank" design. Its tokens live in `src/routes/layout.css`:
  - Colors switch between the Day and Night tank, so components never need `dark:` variants. They
    use shadcn-svelte's names (the comment at the top of `layout.css` maps them to the design
    canvas's): `bg-background`, `bg-card`, `bg-popover`, `text-foreground`, `text-muted-foreground`,
    `border-border`, `text-primary`, `bg-primary-soft`, `text-coral` (the betta accent),
    `bg-destructive-soft`, …
  - Type scale: `text-display`, `text-h1`, `text-h2`, `text-h3`, `text-body`, `text-caption`, in
    Nunito (loaded from Google Fonts in `app.html`; offline it falls back to the system's rounded font).
  - Shapes: `rounded-tile`, `rounded-card`, `shadow-card`, `shadow-float`, `shadow-sheet`.
- Buttons, fields, alerts, rows, avatars, empty states and toggles are shadcn-svelte components in
  `src/lib/components/ui`, restyled to the design: `import { Button } from
  '#lib/components/ui/button/index.js'`, `import * as Item from '#lib/components/ui/item/index.js'`.
  Edit them freely; they are our code, not a dependency.
  - Add one with `pnpm dlx shadcn-svelte@1.8.2 add <name>`, then restyle its classes the same way:
    the CLI writes shadcn's stock look. Never run `shadcn-svelte init`, which rewrites `layout.css`.
  - Join classes with `cn()` from `#lib/utils.js`. It knows the design's own font sizes, radii,
    shadows and easings; add a name there when `layout.css` gains one, or `cn()` may drop classes.
  - Keyboard focus shows the app's own ring from `layout.css`, so components add no focus styles.
- Icons are the design's own set: `<Icon name="fish" />` from `#lib/components/Icon.svelte`. Add new
  ones there, drawn on the same 24px grid with 1.8 strokes. shadcn-svelte components that bring an
  icon of their own use Phosphor (`phosphor-svelte`).
- Night tank follows the device unless Settings pins a theme. The choice is a per-device `theme`
  cookie that `hooks.server.ts` renders as `class="light"` or `class="dark"` on `<html>`.
