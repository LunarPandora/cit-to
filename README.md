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
| `/` | Not found. There is no public landing page; the root URL shows the animated 404 view. |
| `/home` | Permanent redirect to `/dashboard` (legacy URL). |
| `/login` | Sign-in with Google SSO, email + password, or the demo account. |
| `/dashboard` | Signed-in overview: link table with destination previews, author name and profile photo (when available), range totals, top links and traffic breakdowns, search and status filter, bulk expiry/QR/delete actions, copy short link, create/edit/delete dialogs. |
| `/dashboard/[alias]` | Per-alias detail with daily hits, channels, referrers, device type, operating system, browser and country. |
| `/dashboard/profile` | Profile details, password change and QR code style settings. |
| `/dashboard/admin` | Admin only: user list (add user, approve, change role) and activity log. |
| `/<alias>` | Catch-all redirect: resolves the slug, records the hit, then redirects. |
| `/profile` | Permanent redirect to `/dashboard/profile` (legacy URL). |

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, React Server Components, Server Actions-free REST handlers) on React 19 |
| Language | TypeScript 5, strict mode |
| Styling | Tailwind CSS 4 via `@tailwindcss/postcss`, design tokens declared with `@theme` in `app/globals.css` |
| Type | Instrument Sans (display) and Inter (body), loaded with `next/font/google` |
| Sessions | `jose` — encrypted JWT (`dir` + `A256GCM`) in an httpOnly cookie |
| UI primitives | `@radix-ui/react-dialog` for modals, `lucide-react` icons, `sonner` toasts, `motion` for page and link-transition animations |
| QR codes | `qrcode` + `sharp` (SVG/PNG generated server-side, default brand `#800507`, per-user colors/shape/quiet zone/center logo saved from Profile) |
| Package manager | Bun (`bun.lock`) |
| Build | `next build` with `output: 'standalone'` |

There is no database in this repository: persistence belongs to the legacy API in
`api` mode, and demo mode is intentionally ephemeral.

---

## Architecture

