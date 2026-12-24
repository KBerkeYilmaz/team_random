// lib/auth.ts
// Better Auth server instance — replaces next-auth v4 (Phase 1, issue #87).
//
// AUDIT #87: The auth engine moves from next-auth (lib/authOptions.js, JWT
// sessions) to Better Auth over the SAME MongoDB. Better Auth uses a dedicated
// native MongoClient — its mongodbAdapter needs a native driver `Db`, not a
// Mongoose model, and the driver connects lazily on first use, so this module
// needs no top-level await and stays CJS/ESM-tooling-safe (tsx, tests, build).
// Existing bcrypt password hashes are preserved via a custom hash/verify pair
// (no forced reset); role-based admin access is enforced by the admin plugin.
//
// NOTE: This points at the same MONGO_URI as Mongoose (one database, one
// credential set) but opens its own pool. Reusing Mongoose's connection to avoid
// a second pool would require a top-level await (Mongoose's `connection.db` is
// undefined until connected), which breaks the CJS/tsx tooling. Phase 2 evaluated
// consolidating the two pools and DEFERRED it for exactly that reason; both pools
// now at least read the URI from the same validated source (lib/env.ts). See
// docs/migration/phase2/db-env-hardening.md.
import bcrypt from "bcrypt";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { MongoClient } from "mongodb";

import { env } from "@/lib/env";

// The native driver connects lazily on first operation — no await required.
// MONGO_URI and SALT_ROUNDS (below) now come from the Zod-validated env module
// (lib/env.ts, Phase 2) instead of a raw process.env read and a literal 10. env.ts
// has already guaranteed MONGO_URI is a non-empty string, so the previous local
// null-check here is redundant and has been dropped.
const client = new MongoClient(env.MONGO_URI);
const db = client.db();

