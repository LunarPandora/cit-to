# cit.to

Link shortener for **Calvin Institute of Technology**. Staff sign in, create `cit.to/<alias>`
short links with optional start/end dates, download branded QR codes, and watch
traffic per alias. Every short link resolves through a catch-all route and is
counted as a hit.

The app ships with two data sources:

| Mode | What it talks to |
| --- | --- |
| `demo` (default) | In-memory fixtures. No network, no credentials, no persistence. |
| `api` | The legacy Laravel Passport API at `https://api.calvin.ac.id`. |

---

## Screens

| Route | Purpose |
| --- | --- |
| `/` | Public landing page with live sample short links (demo mode only). |
| `/home` | Permanent redirect to `/dashboard` (legacy URL). |
| `/login` | Sign-in with Google SSO, email + password, or the demo account. |
| `/dashboard` | Signed-in overview: link table, 7/30-day hit totals, QR downloads, charts, search and filtering, create/edit/delete dialogs. |
| `/dashboard/[alias]` | Per-alias detail with daily hits, channels and referrers. |
| `/dashboard/profile` | Profile details and password change / reset request panels. |
| `/<alias>` | Catch-all redirect: resolves the slug, records the hit, then redirects. |
| `/profile` | Permanent redirect to `/dashboard/profile` (legacy URL). |

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, React Server Components, Server Actions-free REST handlers) on React 19 |
| Language | TypeScript 5, strict mode |
| Styling | Tailwind CSS 4 via `@tailwindcss/postcss`, design tokens declared with `@theme` in `app/globals.css` |
| Type | Gotham Narrow (body) and Gotham Rounded (display), self-hosted from `public/fonts` with `@font-face` |
| Sessions | `jose` — encrypted JWT (`dir` + `A256GCM`) in an httpOnly cookie |
| UI primitives | `@radix-ui/react-dialog` for modals, `lucide-react` icons, `sonner` toasts, `motion` for page transitions |
| QR codes | `qrcode` (SVG/PNG generated server-side, branded `#800507`) |
| Package manager | Bun (`bun.lock`) |
| Build | `next build` with `output: 'standalone'` |

There is no database in this repository: persistence belongs to the legacy API in
`api` mode, and demo mode is intentionally ephemeral.

---

## Architecture

```
app/
  layout.tsx               root layout, metadata, toast viewport
  page.tsx                 landing page (samples only in demo mode)
  home/page.tsx            legacy redirect to /dashboard
  login/page.tsx           provider picker + forms
  dashboard/
    layout.tsx             session guard + DashboardShell chrome
    page.tsx               short-link table, totals, charts
    [alias]/page.tsx       per-alias traffic detail
    profile/page.tsx       profile panels
  [...slug]/page.tsx       public redirect + hit recording
  api/                     REST handlers (see route table below)
  not-found.tsx, robots.ts, icon.svg, globals.css
components/
  landing.tsx, brand-mark.tsx
  auth/                    login card, sign-out button
  dashboard/               shell, header, hit chart, page transition
  aliases/                 section, create/edit dialog, delete dialog
  profile/                 profile panels
  ui/modal.tsx             shared dialog wrapper
lib/
  env.ts                   all process.env reads in one place
  session-token.ts         seal/open the encrypted session JWT
  session.ts               cookie helpers (get/start/end)
  api.ts                   legacy Passport client (password grant, profile)
  repo/                    repository interface + memory and HTTP adapters
  alias.ts                 slug/target validation, alias resolution
  traffic.ts               hit recording helpers
  date.ts, aliases-view.ts query parsing, formatting, validity
  reserved.ts              slugs the app keeps for itself
  http.ts                  JSON errors, same-origin guard, body parsing
  styles.ts, cn.ts         shared class strings and class merge
middleware.ts              protects /dashboard/*
```

### Data layer

`lib/repo/types.ts` defines the `AliasRepository` interface (`list`, `findByAlias`,
`create`, `update`, `remove`, `recordHit`, `traffic`, `trafficFor`, `trafficDays`).
Two implementations satisfy it:

