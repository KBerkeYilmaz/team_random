import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";

import { locales } from "./config";

// AUDIT #166 / Phase 5 (#194): next-intl 4 removed the deprecated `locale`
// argument. The request locale is now the awaitable `requestLocale` (the
// `[locale]` segment, as resolved by proxy.ts), and the config MUST return the
// resolved `locale` — the missing return value is what logged "A `locale` is
// expected to be returned from `getRequestConfig`" on every request (#166).
//
// An unknown or missing locale still 404s, exactly as before the upgrade;
// `hasLocale` narrows `requested` to the "en" | "tr" union.
//
// This file lives at the repo root, which next-intl 4 no longer finds by
// default (it looks for ./(src/)i18n/request.ts), so next.config.mjs passes
// its path to createNextIntlPlugin explicitly.
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  if (!hasLocale(locales, requested)) notFound();
  const locale = requested;
  return {
    locale,
    messages: (
      await (locale === "en"
        ? // When using Turbopack, this will enable HMR for `en`
          import("./messages/en.json")
        : import(`./messages/${locale}.json`))
    ).default,
  };
});
