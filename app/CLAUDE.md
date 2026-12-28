# app/ — Next.js App Router (routes, layouts)

Read before adding a route or layout. Route handlers have their own doc:
`app/api/CLAUDE.md`.

## Layout
- Every page lives under `app/[locale]/` (locales `en` / `tr`). The `[locale]/layout.tsx`
  holds the providers every page shares (next-intl, theme) plus the Toaster and Analytics,
  and **no site chrome** (#199). The homepage (`page.tsx`) renders only the liquid landing
  (`components/landing/`), which brings its own nav. The old Navbar/Footer are deleted;
  the `grid h-screen` / `flex h-full w-full` wrapper they sat in moved, unchanged, into
  the `(dashboard)` layout, so the dashboard's DOM is what it was.
- The **`(dashboard)` route group** is the admin area — `members/`, `works/`, `inbox/`,
  `account/`, most with an `[id]/` detail route, a `columns.tsx`, and a `loading.tsx`.
- **`<EdgeStoreProvider>` lives in the `(dashboard)` layout, not the `[locale]` one (#165).**
  It calls `POST /api/edgestore/init` on mount, and EdgeStore is admin-only (see
  `app/api/CLAUDE.md`). It sits **after** `requireAdminPage()`, and every `useEdgeStore()`
  consumer (the forms in `components/forms/`) renders under that layout. Public pages make
  no `/api/edgestore/*` request. Don't move it back up. When it wrapped the public site,
  every page load called `/init` and got a 500. New upload UI goes under the dashboard
  layout.

## The admin gate — one helper, called by the layout AND every page
Dashboard authorization is enforced **server-side by `requireAdminPage()`**
(`lib/requireAdminPage.ts`). The `(dashboard)` group's `layout.tsx` calls it, and so does
**every dashboard `page.tsx`, as its first statement, before any data read**:

```
await requireAdminPage(); // or: const session = await requireAdminPage();
// = getSession → if (!session || role !== "admin") redirect({ href: "/", locale })
```

**Why every page and not only the layout:** the App Router renders a layout and its page
in parallel, so a page can't rely on its layout's check having run before its own data
reads (Phase 5, #194). A new dashboard page **must** call `requireAdminPage()` first. The
helper is wrapped in React `cache()`, so the layout and page share one session lookup.

(The target was `/login` until #179 removed the About, Works and Login pages; with no
login page, the gate and `proxy.ts`'s no-cookie bounce both send visitors to `/`.)

- `redirect` comes from `@/navigation` (locale-aware next-intl), **not** `next/navigation`. Since
  next-intl 4 it takes `{ href, locale }` — the helper passes `locale: await getLocale()`.
- `proxy.ts` (Next 16's rename of the old middleware file, Phase 5) is only an **optimistic** session-cookie presence check — explicitly
  *not* a trust boundary. Its `publicPages` is just `["/"]` (as of #179); every other
  matched path needs a session cookie or is bounced to `/`. Don't move real authorization into it.
- `requireAdminPage()` redirects; `requireAdmin()` (`lib/authGuard.ts`) throws, for server
  actions. They are separate helpers with the same rule. If you change the role model, update
  **both** (and the inline API-route guards, see `app/api/CLAUDE.md`).

## Conventions
- Keep pages and layouts as **server** components; push `"use client"` down to leaves.
- `params` / `searchParams` are **Promises** (Next 15+; sync access removed in 16) — type them as
  `Promise<…>` and `await` them (or `use()` in a sync layout). Same for `cookies()` / `headers()`.
- Pages consume `actions/` and guard their error unions: `if (!res || "error" in res)`
  or `notFound()`.
