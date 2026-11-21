# Your Coding Bro QR

Dynamic QR codes with privacy-friendly scan analytics, built for **qr.yourcodingbro.com**.

Every QR code encodes a permanent redirect URL such as
`https://qr.yourcodingbro.com/r/a8K2mP7xQs`. The owner can change the destination at any time
without reprinting the code, switch the redirect on or off, download the code as PNG/SVG, and see
human (non-bot) visitor statistics.

The UI is Hungarian; code, database and docs are English. All UI strings live in
`src/config/messages.ts` so an i18n layer can be added later.

## Technology stack

Next.js 16 (App Router, Cache Components, `proxy.ts`), React 19, TypeScript (strict), Tailwind CSS v4,
shadcn/ui (Radix, Nova preset, rebranded tokens), Lucide icons, Supabase (Postgres, Auth, RLS,
SQL migrations) via `@supabase/supabase-js` + `@supabase/ssr`, Zod, React Hook Form, Recharts,
qr-code-styling, nanoid, bowser, isbot, `@vercel/functions`, Vitest + React Testing Library +
PGlite (in-process Postgres for database tests), Playwright, ESLint, Prettier. Deployed on Vercel.

## Project structure

```
src/
  app/
    (auth)/login, (auth)/register     login and registration
    (dashboard)/layout.tsx            shared shell for /dashboard/** and /settings
    (dashboard)/dashboard/...         overview, QR list, new, detail, analytics
    (dashboard)/settings              account + logout
    auth/confirm/route.ts             Supabase email-confirmation callback
    auth/callback/route.ts            OAuth (Google) callback: code -> session
    r/[slug]/route.ts                 public redirect (thin wrapper)
    privacy, page.tsx                 public pages
  components/ui                       shadcn/ui components
  components/{brand,layout}           logo, dashboard nav, user menu
  components/*.tsx                    reusable, domain-independent UI (copy button, colour input, ...)
  config/env.ts                       public env validation (Zod)
  config/server-env.ts                server-only secrets (Secret key, analytics secret)
  config/messages.ts                  Hungarian UI copy
  features/auth                       DAL (requireUser), schemas, server actions, form
  features/qr-codes                   QR creation, editing, styling, preview and download
  features/analytics                  scan statistics: queries (analytics RPCs), charts, visitor table
  lib/analytics                       visitor hash, identification, UA parsing, scan recording
  lib/qr                              slug generation, destination validation, QR styling
  lib/redirect/handle-qr-redirect.ts  redirect logic (dependency-injected, unit tested)
  supabase/{browser,server}.ts        publishable-key clients (browser, authenticated SSR + RLS)
  supabase/admin.ts                   secret-key client (server-only, bypasses RLS)
  types/database.ts                   Supabase types
  proxy.ts                            session refresh + optimistic route protection
supabase/migrations                   schema, indexes, RLS, functions
tests/unit                            unit and component tests (mirrors src/ paths)
tests/integration/db                  migration/RLS/analytics tests (PGlite)
tests/e2e                             Playwright tests
```

## Installation

Requirements: Node.js 22+, npm. For the local Supabase stack you also need Docker.

```bash
npm install
cp .env.example .env.local   # then fill in the values
```

## Environment variables

| Variable                               | Scope       | Purpose                                                                |
| -------------------------------------- | ----------- | ---------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | public      | Supabase project URL                                                   |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public      | Supabase Publishable key (`sb_publishable_…`), browser + SSR clients   |
| `SUPABASE_SECRET_KEY`                  | server only | Supabase Secret key (`sb_secret_…`), only for `src/supabase/admin.ts`  |
| `ANALYTICS_HASH_SECRET`                | server only | HMAC key for anonymous visitor identifiers (≥ 32 chars)                |
| `NEXT_PUBLIC_QR_BASE_URL`              | public      | Base URL encoded into QR codes, default `https://qr.yourcodingbro.com` |

The project uses Supabase's current API keys, not the legacy JWT-based keys. Validation rejects
anything that is not an `sb_publishable_…` / `sb_secret_…` key, which also stops a Secret key
from being pasted into the public variable by mistake.

### Publishable key vs. Secret key

- The **Publishable key** is safe in browser code. The browser client (`src/supabase/browser.ts`),
  the authenticated SSR client (`src/supabase/server.ts`) and `proxy.ts` use it; all requests run
  as the signed-in user and are restricted by RLS. All dashboard operations use this path.
