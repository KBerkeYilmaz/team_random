// lib/requireAdminPage.test.ts
// Pins requireAdminPage(), the admin gate every dashboard page and the dashboard
// layout call before reading data (Phase 5, #194). Same three behaviours as
// requireAdmin() in authGuard.test.ts, but the failure mode is a locale-aware
// REDIRECT (next-intl's `redirect({ href, locale })`) instead of a thrown Error.
//
// Mocking strategy (mirrors authGuard.test.ts):
//   - `@/lib/auth` → a controllable `auth.api.getSession` mock, so the real
//     Better Auth instance (live MongoClient pool + fail-fast env) never loads.
//   - `next/headers` → `headers()` works off the request path.
//   - `next-intl/server` → `getLocale()` resolves a fixed request locale.
//   - `@/navigation` → `redirect` throws like the real one (NEXT_REDIRECT), so a
//     test proves the guard never returns for a non-admin.
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireAdminPage } from "@/lib/requireAdminPage";

const getSession = vi.hoisted(() => vi.fn());
const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
);

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession } },
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(() => new Headers()),
}));

vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => "tr"),
}));

vi.mock("@/navigation", () => ({ redirect }));

describe("requireAdminPage", () => {
  beforeEach(() => {
    getSession.mockReset();
    redirect.mockClear();
  });

  it("redirects to the locale's home page when there is no session", async () => {
    getSession.mockResolvedValue(null);

    await expect(requireAdminPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith({ href: "/", locale: "tr" });
  });

  it("redirects for a non-admin session (role:'user')", async () => {
    getSession.mockResolvedValue({ user: { id: "u1", role: "user" } });

    await expect(requireAdminPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith({ href: "/", locale: "tr" });
  });

  it("returns the session unchanged for an admin, without redirecting", async () => {
    const session = { user: { id: "a1", role: "admin" } };
    getSession.mockResolvedValue(session);

    await expect(requireAdminPage()).resolves.toBe(session);
    expect(redirect).not.toHaveBeenCalled();
  });
});