- `lib/repo/memory.ts` — fixtures from `lib/fixtures/*`, rebuilt per process.
- `lib/repo/http.ts` — calls the legacy API with the session's Passport access token.

`lib/repo/index.ts` picks one from `DATA_SOURCE` and exposes `getRepository(session)`
for authenticated work and `publicRepository()` for the redirect and QR routes
(which have no session). The redirect route has its own resolve path in
`lib/alias.ts` because in `api` mode the legacy API is both resolver and counter.

Domain errors (`AliasError`, `UnauthorizedError`, `ApiError`) are translated to
JSON by `jsonError()` in `lib/http.ts`, so route handlers stay short.

### Authentication and sessions

- **Password** — `POST /api/auth/login` performs an OAuth password grant against
  the legacy API, fetches the profile, and starts a session that carries the
  access token used for later repository calls.
- **Google** — `/api/auth/google/start` builds an authorization-code + PKCE
  request (state and verifier in short-lived httpOnly cookies), the callback
  exchanges the code, checks the email domain against `GOOGLE_ALLOWED_DOMAINS`,
  and starts a session.
- **Demo** — `POST /api/auth/demo` issues a fixture administrator session
  (`demo@calvin.ac.id`) without touching the API.

Sessions are sealed with `EncryptJWT` in `lib/session-token.ts`, keyed by
SHA-256 of `AUTH_SECRET`, stored in the `cit_session` cookie (httpOnly, `lax`,
8 hours, `secure` in production) and reopened by both `middleware.ts` and
server components. `middleware.ts` only matches `/dashboard/:path*` and redirects
to `/login?next=…`; each page re-checks the session before rendering.

### Redirect flow

1. `app/[...slug]/page.tsx` normalises the slug (decode, trim slashes, lowercase).
2. `resolveAlias()` looks it up — fixtures in demo mode, `POST /redirect` on the API otherwise.
3. `safeTarget()` rejects anything that is not `http:`/`https:`.
4. `recordRedirect()` counts the hit **before** redirecting, because `redirect()`
   and `notFound()` both throw internally.
5. Unknown or unsafe targets land on `not-found.tsx`.

`?src=qr` on a short link tags scans coming from a QR code as their own channel,
and `?src=` values are tallied alongside referrers.

### Security details

- Mutating handlers call `isSameOrigin()` and return `403` on a foreign `Origin`.
- `normalizeSlug()` + `SLUG_PATTERN` restrict aliases to letters, numbers, dots,
  hyphens and underscores (max 80 chars).
- `isReservedSlug()` blocks app routes (`dashboard`, `login`, `api`, `_next`, …)
  and any slug starting with `_` from being claimed.
- Destinations must parse as `http(s)` URLs with a hostname.
- Dates are normalised and validated (`end` on or after `start`).
- Secrets are only read server-side through `lib/env.ts`; nothing sensitive is
  passed to client components.

---

## API routes

| Method & path | Purpose |
| --- | --- |
| `POST /api/auth/login` | Password grant sign-in. |
| `POST /api/auth/demo` | Demo sign-in. |
| `GET /api/auth/google/start` | Begin Google SSO (PKCE, state cookies). |
| `GET /api/auth/google/callback` | Finish Google SSO, start session. |
| `POST /api/auth/logout` | Clear the session cookie. |
| `POST /api/auth/password/change` | Change password via the legacy API. |
| `POST /api/auth/password/request` | Request a password reset. |
| `GET/POST /api/urls` | List and create short links. |
| `PATCH/DELETE /api/urls/[id]` | Update or delete one short link. |
| `GET /api/resolve?alias=…` | Resolve a slug without redirecting. |
| `GET /api/qr/[alias]` | Branded QR code (`format=svg|png`, `size=128…1024`). |
| `GET /api/export/hits` | CSV export of traffic rows (`days=1…365`, optional `alias`). |

All handlers are `force-dynamic`; responses are private, session-scoped data.

---

## API changes in api.calvin.ac.id