```
app/
  layout.tsx               root layout, metadata, toast viewport
  home/page.tsx            legacy redirect to /dashboard
  login/page.tsx           provider picker + forms
  dashboard/
    layout.tsx             session guard + DashboardShell chrome
    page.tsx               short-link table, totals, charts
    [alias]/page.tsx       per-alias traffic detail
    profile/page.tsx       profile panels
  [...slug]/page.tsx       public redirect screen + hit recording
  api/                     REST handlers (see route table below)
  not-found.tsx, robots.ts, icon.svg, globals.css
components/
  brand-mark.tsx
  public/                  animated 404 and redirect views
  auth/                    login card, sign-out button
  dashboard/               shell, header, hit chart, page transition
  aliases/                 section, create/edit dialog, delete dialog
  profile/                 profile panels
  ui/modal.tsx             shared dialog wrapper
lib/
  env.ts                   all process.env reads in one place
  access-shared.ts         roles, labels, ownership helper (safe for client)
  access.ts                user registry, approvals and activity log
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
server components. A session also sets `cit_session_hint`, a small httpOnly
marker cookie that lasts 30 days and holds no user data. `middleware.ts` matches
`/dashboard/:path*` and `/login`. It redirects to `/login?next=…`, and adds
`expired=1` when the session cookie is present but invalid, or when the hint
cookie shows that a session existed and was dropped by the browser. The hint is
cleared when it is used or on sign-out. Each page re-checks the session before
rendering. When `expired=1` is set, the login page opens a modal that says the
user was signed out after being inactive too long.

The API access token lasts one hour, while the session cookie lasts eight. When
a signed-in user opens the dashboard after 40 minutes, `middleware.ts` calls
`POST /cit/token/refresh` with the still-valid token and stores the fresh token
in the session cookie. A failed attempt is not retried for two minutes, so an
API outage does not slow every request. This keeps active users signed in without
another Google sign-in.

### In-site notifications

The dashboard has a notification bell (sidebar on desktop, header on mobile). It
polls `GET /api/notifications` every minute while the page is open and shows a
toast for items that arrive during the session. The feed has three kinds:

| Kind | Who sees it | Source |
| --- | --- | --- |
| Pending approval | Admins | Users with role `pending` in the access store. |
| Expiring soon | All signed-in users | Links whose end date is today or within 7 days. |
| Broken destination | Approved users | Links whose destination fails a background check (DNS failure, connection error or HTTP 400+). HTTP 401, 403, 405, 406 and 429 count as reachable. |

Destination checks are cached for 30 minutes and run in the background, up to 8
per feed request. Local and private hosts are skipped, and an uncheckable link
is never reported broken. Many sites answer 401, 403, 405, 406 or 429 to bot
checks while the link still opens in a browser (for example `forms.gle`). A broken
notification keeps the same id when the failure reason changes, so one link does
not raise a new alert on each check. Toasts for new notifications show once per
notification per browser and are silent on first load. Opening the bell panel
marks the unread items in it as read and stops toasts while it is open. The
notifications page does not show toasts while it is open. Opening the
notifications page marks the newest unread notifications as read and clears the
bell badge. Read state is per user in the access store (the last
500 notification ids); `POST /api/notifications/read` marks items read.

The bell has a "View all notifications" link, and the sidebar has a
Notifications entry. Both open `/dashboard/notifications`, which lists up to 500
notifications with a search bar (title and detail), a type filter (approvals,
expiring links, broken destinations), a read-state filter (all, unread, read),
page size (10, 25 or 50), pagination and a "Mark all read" button. The unread
count and the "Mark all read" button follow the active filters: the count shows
unread matches and the button marks every unread match, across all pages. The
list state lives in the URL (`q`, `kind`, `filter`, `per`, `page`).

### Roles and approvals

Every signed-in email has one cit.to role, kept in `lib/access.ts`:

| Role | What it can do |
| --- | --- |
| `admin` | Everything below, plus `/dashboard/admin` (add users, approve users, change roles, read the activity log) and deleting any link. |
| `standard` | Add links, edit any existing link, delete only links they added, see traffic, stats and CSV export. |
| `pending` | Sign in and see every link with author, destination, dates, traffic and the traffic overview (read only). Adding, editing, deleting, QR codes and CSV export stay locked until approval. |

A Calvin Google account that is not in the registry yet becomes `pending` on its
first sign-in. An admin approves it from `/dashboard/admin`, or adds the email
before the first sign-in. Emails in `ADMIN_EMAILS` always have the admin role.
Pending users see a fixed guest ribbon on every dashboard page. It tells them to
contact IT Infrastructure (`it@calvin.ac.id`) to approve their cit.to account,
with a mail link that fills in their email address.

In demo mode the registry lives in memory (seeded with `admin@calvin.ac.id`,
`demo@calvin.ac.id` as admins, `staff@calvin.ac.id` as a standard user and
`student@calvin.ac.id` as pending). In api mode it is stored as JSON at
`.data/access.json` (`CIT_DATA_DIR` changes the folder). It holds users and the
activity log only; links and traffic stay in the legacy API. Each user record
also keeps the Google profile photo URL (`picture`) from the Google ID token
when Google shares one. The admin user list, sidebar and profile page show it,
with initials as the fallback. Existing users get a photo on their next Google
sign-in.

Activity events (`user.login`, `user.registered`, `user.added`, `user.approved`,
`user.role_changed`, `link.created`, `link.updated`, `link.deleted`, `export.csv`)
are only readable by admins.

### Redirect flow

1. `app/[...slug]/page.tsx` normalises the slug (decode, trim slashes, lowercase).
2. `resolveAlias()` looks it up — fixtures in demo mode, `POST /redirect` on the API otherwise.
   The API call times out after 3.5 seconds. Successful resolutions are cached in
   memory for 5 minutes (and the dashboard list warms the same cache). If the API
   errors, times out or is unreachable, a cached alias that is still inside its
   start/end dates is served for up to 24 hours, and the lost hit goes into a
   small retry queue that replays it with `POST /hits` once the API answers again.
   Known retired links are removed from the cache, so an outage cannot bring them back.
3. `safeTarget()` rejects anything that is not `http:`/`https:`.
4. `recordRedirect()` counts the hit **before** redirecting, because `redirect()`
   and `notFound()` both throw internally.
5. Known aliases render `components/public/redirect-view.tsx`, which plays a short transit
   animation and then calls `window.location.replace(target)`. A fallback link and
   `<noscript>` refresh cover blocked or disabled JavaScript.
6. Unknown, expired or unsafe targets render the animated not-found view.

`?src=qr` on a short link tags scans coming from a QR code as their own channel,
and `?src=` values are tallied alongside referrers.

Each hit also gets small visitor labels: device type (`mobile`, `tablet`,
`desktop`, `bot`), operating system, browser and country code. Device, system and
browser come from the User-Agent header. Country comes from the nginx `X-Geo-Country`
header (its local GeoIP database), with a cached `country.is` lookup when the header
is missing (for example on IPv6). The raw User-Agent and the IP address are never
stored.

### Security details

- Mutating handlers call `isSameOrigin()` and return `403` on a foreign `Origin`.
- `lib/rate-limit.ts` is a small fixed-window limiter in memory (per process). It
  returns `429` with `Retry-After`. Limits: password sign-in 10 per 5 minutes per
  address + email (60 per 5 minutes per address), password reset 5 per 15 minutes
  per address + email, Google start 60 per minute, demo sign-in 30 per minute,
  password change 10 per 15 minutes, previews 60 per minute per user, CSV export
  20 per minute per user, QR ZIP 10 per minute per user, link writes 60 per minute
  per user, admin writes 30 per minute per user, public QR 120 per minute per
  address, `/api/resolve` 120 per minute per address, notification polls 120 per
  minute per user. The public redirect route is not rate limited because a campus
  network shares one address.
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
| `GET /api/notifications` | In-site notification feed (pending approvals for admins, links expiring within 7 days, broken destinations) with unread count. |
| `POST /api/notifications/read` | Mark notification ids as read for the signed-in user. |
| `POST /api/auth/password/change` | Change password via the legacy API. |
| `POST /api/auth/password/request` | Request a password reset. |
| `GET/POST /api/urls` | List and create short links (all signed-in users get the full list on GET; pending accounts get 403 on POST). |
| `PATCH/DELETE /api/urls/[id]` | Update or delete one short link (delete: own links for standard users, any link for admins). |
| `GET/POST /api/admin/users` | Admin only: list users, add a user. |
| `PATCH /api/admin/users/[email]` | Admin only: approve a user or change their role. |
| `GET /api/resolve?alias=…` | Resolve a slug without redirecting. |
| `GET /api/qr?alias=<alias>` | Styled QR code (`format=svg|png`, `size=128…1024`, uses the signed-in user's saved style). `GET /api/qr/[alias]` stays for simple aliases. |
| `GET /api/export/hits` | CSV export of traffic totals per alias for a date range (`from=YYYY-MM-DD&to=YYYY-MM-DD`, up to 365 days; `days=1…365` still works; optional `alias`). Includes hits, expired, missing, QR downloads, channels and countries. Approved users only. |
| `GET /api/export/qr?aliases=a,b` | ZIP of PNG QR codes for up to 200 selected links, in the signed-in user's saved style. Each file counts as a QR download. Approved users only. |
| `GET /api/preview?url=…` | Reads the destination page title for the link preview. Blocks local and private hosts; cached in memory for 30 minutes. Approved users only. |

All handlers are `force-dynamic`; responses are private, session-scoped data.

---

## API changes in api.calvin.ac.id

The app talks to the Laravel Lumen API at `https://api.calvin.ac.id` (shared with the HR
app). On 2026-12-22 these cit.to-only additions were deployed there:

