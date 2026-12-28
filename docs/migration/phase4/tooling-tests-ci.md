# Phase 4 — Tooling, Tests, CI

**Status: ✅ Shipped** — all four slices (4a PR #146, 4b PR #154, 4c PR #203, 4d PR #202) — part of epic [#81](https://github.com/KBerkeYilmaz/team_random/issues/81),
tracked by umbrella issue [#144](https://github.com/KBerkeYilmaz/team_random/issues/144).
Shipped as **four focused slices**, each its own issue + branch + PR (decision locked with the
user: a phase this large ships as focused PRs under an umbrella issue rather than one mega-PR).

| Slice | Concern | Issue | Status |
|---|---|---|---|
| **4a** | Tooling guardrails — ESLint 9 flat config, Prettier, husky + lint-staged | [#145](https://github.com/KBerkeYilmaz/team_random/issues/145) | ✅ Shipped — PR [#146](https://github.com/KBerkeYilmaz/team_random/pull/146) |
| **4b** | Unit tests — Vitest + RTL (`requireAdmin` forged-role, Zod schemas, `ContactForm`) | [#153](https://github.com/KBerkeYilmaz/team_random/issues/153) | ✅ Shipped — PR [#154](https://github.com/KBerkeYilmaz/team_random/pull/154) |
| **4c** | E2E — Playwright (role enforcement, auth lock-down, CRUD, contact API, public pages) + `mongodb-memory-server`; e2e step in CI | [#200](https://github.com/KBerkeYilmaz/team_random/issues/200) | ✅ Shipped — PR [#203](https://github.com/KBerkeYilmaz/team_random/pull/203); see [Slice 4c](#slice-4c--e2e-playwright-shipped-pr-203) |
| **4d** | CI + docs — lint + Vitest in the required CI job; real README; `.env.example` drift test; logger deferred | [#201](https://github.com/KBerkeYilmaz/team_random/issues/201) | ✅ Shipped — PR [#202](https://github.com/KBerkeYilmaz/team_random/pull/202); see [Slice 4d](#slice-4d--ci--docs) |

Phase 4 was pulled **ahead of the Next 16 bump** (Phase 5) by the 2026-07-09 reshape so the tests
exist as a regression net for that upgrade. **On 2026-12-27 the owner pulled Phase 5 ahead of 4c / 4d**
(Next 14 no longer gets fixes), so 4c / 4d now land on Next 16 — see
[../phase5/next-16-react-19.md](../phase5/next-16-react-19.md). This doc is extended in 4b–4d.

**Re-slice (2026-12-27, owner decision):** the **e2e CI step moved from 4d into 4c**, so the
Playwright suite lands already enforced by the required `typecheck-and-build` check instead of
waiting for 4d. 4c appends its steps at the end of that job (after the build they reuse); 4d keeps
lint + the unit tests in CI, the README and the `.env.example` work.

---

## Slice 4a — Tooling guardrails (shipped, PR #146)

### Problem it addresses

The repo had **no regression net** at the tooling layer:

- **Lint was dead.** `.eslintrc.json` extended `next/babel` — a **Babel preset, not an ESLint
  config** — so `next lint` crashed (`Failed to load config "next/babel"`) before checking a
  single line.
- **Prettier was installed but unconfigured** (`^3.2.5` + `prettier-plugin-tailwindcss`, unused).
- **No git hooks** — nothing stopped a badly-formatted or lint-erroring commit.

### What shipped (per commit)

| Commit | Scope |
|---|---|
| `build(eslint): replace broken next/babel config with ESLint 9 flat config` | ESLint 9 + `eslint.config.mjs`; `lint` → `eslint .`; `lint:fix`; delete `.eslintrc.json`; committed `eslint-suppressions.json` baseline. |
| `build(prettier): add Prettier config, ignore file, and format scripts` | `prettier.config.mjs` (wires the Tailwind class-sort plugin), `.prettierignore`, `format`/`format:check` scripts. |
| `style: format the codebase with Prettier (one-time, mechanical)` | Isolated `prettier --write .` over 97 source files (76 tsx / 16 ts / 2 mjs / 2 js / 1 json). No logic change. |
| `build(husky): add husky + lint-staged pre-commit guardrail` | husky v9 + lint-staged; `prepare: husky`; `.husky/pre-commit` = lint-staged then whole-project `tsc --noEmit`. |
| `docs(migration): document Phase 4a …` | This doc + README/plan/CLAUDE reconciliation. |
| `fix(eslint): fix the auto-fixable findings instead of baselining them` | Review follow-up: `prefer-const`/`no-var` fixed in source + pruned from the baseline (decision 3). |
| `build(eslint): lint .jsx and all pre-commit extensions; drop redundant globs` | Review follow-up: `.jsx` linted, pre-commit eslint covers `.js/.mjs/.cjs`, redundant CommonJS globs trimmed. |

### The ESLint flat config (`eslint.config.mjs`)

Composed with `typescript-eslint`'s `config()` helper:

1. `ignores` — `.next`, `node_modules`, `build`, `out`, `coverage`, `next-env.d.ts`, and (added by
   #172) Conductor's gitignored `.context/` scratch folder — flat config doesn't read `.gitignore`.
2. `js.configs.recommended` (core JS).
3. `typescript-eslint` recommended (TS correctness).
4. `next/core-web-vitals` **via `FlatCompat`** (eslint-config-next has no native flat build; this
   one entry registers the `@next/next` + `react` + `react-hooks` + `jsx-a11y` + `import` plugins
   with Next's curated rules). *Since Phase 5: config-next 16 is flat-native, so
   `eslint-config-next/core-web-vitals` is imported directly and FlatCompat is gone.*
5. Full `jsx-a11y` recommended + `import/order` (warning) **layered onto** the plugins registered
   in (4) — flat config forbids re-declaring a plugin name.
   - Plus a `**/*.jsx` registration with JSX parsing — the default flat set is js/cjs/mjs and
     (2)–(4) add ts/tsx, so a plain `.jsx` file (e.g. `components/Counter.jsx`) would otherwise be
     **silently unlinted**.
6. A CommonJS-config override: `require()` is legitimate in `tailwind.config.js` / `postcss.config.js`,
   so `@typescript-eslint/no-require-imports` is off for those files (matched by `*.config.js`).

### Key decisions & deviations from the plan (flagged per the self-correction rule)

1. **eslint-config-next `14.1.4` → `^15.5.7`, NOT the plan's `14.2.35`.** This is the load-bearing
   deviation. eslint-config-next **14** bundles a **pre-ESLint-9 plugin set** that cannot run under
   ESLint 9:
   - its `@rushstack/eslint-patch` (1.10.2) **hard-throws** on ESLint 9 ("only tested with ESLint
     6.x/7.x/8.x"), so `next/core-web-vitals` won't even load; and
   - its `eslint-plugin-react` (7.34) calls `context.getFirstTokens`, an API **ESLint 9 removed**,
     so `react/display-name` crashes mid-lint.

   Forcing config-next 14 onto ESLint 9 needs a cascade of transitive `overrides` fighting the whole
   pinned ecosystem. eslint-config-next **15.x** instead drops the rushstack patch, ships
   eslint-9-compatible plugins (react 7.37, jsx-a11y 6.10, import 2.32), **installs with no
   peer-dep override**, and its `@next/next` rules are Next-version-agnostic best practices that lint
   a Next 14 app fine. **Phase 5's Next 16 codemod realigns config-next to 16** (matching `next`
   again), at which point this is a non-issue. **Closed by Phase 5 (PR #195):** config-next is
   16.5.3, consumed as native flat config (`eslint-config-next/core-web-vitals`; FlatCompat and
   the `@eslint/eslintrc` devDep are gone).

2. **`typescript-eslint` recommended stands in for `next/typescript`.** The plan listed
   `next/typescript`, which only ships in eslint-config-next 15+. We deliberately do **not** extend
   `next/typescript` here (its Next-15 TS rules are Phase 5's call); typescript-eslint's recommended
   config gives equivalent TS coverage on Next 14.

3. **`eslint-suppressions.json` baseline instead of a mega-cleanup.** The first-ever lint of a
   never-linted tree found ~94 pre-existing errors. The **auto-fixable** ones (`prefer-const` ×5,
   `no-var` ×1) are **fixed in source, not baselined** — otherwise the pre-commit `eslint --fix`
   would rewrite the suppressed line, make the suppression unused, and fail the *next* lint (ESLint
   exits non-zero on stale suppressions). The remaining **89 non-auto-fixable findings** (64
   `no-unused-vars`, plus `no-explicit-any`, `no-empty`, and a handful of `jsx-a11y` — including the
   one in `components/Counter.jsx`, now that `.jsx` is linted) are captured in a committed baseline
   generated with ESLint 9's native `eslint --suppress-all`. **Rules stay strict (errors are
   errors)** — any NEW violation still fails lint (verified) — while `npm run lint` is green today.
   Later phases burn the baseline down (dead-code/`any` cleanup — the phase3 doc already deferred
   these here; a11y in the frontend-polish phase). Regenerate after a cleanup batch with
   `npm run lint -- --suppress-all`, or drop a single fixed finding with `--prune-suppressions`.

4. **Prettier scope: code yes, Markdown no.** The plan expected a "modest" format diff; in reality
   **97 source files** differed (chain re-wrapping + Tailwind class sorting). The one-time
   `prettier --write .` is isolated in its own `style:` commit (plan-sanctioned), verified
   behaviour-preserving (`tsc` + `next build` + `eslint` all stay green after it). Markdown is
   **excluded** via `.prettierignore`: Prettier pads every Markdown table column, producing large,
   low-value diffs across the hand-maintained CLAUDE.md waterfall + `docs/migration`, and it would
   collide with the doc edits this very slice makes. `messages/*.json`, `package-lock.json`,
   `eslint-suppressions.json`, and `.context`/`.claude` are excluded too.

5. **husky under a git worktree.** This workspace is a `git worktree`; husky v9's `prepare` sets
   `core.hooksPath=.husky/_` in the shared repo config and the relative path resolves per-worktree.
   Verified: the hook fires and blocks a bad commit here.

6. **lint-staged covers every linted extension; Markdown stays out.** `eslint --fix` + `prettier`
   run on staged `*.{ts,tsx,js,mjs,cjs,jsx}` (matching what `eslint .` lints), and `prettier` alone
   on `*.{json,css}`. Markdown is Prettier-ignored (decision 4), so it is in neither glob — keeping
   the two consistent.

### Verification (empirical — CLAUDE.md)

1. **`npm install`** — clean, no `--legacy-peer-deps`, no overrides. Resolved `typescript@6.0.3`
   (see flag below), `typescript-eslint@8.63.0`, `eslint@9.39.5`, `eslint-config-next@15.5.20`.
2. **`npm run lint`** — **passes** (was a hard crash). Proof it lints: adding an unused import
   makes it **fail** (`@typescript-eslint/no-unused-vars`, error), reverting restores green.
3. **`npm run format:check`** — passes after the one-time format commit.
4. **Pre-commit hook** — staging a file with a new unused var makes `git commit` fail
   (`husky - pre-commit script failed (code 1)`, lint-staged reverts); fixing it lets the commit
   through. Directly satisfies the plan's "a bad commit is blocked by husky".
5. **`npm run typecheck`** clean; **`npm run build`** green (7/7 static pages; Tailwind class
   reordering did not change the build).
6. **`npm run check:docs`** — passes (the new phase4 doc paths resolve).

### Flags surfaced (don't smuggle)

- **`typescript: ^6.0.3` is real, not a stray edit.** The plan flagged it as possibly anomalous
  (should maybe be `^5.x`). `npm install` resolves it to a genuine published **6.0.3**, and
  `typecheck`/`build` are green — so **no separate issue is needed**; it stands.
- **`.github/workflows/build-check.yml` comment updated.** Its comment claimed the ESLint config is
  "known-broken (next/babel)" and would be fixed in "Phase 5" (the pre-reshape number for this
  tooling work — now Phase 4). Lint is now fixed, so the comment was
  factually wrong; it is corrected to point at flat config and note the **CI lint step lands in
  slice 4d** (workflow behaviour unchanged — 4a does not touch CI).
- **CI stays lint-free until 4d.** `build-check.yml` still runs only `typecheck` + `next build`;
  wiring `lint` + tests into CI is 4d's job (and 4d must **extend `build-check.yml` in place** — the
  required status check is the **job name** `typecheck-and-build`; renaming it breaks branch
  protection).
- **`.env.example` (#115) reconciliation is 4d's**, per the umbrella issue.

---

## Slice 4b — Unit tests (shipped, PR #154)

### Problem it addresses

4a gave the repo a tooling floor but **still zero tests** — no Vitest/RTL/jsdom, no `test` script,
nothing to catch a regression in the security-critical `requireAdmin()` guard or in the shared Zod
schemas. 4b adds the first automated tests, establishing the harness and patterns that 4c
(Playwright E2E) and 4d (CI wiring) build on.

### Approach — B (pure-logic tests + one RTL smoke test)

Most targets are pure logic and are tested by direct calls in Vitest's node environment. Exactly
**one** React Testing Library test renders a real form (`ContactForm`) in jsdom — a deliberate,
spec-noted reading of the issue's literal "Vitest + RTL". We do **not** RTL-render every form; that
is low-ROI and largely redundant with the schema tests (see Flags).

### What shipped (per commit)

| Commit | Scope |
|---|---|
| `build(vitest): add Vitest + Testing Library harness and test scripts` | Vitest 3 + jsdom + Testing Library (react/dom/jest-dom/user-event) dev deps; `vitest.config.ts` + `vitest.setup.ts`; `test` / `test:watch` scripts. |
| `refactor(schemas): extract contact/login/edit-user schemas into actions/schemas.ts` | Move the last inline form schemas into the shared `actions/schemas.ts`; rewire ContactForm/LoginForm/EditUserForm; single-source the EditUser/updateUser pair. |
| `test: add unit tests for requireAdmin, shared Zod schemas, and ContactForm` | The three suites (23 tests). |
| `docs(migration): document Phase 4b …` | This section + README/CLAUDE reconciliation. |

### The harness (`vitest.config.ts` / `vitest.setup.ts`)

- **Path aliases via Vitest's built-in `resolve.alias`, derived from tsconfig `paths`** (each
  mapping → a precise `^prefix` regex) — **not** the `vite-tsconfig-paths` plugin the plan sketched
  (see the load-bearing deviation below). _(4b shipped this as a single hard-coded `@/` alias;
  refined in #160 to read tsconfig at config-load so the two auto-sync.)_
- **`esbuild: { jsx: "automatic" }`** — required because tsconfig is `jsx: "preserve"` (Next's
  SWC/Babel transforms JSX at build time); without it esbuild would emit un-executable JSX.
- **`test.environment: "node"`** (the fast default); the single RTL file opts into jsdom via a
  first-line `// @vitest-environment jsdom` docblock (no deprecated `environmentMatchGlobs`).
- **`test.globals: false`** — every test imports `describe/it/expect/vi` explicitly, so **no**
  `eslint.config.mjs` or tsconfig `types` change is needed.
- **`vitest.setup.ts`** imports `@testing-library/jest-dom/vitest` once, registering the DOM
  matchers and making their type augmentation visible to the whole-project `tsc`.

### The three suites (colocated with source)

- **`lib/authGuard.test.ts` — the crown jewel.** `vi.hoisted` + `vi.mock("@/lib/auth", …)` (so the
  real Better Auth `MongoClient` / fail-fast `@/lib/env` never load) + `vi.mock("next/headers", …)`.
  Asserts `requireAdmin()` rejects a no-session request **and** a forged `role:"user"` session, and
  returns the session unchanged for `role:"admin"`. This is the regression net for AUDIT #83.
- **`actions/schemas.test.ts`.** Table-driven valid/invalid for every shared schema
  (member/updateMember/work, `updatePasswordSchema`'s min(8) boundary + `.refine`, and the newly
  extracted contact/login/editUser). Also asserts `updateMemberSchema` omits `memberImage` via
  `.shape` and that `editUserSchema` emits the canonical "User name…" message. Messages are read from
  `error.issues` (no `flatten().fieldErrors` index-signature friction). Zero mocks.
- **`components/forms/ContactForm.test.tsx`.** The one RTL smoke test: mounts the form in jsdom and
  proves empty-submit Zod messages surface as DOM text through the shadcn `<Form>`/`<FormMessage>`.
  *(Later, #199: `ContactForm` and this test were deleted with the old homepage. The suite's RTL
  smoke test is now `components/landing/Landing.test.tsx`, which renders the liquid homepage.)*

### Schema extraction + consolidation (the rider)

Extracting the inline schemas is the **prerequisite** for testing form validation as pure logic, so
it ships inside 4b (user-approved, not unrelated churn):

- New `contactSchema` / `loginSchema` / `editUserSchema` (+ inferred input types) in
  `actions/schemas.ts`, messages copied verbatim from the former inline definitions.
- `ContactForm` / `LoginForm` / `EditUserForm` consume the shared schemas; the now-unused
  `import { z }` is deleted from each.
- **EditUser/updateUser single-sourced** (mirrors the #126 password fix): `updateUser` drops its
  inline `userSchema` with the `{fullName,userMail}` remap and validates
  `editUserSchema.safeParse({name,email})`, typed `EditUserInput`. The `safeParse`-before-
  `requireAdmin()` ordering and the three baselined unused `id` params are preserved.

### Key decisions & deviations from the plan (flagged per the self-correction rule)

1. **`@/` alias via `resolve.alias`, NOT `vite-tsconfig-paths` — the load-bearing deviation.** That
   plugin declares `vite` as a **peer dependency**, and the only vite that installs cleanly against
   this repo's pinned `@types/node@20.12.4` is vite 6, while Vitest 3 bundles vite 7. The resulting
   split tree type-checks as two incompatible `Plugin` types and **fails the pre-commit
   `tsc --noEmit`**. Resolving `@/` with Vitest's built-in alias (a precise `^@/` regex that never
   clobbers scoped `@testing-library/*` packages) needs no external plugin, no second vite, and no
   version pinning — net **two fewer dev deps** than the plan (`vite`, `vite-tsconfig-paths`).
   _(Follow-up #160 keeps the plugin's auto-sync benefit by deriving the aliases from tsconfig
   `paths` at config-load via the TypeScript compiler API — still no new dependency.)_
2. **One user-visible behaviour change.** `EditUserForm`'s name-too-short message becomes the
   canonical **"User name must be at least 3 characters."** (was a copy-pasted "Member name…").
   Safe: `EditUserForm` reads only `result.error`, never the field-level `errors` map, so
   consolidating `updateUser`'s error keys onto `{name,email}` has no UI effect.
3. **RTL renders exactly one form (`ContactForm`), not all** — by design (Approach B).
4. **Coverage tooling (`@vitest/coverage-v8`) deferred to 4d** — no consumer until CI lands.
5. **A refactor (schema extraction) rides inside a testing slice** — the prerequisite for pure-logic
   form-validation tests, user-approved.

### Verification (empirical — CLAUDE.md)

1. **`npm install`** — clean, no `--legacy-peer-deps`. Resolved `vitest@3.2.7`, `jsdom@26.1.0`,
   `@testing-library/{react@16.3.2,dom@10.4.1,jest-dom@6.9.1,user-event@14.6.1}`.
2. **`npm run test`** — **green, 23/23** across the three suites. Proof it bites: temporarily
   weakening `requireAdmin`'s role check (dropping `role !== "admin"`) makes the forged-role test
   **fail** ("promise resolved … instead of rejecting"); restoring it goes green again.
3. **`npm run typecheck`** — clean (config + test files are in the program).
4. **`npm run lint`** + **`npm run format:check`** — clean. `eslint-suppressions.json` counts are
   **unchanged**: `userActions.ts` keeps its 3 `no-unused-vars` (the `id` params), `EditUserForm.tsx`
   its 1 `no-empty`; `ContactForm.tsx`/`LoginForm.tsx` are not baselined and stay lint-clean.
5. **`npm run build`** — green, 7/7 static pages (verified locally with a temporary dummy
   `.env.local`, since this workspace has no committed env; the app build is unaffected by 4b).
6. **`npm run check:docs`** — passes (the new 4b doc paths resolve).

### Files touched (4b)

- New: `vitest.config.ts`, `vitest.setup.ts`, `lib/authGuard.test.ts`, `actions/schemas.test.ts`,
  `components/forms/ContactForm.test.tsx`.
- Edited (code): `package.json` (+`package-lock.json`) dev deps & scripts; `actions/schemas.ts`
  (+3 schemas); `actions/userActions.ts` (`updateUser` → shared schema);
  `components/forms/{ContactForm,LoginForm,EditUserForm}.tsx` (consume shared schemas).
- Docs reconciled: this doc, `docs/migration/README.md`, `components/forms/CLAUDE.md`,
  `actions/CLAUDE.md`.

---

## Slice 4c — E2E (Playwright) (shipped, PR #203)

Issue [#200](https://github.com/KBerkeYilmaz/team_random/issues/200), PR [#203](https://github.com/KBerkeYilmaz/team_random/pull/203). Folder doc:
[`e2e/CLAUDE.md`](../../../e2e/CLAUDE.md) (how to run it, and the harness rules).

### Problem it addresses

4b gave the repo unit tests, but nothing exercised the running app: role enforcement on the
dashboard pages and API routes, the dashboard CRUD flows, the auth lock-down (#180) and the public
pages were checked only by hand. 4c adds a browser-level suite that runs against a real production
build and is enforced by the required CI check.

### The harness

- **Playwright 1.66, Chromium only**, against `next build` + `next start` (`playwright.config.ts`,
  `npm run test:e2e`). The script does not build; CI reuses the build its job just made.
- **`e2e/support/server.ts` is the `webServer`.** It starts an in-memory MongoDB, builds `MONGO_URI`
  from it, asserts the host is loopback, and spawns `next start` with a clean, explicit env.
  It is a wrapper rather than `globalSetup` because Playwright starts top-level `webServer`s
  **before** `globalSetup` (TestConfig.webServer docs), and the server needs the URI at boot.
- **Database:** `mongodb-memory-server-core` **10.4.3** (MongoDB 7.0.24 binary). See decision 1.
- **Seeded sessions:** sign-in is disabled (#180), so `signInAs(role)` inserts a Better Auth `user`
  and `session` directly (ObjectId `_id` and `userId`, the admin plugin's fields) and sets
  `better-auth.session_token` signed with the placeholder `BETTER_AUTH_SECRET`. The format
  (`encodeURIComponent(token + "." + base64(HMAC-SHA256(secret, token)))`, no `__Secure-` prefix
  over http) was read from better-auth 1.6.23 / better-call 1.3.7. No `account` document is
  needed: `getSession` reads only `session` + `user`. **App auth is unchanged**: no flag, plugin or
  test endpoint was added to `lib/auth.ts` or any app code.

### The safety guard (all of these, not one)

1. `MONGO_URI` is built from the memory server the harness started, never read from the
   environment or a `.env*` file.
2. Its host is asserted to be `127.0.0.1` / `localhost` before the server connects, and again in
   the seeding helpers before they connect.
3. `next start` gets **every** `lib/env.ts` variable explicitly (optional ones included) and
   nothing else from the shell except `PATH` / `HOME` / `TMPDIR`. The run fails if `lib/env.ts`
   gains a key the harness doesn't set. Next fills a variable from `.env.local` only when it is
   undefined in the process env (`@next/env` `processEnv`: a file value is applied only when
   `typeof processEnv[key] === "undefined"`), so a stray `.env.local` is inert. The rule to move
   `.env.local` out of the repo before any build/dev/start run stays anyway.
4. Dedicated port 3999 with `reuseExistingServer: false`, so Playwright can never attach to a dev
   server booted from the real `.env.local`.
5. Nothing is dropped: specs insert and delete by id, and the memory server's temporary directory
   is removed on shutdown (SIGTERM via `gracefulShutdown`).
6. `APP_EMAIL` / `APP_PASSWORD` are `""`, so no spec can send mail.

### The specs (35 tests)

| Spec | Covers |
|---|---|
| `e2e/public.spec.ts` | `/` and `/tr`: 200, `<html lang>`, exactly one `<h1>`, no uncaught page errors, no 5xx, zero console errors except the `/_vercel/insights/script.js` 404; `/en` is served at `/` |
| `e2e/auth-lockdown.spec.ts` | `sign-up/email` + `sign-in/email` → 404; `get-session` → 200 `null`; `/api/auth/ok` → 200; `proxy.ts` bounces `/dashboard`, `/dashboard/members`, `/tr/dashboard/works`, `/about` to `/` with no cookie; anonymous `POST /api/edgestore/init` → 500 `CREATE_CONTEXT_ERROR`, no ctx cookie (#198) |
| `e2e/roles.spec.ts` | anonymous, forged cookie, `user` and `admin` against all 7 dashboard pages (`requireAdminPage()`) and the API guards: `GET /api/email` and `/api/email/count` (401 / admin passes), `POST /api/user` (401 / 401 / 403 / 201 with the role forced to `user`), EdgeStore init (refused for every non-admin) |
| `e2e/crud.spec.ts` | admin create, edit and delete for members and works, through the UI and server actions, each step checked in the database |
| `e2e/contact.spec.ts` | `POST /api/email` → 503 `email-not-configured` (the homepage's contact form went away with #199, so the form tests did too) |

### Key decisions & deviations (flagged per the self-correction rule)

1. **`mongodb-memory-server-core` 10.x, not `mongodb-memory-server` 12.x.** Mongoose 8.24 tests
   itself with mongodb-memory-server 10.3.0, and MMS 10.x uses the same mongodb driver major (^6.9)
   as Mongoose 8; MMS 11/12 move to driver 7. The `-core` package is the same library without the
   postinstall binary download, so the binary is fetched on first run into a folder CI caches
   (`MONGOMS_DOWNLOAD_DIR`), independent of whether npm 11 runs install scripts.
2. **The server binds to `localhost`, not `127.0.0.1`.** next-intl serves `/` by rewriting it to
   `/en`, and Next builds that rewrite URL with host `localhost`. Bound to `127.0.0.1`, Next
   treated the rewrite as external and proxied it back through `proxy.ts` as `/en`, which
   redirects to `/` (as-needed), so the browser looped (`ERR_TOO_MANY_REDIRECTS`). It is still
   loopback-only.
3. **Two env values differ from `lib/env.ts`'s defaults, on purpose.** `IMAP_HOST` / `IMAP_PORT`
   point at a closed loopback port (not `imap.gmail.com`), so an admin call to the inbox routes is
   refused locally and never reaches Gmail. `NEXT_PUBLIC_API_BASE_URL` is the e2e server itself
   (not `http://localhost:3000`), so server actions can't reach a dev server on :3000. Everything
   else is the CI placeholder.
4. **Homepage assertions are strict.** #199 replaced the homepage before this slice merged, so
   `/` and `/tr` must render exactly one `<h1>` with no page errors, no 5xx and zero console
   errors. The only error filtered out is the `/_vercel/insights/script.js` 404 (Vercel serves that
   script only on its own platform), matched by that exact path. Warnings are allowed. The old
   contact-form tests were dropped with the form; the API test stays.
5. **Role checks look at the final URL and the HTML, not the status code.** The dashboard pages
   have `loading.tsx` Suspense boundaries, so a caller that passes `proxy.ts` (forged cookie,
   `user`) gets HTTP 200 and the redirect arrives inside the stream. The spec asserts the browser
   ends on `/` and that seeded markers (and the admin greeting) are absent from the HTML.
6. **EdgeStore: stubbed, no uploads.** With placeholder keys an admin's `/api/edgestore/init` would
   call EdgeStore's hosted `/get-token` and fail. `stubEdgeStore()` answers `/init` and the
   client's `files.edgestore.dev/_init` locally, aborts and records any other `/api/edgestore/*`
   call, and the CRUD specs assert none was made (they attach no image). #198 landed before this
   PR, so the provider mounts in the `(dashboard)` layout; the stubs match by URL and don't depend
   on that. The admin init case stays covered by `app/api/edgestore/[...edgestore]/route.test.ts`.
7. **Server actions are covered through the UI as admin only.** A non-admin can't reach the forms
   (the page gate redirects first); the forged-role rejection in `requireAdmin()` stays covered by
   `lib/authGuard.test.ts`.
8. **Login UI tests are deferred** until the new login page ships (#180).
9. **Re-slice: the e2e CI step moved from 4d into 4c** (see the re-slice note at the top of this doc).

### Verification (empirical — CLAUDE.md)

1. **`npm run test:e2e`: 35 passed** locally (Node 24, CI placeholder build, `.env.local` moved out),
   on the liquid homepage (#199) with the strict homepage checks.
2. **The specs catch regressions.** Temporarily letting `requireAdminPage()` accept the `user` role
   (and rebuilding) failed exactly the two `user` dashboard tests: the leak check found the admin
   greeting in the `user`'s `/dashboard` HTML, and the locale test stayed on `/tr/dashboard/members`.
   The other 18 role tests passed. Reverted, rebuilt: 37/37 again (before the two contact-form
   tests were dropped).
3. **`typecheck`, `lint` (0 errors), `test` (Vitest, 54 tests in its own 7 files on main after #202 and #204; it no longer
   collects `e2e/`), `build`, `check:docs`** all green.
4. **CI:** the PR's `typecheck-and-build` run includes the e2e steps (timing in the PR).

### Files touched (4c)

- New: `playwright.config.ts`, `e2e/CLAUDE.md`, `e2e/support/{constants,server,db,session,fixtures}.ts`,
  the five `e2e/*.spec.ts`.
- Edited: `package.json` (+`package-lock.json`, via npm 10): `@playwright/test`,
  `mongodb-memory-server-core`, `test:e2e`; `vitest.config.ts` (exclude `e2e/**`);
  `.gitignore` / `.prettierignore` / `eslint.config.mjs` (Playwright output folders);
  `.github/workflows/build-check.yml` (e2e steps at the end of the job + header comment).
- Docs reconciled: this doc, `docs/migration/{README.md, plan.md}`, `CLAUDE.md`.

---

## Slices 4c–4d
- **4c (e2e):** shipped — see [Slice 4c](#slice-4c--e2e-playwright-shipped-pr-203) above.
- **4d (CI + docs):** shipped — see [Slice 4d](#slice-4d--ci--docs) below.

## Files touched (4a)

- New: `eslint.config.mjs`, `eslint-suppressions.json`, `prettier.config.mjs`, `.prettierignore`,
  `.husky/pre-commit`, this doc.
- Deleted: `.eslintrc.json`.
- Edited (config/deps): `package.json` (deps, scripts, `lint-staged` config), `package-lock.json`.
- Reformatted (mechanical): 97 source files via `prettier --write .`.
- Docs reconciled: `docs/migration/{README.md, plan.md}`, `CLAUDE.md`,
  `.github/workflows/build-check.yml` (comment only).

## Slice 4d — CI + docs

Issue [#201](https://github.com/KBerkeYilmaz/team_random/issues/201), PR [#202](https://github.com/KBerkeYilmaz/team_random/pull/202).

### Problem it addresses

The required CI check (`typecheck-and-build` in `.github/workflows/build-check.yml`) ran only
`tsc` and `next build`. `npm run lint` and the Vitest suite ran only when someone remembered (the
pre-commit hook runs lint-staged + `tsc`, never the tests), so a PR that broke lint or a unit test
could merge. The root `README.md` was still the create-next-app boilerplate, and the plan's
"`.env.example` generated from `lib/env.ts`" and "optional `lib/logger.ts`" items were undecided.

### What shipped (per commit)

| Commit | Scope |
|---|---|
| `ci: run lint and unit tests in the typecheck-and-build job` | Two steps, `Lint (eslint .)` → `npm run lint` and `Unit tests (vitest run)` → `npm run test`, inserted **right after the type-check and before `next build`** so a failure fails fast. Job edited in place, name unchanged (it is the required status context). Header comment no longer says lint is not run. |
| `docs(env): clarify the inbox note in .env.example` | The `APP_EMAIL` / `APP_PASSWORD` note said #116 brings "a Prisma-backed inbox", which read as if the app used Prisma today. Now: the database is MongoDB today; #116 lands with Phase 6 (Postgres via Prisma). |
| `test(env): check that .env.example matches lib/env.ts` | `lib/env.test.ts` — the drift check (below). |
| `docs(readme): replace the create-next-app boilerplate with a real README` | What the app is, stack, setup (Node 24 via nvm, `npm ci`, `.env.example` → `.env.local`), scripts, the pre-commit + CI checks, where the docs live. |
| `docs: record Phase 4d …` | This section + root/`lib` `CLAUDE.md`, `plan.md`, `README.md` status. |

### Key decisions

1. **Lint + tests go into the existing job, not a new workflow or job.** The required
   branch-protection context is the job name `typecheck-and-build`; a new job would not be required
   until an admin added it, and renaming the job would break protection. Order inside the job:
   `npm ci` → typecheck → **lint → unit tests** → build (→ e2e, appended at the end by 4c).
2. **`npm run lint` gates on errors only.** Pre-existing errors stay baselined in
   `eslint-suppressions.json` (85 entries at the time of 4d); a new error fails the step. Warnings
   (mostly the auto-fixable `import/order`, ~290 today) never fail it — there is deliberately no
   `--max-warnings`, matching the pre-commit hook.
3. **`.env.example`: a drift test, not a generator.** A generator would have to push the
   template's human parts (where each secret comes from, which non-secret values to pin, the
   Required/Optional grouping) into the Zod schema, and would be one more script to forget. What
   matters is that the two never drift, and a test enforced by the required CI job gives exactly
   that. `lib/env.test.ts` parses the template by hand (no dotenv dependency) and, by importing
   `lib/env.ts` fresh under stubbed env (`vi.stubEnv` + `vi.resetModules`, independent of the
   shell or CI env), asserts: the variable names equal `lib/env.ts`'s keys; each **Required**
   variable makes `lib/env.ts` throw when unset; each **Optional** variable's pinned value equals
   its default; the `(N)` heading counts match. `lib/env.ts` itself is unchanged (its schema stays
   unexported). The reconciliation found the template already matched `lib/env.ts` (5 required,
   6 optional, same defaults); only the inbox wording changed.
4. **Old PR #115 is superseded.** It added a hand-written `.env.example` listing `APP_EMAIL` /
   `APP_PASSWORD` as required; main's template (added by #148) already covers it and those two are
   optional since #117. Left open for the owner to close.
5. **`lib/logger.ts`: deferred.** Server-side logging is ~20 one-line `console.error("<fn> failed:", e)`
   calls in catch blocks, which Vercel already captures; nothing consumes structured logs, and
   Phase 6 (Prisma + tRPC) rewrites those action and route-handler catch blocks anyway. Revisit
   with Phase 6, or when a log consumer or redaction need appears.

### Verification (empirical — CLAUDE.md)

1. **Clean `npm ci` on Node 24** (npm 11): `npm run lint` exits 0 (0 errors; warnings only) and
   `npm run test` passes before any 4d change.
2. **The drift test bites.** Against a mutated template it fails: a wrong pinned default
   (`SALT_ROUNDS=12`) → the default case fails; a removed variable (`IMAP_PORT`) → the name-set and
   heading-count cases fail; a required variable moved under Optional (`MONGO_URI`) → the name-set
   and default cases fail. Restored → 15/15 green.
3. **CI catches failures** — see the PR: a temporary commit that drops one file's entry from
   `eslint-suppressions.json` turns the `Lint` step red, and a temporary commit with a failing
   assertion turns the `Unit tests` step red (the build step is skipped in both). Both commits were
   removed from the branch before review.
4. **Local gates** — `typecheck`, `lint`, `test`, `build` (CI placeholder env only) and
   `check:docs` all green; the PR's `typecheck-and-build` run shows the two new steps.

### Files touched (4d)

- New: `lib/env.test.ts`.
- Edited: `.github/workflows/build-check.yml` (2 steps + header comment), `.env.example`
  (inbox wording + a pointer to the test), `README.md` (rewritten).
- Docs reconciled: this doc, `docs/migration/{README.md, plan.md}`, `CLAUDE.md`, `lib/CLAUDE.md`.

## References

- [ESLint flat config](https://eslint.org/docs/latest/use/configure/configuration-files) ·
  [FlatCompat](https://eslint.org/docs/latest/use/configure/migration-guide#using-eslintrc-configs-in-flat-config) ·
  [ESLint bulk suppressions](https://eslint.org/docs/latest/use/suppressions) ·
  [typescript-eslint](https://typescript-eslint.io/getting-started) ·
  [husky](https://typicode.github.io/husky/) · [lint-staged](https://github.com/lint-staged/lint-staged)
