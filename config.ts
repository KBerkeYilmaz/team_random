import { defineRouting } from "next-intl/routing";

// The ONE next-intl routing config, shared by proxy.ts (createMiddleware) and
// navigation.ts (createNavigation). Phase 5 (#194): before this, proxy.ts had
// its own inline copy with `localePrefix: "as-needed"` while navigation used
// next-intl's default (`always`). So every <Link> / redirect for English
// rendered `/en/...`, and the proxy then redirected that to the unprefixed
// path: an extra hop on every English navigation. Sharing one config makes
// links match what the proxy serves (`/` for English, `/tr/...` for Turkish).
export const routing = defineRouting({
  locales: ["en", "tr"],
  defaultLocale: "en",
  localePrefix: "as-needed",
});

export const locales = routing.locales;
