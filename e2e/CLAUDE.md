# e2e/ — Playwright end-to-end tests (Phase 4c, #200)

Read before adding or editing a spec or anything under `e2e/support/`. The config is
`playwright.config.ts` at the repo root; the unit tests (Vitest) live next to their
sources and never collect this folder (`vitest.config.ts` excludes `e2e/**`).

## Running it
1. Move the root `.env.local` **out of the repo** (it holds a real `MONGO_URI`; Next
   loads it on every build/dev/start). Put it back when you're done.
2. `npm run build` with the CI placeholder env from `.github/workflows/build-check.yml`.
3. `npm run test:e2e` (Chromium only; install it once with `npx playwright install chromium`).

`test:e2e` does not build: it runs against the existing `.next` (CI reuses the build its
`typecheck-and-build` job just made). The first run downloads a MongoDB binary.

## How the harness keeps real data and secrets out (all of these, not one)
- **`e2e/support/server.ts`** is Playwright's `webServer`. It starts an in-memory MongoDB
  (`mongodb-memory-server-core`), builds `MONGO_URI` from **that** server, asserts the host
  is loopback, then spawns `next start` with a **clean** env: `PATH`/`HOME`/`TMPDIR` plus
  every `lib/env.ts` variable set explicitly (`E2E_SERVER_ENV` in
  `e2e/support/constants.ts`). Nothing else is inherited from your shell, and the run fails
  if `lib/env.ts` gains a key the harness doesn't set.
- Next fills a variable from `.env.local` only when it is **undefined** in the process env,
  so a stray `.env.local` is inert for every key the harness sets. The move-it-out rule
  stays anyway.
- **Why a wrapper and not `globalSetup`:** Playwright starts top-level `webServer`s
  *before* `globalSetup`, so a memory server started there would come too late.
- Dedicated port **3999** on `localhost` + `reuseExistingServer: false`: Playwright fails
  rather than attach to a dev server booted from the real `.env.local`. (Bind to
  `localhost`, not `127.0.0.1`: next-intl's `/` → `/en` rewrite is built with host
  `localhost`, and a mismatch makes Next proxy it back through `proxy.ts` and loop.)
- `APP_EMAIL` / `APP_PASSWORD` are `""`, so nothing can send mail; IMAP points at a closed
  loopback port, so the inbox routes never reach Gmail; `NEXT_PUBLIC_API_BASE_URL` is the
  e2e server itself, so server actions can't call a dev server on :3000.
- `e2e/support/db.ts` reads the URI from the wrapper's state file (gitignored
  `e2e/.state/`), re-asserts loopback, and only inserts/deletes **by id**. Nothing drops a
  collection or a database; the memory server's temp directory is deleted on shutdown.

## Seeded sessions (sign-in is disabled, #180)
`signInAs(role)` (`e2e/support/fixtures.ts`) inserts a Better Auth `user` + `session`
directly (ObjectId `_id` and `userId`, the admin plugin's fields; no `account` is needed for
`getSession`) and sets `better-auth.session_token` = the token signed with the placeholder
`BETTER_AUTH_SECRET` (`e2e/support/session.ts` documents the format, read from
better-auth 1.6.23 / better-call 1.3.7). **Production auth is never weakened:** no flag,
plugin or test endpoint in `lib/auth.ts` or anywhere in app code. If a Better Auth test
utility needs an app-config change, don't use it. Re-check the cookie format when
better-auth is upgraded.

## The specs
| Spec | Covers |
|---|---|
| `e2e/public.spec.ts` | `/` and `/tr`: 200, `<html lang>`, exactly one `<h1>`, no page errors, no 5xx, no console errors (except the `/_vercel/insights` 404); `/en` → `/` |
| `e2e/auth-lockdown.spec.ts` | sign-up/sign-in 404, `get-session` null, `/api/auth/ok`, `proxy.ts` no-cookie bounce, anonymous EdgeStore init refused |
| `e2e/roles.spec.ts` | anonymous / forged cookie / `user` / `admin` against every dashboard page and the API routes' inline guards |
| `e2e/crud.spec.ts` | admin create / edit / delete for members and works, checked in the DB |
| `e2e/contact.spec.ts` | `POST /api/email` → 503 `email-not-configured` (the homepage has no contact form since #199) |

## Conventions and gotchas
- Import `test` / `expect` from `e2e/support/fixtures.ts`, not `@playwright/test`.
- Name the fixture callback's second argument `provide`, not `use`: react-hooks lint
  treats `use(...)` as React's hook.
- Dashboard pages stream (`loading.tsx`), so a non-admin gets **HTTP 200** with the
  redirect inside the stream. Assert the final URL and that seeded data is absent from
  the HTML, never just the status.
- Toasts: match exact text (the `toast()` helper); Radix mirrors each toast into an
  `aria-live` span.
- EdgeStore can't work with the placeholder keys. CRUD specs call `stubEdgeStore()` and
  exercise only the no-upload paths; the stub records any other `/api/edgestore/*` call.
  An admin's real `/init` is never sent (it would reach EdgeStore's hosted API).
- Give every seeded document a `uniqueMarker()`; specs run in parallel on one database.
- **Homepage (#199):** `public.spec.ts` is strict on the liquid landing: exactly one
  `<h1>` and zero console errors. The one allowed error is the 404 for Vercel's insights
  script under `/_vercel/insights` (Vercel serves it only on its own platform, not under
  `next start`), and it is filtered by that exact URL path, never by message text. Warnings are allowed. If the landing
  breaks one of these checks, fix the page; don't loosen the check.
- **Deferred:** login UI tests, until the new login page ships (#180).