export const auth = betterAuth({
  database: mongodbAdapter(db, { client }),
  // Session parity with the legacy next-auth config (1-hour expiry).
  session: {
    expiresIn: 60 * 60, // 1 hour
  },
  emailAndPassword: {
    enabled: true,
    // AUDIT #180: public self-service sign-up is CLOSED. Before this, email/password
    // was enabled with no `disableSignUp`, so anyone on the internet could
    // `POST /api/auth/sign-up/email` and create an account. That account got role
    // "user" and could not reach the admin-only dashboard, but it still landed in
    // our production `user`/`account` collections, and any future check that only
    // asks "is there a session?" (rather than "is this an admin?") would let it in.
    //
    // With this flag set, Better Auth's sign-up endpoint throws
    // EMAIL_PASSWORD_SIGN_UP_DISABLED itself (better-auth 1.6.23,
    // dist/api/routes/sign-up.mjs, the first check inside the handler). The path
    // is ALSO listed in `disabledPaths` below, which answers 404 before the
    // handler even runs. This flag is the second, independent lock: it keeps
    // sign-up closed even if someone later trims `disabledPaths`.
    //
    // Admins can still create accounts. `app/api/user/route.ts` calls
    // `auth.api.createUser`, which is the admin plugin's own `/admin/create-user`
    // endpoint (dist/plugins/admin/routes.mjs). That endpoint never reads
    // `emailAndPassword.disableSignUp`; it authorizes the caller's session
    // against the admin role and calls the internal adapter directly, so this flag
    // does not affect it.
    disableSignUp: true,
    // Preserve existing bcrypt hashes so migrated users keep their passwords.
    password: {
      hash: (password) => bcrypt.hash(password, env.SALT_ROUNDS),
      verify: ({ hash, password }) => bcrypt.compare(password, hash),
    },
  },
  // AUDIT #180: both email/password entry points are switched OFF at the router.
  // Better Auth checks `disabledPaths` first in its router `onRequest` hook
  // (better-auth 1.6.23, dist/api/index.mjs) and answers a plain-text
  // `404 Not Found` straight away: before the rate limiter, before any plugin
  // hook, before the endpoint handler, and therefore before any database call.
  // A disabled path costs one string comparison, so password-guessing traffic
  // against it can't make us write to Mongo. Paths are matched after the
  // `/api/auth` base path is stripped (trailing slashes are trimmed too), so the
  // entries are written relative to it.
  //
  // - "/sign-up/email": public sign-up is closed (see `disableSignUp` above).
  // - "/sign-in/email": WHY SIGN-IN IS OFF. Issue #179 removes the login page,
  //   and nothing signs in until a new login page ships. An endpoint nobody uses
  //   is pure attack surface for password guessing against the admin accounts,
  //   so it answers 404 for now.
  //
  // HOW TO TURN SIGN-IN BACK ON (when the new login page ships): the switch
  // itself is one line. Remove "/sign-in/email" from this list and change
  // nothing else here. The stricter sign-in rule in `rateLimit.customRules` is
  // already in place and applies as soon as the path is reachable. Keep
  // "/sign-up/email" in the list.
  // BEFORE flipping it, read the LIMIT note on `customRules` below: in
  // better-auth 1.6.23 the 15-minute window holds for only about a minute with
  // database storage. Make it real first (raise `rateLimit.window`, or move to
  // `secondaryStorage` / `customStorage`), then re-run the prune check
  // described in lib/CLAUDE.md.
  disabledPaths: ["/sign-up/email", "/sign-in/email"],
  // AUDIT #180: rate limits shared across Vercel instances (see the KNOWN RISK
  // and LIMIT notes below for what this store does NOT yet guarantee).
  rateLimit: {
    // `enabled` is deliberately NOT set. Better Auth's default is
    // `options.rateLimit?.enabled ?? isProduction` (better-auth 1.6.23,
    // dist/context/create-context.mjs), so limiting is ON in production
    // (NODE_ENV === "production", i.e. Vercel and `next start`) and OFF in
    // `next dev` and Vitest. Local development and the test suite are never
    // throttled, and we don't hard-code a value that would drift from that.
    //
    // Database storage, not the default in-memory map. Each Vercel function
    // instance has its own memory, so an in-memory counter is per-instance and
    // resets on every cold start; an attacker spread across instances is never
    // counted. Storing counters in MongoDB gives every instance the same counters.
    //
    // Where they land: Better Auth's model `rateLimit` (the default
    // `rateLimit.modelName`), and our `mongodbAdapter(db, { client })` keeps
    // `usePlural: false`, so the collection is `rateLimit` in the same database
    // as `user`/`account`. Each document is `{ key: "<ip>|<path>", count,
    // lastRequest }`. NO MIGRATION IS NEEDED: the MongoDB adapter creates no
    // schema or indexes (MongoDB creates the collection on the first insert).
    // The flip side is that `key` has no unique index, so two truly concurrent
    // first requests for one key can insert duplicate rows, and lookups are
    // unindexed. At normal traffic that's harmless. Under attack it isn't; see
    // KNOWN RISK below.
    //
    // KNOWN RISK, row growth (flagged by the #180 security review; not yet
    // fixed): the limiter runs in the router's `onRequest` BEFORE route
    // matching (dist/api/index.mjs), and its key is `<ip>|<path as sent>`. So in
    // production every request to a NEW path under `/api/auth/*`, including
    // paths that don't exist, costs an unindexed find plus an insert into
    // `rateLimit`, and only then answers 404. A fresh path never reaches the
    // 100-per-10-s default (the count is per key). Pruning only runs when an
    // existing key's window rolls over, which one-off paths never do. The
    // in-memory store this replaces was capped at 100k entries per instance;
    // this collection has no cap, and it shares a database with `user`/`account`.
    // An anonymous client can therefore grow it at will. Note what does NOT fix
    // this: a unique index on `key` makes lookups cheaper but doesn't limit row
    // count, and a MongoDB TTL index can't expire rows on `lastRequest`, which
    // is a number (TTL indexes need a Date). Reproduced with a scratch script
    // (memory adapter, `storage: "database"`, NODE_ENV=production): three
    // requests to random paths answered 404 and left three `rateLimit` rows.
    // Candidate fixes: a `customStorage` with a Date expiry + TTL index that
    // folds unknown paths into one per-IP bucket, a `secondaryStorage` with
    // per-key TTL, or an exact-path allowlist in `customRules` ending in a
    // `"/**": false` catch-all. The same script confirmed that the catch-all
    // leaves no rows, but it also UNMETERS every path not listed before it.
    // Kept here because #180 specifies `storage: "database"`. The owner decides
    // the follow-up; the #180 pull request description records it.
    storage: "database",
    customRules: {
      // Intended: 5 attempts per 15 minutes per client IP, stricter than the
      // built-in sign-in rule (3 requests per 10 s for every `/sign-in*` path).
      //
      // LIMIT (better-auth 1.6.23), stated plainly: the database store prunes
      // rows older than max(rateLimit.window, the built-in 60 s windows), and it
      // ignores the `customRules` windows (`deleteExpiredRows` in
      // dist/api/rate-limiter/index.mjs). Pruning runs every time ANY key's
      // window resets, so in practice this 15-minute window lasts about a
      // minute: 5 tries per ~60-70 s. Reproduced with a scratch script (memory
      // adapter, `storage: "database"`, a faked clock). After 6 sign-ins (5x
      // 401, then 429), it still answered 429 at +61 s. Two `/api/auth/ok`
      // requests from the same IP at +61 s and +72 s triggered a prune, and the
      // next sign-in answered 401 instead of 429. That still beats the
      // built-in 3 per 10 s. Nothing is reachable today, because
      // "/sign-in/email" is in `disabledPaths` and that 404 is answered before
      // the limiter. Make the window real before re-enabling sign-in (see
      // `disabledPaths` above).
      "/sign-in/email": { window: 15 * 60, max: 5 },
      // `false` turns the limiter OFF for this path: `resolveRateLimitConfig`
      // returns null before any storage read or write (better-auth 1.6.23,
      // dist/api/rate-limiter/index.mjs). Every page view calls
      // `/get-session`, and with database storage each limited request would
      // cost a Mongo read and write, so the busiest read-only endpoint stays
      // unmetered.
      "/get-session": false,
    },
  },
  advanced: {
    ipAddress: {
      // AUDIT #180: the client-IP source for the per-IP rate-limit keys. Better
      // Auth's default reads only `x-forwarded-for`. Vercel's request-headers
      // docs (https://vercel.com/docs/headers/request-headers) define
      // `x-forwarded-for` as "the public IP address of the client that made the
      // request" and say Vercel "currently overwrite[s] the X-Forwarded-For
      // header and do[es] not forward external IPs ... to prevent IP spoofing".
      // `x-vercel-forwarded-for` is documented as "identical to the
      // x-forwarded-for header". It is listed first because it is the one an
      // extra proxy placed in front of Vercel would not overwrite. The headers
      // are tried in order; the first one that yields a valid IP wins. (Custom,
      // client-supplied X-Forwarded-For values are only honoured with Vercel's
      // paid Enterprise "trusted proxy", which we don't use.)
      //
      // Note: in better-auth 1.6 `getIPFromHeader` (@better-auth/core,
      // dist/utils/ip.mjs) returns null for a header holding SEVERAL
      // comma-separated IPs unless `trustedProxies` is configured, because the
      // leftmost entry of a proxy chain is spoofable. This setup works because
      // Vercel describes each header as "the public IP address of the client",
      // which is a single address (the docs don't state outright that it can
      // never be a chain). Check this on a real deployment before re-enabling
      // sign-in. If no IP resolves in
      // production, Better Auth falls back to one shared `no-trusted-ip` bucket
      // per path and logs a warning (dist/api/rate-limiter/index.mjs). A missing
      // header therefore degrades to a stricter, shared limit, not a bypass.
      ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for"],
    },
  },
  plugins: [
    // Server-side role enforcement. The legacy `role` is carried into Better
    // Auth's `user.role` by scripts/migrations/migrate-to-better-auth.ts; the admin plugin
    // surfaces it and gates admin-only operations. Default new users to "user".
    admin({ defaultRole: "user", adminRoles: ["admin"] }),
    // nextCookies() MUST be last (Better Auth Next.js cookie handling).
    nextCookies(),
  ],
});