- The **Secret key** is privileged: it acts as the `service_role` database role and **bypasses
  RLS**. It is read only in `src/config/server-env.ts` and used only by `src/supabase/admin.ts`,
  both guarded by `import "server-only"` (the build fails if a Client Component imports them). It
  is used only for trusted operations that have no user session: resolving public QR redirects and
  recording scan events. It must never get a `NEXT_PUBLIC_` prefix, be logged, be returned from an
  endpoint, or be committed (`.env*` files except `.env.example` are git-ignored).

Generate a strong `ANALYTICS_HASH_SECRET`:

```bash
npm run secret:generate
# or: openssl rand -base64 48
```

Variables are validated in `src/config/env.ts` (public) and `src/config/server-env.ts` (secrets). If `ANALYTICS_HASH_SECRET` is missing or too short,
redirects keep working but **no analytics are recorded and no cookie is set** (fail-safe: nothing is
ever hashed with a weak or default key). The error is logged on every affected request.

Changing `ANALYTICS_HASH_SECRET` later makes every existing visitor look new. Rotate it only on purpose.

## Supabase project setup

1. Create a Supabase project. Under **Project Settings → API Keys** copy the URL, the Publishable
   key and a Secret key into `.env.local`.
2. **Authentication → Providers → Email**: enable email/password.
3. **Authentication → URL Configuration**: set the Site URL to your app URL and add
   `https://qr.yourcodingbro.com/auth/confirm` (and `http://localhost:3000/auth/confirm`) to the
   redirect allow list.
4. Optional: set up Google sign-in (next section).
5. Apply the migrations (below).

## Google sign-in

"Folytatás Google-lel" on `/login` and `/register` is an extra option next to email/password.
The browser client starts Supabase's `google` OAuth flow with
`redirectTo = <current origin>/auth/callback`; `src/app/auth/callback/route.ts` exchanges the
returned code for a normal Supabase session cookie and redirects to `/dashboard`. Any failure
redirects to `/login?error=oauth` with a Hungarian message. Google users are ordinary Supabase
Auth users (`auth.users`), so the proxy, `requireUser()`, RLS and `qr_codes.user_id` ownership work
unchanged. No Google tokens are stored by the application, and no extra environment variables are
needed.

Manual configuration (nothing works until these are done):