| Method & path | Auth | Purpose |
| --- | --- | --- |
| `GET /url_redirects/traffic` | Bearer | One summary per alias with hits: `hits_7d`, `hits_30d`, `hits_total`, `expired_30d`, `qr_downloads_30d`, `last_hit_day`. |
| `GET /url_redirects/traffic/overview?days=30` | Bearer | Totals (`hits`, `qr_downloads`), visitor breakdowns (`devices`, `systems`, `browsers`, `countries`) and `top` (up to 5 aliases by redirect hits) summed over every alias. Accepts `from=YYYY-MM-DD&to=YYYY-MM-DD` instead of `days` for a custom date range (up to 365 days). |
| `GET /url_redirects/traffic/export?from=…&to=…` | Bearer | One row per alias with `hits`, `expired`, `missing`, `qr_downloads`, `channels[]` and `countries[]` for the date range. Accepts `days` instead of `from`/`to`. Used by the CSV export. |
| `GET /url_redirects/{alias}/traffic?days=30` | Bearer | One alias plus `range_hits`, `range_expired`, `range_qr_downloads`, `days[]`, `channels[]`, `referrers[]`, `devices[]`, `systems[]`, `browsers[]` and `countries[]`. Accepts `from=YYYY-MM-DD&to=YYYY-MM-DD` instead of `days` for a custom date range (up to 365 days). |
| `GET /traffic/days?days=30` | Bearer | Per-alias, per-day rows for charts and CSV export. |
| `POST /hits` | Public | Records an app-side hit (`kind=qr_download`) for an existing alias. |
| `POST /auth/google/exchange` | Public, throttled | Verifies a Google ID token and returns a Passport token for a `cit_users` row. Used by Google sign-in. |
| `POST /cit/logout` | Bearer | Revokes the current token (accepts HR password tokens and cit.to Google tokens). |
| `POST /cit/token/refresh` | Bearer | Issues a fresh one-hour token for the same user and client while the current token is still valid. Used by the middleware to keep active dashboard sessions signed in. |

