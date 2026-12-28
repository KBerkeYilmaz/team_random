// e2e/support/session.ts
// Phase 4c (#200): turns a seeded session token into the signed cookie the app
// accepts, computed in the harness with the CI placeholder BETTER_AUTH_SECRET.
//
// Format, read from the installed sources (better-auth 1.6.23 →
// better-call 1.3.7):
//   - Name: `better-auth.session_token`. better-auth/dist/cookies/index.mjs
//     builds `${cookiePrefix ?? "better-auth"}.session_token` and adds the
//     `__Secure-` prefix only when the base URL is https. BETTER_AUTH_URL is the
//     http:// placeholder, so the cookie has no prefix.
//   - Value: better-call/dist/crypto.mjs `signCookieValue`:
//       encodeURIComponent(`${token}.${base64(HMAC-SHA256(secret, token))}`)
//     and `getSignedCookie` accepts it only if the signature is 44 characters
//     ending in "=" and verifies against the server's secret.
// A cookie signed with the placeholder secret is therefore valid only against a
// server started with that placeholder, i.e. the e2e server.

import { createHmac } from "node:crypto";

import { E2E_BETTER_AUTH_SECRET, E2E_HOST } from "./constants";

export const SESSION_COOKIE_NAME = "better-auth.session_token";

/** The cookie VALUE (already URL-encoded, exactly as Better Auth sets it). */
export function signedSessionCookieValue(token: string): string {
  const signature = createHmac("sha256", E2E_BETTER_AUTH_SECRET)
    .update(token)
    .digest("base64");
  return encodeURIComponent(`${token}.${signature}`);
}

/** A Playwright cookie for `context.addCookies()`, scoped to the e2e host. */
export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE_NAME,
    value: signedSessionCookieValue(token),
    domain: E2E_HOST,
    path: "/",
    httpOnly: true,
    secure: false,
    sameSite: "Lax" as const,
  };
}

/** A `Cookie:` request header for API-level calls (Playwright `request`). */
export function sessionCookieHeader(token: string): string {
  return `${SESSION_COOKIE_NAME}=${signedSessionCookieValue(token)}`;
}
