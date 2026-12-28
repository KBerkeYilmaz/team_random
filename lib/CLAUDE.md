# lib/ — app singletons & shared utilities

Read before adding or editing anything here. These modules are imported across
`app/`, `actions/`, and `components/`.

## Env discipline (hard rule)
`lib/env.ts` is the **single source of truth** for configuration: Zod-validated
`process.env`, parsed once, fail-fast at import. **Import `env` from `lib/env.ts` —
never read `process.env` directly** in app code. (Exempt, because they run outside the
app: all of `scripts/`, which is standalone tooling (see `scripts/CLAUDE.md`), and, since
Phase 4c, the Playwright harness (`e2e/`, `playwright.config.ts`), which reads `CI` and
the OS basics it hands `next start` (see `e2e/CLAUDE.md`).)
**Separately, one narrow class of variables is exempt:** build and platform constants
that Next.js and Vercel set — `NODE_ENV`, and Vercel's system environment variables such
as `VERCEL_ENV` — may be read from `process.env` directly, in app code too. They are not
app configuration, and `lib/env.ts` is server-only and fail-fast: a client component
can't import it, and a page shouldn't fail at boot on a blank app secret just to learn
that it is a preview build. Everything the app configures still goes through `lib/env.ts`.
Adding, removing or renaming a variable in `lib/env.ts` (or changing a default) means
updating the committed `.env.example` in the same change: `lib/env.test.ts` compares the two
and fails on any drift (Phase 4d, #201).

## What's here
- `auth.ts` — Better Auth **server** instance: its own native `MongoClient` pool
  (separate from Mongoose), `mongodbAdapter`, custom bcrypt hash/verify that preserves
  the legacy hashes, `admin()` plugin, `nextCookies()` **last**. Source of truth for the
  `user`/`account` collections. **Locked down while there's no login page (#180):** public
  sign-up is closed (`disableSignUp: true`; admins still create accounts via the admin
  plugin's `createUser`, used by `app/api/user/route.ts`), and `disabledPaths` answers 404
  for both `/sign-up/email` and `/sign-in/email`, so email sign-in is switched off. Rate
  limits (on in production only) stay on Better Auth's default **in-memory** store, with
  a strict `/sign-in/email` rule (5 per 15 min) and `/get-session` exempt. The client IP
  comes from Vercel's `x-vercel-forwarded-for` / `x-forwarded-for`. In-memory is per
  serverless instance and resets on cold start, so the cross-instance limit is weaker.
  That's accepted while sign-in is disabled. `storage: "database"` was rejected by the
  #180 security review: anonymous requests to random `/api/auth/*` paths would add
  unbounded rows to the production DB, and its pruning cut the 15-min window to about
  1 min. See "WHY IN-MEMORY" in `auth.ts`.
  **To re-enable sign-in** when a new login page ships:
  1. First move rate limiting to a **shared, bounded** store. For example,
     `secondaryStorage` on Redis/Upstash (TTLs bound the rows), or a `customStorage`
     with a Date-typed TTL field and a unique index on `key`. Either way, limit **only
     known auth paths**, so random paths can't create entries.
  2. Verify it: 5 failed sign-ins give 429. Past 60 s, two requests to another auth path
     about 11 s apart must not clear it, and sign-in must still answer 429 until 15 min
     have passed. Requests to random `/api/auth/<x>` paths must not add store entries.
  3. Then remove `"/sign-in/email"` from `disabledPaths`. Keep `"/sign-up/email"`
     disabled.
  `auth.test.ts` pins all of this through the real `auth.handler`, offline (`mongodb`
  is mocked).
- `auth-client.ts` — Better Auth **browser** client: `authClient`, `useSession`,
  `signIn`, `signOut` (with `adminClient()`). Client session consumers import from here,
  not from `next-auth`.
- `authGuard.ts` — **`requireAdmin()`**, the server-side authz boundary for actions
  (`getSession` + `role === "admin"` or throw).
- `requireAdminPage.ts` — **`requireAdminPage()`**, the same rule for dashboard **pages and the
  dashboard layout**. It redirects (next-intl's locale-aware `redirect({ href: "/", locale })`)
  instead of throwing, is wrapped in React `cache()` (one session lookup per request), and must
  be the first call in every dashboard page (see `app/CLAUDE.md`).
- `database.ts` — **`connectDB()`**, the global-cached Mongoose connection *promise*
  (serverless-safe; it replaced the old per-call `mongoose.connect()` + `process.exit`).
- `edgestore.ts` — `"use client"` EdgeStore provider/hook (`EdgeStoreProvider`,
  `useEdgeStore`). EdgeStore is admin-only (#165, see `app/api/CLAUDE.md`). The provider is
  mounted **only** in the `(dashboard)` layout, so a `useEdgeStore()` consumer must render
  under it (see `app/CLAUDE.md`).
- `sendMail.ts` — `sendEmail()`, a plain `fetch` wrapper POSTing to the contact API.
  **Not** a server action. It **honours `response.ok`** (issue #127): a failed send returns
  `{ error, message }` (a 503 → an `"email-not-configured"` hint; other non-ok responses /
  a network throw → a generic `"send-failed"`), while success returns `{ message }`. It
  has **no caller left**: `ContactForm` was deleted with the old homepage in #199, and
  #116 removes the email stack.
- `utils.ts` — `cn()` (clsx + tailwind-merge), the shadcn helper.

There is no logger module — logging is bare `console.error`. Better Auth and Mongoose
open **separate pools against the same DB**; consolidation was deliberately deferred and
a later phase moves everything to Prisma/Postgres (the data-layer migration tracked in epic #81).