Behaviour added to the existing routes:
- `POST /redirect` now inserts a row into `url_redirect_hits` (`outcome=ok` or `expired`).
  It reads optional `src` (as `channel`), `referrer`, `device`, `os`, `browser` and
  `country` fields from the request body.
  A failure to record never breaks the redirect response.
- New table `url_redirect_hits`: `alias`, `day`, `outcome` (`ok`/`expired`/`missing`),
  `kind` (`redirect`/`qr_download`), `channel`, `referrer`. Migration:
  `database/migrations/2026_12_22_100000_create_url_redirect_hits_table.php`.
- `url_redirect_hits` also stores nullable `device`, `os`, `browser` and `country`
  (2-letter code). Migration:
  `database/migrations/2026_12_23_120000_add_visitor_fields_to_url_redirect_hits_table.php`.
- Google sign-in tokens: new `cit_users` table (`email`, `name`) and a Passport client
  with provider `cit_users`. `/auth/google/exchange` checks the Google ID token
  (`aud` = `GOOGLE_CLIENT_ID`, verified email, allowed domain), creates or updates the
  `cit_users` row, and issues a one-hour token for that client. Migration:
  `database/migrations/2026_12_22_110000_create_cit_users_table.php`.
- New `cit_api` guard (`provider = cit_users`). The cit.to routes (`/url_redirects*`,
  `/traffic/days`, `/cit/logout`) accept both `hr_api` and `cit_api` tokens. A cit.to
  Google token is rejected by HR routes and an HR token cannot pass the `cit_api`
  provider check.
- `UrlRedirect.created_by` / `updated_by` / `deleted_by` use the name from whichever
  guard is signed in, so links created through Google sign-in show the Google name.