The app talks to the Laravel Lumen API at `https://api.calvin.ac.id` (shared with the HR
app). On 2026-12-22 these cit.to-only additions were deployed there:

| Method & path | Auth | Purpose |
| --- | --- | --- |
| `GET /url_redirects/traffic` | Bearer | One summary per alias with hits: `hits_7d`, `hits_30d`, `hits_total`, `expired_30d`, `qr_downloads_30d`, `last_hit_day`. |
| `GET /url_redirects/{alias}/traffic?days=30` | Bearer | One alias plus `days[]`, `channels[]` and `referrers[]`. |
| `GET /traffic/days?days=30` | Bearer | Per-alias, per-day rows for charts and CSV export. |
| `POST /hits` | Public | Records an app-side hit (`kind=qr_download`) for an existing alias. |

Behaviour added to the existing routes:
- `POST /redirect` now inserts a row into `url_redirect_hits` (`outcome=ok` or `expired`).
  It reads optional `src` (as `channel`) and `referrer` fields from the request body.
  A failure to record never breaks the redirect response.
- New table `url_redirect_hits`: `alias`, `day`, `outcome` (`ok`/`expired`/`missing`),
  `kind` (`redirect`/`qr_download`), `channel`, `referrer`. Migration:
  `database/migrations/2026_12_22_100000_create_url_redirect_hits_table.php`.
- No HR route, controller or response shape was changed.

---

## Getting started

```bash
bun install
cp .env.example .env.local     # .env.local is already present in this private repo
bun run dev                    # http://127.0.0.1:3000
```

With `DATA_SOURCE=demo` and `AUTH_PROVIDERS=google,password,demo`, open `/login`
and use the demo account — no API, Google client or database needed.

Scripts:

| Command | Effect |
| --- | --- |
| `bun run dev` | `next dev` on `127.0.0.1:3000` |
| `bun run build` | Production build (standalone output) |
| `bun run start` | Serve the production build on `127.0.0.1:3000` |
| `bun run typecheck` | `tsc --noEmit` |

## Configuration

All variables are read in `lib/env.ts`; `.env.example` documents them.

| Variable | Default | Notes |
| --- | --- | --- |
| `DATA_SOURCE` | `demo` | `demo` = fixtures, `api` = legacy Passport API. |
| `AUTH_PROVIDERS` | `google,password,demo` | Comma-separated methods offered on `/login`. |
| `APP_ORIGIN` | `http://127.0.0.1:3000` | Public origin; used for OAuth redirect URIs and QR targets. |
| `AUTH_SECRET` | dev fallback | Encrypts the session cookie. Generate with `openssl rand -hex 32`. |
| `API_BASE_URL` | `https://api.calvin.ac.id` | Legacy API root. |
| `API_CLIENT_ID` / `API_CLIENT_SECRET` | — | Passport client credentials (client 5 is the existing cit.to client). Required for password sign-in and all `api`-mode repository calls. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | — | Google SSO. Redirect URI: `${APP_ORIGIN}/api/auth/google/callback`. |
| `GOOGLE_ALLOWED_DOMAINS` | `calvin.ac.id` | Comma-separated email domains allowed to sign in with Google. |

`.env.local` is tracked in this repository because it is private. Keep the repo
private: it contains the session secret and any API client credentials. If the
repo is ever shared or made public, rotate those values first.

## Notes and limitations

- Demo mode resets on every server restart — writes, hits and edits are in memory.
- In `api` mode the API counts redirect hits itself. The app sends QR downloads to
  `POST /hits` (`kind=qr_download`, `channel=qr`) and passes `src` and the referring
  host to `POST /redirect`.
- Google sign-in creates a session without an API token, so `api`-mode link
  management stays unavailable until the legacy API accepts Google identities;
  the dashboard surfaces that as a sign-in hint rather than an error page.
- The password reset route forwards the request to the legacy API; it does not
  send mail itself.
- `next-env.d.ts` is ignored by `.gitignore`; Next regenerates it, but a fresh
  clone needs a `dev`/`build` run before `typecheck` is fully clean.
