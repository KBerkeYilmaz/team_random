// lib/requireAdminPage.ts
// Server-side admin gate for dashboard PAGES and the dashboard LAYOUT.
//
// Why a page-level gate and not only the (dashboard) layout: the App Router
// renders a layout and its page in parallel, so a page cannot rely on its
// layout's check having run before its own data reads. Next's guidance is to
// authorize close to the data, in every page that reads protected data. Each
// dashboard page therefore calls this BEFORE it fetches anything, and the
// layout calls the same helper, so there is one implementation of the rule.
//
// Same rule as requireAdmin() (lib/authGuard.ts): the role comes from the Better
// Auth server session, never from the client. The difference is the failure
// mode. requireAdmin() throws an Error for server actions to catch; this one
// REDIRECTS to the locale-aware home page (next-intl 4's `redirect`, which takes
// `{ href, locale }` and throws NEXT_REDIRECT), which is what a page wants.
//
// Wrapped in React `cache()` so the layout and the page share one session lookup
// per request instead of each querying Better Auth.
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { cache } from "react";

import { auth } from "@/lib/auth";
import { redirect } from "@/navigation";

/**
 * Returns the admin session, or redirects to "/" (in the request's locale) when
 * there is no session or the session user is not an admin. Never returns for a
 * non-admin. Call at the top of every dashboard page and layout.
 */
export const requireAdminPage = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user?.role !== "admin") {
    redirect({ href: "/", locale: await getLocale() });
  }
  return session;
});
