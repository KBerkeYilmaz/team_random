// proxy.ts
// Locale routing (next-intl) + an optimistic auth gate (Better Auth).
//
// Phase 5 (#194): Next 16 renamed the `middleware` file convention to `proxy`
// (it now runs on the Node.js runtime). This file was `middleware.ts` until the
// `@next/codemod` rename; only the file name and the exported function name
// changed — the logic below is the same.
//
// AUDIT #87 (Phase 1): the next-auth `withAuth` wrapper is replaced by an
// OPTIMISTIC Better Auth session-cookie check. Per Better Auth's docs a
// middleware cookie check is NOT a security boundary — it only confirms a
// session cookie is present, not that it is valid or that the user is an admin.
// Real admin enforcement stays in the dashboard layout (auth.api.getSession).
// The next-intl composition is unchanged from the previous middleware.js.
//
// AUDIT #179: the About, Works and Login pages were removed from the live site
// for now, so "/" is the only public page left. Everything else that matches
// the matcher (today: /dashboard/**, plus any URL for a removed page such as
// /about, /works or /login) needs a session cookie, and the no-cookie bounce
// now goes to "/" — there is no /login page to send anyone to. With no login
// page, nobody can sign in until a new one ships (accepted by the owner).
import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";

import { routing } from "./config";

const { locales } = routing;
const publicPages = ["/"];

// Phase 5 (#194): the shared routing config from config.ts (also used by
// navigation.ts) instead of an inline copy, so links and the proxy agree on
// `localePrefix: "as-needed"`.
const intlMiddleware = createIntlMiddleware(routing);

export default function proxy(req: NextRequest) {
  const publicPathnameRegex = RegExp(
    `^(/(${locales.join("|")}))?(${publicPages
      .flatMap((p) => (p === "/" ? ["", "/"] : p))
      .join("|")})/?$`,
    "i",
  );
  const isPublicPage = publicPathnameRegex.test(req.nextUrl.pathname);

  if (isPublicPage) {
    return intlMiddleware(req);
  }

  // Optimistic gate: no session cookie → bounce to the home page. Not a trust
  // boundary — it only checks that a cookie is PRESENT; the dashboard layout's
  // auth.api.getSession() + role check is the real admin gate.
  // AUDIT #179: this used to redirect to "/login"; that page is gone, so it now
  // redirects to "/" (the one remaining public page) instead of to a 404. Note
  // the whole pathname is replaced, so a locale prefix (e.g. /tr/about) is not
  // carried over — the visitor lands on "/" and next-intl picks the locale.
  const sessionCookie = getSessionCookie(req);
  if (!sessionCookie) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return intlMiddleware(req);
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
