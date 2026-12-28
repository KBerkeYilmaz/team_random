# scripts/ — standalone tooling (NOT application code)

Guidance for anything under `scripts/`. Read this before adding or editing a script here.

Everything in `scripts/` is **build/CI/dev-time tooling** — run by a developer or a
CI job via Node/`tsx`, in a full environment (filesystem, `git`, network as needed).
**None of it is part of the Next.js app**: it is never `import`ed by `app/`,
`components/`, `lib/`, `actions/`, etc., never bundled by `next build`, and **never
runs on Vercel's serverless/edge runtime.** So `node:fs`, `child_process`,
`git ls-files`, top-level `await`, etc. are all fine here — the serverless `fs`
caveats that apply to app code do **not** apply to these scripts.

## Layout — one subfolder per purpose

- **`adhoc/`** — ad-hoc maintenance & CI helper scripts (idempotent, safe to re-run,
  no DB writes). Example: `scripts/adhoc/check-doc-paths.mjs` — fails if any tracked `CLAUDE.md`
  references a file that no longer exists (wired into `.github/workflows/docs-check.yml`
  and `npm run check:docs`). Its exact scope is below.

## What `check:docs` checks (and what it misses)

`scripts/adhoc/check-doc-paths.mjs` is the mechanical floor under the `CLAUDE.md`
waterfall. Know its limits before you trust a green run:

- **Only tracked docs.** It finds the docs to read with `git ls-files`, so it reads
  only the `CLAUDE.md` files git tracks. A new folder doc is not checked until you
  `git add` it.
- **Only backticked, path-shaped tokens.** A backticked token is checked only if it ends
  in `.ts`/`.tsx`/`.js`/`.jsx`/`.mjs`/`.cjs`/`.json`/`.md`/`.css`. Globs, route-group and
  dynamic segments, bare extensions and URLs are skipped, and so is any other extension
  (a `.yml` workflow or a `.sh` hook is never checked).
- **Tracked _or_ on disk.** A token with a slash passes if it is a tracked path **or**
  exists on disk; a bare filename passes if some tracked file has that basename **or** it
  exists on disk at the repo root. So a gitignored file that exists only on your machine,
  such as the AGENTS.md that `next dev` writes, passes locally and in the
  `.claude/hooks/check-docs-on-claudemd.sh` hook, but fails in CI's clean checkout. Name
  such files without backticks.
- **`migrations/`** — one-time data/schema migrations, run **manually** against a DB
  copy (they mutate data). Example: `scripts/migrations/migrate-to-better-auth.ts` — the
  bcrypt-preserving next-auth → Better Auth migration (see
  `docs/migration/phase1/better-auth.md`).

## Conventions

- **Put a new script in the right subfolder** (`adhoc/` or `migrations/`) — do not
  drop standalone scripts at `scripts/` root. If a new category is genuinely needed,
  add a sibling folder and document it here.
- **Prefer zero-dependency** scripts (Node built-ins) where practical so CI needs no
  install step.
- **Migrations are manual + idempotent**: guard against double-application, and
  document the exact run command in the script header + the relevant phase doc.
- **Prod-affecting scripts are dry-run by default; writes require `--apply`.** Any
  script that can mutate **production** data must default to a **dry run** — read and
  print exactly what it *would* change, touching nothing — and perform writes only
  when passed an explicit `--apply` flag. Print which mode is active and (for DB
  scripts) the resolved `db.databaseName`, so an operator sees the target before
  committing. Rationale: the `team_random_webApp` prod-DB gotcha (a missing URI path
  segment silently points at the empty `test` db) makes a blind write dangerous; a
  mandatory dry run surfaces the wrong target first. Reference: issue #159 Part B3.
  `scripts/migrations/migrate-to-better-auth.ts` is the reference implementation.
- If you add/rename/move a script, update its references (docs, `package.json`,
  workflows, and the examples above) in the **same** PR — same rule as the root
  `CLAUDE.md`.
