// e2e/support/constants.ts
// Phase 4c (#200): the fixed values the e2e harness is built from, in one place.
//
// Everything here is a PLACEHOLDER or a loopback address. Nothing in this file,
// or anywhere under e2e/, may ever hold a real credential: the repo is public,
// and the suite is designed to run with no secrets at all (locally and in CI).

import path from "node:path";

/**
 * The dedicated port `next start` listens on for the e2e run.
 *
 * WHY A DEDICATED PORT: `next dev` uses 3000 (or Conductor's $CONDUCTOR_PORT),
 * and a dev server is booted from the developer's real `.env.local`. The
 * Playwright config pairs this port with `reuseExistingServer: false`, so if
 * anything is already listening here, Playwright fails the run instead of
 * attaching to it. The suite therefore only ever talks to the production server
 * the harness started itself, with the env below.
 */
export const E2E_PORT = 3999;

/**
 * Loopback only: `next start` binds to localhost, never to all interfaces.
 *
 * WHY "localhost" AND NOT "127.0.0.1": next-intl's proxy serves `/` by
 * rewriting it to `/en`, and Next builds that rewrite URL with the host
 * `localhost`. With the server bound to `-H 127.0.0.1`, the rewrite target's
 * host doesn't match the server's, so Next forwards it as an external request.
 * That request goes back through the proxy as a plain `/en`, which (with
 * `localePrefix: "as-needed"`) redirects to `/`, and the browser loops on
 * ERR_TOO_MANY_REDIRECTS. Binding to `localhost` keeps the rewrite internal.
 */
export const E2E_HOST = "localhost";

export const E2E_BASE_URL = `http://${E2E_HOST}:${E2E_PORT}`;

/** The database name the harness uses inside the in-memory MongoDB server. */
export const E2E_DB_NAME = "team_random_e2e";

/**
 * The CI placeholder `BETTER_AUTH_SECRET` from .github/workflows/build-check.yml.
 * The harness signs seeded session cookies with it (see support/session.ts),
 * which is exactly what makes those cookies valid ONLY against a server started
 * with this placeholder. They are worthless against any real deployment.
 */
export const E2E_BETTER_AUTH_SECRET = "ci_dummy_secret_ci_dummy_secret_32b";

/**
 * Where the server wrapper (support/server.ts) records the URI of the memory
 * server it started, so the specs' seeding helpers (support/db.ts) can connect
 * to the SAME instance. Gitignored. The wrapper deletes it at start-up and on
 * shutdown, so a stale file from a crashed run is never read.
 */
export const E2E_STATE_FILE = path.join(
  __dirname,
  "..",
  ".state",
  "server.json",
);

/**
 * The complete environment handed to `next start`, EXCEPT `MONGO_URI`, which the
 * server wrapper builds from the memory server it just started (never from the
 * environment or a `.env*` file).
 *
 * It lists EVERY variable lib/env.ts knows, optional ones included. Each value
 * is set explicitly, so nothing falls back to a default or to a stray file:
 *   - Next.js only fills a variable from `.env.local` / `.env` when it is
 *     UNDEFINED in the process environment (@next/env `processEnv`: a file value
 *     is applied only when `typeof processEnv[key] === "undefined"`). An
 *     explicit value, including the empty string, always wins, so a stray
 *     `.env.local` in the repo root is inert for every key below.
 *   - Even so, the working rule stays: move `.env.local` out of the repo before
 *     any build/dev/start run (see e2e/CLAUDE.md).
 *
 * Values:
 *   - BETTER_AUTH_SECRET / BETTER_AUTH_URL / EDGE_STORE_*: the CI placeholders
 *     from build-check.yml, verbatim.
 *   - APP_EMAIL / APP_PASSWORD: explicitly "", so no spec can ever send mail.
 *     With them blank, POST /api/email answers 503 `email-not-configured`
 *     before nodemailer is created.
 *   - IMAP_HOST / IMAP_PORT: loopback port 9 (the "discard" port, closed on CI
 *     runners and dev machines), NOT the imap.gmail.com default. When an admin
 *     spec calls the inbox routes, the IMAP connect is refused locally and
 *     instantly, so the suite never opens a connection to Gmail.
 *   - NEXT_PUBLIC_API_BASE_URL: the e2e server's own origin, NOT the
 *     http://localhost:3000 default. Server actions use it to call this app's
 *     own API; left at the default, they could reach a dev server on :3000 that
 *     was booted from the real `.env.local`.
 *   - SALT_ROUNDS: the lib/env.ts default (10), stated explicitly.
 */
export const E2E_SERVER_ENV = {
  BETTER_AUTH_SECRET: E2E_BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: "http://localhost:3000",
  EDGE_STORE_ACCESS_KEY: "ci_dummy_access_key",
  EDGE_STORE_SECRET_KEY: "ci_dummy_secret_key",
  APP_EMAIL: "",
  APP_PASSWORD: "",
  IMAP_HOST: "127.0.0.1",
  IMAP_PORT: "9",
  NEXT_PUBLIC_API_BASE_URL: E2E_BASE_URL,
  SALT_ROUNDS: "10",
} as const;

/**
 * The keys lib/env.ts validates. `server.ts` asserts the env it passes to
 * `next start` covers every one of them, so adding a variable to lib/env.ts
 * without adding it here fails the e2e run loudly instead of silently letting
 * that variable come from the developer's environment.
 */
export const LIB_ENV_KEYS = [
  "MONGO_URI",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "APP_EMAIL",
  "APP_PASSWORD",
  "EDGE_STORE_ACCESS_KEY",
  "EDGE_STORE_SECRET_KEY",
  "NEXT_PUBLIC_API_BASE_URL",
  "IMAP_HOST",
  "IMAP_PORT",
  "SALT_ROUNDS",
] as const;

/**
 * Throws unless `uri` points at the local machine. Called before ANY connection
 * or write, by the server wrapper and by every seeding helper. This is a second,
 * independent guard: the URI already comes from the memory server the harness
 * started, and this check makes sure no change to that wiring can ever aim the
 * suite at a remote (real) database.
 */
export function assertLoopbackMongoUri(uri: string): void {
  const host = new URL(uri).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(
      `e2e safety guard: refusing to use a MongoDB URI whose host is "${host}". ` +
        "The e2e suite only ever talks to the local in-memory server it started.",
    );
  }
}
