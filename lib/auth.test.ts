// lib/auth.test.ts
// Issue #180 regression test: the auth API stays locked down while there is no
// login page. This pins two things:
//   1. Through the REAL Better Auth handler (`auth.handler`, the same function
//      `app/api/auth/[...all]/route.ts` mounts), `POST /api/auth/sign-up/email`
//      and `POST /api/auth/sign-in/email` answer 404 via `disabledPaths`, and
//      do so without touching the database.
//   2. The exported config keeps `disableSignUp: true`, the custom rate-limit
//      rules on Better Auth's default in-memory store (NOT `storage:
//      "database"`, which the #180 security review rejected; see lib/auth.ts),
//      and the client-IP headers.
//
// Unlike lib/authGuard.test.ts (which mocks `@/lib/auth` away entirely), this
// file must import the real module, because the behaviour under test IS the
// Better Auth instance built there. That needs two pieces of setup:
//
//   - Env (vi.hoisted): `@/lib/env` validates `process.env` with Zod at import
//     time and throws if a required var is missing, and Better Auth reads
//     BETTER_AUTH_SECRET / BETTER_AUTH_URL from `process.env` itself. The values
//     are the same harmless placeholders CI uses
//     (.github/workflows/build-check.yml). They are set inside `vi.hoisted`
//     because Vitest hoists that block above the static `import` of
//     `@/lib/auth`, so the env is in place before the module evaluates.
//
//   - MongoDB (vi.mock): the real module builds `new MongoClient(MONGO_URI)`.
//     The driver connects lazily, but an unmocked client would still try to dial
//     127.0.0.1 the moment anything ran a query. We swap in a fake `MongoClient`
//     whose `db().collection()` and `startSession()` are throwing spies. Every
//     Mongo adapter operation (and every transaction) goes through one of them,
//     so asserting neither was called PROVES these requests made no database
//     call, rather than just assuming it. The rest of the `mongodb` module
//     (ObjectId and friends) stays real via `importOriginal`.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/lib/auth";

const { collection, startSession } = vi.hoisted(() => {
  vi.stubEnv("MONGO_URI", "mongodb://127.0.0.1:27017/ci_placeholder");
  vi.stubEnv("BETTER_AUTH_SECRET", "ci_dummy_secret_ci_dummy_secret_32b");
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  vi.stubEnv("EDGE_STORE_ACCESS_KEY", "ci_dummy_access_key");
  vi.stubEnv("EDGE_STORE_SECRET_KEY", "ci_dummy_secret_key");

  return {
    collection: vi.fn(() => {
      throw new Error("lib/auth.test: unexpected MongoDB collection access");
    }),
    startSession: vi.fn(() => {
      throw new Error("lib/auth.test: unexpected MongoDB session/transaction");
    }),
  };
});

vi.mock("mongodb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("mongodb")>();
  class FakeMongoClient {
    db() {
      return { collection };
    }
    startSession = startSession;
  }
  return { ...actual, MongoClient: FakeMongoClient };
});

const BASE = "http://localhost:3000/api/auth";

// A request shaped like a real browser call: a JSON body and an `Origin` that
// matches BETTER_AUTH_URL, so it would pass Better Auth's origin check if the
// path were NOT disabled. The 404 can't be put down to a malformed request.
function postJson(path: string, body: Record<string, unknown>) {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
    },
    body: JSON.stringify(body),
  });
}

describe("auth API lockdown (#180)", () => {
  beforeEach(() => {
    collection.mockClear();
    startSession.mockClear();
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  // The body is asserted as well as the status. Better Auth's `disabledPaths`
  // branch answers `new Response("Not Found", { status: 404 })`, while a 404
  // from a WRONG url or basePath (better-call's router miss) has an empty
  // body. Checking for "Not Found" pins the 404 to the disabled-path branch.
  it.each([
    [
      "/sign-up/email",
      { email: "attacker@example.com", password: "hunter2hunter2", name: "x" },
    ],
    [
      "/sign-in/email",
      { email: "admin@example.com", password: "guess-number-1" },
    ],
    // Trailing slash: Better Auth trims it before matching `disabledPaths`, so
    // this variant is closed too.
    [
      "/sign-in/email/",
      { email: "admin@example.com", password: "guess-number-2" },
    ],
  ])(
    "POST %s answers 404 without touching the database",
    async (path, body) => {
      const res = await auth.handler(postJson(path, body));

      expect(res.status).toBe(404);
      await expect(res.text()).resolves.toBe("Not Found");
      expect(collection).not.toHaveBeenCalled();
      expect(startSession).not.toHaveBeenCalled();
    },
  );

  // Positive control through the same handler: a path that is NOT disabled
  // still routes normally. This shows the 404s above come from
  // `disabledPaths` and not from a handler that 404s everything. With no
  // session cookie, `get-session` answers `null` without a database lookup.
  it("GET /get-session still answers 200 null (control)", async () => {
    const res = await auth.handler(new Request(`${BASE}/get-session`));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toBeNull();
    expect(collection).not.toHaveBeenCalled();
  });

  it("keeps public sign-up closed and both email paths disabled", () => {
    expect(auth.options.emailAndPassword?.enabled).toBe(true);
    expect(auth.options.emailAndPassword?.disableSignUp).toBe(true);
    expect(auth.options.disabledPaths).toEqual([
      "/sign-up/email",
      "/sign-in/email",
    ]);
  });

  it("keeps the custom rate-limit rules on the default in-memory store", () => {
    const rateLimit = auth.options.rateLimit;

    // No `storage` key, so Better Auth uses its bounded in-memory store. A
    // `storage: "database"` here would let anonymous requests to random
    // /api/auth paths add unbounded rows to the production database (the #180
    // security review). Pin its absence, so nobody brings it back by accident.
    // A shared store must arrive in a reviewed change of its own.
    expect(rateLimit).not.toHaveProperty("storage");
    // Left unset on purpose so Better Auth's default (on in production only)
    // applies. Pin that, so nobody hard-codes `enabled` by accident.
    // (`toHaveProperty`, because the inferred literal type has neither key.)
    expect(rateLimit).not.toHaveProperty("enabled");
    expect(rateLimit?.customRules).toEqual({
      "/sign-in/email": { window: 15 * 60, max: 5 },
      "/get-session": false,
    });
  });

  it("reads the client IP from Vercel's headers", () => {
    expect(auth.options.advanced?.ipAddress?.ipAddressHeaders).toEqual([
      "x-vercel-forwarded-for",
      "x-forwarded-for",
    ]);
  });
});
