# Phase 5 — Next.js 14 → 16, React 18 → 19

**Status: ✅ Shipped — PR [#195](https://github.com/KBerkeYilmaz/team_random/pull/195)** — part of epic
[#81](https://github.com/KBerkeYilmaz/team_random/issues/81), tracked by issue
[#194](https://github.com/KBerkeYilmaz/team_random/issues/194). Also closes
[#166](https://github.com/KBerkeYilmaz/team_random/issues/166) (next-intl request config returned no
`locale`), which the next-intl 4 migration fixes as a required part of the change.

> **Ordering note — shipped ahead of Phase 4c / 4d.** The 2026-07-09 reshape put all of Phase 4
> (tooling, tests, CI) before this bump. On **2026-12-27** the owner pulled Phase 5 forward, ahead of
> Phase 4's remaining slices (4c e2e, 4d CI): `main` was on Next 14.2.35, the last 14.x release,
> which no longer gets fixes. Phase 4a (lint/format/hooks) and 4b (Vitest) were already in place and
> served as the regression net, alongside the `typecheck-and-build` CI gate and a manual
> production smoke test (below). 4c / 4d follow on the upgraded framework.

---

## What changed

| Area | Before | After |
|---|---|---|
| `next` | 14.2.35 | **16.5.3** |
| `react` / `react-dom` | ^18 | **19.3.1** |
| `@types/react` / `@types/react-dom` | 18.2.74 / ^18.3.7 | **19.3.4 / 19.3.0** (+ matching `overrides`, added by the codemod) |
| `eslint-config-next` | ^15.5.7 | **16.5.3** (closes the Phase 4a deviation) |
| `next-intl` | ^3.10.0 (3.26.5) | **^4.17.5** |
| `lucide-react` | ^0.364.0 | **^0.397.0** (first release whose `react` peer includes 19) |
| `next-themes` | ^0.3.0 | **^0.4.6** (0.4 adds React 19 peers) |
| `@eslint/eslintrc` (dev) | ^3 | removed (only the FlatCompat bridge used it) |

Everything else that touches React already accepts React 19 at its locked version and was **not**
bumped: Radix (all `@radix-ui/*`), EdgeStore (`@edgestore/react` / `server` 0.1.7, `react >=16.8`),
Framer Motion 11.18 (`^18 || ^19`), `@tanstack/react-table` 8.21 (`>=16.8`), react-hook-form 7.81
(`^19`), cmdk 1.1, embla 8.6, react-day-picker 8.10.2, react-resizable-panels 2.1, jotai, zustand,
`@vercel/analytics`, and Better Auth 1.6.23 (`next ^14 || ^15 || ^16`, `react ^18 || ^19`).

### Commits (in order)

| Commit | What |
|---|---|
| `chore(deps): bump next 16, react 19 and eslint-config-next 16 via codemod` | Dependency half of `npx @next/codemod@latest upgrade latest --yes --skip-adoption`. |
| `build(eslint): consume eslint-config-next 16 as native flat config` | config-next 16 is flat-native; FlatCompat crashes on it. Temporarily +6 baselined findings, fixed in source later in the PR (see below). |
| `refactor: apply next 16 codemod source transforms` | Async `params` / `cookies()`; `middleware.ts` → `proxy.ts`. Mechanical. |
| `build(deps): bump next-intl 4, lucide-react and next-themes for next 16` | The three packages whose peer ranges exclude Next 16 / React 19. |
| `fix(i18n): migrate to the next-intl 4 request config and navigation APIs` | `requestLocale` + returned `locale` (#166), `createNavigation`, `redirect({ href, locale })`, explicit plugin path. |
| `fix(theme): import ThemeProviderProps from the next-themes root` | `next-themes/dist/types` is gone in 0.4. |
| `build(ts): accept next 16's tsconfig.json rewrite` | `jsx: react-jsx` + `.next/dev/types` include (Next writes these on every build). |
| `build(deps): drop @eslint/eslintrc and restore the eslint ^9 range` | Unused devDep; undo the codemod's exact `eslint` pin. |
| `docs(comments): update source comments for proxy.ts and async params` | Comments the rename/codemod left false. |
| `docs(migration): …` / `docs(claude): …` | This doc + plan/README/CLAUDE.md reconciliation. |
| `fix(dashboard): authorize every dashboard page, not only the layout` | `lib/requireAdminPage.ts`, called by the layout and every dashboard page first (see "Dashboard gate"). |
| `test(vitest): exclude .context/ and refresh the jsx config comment` | Vitest no longer collects tests from the gitignored `.context/` scratch folder. |
| `chore(lint): drop the unused no-var disable in lib/database.ts` | A directive that suppressed nothing. |
| `refactor(forms)` / `refactor(counter)` / `refactor(wavy-background)` / `refactor(carousel)` | The 6 `react-hooks/set-state-in-effect` findings, fixed in source. |
| `build(eslint): prune the baseline after fixing the react-hooks findings` | Baseline 93 → **85** (below main's 87). |
| `fix(i18n): share one next-intl routing config between proxy and navigation` | One `defineRouting` (`localePrefix: "as-needed"`) in `config.ts`. |
| `fix(inbox): stop logging the mailbox contents on every page load` | The inbox page called `fetchInbox()` only to `console.log` the result; `<Mail>` fetches its own data, so the call is dropped. |

### The codemod (`@next/codemod` 16.5.3)

- `npx @next/codemod@latest upgrade latest --yes --skip-adoption` ran the Next 15 + 16 migrations
  (incl. `next-async-request-api` and `middleware-to-proxy`), the React 19 recipe and the
  `types-react-codemod` preset. The React recipes changed **no files** (no `ReactDOM.render`,
  string refs, `useFormState`, PropTypes, or deprecated React types in the tree).
- **`--skip-adoption`**: the first run also applied the optional **Cache Components adoption**
  codemod, which adds `export const instant = false` (an opt-out of instant-navigation validation)
  to every segment. The app does not enable `cacheComponents`, so that is inert noise; the run was
  reset and repeated with `--skip-adoption`.
- `rename-middleware-to-proxy` runs **inside** `upgrade`; running it separately afterwards was a
  no-op (it refuses to run on a dirty tree, and the rename was already done).
- **Async request APIs.** The codemod made `params` a `Promise` (awaited) in
  `dashboard/members/[id]` and `dashboard/works/[id]`, unwrapped it with React `use()` in the
  (sync) `[locale]/layout.tsx`, and awaited `cookies()` in `actions/emailAction.ts` and the inbox
  page. Every Better Auth `auth.api.getSession({ headers })` call already used `await headers()`
  (Phase 1) or the route handler's `req.headers`, so none needed changes.
- **Grep check (final HEAD):** no synchronous `params.` / `searchParams` / `cookies()` / `headers()`
  access remains, no `middleware` export, and no `middleware.ts` file.

### `middleware.ts` → `proxy.ts`

Only the file name and the exported function name (`middleware` → `proxy`, still the default
export) changed. `next build` lists it as `ƒ Proxy (Middleware)`. Proxy runs on the **Node.js
runtime** in Next 16; Better Auth's `getSessionCookie` (a pure cookie read) and next-intl's
`createMiddleware` both run there unchanged — matching Better Auth's own Next 16 guidance (optimistic
cookie check in `proxy.ts`, the real check per page/route). The real admin gate is still the
`(dashboard)` layout.

### next-intl 3 → 4

- **`i18n.ts`** — the deprecated `locale` argument is gone. The config awaits `requestLocale`,
  validates it with `hasLocale(locales, …)` (an unknown or missing locale still `notFound()`s, as
  before) and **returns `locale`**. The missing return value is exactly what logged
  ``A `locale` is expected to be returned from `getRequestConfig`…`` in production (#166): the
  message reproduces on a `main` build and is gone on this branch.
- **Plugin path** — next-intl 4 only auto-discovers `./(src/)i18n/request.{ts,tsx,js,jsx}`. The
  request config stays at the root `i18n.ts`, and `next.config.mjs` passes it explicitly:
  `createNextIntlPlugin("./i18n.ts")` (smaller change than moving the file and every doc pointer).
- **`navigation.ts`** — `createSharedPathnamesNavigation` was removed; `createNavigation` is its
  documented replacement.
- **One routing config (`config.ts`).** Before, `proxy.ts` had an inline config with
  `localePrefix: "as-needed"` while navigation used next-intl's default `always`. Every English
  `<Link>` / redirect pointed at `/en/…`, and the proxy redirected that to the unprefixed path: an
  extra 307 per English navigation. `config.ts` now exports one
  `defineRouting({ locales: ["en", "tr"], defaultLocale: "en", localePrefix: "as-needed" })`,
  used by both `createMiddleware` (proxy) and `createNavigation`. English links now render as `/`,
  Turkish as `/tr`.
- **`redirect`** now takes `{ href, locale }`; the dashboard gate passes `locale: await getLocale()`.
  It still throws `NEXT_REDIRECT`, and now targets `/` or `/tr` directly.
- **Locale cookie (behaviour change, upstream default):** next-intl 4's `NEXT_LOCALE` cookie is a
  **session** cookie (observed: `NEXT_LOCALE=tr`, no expiry, after switching to TR) and is only set when the user switches to a locale that differs from their
  `accept-language`. We keep the default.
- `NextIntlClientProvider` still receives `messages={useMessages()}` explicitly; v4 can inherit them,
  but passing them is still supported, so that line was left alone.

### Dashboard gate — `lib/requireAdminPage.ts`

The App Router renders a layout and its page **in parallel**, so a page can't rely on its layout's
check having run before its own data reads. Next's guidance is to authorize close to the data.
`requireAdminPage()` holds the same session-derived rule the layout used inline: role must be
`"admin"`, otherwise next-intl's locale-aware redirect to `/`. It is wrapped in React `cache()`, so
the layout and page share one session lookup per request. The `(dashboard)` layout and **every
dashboard page** (home, members, members/[id], works, works/[id], inbox, account) call it first;
the home page also takes its greeting session from it. `lib/requireAdminPage.test.ts` pins the
three cases (no session, non-admin, admin). Convention recorded in `app/CLAUDE.md`.

### ESLint (`eslint.config.mjs`)

`eslint-config-next` 16 ships native flat-config arrays and dropped its legacy eslintrc build, so
`compat.extends("next/core-web-vitals")` crashed on load ("Converting circular structure to JSON").
The config now imports `eslint-config-next/core-web-vitals` directly; the rest of the composition
(typescript-eslint recommended, full jsx-a11y, `import/order`, `.jsx`, CommonJS override) is
unchanged. `npm run lint` was already `eslint .`, so the removal of `next lint` in 16 needs no
script change.

### Caching

Next 15+ does not cache `fetch` / GET route handlers by default. Nothing here relied on the old
defaults: the inbox `fetchInbox` / `fetchUnseen` calls are explicitly `cache: "no-store"` and the
`/api/email` + `/api/email/count` responses send `Cache-Control: no-store`. Every route builds as
`ƒ` (dynamic, server-rendered on demand), the same as on 14, because each reads request data
(session, cookies, or the next-intl request locale). The `revalidatePath` calls in
`actions/memberAction.ts` / `workAction.ts` are unchanged and still valid APIs in 16. With every
dashboard route dynamic, they have nothing cached to invalidate either way.

### Other Next 16 defaults checked

- **Turbopack** is now the default for `next build` (`▲ Next.js 16.5.3 (Turbopack)`).
  `next.config.mjs` has no `webpack` customisation, so nothing needed porting.
- **`images`** — only static local `next/image` sources (`/images/logos/logodef.png`), no `quality`
  prop, no query strings, and `remotePatterns` (not the deprecated `domains`). The 16 changes to
  `qualities`, `imageSizes`, `minimumCacheTTL`, `localPatterns.search` and local-IP defaults
  don't affect current usage.
- **`tsconfig.json`** — `next build` rewrites `jsx` to `react-jsx` (mandatory) and adds the
  `.next/dev/types/**/*.ts` include; committed so builds don't dirty the tree.

### The Google Fonts build flake (Next 14)

Two Next 14 builds on 2026-12-27 (main's CI + Vercel at `f16533e`, and PR #192's first CI run) died
in `app/fonts.ts` with `TypeError: Cannot read properties of null (reading '1')` at
`next/dist/compiled/@next/font/dist/google/loader.js:112`, i.e.
`/\.(woff|woff2|eot|ttf|otf)$/.exec(googleFontFileUrl)[1]`. Google Fonts sometimes serves an
**extensionless** `/l/font?kit=…` URL, and the regex returned `null`.

**Next 16 handles it.** The extension logic moved to
`@next/font/dist/google/find-font-files-in-css.js`, which strips the query/hash, tries the pathname
extension, falls back to the CSS `format('…')` hint, and finally defaults to `woff2`. There is no
unguarded `[1]` on a null match, so this flake should not recur. `app/fonts.ts` and the dashboard
layout's direct `Inter()` call were not changed.

---

## Deviations from the plan (per the self-correction rule)

1. **`--skip-adoption` on the codemod** (see above). The plan said "run `upgrade latest`"; the
   default run also adopts Cache Components opt-outs the app doesn't need.
2. **lucide-react and next-themes were bumped.** The plan listed EdgeStore / Framer Motion / Radix
   as the peers to check. Those were fine. lucide-react 0.364 and next-themes 0.3 were the ones
   that excluded React 19, so npm could not resolve the tree (`ERESOLVE`) without bumping them.
   Both bumps are minimal (lucide to the first React-19-compatible release).
3. **The three peer bumps share one commit.** npm can't resolve the tree while any one old range is
   present, so a per-package install is impossible. The code adaptations are still separate commits.
4. **The react-hooks 7 findings were fixed, not baselined; the baseline went 87 → 85.**
   config-next 16 bundles `eslint-plugin-react-hooks` 7, whose recommended set adds the
   React-Compiler-era `react-hooks/set-state-in-effect` **error**. It flagged 6 pre-existing
   effects. They were first baselined (93) and then, at the owner's request, fixed in this PR. All
   fixes are behaviour-preserving:
   - `EditMemberForm` / `EditUserForm`: the dropzone width now comes from
     `components/forms/useDropzoneWidth.ts`, a `useSyncExternalStore` hook on window `resize`, with
     the same min/max/ratio and the old initial width as the server snapshot.
   - `EditWorkForm`: the same state, which it never rendered, so it was removed.
   - `CounterNumber`: an unread `checked` state, removed.
   - `wavy-background`: the Safari check via `useSyncExternalStore`, with a `false` server snapshot.
   - shadcn `carousel`: `canScrollPrev/Next` via `useSyncExternalStore` over Embla's
     `select`/`reInit` events. That also removes a `reInit` listener the generated code leaked;
     marked as a local change.

   Removing the dead state cleared 2 baselined `no-unused-vars` as well.
5. **`typescript-eslint` recommended kept instead of switching to `eslint-config-next/typescript`.**
   config-next 16's `typescript` entry is the same typescript-eslint recommended set; swapping would
   be churn with no rule change.
6. **Lockfile.** Regenerated with npm **10** (`npx -y npm@10 install --package-lock-only`, then a
   clean `rm -rf node_modules && npm ci`). Checked against #176's npm-11 churn: of 852 lockfile
   entries whose version is unchanged, 7 flipped a `dev` / `devOptional` flag, and all 7 trace to
   real graph changes. Next 16 depends on `baseline-browser-mapping`. `decimal.js` lost its
   next-intl 3 (`@formatjs`) parent. react-hooks 7 pulls in `@babel/core`, which fills jotai's
   optional peer and makes `browserslist` & co. `devOptional`. #176 is not folded in.
7. **Local toolchain.** Verification ran locally on Node 22.22 / npm 10.9.7. `engines` is `24.x`, so
   npm prints `EBADENGINE`. CI and Vercel build on Node 24.

## Verification (final HEAD)

Builds and the server smoke test used the **placeholder env** from
`.github/workflows/build-check.yml` (DB intentionally unreachable); no real secrets.

- `npm run typecheck` — clean (exit 0).
- `npm run lint` — `✖ 294 problems (0 errors, 294 warnings)`. 85 findings are baselined. The
  warnings are mostly the pre-existing `import/order` / `no-img-element` / `exhaustive-deps` set;
  react-hooks 7 adds one new warning, `react-hooks/incompatible-library`
  (`components/ui/data-table.tsx`, TanStack Table's `useReactTable`).
- `npm run test` — `Test Files 5 passed (5)`, `Tests 33 passed (33)`, incl. the 7 `lib/auth.test.ts`
  tests that pin the #180 lock-down (file unchanged) and the 3 new `lib/requireAdminPage.test.ts`.
  A deliberately failing probe test under `.context/tmp/` is not collected.
- `npm run build` — `▲ Next.js 16.5.3 (Turbopack)`, `✓ Compiled successfully`, 14 routes +
  `ƒ Proxy (Middleware)`.
- `npm run check:docs` — passes.
- `npm ci` on the final lockfile — clean. `npm ls` shows no new invalid peers; the only remaining
  one is the pre-existing `@types/node@20.12.4` vs vite's `^20.19.0 || >=22.12.0` (Phase 4b note).

**Production `next start` smoke** — run against this branch **and** an `origin/main` build side by
side. Every row matched `main` except the gate's redirect target, which is now `/` instead of `/en`
(the shared routing config):

| Request | Result |
|---|---|
| `GET /`, `GET /tr` | 200, `<html lang="en">` / `<html lang="tr">` |
| `GET /dashboard`, `/tr/dashboard`, `/about` (no cookie) | 307 → `/` (proxy optimistic gate) |
| all 8 dashboard routes (bogus session cookie) | `requireAdminPage()`: the response carries only the redirect (`/` or `/tr`); no dashboard page content, and no dashboard data read runs |
| `GET /api/auth/ok` · `GET /api/auth/get-session` | 200 `{"ok":true}` · 200 `null` |
| `POST /api/auth/sign-up/email` · `POST /api/auth/sign-in/email` | **404** · **404** (#180 lock-down holds) |
| `POST /api/email` (contact) | 503 `email-not-configured` (inert while `APP_EMAIL` is unset, #117) |
| `GET /api/email` · `GET /api/email/count` (no session) | 401 · 401 |
| `POST /api/user` (no session) | 400 (admin-only `createUser`) |
| `POST /api/edgestore/init` (anon) · `GET /api/edgestore/health` | 500 (known, #165) · 200 |
| `GET /fr.x` | 404 (invalid locale still `notFound()`s) |

**Browser pass** (headless Chromium against the same production build) checks client hydration
under React 19. `/` and `/tr` render fully styled, with no hydration or React errors. The language
switch goes EN → TR (`/tr`, `lang="tr"`) → EN (`/`), and the `NEXT_LOCALE` cookie follows
(`tr` → `en`), with the shared `as-needed` routing config. A Safari user agent still gets
wavy-background's CSS blur fallback, and Chromium doesn't. The theme toggle
switches light ↔ dark under next-themes 0.4. Console noise is limited to `_vercel/insights/script.js`
404 (that file only exists on Vercel) and the known anonymous EdgeStore init 500 (#165).

The EdgeStore Next adapter routes on `req.nextUrl.pathname` and never reads route `params`, and
Better Auth's `toNextJsHandler` reads only the request, so neither catch-all handler is affected by
async `params`.

## Follow-ups

- **Phase 4c / 4d** run next on the upgraded framework (Playwright e2e; wire lint + Vitest into CI).
- **Not verifiable at runtime here:** the signed-in dashboard (the Edit*Form dropzone widths, the
  WorkDetails carousel, the `[id]` pages' awaited `params`, inbox cookies, uploads). Sign-in is
  disabled (#180) and the smoke DB is unreachable, so typecheck, build, lint and unit tests cover
  them. Phase 4c's Playwright suite should exercise them.
- `NextIntlClientProvider` could drop the explicit `messages` prop (v4 inherits them). That's
  cosmetic and belongs to Phase 7.
