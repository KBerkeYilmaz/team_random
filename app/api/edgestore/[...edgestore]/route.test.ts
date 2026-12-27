// app/api/edgestore/[...edgestore]/route.test.ts
// Issue #165 regression test: EdgeStore is ADMIN-ONLY.
//
// The rule (see the AUDIT #165 comment on `createContext` in route.ts):
// EdgeStore is admin-only, so createContext only builds a context for an admin
// session and refuses every other caller; the bucket hooks re-check the role on
// upload and delete.
//
// What broke before #165: createContext returned `{ userId: null, userRole: null }`
// for a logged-out caller, EdgeStore's hosted `/get-token` rejected the nulls,
// and `/init` answered 500 on every anonymous page load (the provider was mounted
// on the public site then).
//
// What this pins, through the REAL exported `POST` handler (the same function
// Next mounts):
//   1. No session → `/init` is refused (CREATE_CONTEXT_ERROR), sets no
//      `edgestore-ctx` cookie, and never calls `/get-token`.
//   2. A logged-in NON-admin (`role: "user"`) is refused the same way. Nobody
//      can sign in today (#180), but this is the case that matters once sign-in
//      comes back.
//   3. An admin `/init` answers 200, sends the admin's real id and role to
//      `/get-token`, and sets the context cookie.
//   4. That admin context still gets past the upload hook to EdgeStore's
//      `/request-upload`, so the dashboard upload path keeps working.
//
// Setup, and why:
//   - `@/lib/auth` is mocked to a fake `auth.api.getSession`, so the test
//     decides who the caller is without Better Auth or MongoDB.
//   - EdgeStore's server SDK reads EDGE_STORE_ACCESS_KEY / EDGE_STORE_SECRET_KEY
//     from `process.env` when the handler is created at import time, so they're
//     stubbed in `vi.hoisted` (Vitest hoists it above the static imports) with
//     the same harmless placeholders CI uses (.github/workflows/build-check.yml).
//   - The global `fetch` is stubbed. Every call to EdgeStore's API goes through
//     it, so the stub records which API paths were called (and with what body)
//     and returns a harmless fake success. Nothing leaves the machine.
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

const { getSession, fetchMock } = vi.hoisted(() => {
  vi.stubEnv("EDGE_STORE_ACCESS_KEY", "ci_dummy_access_key");
  vi.stubEnv("EDGE_STORE_SECRET_KEY", "ci_dummy_secret_key");
  return { getSession: vi.fn(), fetchMock: vi.fn() };
});

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));

const ADMIN = { user: { id: "admin-id", role: "admin" } };

/** Did the handler call this EdgeStore API path (e.g. "/get-token")? */
function calledEdgeStore(path: string) {
  return fetchMock.mock.calls.some(([url]) => String(url).endsWith(path));
}

/** The `ctx` the handler sent to EdgeStore's `/get-token`, from the fetch stub. */
function sentContext() {
  const call = fetchMock.mock.calls.find(([url]) =>
    String(url).endsWith("/get-token"),
  );
  expect(call, "init should call /get-token").toBeDefined();
  return JSON.parse(call![1].body).ctx;
}

/** The `edgestore-ctx` cookie value a response sets, or null if it sets none. */
function ctxCookie(res: Response) {
  const match = res.headers
    .getSetCookie()
    .join("; ")
    .match(/edgestore-ctx=([^;]+)/);
  return match ? match[1] : null;
}

function initRequest() {
  return new NextRequest("http://localhost:3000/api/edgestore/init", {
    method: "POST",
  });
}

beforeEach(() => {
  getSession.mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(
    async () =>
      new Response(JSON.stringify({ token: "test-token" }), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterAll(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /api/edgestore/init is admin-only (issue #165)", () => {
  it("refuses a caller with no session: no context cookie, no /get-token call", async () => {
    getSession.mockResolvedValue(null);

    const res = await POST(initRequest());

    expect(res.status).toBe(500);
    expect((await res.json()).code).toBe("CREATE_CONTEXT_ERROR");
    expect(ctxCookie(res)).toBeNull();
    expect(calledEdgeStore("/get-token")).toBe(false);
  });

  it("refuses a logged-in non-admin the same way", async () => {
    getSession.mockResolvedValue({ user: { id: "user-id", role: "user" } });

    const res = await POST(initRequest());

    expect(res.status).toBe(500);
    expect((await res.json()).code).toBe("CREATE_CONTEXT_ERROR");
    expect(ctxCookie(res)).toBeNull();
    expect(calledEdgeStore("/get-token")).toBe(false);
  });

  it("initializes for an admin: real id and role sent, context cookie set", async () => {
    getSession.mockResolvedValue(ADMIN);

    const res = await POST(initRequest());

    expect(res.status).toBe(200);
    expect(sentContext()).toEqual({ userId: "admin-id", userRole: "admin" });
    expect(ctxCookie(res)).not.toBeNull();
  });

  it("lets the admin's context past the upload hook to /request-upload", async () => {
    getSession.mockResolvedValue(ADMIN);
    const cookie = ctxCookie(await POST(initRequest()));
    expect(cookie).not.toBeNull();

    await POST(
      new NextRequest("http://localhost:3000/api/edgestore/request-upload", {
        method: "POST",
        headers: {
          cookie: `edgestore-ctx=${cookie}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          bucketName: "publicFiles",
          input: {},
          fileInfo: {
            size: 10,
            type: "image/png",
            fileName: "a.png",
            extension: "png",
            isPublic: true,
          },
        }),
      }),
    );

    expect(calledEdgeStore("/request-upload")).toBe(true);
  });
});
