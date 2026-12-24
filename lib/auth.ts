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
  // HOW TO TURN SIGN-IN BACK ON (when the new login page ships). Don't just
  // flip the switch. FIRST move rate limiting to a shared, bounded store (see
  // "WHY IN-MEMORY" in the `rateLimit` block below and the re-enable steps in
  // lib/CLAUDE.md). THEN remove "/sign-in/email" from this list. The stricter
  // sign-in rule in `rateLimit.customRules` is already in place and applies as
  // soon as the path is reachable. Keep "/sign-up/email" in the list.
  disabledPaths: ["/sign-up/email", "/sign-in/email"],
  // AUDIT #180: rate limiting, deliberately on Better Auth's default IN-MEMORY
  // store for now.
  rateLimit: {
    // `enabled` is deliberately NOT set. Better Auth's default is
    // `options.rateLimit?.enabled ?? isProduction` (better-auth 1.6.23,
    // dist/context/create-context.mjs), so limiting is ON in production
    // (NODE_ENV === "production", i.e. Vercel and `next start`) and OFF in
    // `next dev` and Vitest. Local development and the test suite are never
    // throttled, and we don't hard-code a value that would drift from that.
    //
    // WHY IN-MEMORY (no `storage` option). The trade-off:
    // - What we accept: the memory store is per serverless instance and resets
    //   on every cold start. On Vercel a client whose requests land on several
    //   instances is counted separately on each, so the limit across instances
    //   is weaker than the per-IP numbers below suggest. That's accepted while
    //   "/sign-in/email" answers 404 (`disabledPaths` is checked before the
    //   limiter), because the store then guards nothing sensitive.
    // - Why not `storage: "database"` (it was tried, and the #180 security
    //   review rejected it, Medium / availability): Better Auth runs the
    //   limiter in the router's `onRequest` for EVERY request, before route
    //   matching (dist/api/index.mjs), and keys rows by `<ip>|<request path>`
    //   (base path and trailing slashes stripped, otherwise as sent;
    //   dist/api/rate-limiter/index.mjs). With database storage, any
    //   anonymous request to a new `/api/auth/<random>` path, even one that
    //   doesn't exist, inserted a row into a collection in the production
    //   database, and nothing bounded that growth. Reproduced with a scratch
    //   script: three random paths answered 404 and left three rows. The store
    //   also pruned rows older than max(rateLimit.window, the built-in 60 s
    //   windows) and ignored `customRules` windows, so the 15-minute sign-in
    //   window below only lasted about a minute.
    // - What the memory store gives instead: it is capped at
    //   MEMORY_STORE_MAX_ENTRIES = 100k entries per instance, so random paths
    //   cost bounded memory and never touch Mongo. Each entry expires on its
    //   own rule's window, so the 15-minute window holds within one instance.
    //   Verified with the same scratch harness on this config: 5x 401 then 429;
    //   still 429 at +72 s and at +840 s; 401 again only after 900 s; zero
    //   database rows. One caveat: past the cap the store evicts its OLDEST
    //   entries first, so flooding one instance with more than 100k distinct
    //   paths can evict a lockout entry early. That's another reason the shared
    //   store must also limit only known auth paths.
    // - Before sign-in is re-enabled, move to a SHARED and BOUNDED store, for
    //   example `secondaryStorage` on Redis/Upstash (its per-key TTLs bound the
    //   rows and honour each rule's window), or a `customStorage` with a
    //   Date-typed TTL field and a unique index on `key`. Either way, limit
    //   only known auth paths, so random paths can't create entries.
    customRules: {
      // 5 attempts per 15 minutes per client IP (per instance; see above).
      // Stricter than the built-in sign-in rule (3 requests per 10 s for every
      // `/sign-in*` path). Inert while the path is in `disabledPaths`; it takes
      // over automatically once sign-in is re-enabled.
      "/sign-in/email": { window: 15 * 60, max: 5 },
      // `false` turns the limiter OFF for this path: `resolveRateLimitConfig`
      // returns null before any storage read or write (better-auth 1.6.23,
      // dist/api/rate-limiter/index.mjs). Every page view calls `/get-session`,
      // so the busiest read-only endpoint isn't metered. That saves store
      // entries now and Redis/DB round-trips once a shared store lands.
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
