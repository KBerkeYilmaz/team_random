# team-random

The portfolio and agency website of **team-random**. It has two parts:

- a **public portfolio site**: the homepage is a scroll-driven WebGL landing page
  (`components/landing/`), routed in English and Turkish. Its "Let's talk" link opens an email to
  the team (a `mailto:` link; there is no contact form); and
- an **admin dashboard** where the team manages its works, its members and its contact inbox.
  Only admin accounts can open it, and that is checked on the server.

Live at **<https://team-random.vercel.app>**.

## Stack

| Area | What it uses |
|---|---|
| Framework | [Next.js](https://nextjs.org/) 16 (App Router, Turbopack) and React 19, written in TypeScript |
| Data | MongoDB through [Mongoose](https://mongoosejs.com/) |
| Auth | [Better Auth](https://www.better-auth.com/): email and password, with `admin` / `user` roles |
| Uploads | [EdgeStore](https://edgestore.dev/) |
| Email | `nodemailer` (the contact API) and `imapflow` (the dashboard inbox) |
| i18n | [next-intl](https://next-intl.dev/) 4 (`en`, `tr`) |
| UI | Tailwind CSS, [shadcn/ui](https://ui.shadcn.com/) on Radix; the landing page uses [three.js](https://threejs.org/) (WebGL) and [Lenis](https://lenis.darkroom.engineering/) (smooth scroll) |
| Env validation | [Zod](https://zod.dev/), in `lib/env.ts` |
| Tooling | ESLint 9 (flat config), Prettier, husky + lint-staged, Vitest + Testing Library, Playwright (end-to-end) |
| Hosting | Vercel |

## Getting started

You need **Node 24** (the version `package.json` pins in `engines`) and npm. With
[nvm](https://github.com/nvm-sh/nvm):

```bash
nvm install 24
nvm use 24
```

Install the exact dependency tree from the lockfile:

```bash
npm ci
```

Create your local env file from the committed template and fill in the blanks:

```bash
cp .env.example .env.local
```

`.env.example` lists every variable the app reads, with comments on each one. Five are required
(`MONGO_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `EDGE_STORE_ACCESS_KEY`,
`EDGE_STORE_SECRET_KEY`); the rest have defaults. `.env.local` is gitignored, so never commit
real values. All variables are validated once at startup by `lib/env.ts`, and the app refuses to
boot with a readable list of what is missing or malformed. A unit test (`lib/env.test.ts`) fails
if `.env.example` and `lib/env.ts` drift apart.

Then start the dev server and open <http://localhost:3000>:

```bash
npm run dev
```

`dev` and `build` need the required variables set, and the app needs a reachable MongoDB to
show real data.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (`next build`) |
| `npm run start` | Serve the production build |
| `npm run typecheck` | Type-check the whole project (`tsc --noEmit`) |
| `npm run lint` | ESLint over the whole project. `npm run lint:fix` applies the automatic fixes |
| `npm run format` | Format with Prettier. `npm run format:check` only checks |
| `npm run test` | Run the Vitest unit tests once. `npm run test:watch` re-runs them on change |
| `npm run test:e2e` | Run the Playwright end-to-end tests (Chromium) against an existing production build, with a throwaway in-memory MongoDB. Run `npm run build` first with the CI placeholder env from `build-check.yml` (move `.env.local` out of the repo while you build and test); see `e2e/CLAUDE.md` |
| `npm run check:docs` | Check that every file path named in a `CLAUDE.md` still exists |

ESLint's rules are strict, but the findings that predate the linter are recorded in
`eslint-suppressions.json`, so `npm run lint` passes today and only new errors fail it.

## Checks

**On every commit**, a husky pre-commit hook runs lint-staged (ESLint with `--fix`, then
Prettier, on the staged files) and a whole-project `tsc --noEmit`. Don't skip it with
`--no-verify`.

**On every pull request and every push to `main`**, GitHub Actions runs two workflows:

- `build-check.yml`, job `typecheck-and-build`: `npm ci`, then type-check, lint, unit tests,
  the production build and the end-to-end tests against that build, in that order, on Node 24.
  It uses placeholder env values and no real secrets. This job is the required status check: a PR can't merge until it passes.
- `docs-check.yml`: `npm run check:docs`.

## Documentation

- **`CLAUDE.md`** at the root is the project guide: the architecture, the conventions and the
  gotchas. Most source folders have their own `CLAUDE.md` (for example `lib/CLAUDE.md` and
  `app/CLAUDE.md`) with the rules that apply in that folder. The root file links to all of them.
  They are written for AI coding agents, and work just as well for people.
- **`docs/migration/`** tracks the ongoing modernization of the codebase. Its
  [`README.md`](docs/migration/README.md) is the phase index and status,
  [`plan.md`](docs/migration/plan.md) is the full plan, and each `phaseN/` folder holds the
  write-up for that phase.

## Contributing

Branch off the latest `main` as `<issue-number>-<short-slug>`, keep each pull request to one
issue, and write small conventional commits (`feat(...)`, `fix(...)`, `docs(...)` and so on).
The root `CLAUDE.md` has the full conventions.
