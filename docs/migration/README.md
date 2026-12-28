# Migration Docs

Per-phase documentation for the **team-random** modernization to 2026 best practices
(tracking epic [#81](https://github.com/KBerkeYilmaz/team_random/issues/81)). One folder per phase.

**Full plan:** [plan.md](plan.md) — the modernization plan (context, sequencing rationale, per-phase scope, effort, and critical files).

> **This table is the canonical phase index + status (Phases 0–9).** The roadmap was
> **reshaped 2026-07-09** (epic [#81](https://github.com/KBerkeYilmaz/team_random/issues/81)):
> tests/CI pulled ahead of the Next 16 bump, a Prisma-on-Postgres + tRPC data layer
> un-deferred, and the old "i18n + frontend polish" phase split in two. `plan.md`'s
> detailed per-phase sections are numbered to match this table.
>
> **Reordered 2026-12-27:** Phase 5 (Next 16 / React 19) was pulled ahead of Phase 4's remaining
> slices (4c e2e, 4d CI) because Next 14.2.35 no longer gets fixes. Order is now
> 4a → 4b → **5** → 4c → 4d → 6 …; numbering is unchanged.

| Phase | Doc | Status |
|---|---|---|
| 0 — Security hotfix | [phase0/security-hotfix.md](phase0/security-hotfix.md) | ✅ Shipped — PR #83 |
| 1 — Better Auth (replaces next-auth v4) | [phase1/better-auth.md](phase1/better-auth.md) | ✅ Shipped — PR #88 |
| 2 — Database & env hardening | [phase2/db-env-hardening.md](phase2/db-env-hardening.md) | ✅ Shipped — PR #97 |
| 3 — Full TypeScript migration | [phase3/typescript-migration.md](phase3/typescript-migration.md) | ✅ Shipped — PR #103 |
| 4 — Tooling, tests, CI | [phase4/tooling-tests-ci.md](phase4/tooling-tests-ci.md) | ✅ Shipped — four slices: **4a** (tooling guardrails, PR [#146](https://github.com/KBerkeYilmaz/team_random/pull/146)); **4b** (unit tests, PR [#154](https://github.com/KBerkeYilmaz/team_random/pull/154)); **4c** (e2e, with its CI step — moved here from 4d, PR [#203](https://github.com/KBerkeYilmaz/team_random/pull/203), closes [#200](https://github.com/KBerkeYilmaz/team_random/issues/200)); **4d** (lint + tests in CI, README, PR [#202](https://github.com/KBerkeYilmaz/team_random/pull/202), closes [#201](https://github.com/KBerkeYilmaz/team_random/issues/201)); umbrella [#144](https://github.com/KBerkeYilmaz/team_random/issues/144) |
| 5 — Next 16 / React 19 | [phase5/next-16-react-19.md](phase5/next-16-react-19.md) | ✅ Shipped — PR [#195](https://github.com/KBerkeYilmaz/team_random/pull/195) (closes [#194](https://github.com/KBerkeYilmaz/team_random/issues/194) + [#166](https://github.com/KBerkeYilmaz/team_random/issues/166)). **Shipped out of order — ahead of Phase 4's 4c / 4d** (owner decision, 2026-12-27) |
| 6 — Data layer: Prisma on Postgres + tRPC | _tbd_ | Not started |
| 7 — i18n completion | _tbd_ | Not started |
| 8 — Frontend polish | _tbd_ | Not started |
| 9 — Migrate npm → pnpm (final step) | _tbd_ | Not started |

Each phase ships as its own PR off `main` and closes its phase issue. See the full plan at
[plan.md](plan.md).
