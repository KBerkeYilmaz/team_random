// e2e/roles.spec.ts
// Phase 4c (#200): role enforcement, end to end, for every caller:
//   - "anonymous": no session cookie at all (proxy.ts bounces it first);
//   - "forged cookie": a session cookie that is present but not validly
//     signed. It gets past proxy.ts's optimistic cookie-presence check, so it
//     reaches the real server-side gates, exactly like an anonymous visitor who
//     sets a cookie by hand;
//   - "user": a seeded session for a `role: "user"` account;
//   - "admin": a seeded session for a `role: "admin"` account.
//
// Two surfaces are covered:
//   1. Every dashboard page, gated by requireAdminPage() (lib/requireAdminPage.ts)
//      in the (dashboard) layout and in each page.
//   2. The API routes' inline guards (app/api/CLAUDE.md): /api/email (GET),
//      /api/email/count, /api/user, plus EdgeStore's admin-only init (#198).
//
// Why the page checks look at the final URL and the HTML, not the status code:
// the dashboard pages have `loading.tsx` Suspense boundaries, so for a caller
// that passes proxy.ts the response starts streaming (HTTP 200) before
// requireAdminPage() redirects, and the redirect is delivered inside the
// stream. What must hold is that (a) the browser ends up on "/" and (b) the
// HTML never contains the protected data. Each page is seeded with a unique
// marker to make (b) checkable.

import type { BrowserContext } from "@playwright/test";

import { E2E_BASE_URL, E2E_HOST } from "./support/constants";
import {
  e2eDb,
  seedMember,
  seedWork,
  uniqueMarker,
  type Role,
  type SeededSession,
} from "./support/db";
import { expect, test } from "./support/fixtures";
import { SESSION_COOKIE_NAME } from "./support/session";

type Caller = "anonymous" | "forged cookie" | Role;
const NON_ADMIN_CALLERS: Caller[] = ["anonymous", "forged cookie", "user"];

/** Makes this test's browser context (and `context.request`) the caller. */
async function become(
  caller: Caller,
  context: BrowserContext,
  signInAs: (role: Role) => Promise<SeededSession>,
): Promise<void> {
  if (caller === "forged cookie") {
    await context.addCookies([
      {
        name: SESSION_COOKIE_NAME,
        value: "forged-token.not-a-valid-signature",
        domain: E2E_HOST,
        path: "/",
      },
    ]);
  } else if (caller === "user" || caller === "admin") {
    await signInAs(caller);
  }
}

// One member + one work, each carrying a unique marker in its name, so the
// list and detail pages have protected data that must never reach a non-admin.
const memberMarker = uniqueMarker("RoleMember");
const workMarker = uniqueMarker("RoleWork");
let memberId = "";
let workId = "";

test.beforeAll(async () => {
  memberId = await seedMember(memberMarker);
  workId = await seedWork(workMarker);
});

/** The dashboard pages, each with the marker its HTML shows an admin. */
function dashboardPages(): { path: string; marker?: string }[] {
  return [
    { path: "/dashboard" },
    { path: "/dashboard/members", marker: memberMarker },
    { path: `/dashboard/members/${memberId}`, marker: memberMarker },
    { path: "/dashboard/works", marker: workMarker },
    { path: `/dashboard/works/${workId}`, marker: workMarker },
    { path: "/dashboard/inbox" },
    { path: "/dashboard/account" },
  ];
}

