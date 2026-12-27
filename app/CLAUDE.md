# app/ — Next.js App Router (routes, layouts)

Read before adding a route or layout. Route handlers have their own doc:
`app/api/CLAUDE.md`.

## Layout
- Every page lives under `app/[locale]/` (locales `en` / `tr`). The `[locale]/layout.tsx`
  wraps the public site: next-intl + theme + EdgeStore providers, Navbar/Footer/Toaster.
- The **`(dashboard)` route group** is the admin area — `members/`, `works/`, `inbox/`,
  `account/`, most with an `[id]/` detail route, a `columns.tsx`, and a `loading.tsx`.

## The admin gate — one chokepoint
Dashboard authorization is enforced **server-side in the `(dashboard)` group's
`layout.tsx`** and nowhere else for pages:

```
const session = await auth.api.getSession({ headers: await headers() });
if (!session || session.user?.role !== "admin")
  redirect({ href: "/", locale: await getLocale() });
```

(The target was `/login` until #179 removed the About, Works and Login pages; with no
login page, the gate and `proxy.ts`'s no-cookie bounce both send visitors to `/`.)

- `redirect` comes from `@/navigation` (locale-aware next-intl), **not** `next/navigation`. Since
  next-intl 4 it takes `{ href, locale }` — the gate passes `locale: await getLocale()`.
- `proxy.ts` (Next 16's rename of the old middleware file, Phase 5) is only an **optimistic** session-cookie presence check — explicitly
  *not* a trust boundary. Its `publicPages` is just `["/"]` (as of #179); every other
  matched path needs a session cookie or is bounced to `/`. Don't move real authorization into it.
- This layout re-implements the check inline rather than calling `requireAdmin()`
  (which is action-scoped). If you change the role model, update **both** places.

## Conventions
- Keep pages and layouts as **server** components; push `"use client"` down to leaves.
- `params` / `searchParams` are **Promises** (Next 15+; sync access removed in 16) — type them as
  `Promise<…>` and `await` them (or `use()` in a sync layout). Same for `cookies()` / `headers()`.
- Pages consume `actions/` and guard their error unions: `if (!res || "error" in res)`
  or `notFound()`.
