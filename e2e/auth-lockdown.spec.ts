// e2e/auth-lockdown.spec.ts
// Phase 4c (#200): the auth lock-down, over plain HTTP with no session cookie.
//
// While there is no login page (#180), Better Auth answers 404 for both email
// entry points (`disabledPaths` in lib/auth.ts), session reads still work, and
// proxy.ts bounces every matched non-public path to "/" when no session cookie
// is present. Since #198, EdgeStore's client init is admin-only too. Each
// assertion below pins one of those, end to end through `next start`.

import { expect, test } from "./support/fixtures";

test.describe("Better Auth endpoints", () => {
  for (const path of ["/api/auth/sign-up/email", "/api/auth/sign-in/email"]) {
    test(`POST ${path} answers 404 (disabledPaths, #180)`, async ({
      request,
    }) => {
      const response = await request.post(path, {
        data: {
          email: "lockdown@example.test",
          password: "not-a-real-password",
          name: "Lockdown",
        },
      });
      expect(response.status()).toBe(404);
    });
  }

  test("GET /api/auth/get-session answers 200 with null", async ({
    request,
  }) => {
    const response = await request.get("/api/auth/get-session");
    expect(response.status()).toBe(200);
    expect(await response.json()).toBeNull();
  });

  test("GET /api/auth/ok answers 200", async ({ request }) => {
    const response = await request.get("/api/auth/ok");
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });
});

test.describe("proxy.ts without a session cookie", () => {
  // Any matched non-public path: dashboard routes (both locales) and a URL for
  // a page that was removed in #179.
  for (const path of [
    "/dashboard",
    "/dashboard/members",
    "/tr/dashboard/works",
    "/about",
  ]) {
    test(`GET ${path} is redirected to /`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(response.headers()["location"]).toBe("/");
    });
  }
});

test("POST /api/edgestore/init refuses an anonymous caller (#198)", async ({
  request,
}) => {
  const response = await request.post("/api/edgestore/init");
  expect(response.status()).toBe(500);
  expect((await response.json()).code).toBe("CREATE_CONTEXT_ERROR");
  // No EdgeStore context cookie is issued.
  const setCookies = response
    .headersArray()
    .filter(({ name }) => name.toLowerCase() === "set-cookie")
    .map(({ value }) => value);
  expect(setCookies.some((c) => c.startsWith("edgestore-ctx="))).toBe(false);
});