test.describe("dashboard pages (requireAdminPage)", () => {
  for (const caller of NON_ADMIN_CALLERS) {
    test(`${caller}: every dashboard page redirects to / and leaks no data`, async ({
      page,
      context,
      signInAs,
    }) => {
      await become(caller, context, signInAs);
      for (const { path, marker } of dashboardPages()) {
        const html = await (await context.request.get(path)).text();
        if (marker) expect(html, `${path} HTML`).not.toContain(marker);
        // The dashboard home greets the signed-in admin by name.
        expect(html, `${path} HTML`).not.toContain("Welcome,");

        await page.goto(path);
        await expect(page, `${path} final URL`).toHaveURL(`${E2E_BASE_URL}/`);
      }
    });
  }

  test("user: the redirect keeps the locale (/tr/dashboard → /tr)", async ({
    page,
    signInAs,
  }) => {
    await signInAs("user");
    await page.goto("/tr/dashboard/members");
    await expect(page).toHaveURL(`${E2E_BASE_URL}/tr`);
  });

  test("admin: every dashboard page renders, with its data", async ({
    page,
    context,
    signInAs,
    stubEdgeStore,
  }) => {
    await stubEdgeStore();
    const admin = await signInAs("admin");
    const adminName = (await (
      await e2eDb()
    )
      .collection("user")
      .findOne({ _id: admin.userId }))!.name as string;

    for (const { path, marker } of dashboardPages()) {
      const html = await (await context.request.get(path)).text();
      if (marker) expect(html, `${path} HTML`).toContain(marker);

      await page.goto(path);
      await expect(page, `${path} final URL`).toHaveURL(
        `${E2E_BASE_URL}${path}`,
      );
    }
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "Dashboard", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText(`Welcome, ${adminName}`)).toBeVisible();
  });
});

test.describe("API route guards", () => {
  // The two IMAP-backed routes share one inline admin guard (401 otherwise).
  for (const path of ["/api/email", "/api/email/count"]) {
    for (const caller of NON_ADMIN_CALLERS) {
      test(`GET ${path} → 401 for ${caller}`, async ({ context, signInAs }) => {
        await become(caller, context, signInAs);
        const response = await context.request.get(path);
        expect(response.status()).toBe(401);
        expect(await response.json()).toEqual({ error: "Unauthorized" });
      });
    }

    test(`GET ${path} passes the guard for admin`, async ({
      context,
      signInAs,
    }) => {
      await signInAs("admin");
      const response = await context.request.get(path);
      // Past the guard, the route opens an IMAP connection. The e2e env points
      // IMAP_HOST/PORT at a closed loopback port (support/constants.ts), so it
      // is refused locally and the route answers its own 500: proof that the
      // guard let an admin through, without ever contacting Gmail.
      expect(response.status()).toBe(500);
      expect((await response.json()).error).toContain("ECONNREFUSED");
    });
  }

  const newUserBody = () => ({
    email: `${uniqueMarker("created-")}@example.test`,
    password: "e2e-password-1234",
    fullName: "Created By E2E",
    // A client-supplied role must be ignored: the route forces "user".
    role: "admin",
  });

  for (const [caller, status] of [
    ["anonymous", 401],
    ["forged cookie", 401],
    ["user", 403],
  ] as const) {
    test(`POST /api/user → ${status} for ${caller}, and nothing is created`, async ({
      context,
      signInAs,
    }) => {
      await become(caller, context, signInAs);
      const body = newUserBody();
      const response = await context.request.post("/api/user", { data: body });
      expect(response.status()).toBe(status);
      const created = await (
        await e2eDb()
      )
        .collection("user")
        .findOne({ email: body.email });
      expect(created).toBeNull();
    });
  }

  test("POST /api/user → 201 for admin, with the role forced to user", async ({
    context,
    signInAs,
  }) => {
    await signInAs("admin");
    const body = newUserBody();
    const response = await context.request.post("/api/user", { data: body });
    expect(response.status()).toBe(201);
    const created = await (
      await e2eDb()
    )
      .collection("user")
      .findOne({ email: body.email });
    expect(created?.role).toBe("user");
  });

  // Since #198 EdgeStore is admin-only: createContext throws for every other
  // caller, the adapter answers CREATE_CONTEXT_ERROR, and no ctx cookie is set.
  // The admin case is NOT exercised here: an admin's init goes on to EdgeStore's
  // hosted /get-token with the placeholder keys. It is covered offline by
  // app/api/edgestore/[...edgestore]/route.test.ts.
  for (const caller of NON_ADMIN_CALLERS) {
    test(`POST /api/edgestore/init is refused for ${caller}`, async ({
      context,
      signInAs,
    }) => {
      await become(caller, context, signInAs);
      const response = await context.request.post("/api/edgestore/init");
      expect(response.status()).toBe(500);
      expect((await response.json()).code).toBe("CREATE_CONTEXT_ERROR");
      const cookies = await context.cookies();
      expect(cookies.some((c) => c.name === "edgestore-ctx")).toBe(false);
    });
  }
});
