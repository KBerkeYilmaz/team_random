// e2e/support/fixtures.ts
// Phase 4c (#200): the `test` object every spec imports. It extends Playwright's
// with two helpers:
//   - `signInAs(role)`: seeds a user + session (support/db.ts) and puts the
//     signed session cookie in this test's browser context, so `page` and
//     `context.request` are that user from then on. Sign-in is disabled (#180)
//     and there is no login page; this is the only way in, and it lives
//     entirely in the test harness.
//   - `stubEdgeStore()`: answers EdgeStore's client init locally (see below).
//
// (The fixture callback's second argument is named `provide`, not Playwright's
// usual `use`: eslint-plugin-react-hooks treats any call to `use(...)` as
// React 19's `use` hook and flags it outside a component.)

import { test as base, expect, type Page } from "@playwright/test";

import { seedSession, type Role, type SeededSession } from "./db";
import { sessionCookie } from "./session";

type Fixtures = {
  signInAs: (role: Role) => Promise<SeededSession>;
  stubEdgeStore: () => Promise<{ uploadCalls: string[] }>;
};

/**
 * EdgeStore can't work with the placeholder keys: on the dashboard, the
 * provider's `POST /api/edgestore/init` makes the server call EdgeStore's hosted
 * `/get-token` with those keys, which fails (a 500 and a client-side console
 * error). Since #198 the provider mounts only in the (dashboard) layout; these
 * URL-based stubs work wherever it mounts.
 *
 * The CRUD specs exercise only the paths that need no upload, so the stub just
 * lets init succeed without leaving the machine:
 *   - `/api/edgestore/init` → 200 with a dummy token (the client reads only
 *     `token`), so the e2e server never calls EdgeStore;
 *   - the client's follow-up GET to `https://files.edgestore.dev/_init` → 200;
 *   - every other `/api/edgestore/*` call (request-upload, confirm-upload,
 *     delete-file, …) is aborted and recorded in `uploadCalls`, so a spec can
 *     assert that no upload was attempted.
 */
async function stubEdgeStoreOn(page: Page) {
  const uploadCalls: string[] = [];
  await page.route("**/api/edgestore/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/edgestore/init") {
      await route.fulfill({ status: 200, json: { token: "e2e-stub-token" } });
      return;
    }
    uploadCalls.push(url.pathname);
    await route.abort();
  });
  await page.route("https://files.edgestore.dev/**", (route) =>
    route.fulfill({ status: 200, body: "" }),
  );
  return { uploadCalls };
}

export const test = base.extend<Fixtures>({
  signInAs: async ({ context }, provide) => {
    await provide(async (role) => {
      const seeded = await seedSession(role);
      await context.addCookies([sessionCookie(seeded.token)]);
      return seeded;
    });
  },
  stubEdgeStore: async ({ page }, provide) => {
    await provide(() => stubEdgeStoreOn(page));
  },
});

/**
 * A toast's visible text. Radix also mirrors every toast into an `aria-live`
 * "Notification …" span for screen readers, so a substring match finds two
 * elements; the exact text matches only the visible toast.
 */
export function toast(page: Page, text: string) {
  return page.getByText(text, { exact: true });
}

export { expect };
