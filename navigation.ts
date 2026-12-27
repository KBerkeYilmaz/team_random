import { createNavigation } from "next-intl/navigation";

import { routing } from "./config";

// The app does not use localized pathnames — every route is navigated to as a
// plain string (/, /dashboard, /dashboard/works/[id], …). So we use
// next-intl's createNavigation without a `pathnames` map, so Link `href`,
// usePathname() and router.push()/replace() are typed as `string` and accept
// all real routes. (Phase 5, #194: next-intl 4 removed
// createSharedPathnamesNavigation; createNavigation is its documented
// replacement. It takes the shared `routing` from config.ts, the same object
// proxy.ts uses, so links match what the proxy serves.
// Its `redirect` now takes `{ href, locale }` instead of a bare string.)
//
// (Phase 3 history: config.ts once carried a vestigial, unused localized
// `pathnames` map and navigation.ts used createLocalizedPathnamesNavigation,
// which derived a "/" | "/pathnames" union that rejected every real route. That
// forced a type-only widening cast in this file as a stopgap. Issue #104 removed
// both by switching to the shared navigation — runtime behaviour is identical.)
export const { Link, redirect, usePathname, useRouter } =
  createNavigation(routing);
