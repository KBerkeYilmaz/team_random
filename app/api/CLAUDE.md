# app/api/ — route handlers

Read before adding or editing a route handler. Guards here are **inlined** (they don't
use the action-only `requireAdmin()`), so get them right.

## Routes & guards
| Route | Handlers | Guard |
|---|---|---|
| `auth/[...all]` | GET, POST (`toNextJsHandler(auth)`) | Better Auth internal. `/sign-up/email` + `/sign-in/email` answer **404** while there's no login page (#180, `disabledPaths`; see `lib/CLAUDE.md`) |
| `user` | POST only (GET was deliberately removed) | **Admin** via `auth.api.createUser`; role forced to `"user"` server-side — never from the body |
| `email` | POST (contact form) + GET (inbox) | POST **open by design**; GET **admin-gated** (`getSession` + `role !== "admin"` → 401) |
| `email/count` | GET (unread count) | **Admin-gated** (same 401 pattern) |
| `edgestore/[...edgestore]` | GET, POST (`createEdgeStoreNextHandler`) | **Admin-only** (#165) — `createContext` refuses every caller without an admin session (`CREATE_CONTEXT_ERROR`), and the bucket `beforeUpload` / `beforeDelete` hooks (#125) re-check `role === "admin"` before any signed URL is issued |

## Conventions
- Admin routes inline `auth.api.getSession({ headers })` + a role check → 401. Keep that
  pattern in sync with the dashboard gate (`lib/requireAdminPage.ts`) and
  `lib/authGuard.ts` (three copies of the same logic), and with the EdgeStore route's
  admin-only `createContext` (#165), which applies the same rule.
- The contact-form `POST` on `email` is intentionally public — the only unauthenticated
  mutation. The IMAP inbox/count + SMTP send are currently **inert** (empty `APP_EMAIL` /
  `APP_PASSWORD`) and are slated to move to a persisted DB inbox.
- The `edgestore` handler exports the `EdgeStoreRouter` type consumed by
  `lib/edgestore.ts`. **EdgeStore is admin-only,** so `createContext` only builds a
  context for an admin session and refuses every other caller. The bucket's
  `beforeUpload` / `beforeDelete` hooks (`ctx.userRole === "admin"`, #125) re-check the
  role on upload and delete. Keep **both** layers. Read the `AUDIT #125` / `AUDIT #165`
  comments in the route.
  - A refused `/init` answers `CREATE_CONTEXT_ERROR` (500). That is expected for a direct
    call without an admin session. The site itself never makes that call, because
    `<EdgeStoreProvider>` mounts only in the `(dashboard)` layout, after
    `requireAdminPage()` (see `app/CLAUDE.md`).
  - History (#165): `createContext` used to be lenient. It returned a `null` id and role
    for anonymous callers, because the provider ran on every public page. EdgeStore's
    hosted `/get-token` rejected the nulls, so every anonymous page load got a 500 from
    `/init`. Keep `createContext` admin-only. Any new upload UI belongs
    under the dashboard.
  - `app/api/edgestore/[...edgestore]/route.test.ts` pins the rule through the real `POST`
    handler (session and `fetch` mocked, offline). No session and a `role: "user"` session
    are both refused, with no context issued. An admin initializes and can reach
    `/request-upload`.
