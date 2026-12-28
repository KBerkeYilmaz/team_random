// e2e/public.spec.ts
// Phase 4c (#200): the public pages and next-intl locale routing.
//
// CONTENT-AGNOSTIC on purpose: #199 is replacing the homepage in parallel, so
// nothing here depends on the page's copy or layout. It asserts only what holds
// on `main` today. #199 tightens these when it lands:
//   - "exactly one <h1>": NOT asserted yet. Today's homepage renders two (the
//     hero and the contact form's heading), so the check is "at least one".
//   - "zero console errors": NOT asserted. Under `next start` (not on Vercel),
//     Vercel Analytics' `/_vercel/insights/script.js` answers 404, and Chromium
//     logs every failed resource as a console error.
// Since #198 the public pages make no `/api/edgestore/*` request, so "no 5xx"
// holds and is asserted strictly. (The insights 404 is a 4xx, so it does not
// trip it.)
//
// Chromium's default `prefers-reduced-motion` is "no-preference", so the
// reduced-motion crash tracked by #167 is not exercised here.

import { expect, test } from "./support/fixtures";

const LOCALE_PAGES = [
  { path: "/", lang: "en" },
  { path: "/tr", lang: "tr" },
] as const;

for (const { path, lang } of LOCALE_PAGES) {
  test(`${path} renders in "${lang}" with no page errors and no 5xx`, async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 500) {
        serverErrors.push(`${response.status()} ${response.url()}`);
      }
    });

    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    expect(await page.locator("h1").count()).toBeGreaterThanOrEqual(1);

    // Let client-side requests (hydration, data fetches) finish before judging.
    await page.waitForLoadState("networkidle");
    expect(pageErrors, "uncaught page errors").toEqual([]);
    expect(serverErrors, "5xx responses").toEqual([]);
  });
}

test("/en is served unprefixed at / (localePrefix: as-needed)", async ({
  page,
}) => {
  const response = await page.goto("/en");
  expect(response?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