- No HR route, controller or response shape was changed.
- The API `.env` needs `GOOGLE_CLIENT_ID` (same value as the app) and optionally
  `GOOGLE_ALLOWED_DOMAINS` (default `calvin.ac.id`). Without `GOOGLE_CLIENT_ID` the
  exchange endpoint returns `503` and the app shows a sign-in error (`sso_api`).

---

## Getting started

```bash
bun install
cp .env.example .env.local     # .env.local is already present in this private repo
bun run dev                    # http://127.0.0.1:3400
```

With `DATA_SOURCE=demo` and `AUTH_PROVIDERS=google,password,demo`, open `/login`
and use the demo account — no API, Google client or database needed.

Scripts:

| Command | Effect |
| --- | --- |
| `bun run dev` | `next dev` on `127.0.0.1:3400` |
| `bun run build` | Production build (standalone output) |
| `bun run start` | Serve the production build on `127.0.0.1:3400` |
| `bun run typecheck` | `tsc --noEmit` |

## Configuration

All variables are read in `lib/env.ts`; `.env.example` documents them.

| Variable | Default | Notes |
| --- | --- | --- |
| `DATA_SOURCE` | `demo` | `demo` = fixtures, `api` = legacy Passport API. |
| `AUTH_PROVIDERS` | `google,password,demo` | Comma-separated methods offered on `/login`. |
| `APP_ORIGIN` | `http://127.0.0.1:3400` | Public origin; used for OAuth redirect URIs and QR targets. |
| `AUTH_SECRET` | dev fallback | Encrypts the session cookie. Generate with `openssl rand -hex 32`. |
| `API_BASE_URL` | `https://api.calvin.ac.id` | Legacy API root. |
| `API_CLIENT_ID` / `API_CLIENT_SECRET` | — | Passport client credentials (client 5 is the existing cit.to client). Required for password sign-in and all `api`-mode repository calls. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | — | Google SSO. Redirect URI: `${APP_ORIGIN}/api/auth/google/callback`. |
| `GOOGLE_ALLOWED_DOMAINS` | `calvin.ac.id` | Comma-separated email domains allowed to sign in with Google. |
| `GOOGLE_MOCK` | `false` | Development only. `true` shows a local mock consent page at `/mock-google` instead of Google. Ignored in production builds. In `api` mode, set `GOOGLE_MOCK=true` on the API too to allow the mock exchange. |
| `ADMIN_EMAILS` | — | Comma-separated emails that are always cit.to admins. Use it to create the first admin in api mode. |
| `CIT_DATA_DIR` | `.data` | Folder for the user registry and activity log in api mode (`access.json`). Must be writable and persistent. |

`.env.local` is tracked in this repository because it is private. Keep the repo
private: it contains the session secret and any API client credentials. If the
repo is ever shared or made public, rotate those values first.

## Notes and limitations

- Demo mode resets on every server restart — writes, hits and edits are in memory.
- In `api` mode the API counts redirect hits itself. The app sends QR downloads to
  `POST /hits` (`kind=qr_download`, `channel=qr`) and passes `src`, the referring
  host and the visitor labels (`device`, `os`, `browser`, `country`) to `POST /redirect`.
- Hits stored before 2026-12-23 have no device, system, browser or country values;
  the breakdowns fill from new hits only.
- Google sign-in exchanges the Google ID token at the API for a one-hour cit.to token
  (same lifetime as password sign-in tokens). In `api` mode, if the exchange fails the
  login stops with the `sso_api` error instead of opening a session without API access.
- The API must have `GOOGLE_CLIENT_ID` set to the same Google OAuth client ID as the app.
- The password reset route forwards the request to the legacy API; it does not
  send mail itself.
- `next-env.d.ts` is ignored by `.gitignore`; Next regenerates it, but a fresh
  clone needs a `dev`/`build` run before `typecheck` is fully clean.
