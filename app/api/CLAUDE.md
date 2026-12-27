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
| `edgestore/[...edgestore]` | GET, POST (`createEdgeStoreNextHandler`) | **Admin** for upload/delete (#125) — bucket `beforeUpload` / `beforeDelete` hooks deny non-admins before any signed URL is issued; role from the session in `createContext` |

## Conventions
- Admin routes inline `auth.api.getSession({ headers })` + a role check → 401. Keep that
  pattern in sync with the dashboard gate (`lib/requireAdminPage.ts`) and
  `lib/authGuard.ts` (three copies of the same logic).
- The contact-form `POST` on `email` is intentionally public — the only unauthenticated
  mutation. The IMAP inbox/count + SMTP send are currently **inert** (empty `APP_EMAIL` /
  `APP_PASSWORD`) and are slated to move to a persisted DB inbox.
- The `edgestore` handler exports the `EdgeStoreRouter` type consumed by
  `lib/edgestore.ts`. Its guard (#125 — read the `AUDIT #125` comments in the route) is
  split in two: `createContext` derives `userRole` from the Better Auth session and is
  deliberately **lenient** — it must not throw for anonymous visitors (`null` role), because
  the `<EdgeStoreProvider>` runs on every public page and its init flows through this
  handler. The rejecting happens in the bucket's `beforeUpload` / `beforeDelete` hooks
  (`ctx.userRole === "admin"`), which deny non-admins before any signed URL is issued. Keep
  both hooks gated. (Open: #165 — EdgeStore's `/get-token` rejects the `null` ctx, so init
  500s for anonymous visitors; uploads stay admin-only.)