1. **Google Cloud project**: in the [Google Cloud console](https://console.cloud.google.com/)
   create a project (or select an existing one) for Your Coding Bro QR.
2. **OAuth consent screen**: _Google Auth Platform → Branding / Audience_ (older consoles:
   _APIs & Services → OAuth consent screen_). Choose _External_, enter the app name, support email,
   the app home page (`https://qr.yourcodingbro.com`) and privacy policy
   (`https://qr.yourcodingbro.com/privacy`), and add `yourcodingbro.com` plus your Supabase project
   domain (`<PROJECT_REF>.supabase.co`) as authorized domains. Scopes: `openid`, `.../auth/userinfo.email`,
   `.../auth/userinfo.profile` only. While the app is in _Testing_, only listed test users can sign
   in; publish it for production.
3. **OAuth client**: _Google Auth Platform → Clients → Create client_ (older:
   _APIs & Services → Credentials → Create credentials → OAuth client ID_), application type
   **Web application**.
4. **Authorized redirect URIs**: open _Supabase Dashboard → Authentication → Providers → Google_,
   copy the **Callback URL (for OAuth)** shown there (it looks like
   `https://<PROJECT_REF>.supabase.co/auth/v1/callback`) and add exactly that URL. Google redirects
   to Supabase, not to this app.
5. **Authorized JavaScript origins**: add `http://localhost:3000` and
   `https://qr.yourcodingbro.com`. (This flow redirects server-side, so origins are not strictly
   required, but adding them keeps the client usable for Google's browser-based sign-in later.)
   Save and copy the **Client ID** and **Client Secret**.
6. **Supabase provider**: _Authentication → Providers → Google_ → enable, paste the Client ID and
   Client Secret, save.
7. **Supabase URL configuration**: _Authentication → URL Configuration_:
   - Site URL: `https://qr.yourcodingbro.com`
   - Redirect URLs (add each):
     - `http://localhost:3000/auth/callback`
     - `https://qr.yourcodingbro.com/auth/callback`
     - Vercel previews, if you use them: `https://*-<vercel-team-slug>.vercel.app/auth/callback`
       (Supabase supports `*` wildcards; use your team's preview domain pattern).
     - Keep the existing `/auth/confirm` entries for email confirmation.
       The local Supabase stack already allows the localhost callback in `supabase/config.toml`.
8. **Where the Client Secret lives**: the Google Client Secret belongs **only** in the Supabase
   Google provider settings. Never put it in `.env*`, Vercel environment variables or any
   `NEXT_PUBLIC_` variable: the app never needs it, and a `NEXT_PUBLIC_` value is shipped to every
   browser.

If an email/password account already exists for the same Google email, Supabase links the Google
identity to that existing user when the email is verified, so it keeps the same `user_id` and QR
codes.

## Running migrations

Local stack (Docker required):

```bash
npm run db:start     # supabase start
npm run db:reset     # recreate the local DB and apply supabase/migrations
```

### Applying migrations to the linked remote project

1. Link the project once (prompts for your Supabase login and database password; nothing is stored
   in `package.json`):

   ```bash
   npx supabase link --project-ref <PROJECT_REF>
   ```

2. Apply all pending migrations from `supabase/migrations/` to the linked project:

   ```bash
   npm run db:migrate
   ```

`db:migrate` runs `supabase db push` with the locally installed CLI. It only applies migrations that
the remote database has not recorded yet, and it never resets the database.

## Generating Supabase types

```bash
npm run db:types          # from the local stack
npm run db:types:remote   # from the linked project
```

`src/types/database.ts` is committed. It was written to match the migration exactly; regenerate it
with the commands above after every schema change.

## Local development

```bash
npm run db:start      # local Supabase (prints the URL, Publishable key and Secret key)
npm run dev           # http://localhost:3000
```

For local testing of the redirect, set `NEXT_PUBLIC_QR_BASE_URL=http://localhost:3000` so generated
QR codes point to your machine. Vercel geolocation headers are absent locally; location fields are
then stored as `null`.

## Testing

```bash
npm test                 # Vitest: unit, component and database tests
npm run typecheck
npm run lint
npm run format:check
```

Database tests (`tests/integration/db`) apply the real migrations to PGlite, an in-process PostgreSQL 17 build,
with a small stub for Supabase's `auth` schema and roles (`tests/integration/db/supabase-stub.sql`). They cover
constraints, RLS, privileges, atomic recording and all analytics functions. PGlite has a single
connection, so the "concurrent scans" test runs the calls through one connection; the race-safety
itself comes from PostgreSQL's `INSERT … ON CONFLICT DO UPDATE` row locking.

End-to-end tests need a running Supabase backend and a dev server whose
`NEXT_PUBLIC_QR_BASE_URL` matches the test base URL:

```bash
npx playwright install chromium   # first time only
npm run db:start && npm run db:reset
E2E=1 npm run test:e2e           # PowerShell: $env:E2E=1; npm run test:e2e
```

## Production build

```bash
npm run build
npm start
```

## Vercel deployment

1. Import the repository in Vercel (framework preset: Next.js, install command `npm install`).
2. Add all environment variables for Production (and Preview if used). Mark
   `SUPABASE_SECRET_KEY` and `ANALYTICS_HASH_SECRET` as sensitive.
3. Apply migrations to the production database with `npm run db:push` before the first deploy.
4. Deploy. The `/r/[slug]` route is dynamic and uses `after()` so analytics never delay the redirect.

### Connecting qr.yourcodingbro.com

1. Vercel → Project → Settings → Domains → add `qr.yourcodingbro.com`.
2. At your DNS provider create the record Vercel shows (typically
   `CNAME qr → cname.vercel-dns.com`).
3. Wait for the certificate, then set `NEXT_PUBLIC_QR_BASE_URL=https://qr.yourcodingbro.com` and redeploy.
4. Add `https://qr.yourcodingbro.com/auth/confirm` and `https://qr.yourcodingbro.com/auth/callback`
   to Supabase's redirect URLs.

## Redirect behaviour

`GET /r/[slug]`:

1. Validates the slug (`/^[A-Za-z0-9]{10}$/`); invalid → **404**, nothing recorded.
2. Looks up the QR code with the server-only Secret-key client.
3. Missing → **404**; inactive → **410**; both show a friendly Hungarian page and record nothing.
4. Re-validates the stored destination (http/https only, no redirect loops) before redirecting.
5. Classifies the request with `isbot` (a missing User-Agent is treated as a bot).
6. Humans: identifies the anonymous visitor and sets the `qr_visitor` cookie if needed.
7. Responds with **HTTP 302** and `Cache-Control: no-store`. 301/308 are never used, because browsers
   cache them permanently and would bypass destination changes and analytics.
8. Records the event in `after()`; a failed write is logged (without identifiers) and never affects
   the redirect. Database lookup failure → **503**.

Slugs are 10 characters from `0-9a-zA-Z` (nanoid). The database enforces uniqueness and format, and a
collision on insert is retried with a new slug. The slug and owner are immutable (column privileges
plus a trigger), so editing a destination never changes the QR image, the redirect URL or history.

Destination URLs must be `http:`/`https:`, may not contain credentials, and may not point at
`qr.yourcodingbro.com` (or at `/r/…` on the configured base URL). Destinations are never fetched.

## What a "scan" means

A scan event means **the redirect URL was opened**. Pointing a camera at a code without opening the
link is not counted, and the app cannot prove that someone physically scanned the printed code: a
copied link, a bookmark or a reload counts the same way. The UI calls these "megnyitás" (opening).

## Analytics definitions

Every request to an existing, active QR code creates one `qr_scan_events` row, **including bots**.
All user-facing metrics use only human events (`is_bot = false`) and are computed in PostgreSQL by
owner-checked `SECURITY INVOKER` functions:

| Metric                | Definition                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Összes megnyitás      | Count of human events for the QR code                                                                                          |
| Egyedi látogatók      | Distinct human visitors for the QR code (lifetime)                                                                             |
| Mai egyedi látogatók  | Distinct human visitors today (Europe/Budapest)                                                                                |
| Visszatérő látogatók  | Human visitors with more than one event for this QR code                                                                       |
| Napi egyedi látogatók | Per Budapest calendar day: distinct visitors that day                                                                          |
| Új látogatók          | Per Budapest day: visitors whose first-ever opening of _this_ QR code was that day (`min(scanned_at)` per QR code and visitor) |

Chart ranges are "7 nap" and "30 nap": today plus the previous 6 or 29 Europe/Budapest calendar
dates, with missing dates filled with zero. Timestamps are stored as UTC `timestamptz`; grouping and
display use Europe/Budapest.

The visitor table shows a stable per-QR label (`Látogató #A72F91`) derived from an opaque key
(`md5(qr_code_id:visitor_id)`), never the visitor UUID or hash. Opening counts there are always
QR-specific counts from `qr_scan_events`.

### `qr_visitors.scan_count` is global

`qr_visitors.scan_count` is the visitor's total human openings **across all QR codes of all
owners**. It is denormalized for quick access and is never shown as a per-QR value. For this reason
authenticated users have no direct access to `qr_visitors` at all.

### Bot events

Bot events (`is_bot = true`, `visitor_id = null`) are stored with their metadata for future reporting
and diagnostics. They never create or update visitors, never set cookies, and are excluded from every
user-facing metric, chart, visitor list and history. There is no bot UI in this version.

## Anonymous visitor recognition

- Cookie `qr_visitor` (first-party, `HttpOnly`, `Secure` in production, `SameSite=Lax`, path `/`,
  one year) holds a pseudonymous identity.
- Without a cookie, the identity is `HMAC-SHA256(secret, IP + User-Agent)`. If no IP is available
  (local development) a random value is used instead, so visitors are not merged.
- The database stores only `visitor_hash = HMAC-SHA256(secret, cookie identity)`: never the cookie
  value, the IP, or an unhashed fingerprint.

Recognition is **probabilistic**: other devices or browsers, cleared cookies and private browsing look
like new visitors; people sharing a browser profile look like one visitor; different people behind the
same NAT with the same browser build may share an identity until their cookie is set.

## Privacy

- **Raw IP addresses are never stored** or logged. The IP is only used transiently as HMAC input.
- Stored location: country, region and city from Vercel's free geolocation headers only; no
  latitude, longitude or postal code, and no external geolocation service.
- Logs contain only safe diagnostics (error codes, QR code ids); never IPs, cookies, visitor hashes or
  secrets.
- The Supabase Secret key and analytics secret live only in server-only modules (`server-only` guard).
- RLS is enabled on every table; `anon` has no table access; authenticated users can only read and
  update their own QR codes and read events of their own QR codes.
- A Hungarian privacy notice is available at `/privacy`. Review it with legal counsel before launch
  (cookie consent requirements depend on your jurisdiction and use case).

## Security notes

- Recording functions (`record_human_scan`, `record_bot_scan`) are `SECURITY INVOKER`, executable only
  by the `service_role` database role (i.e. the Secret-key client); `SECURITY DEFINER` is not used
  anywhere.
- All functions set `search_path = ''` and schema-qualify every object.
- Authentication: Supabase email/password and Google OAuth (PKCE) via `@supabase/ssr`. `proxy.ts` refreshes the session and
  redirects optimistically; every data access re-validates the user (`requireUser`) and RLS enforces
  ownership in the database.

## Known limitations

- QR styling (colours, dot/corner style, logo) is applied at download time and not persisted.
- QR codes cannot be deleted from the UI yet (deleting the user account cascades).
- No bot analytics UI, no data-retention job, no rate limiting on `/r/[slug]` (rely on Vercel's
  platform protections for now).
