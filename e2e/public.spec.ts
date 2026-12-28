// e2e/public.spec.ts
// Phase 4c (#200): the public pages and next-intl locale routing.
//
// For `/` and `/tr` it asserts: HTTP 200, the right `<html lang>`, exactly one
// `<h1>`, no uncaught page errors, no 5xx response, and no console error.
//
// The ONE console error that is allowed: under `next start` (not on Vercel),
// Vercel Analytics' script `/_vercel/insights/script.js` answers 404, and
// Chromium logs every failed resource load as a console error. That entry is
// filtered out by its exact URL path and nothing broader. Console warnings are
// fine: the landing page `console.warn`s when it falls back from its WebGL
// engine to the static layout (components/landing/LiquidCanvas.tsx).

import type { ConsoleMessage } from "@playwright/test";

import { expect, test } from "./support/fixtures";

const LOCALE_PAGES = [
  { path: "/", lang: "en" },
  { path: "/tr", lang: "tr" },
] as const;

/** The local-only Vercel Analytics 404 (see the header comment). */
function isVercelInsights404(message: ConsoleMessage): boolean {
  const { url } = message.location();
  if (!url) return false;
  return new URL(url).pathname === "/_vercel/insights/script.js";
}

for (const { path, lang } of LOCALE_PAGES) {
  test(`${path} renders in "${lang}" with one <h1> and no errors`, async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 500) {
        serverErrors.push(`${response.status()} ${response.url()}`);
      }
    });
    page.on("console", (message) => {
      if (message.type() === "error" && !isVercelInsights404(message)) {
        consoleErrors.push(`${message.text()} (${message.location().url})`);
      }
    });

    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("h1")).toHaveCount(1);

    // Let client-side work (hydration, the engine's lazy import) finish before
    // judging.
    await page.waitForLoadState("networkidle");
    expect(pageErrors, "uncaught page errors").toEqual([]);
    expect(serverErrors, "5xx responses").toEqual([]);
    expect(consoleErrors, "console errors").toEqual([]);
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
