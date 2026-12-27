import { initEdgeStore } from "@edgestore/server";
import {
  createEdgeStoreNextHandler,
  type CreateContextOptions,
} from "@edgestore/server/adapters/next/app";

import { auth } from "@/lib/auth";

// AUDIT #125 (issue #125): close an unauthenticated-upload hole. This handler
// hands out the signed URLs the client uses to write to the bucket, and it
// previously mounted `es.fileBucket()` with NO context and NO access control —
// so any caller (logged-out, or a non-admin logged-in user) who hit this route
// directly could obtain a signed URL and upload/delete files in the bucket.
//
// The dashboard forms' client-side role check (e.g. NewWorkForm.tsx) is a UX
// hint only, and the `requireAdmin()` gate on the follow-up server action
// (createWork/createMember/…) only ever protected the DB write — by the time it
// ran, the file was already in the bucket. The upload itself was never guarded.
//
// The fix derives the caller's role from the Better Auth server session (never
// from client input — the same invariant lib/authGuard.ts enforces) and rejects
// non-admins in the bucket's beforeUpload/beforeDelete hooks, before any signed
// URL is issued. Both hooks are gated: the forms only ever call `.upload(...)`
// today, but the same handler also exposes `.delete(...)`, so leaving delete
// open would be the same hole by another name.

/**
 * Per-request context for the EdgeStore handler, built from the Better Auth
 * server session (never from client input).
 *
 * AUDIT #165 (issue #165): EdgeStore is ADMIN-ONLY, so createContext only
 * builds a context for an admin session and refuses every other caller. The
 * bucket hooks below re-check the role on upload and delete.
 *
 * What changed, and why it is safe now:
 *   - Until #165, this function was deliberately lenient. It returned
 *     `{ userId: null, userRole: null }` for a logged-out caller and must not
 *     throw, because <EdgeStoreProvider> was mounted in app/[locale]/layout.tsx,
 *     on every page of the PUBLIC site. The provider calls `/init` (which runs
 *     this function) as soon as it mounts, so throwing would have errored every
 *     public page load.
 *   - That lenient path is also what issue #165 reported. EdgeStore's init
 *     forwards the context to its hosted `/get-token`, which validates
 *     `userId` / `userRole` as strings and rejected the nulls, so every
 *     anonymous page load got a 500 from `/init`.
 *   - #165 moved the provider into app/[locale]/(dashboard)/layout.tsx, after
 *     requireAdminPage(). The only legitimate `/init` callers are now admins on
 *     the dashboard, so the reason for leniency is gone. A caller without an
 *     admin session (logged out, or a logged-in non-admin once sign-in returns)
 *     is refused here: the EdgeStore adapter turns the throw into a
 *     CREATE_CONTEXT_ERROR response, and init stops before it calls `/get-token`
 *     or issues anything.
 *
 * For an admin, the context carries their real id and role, so both fields are
 * always strings and pass `/get-token`'s validation. Keep the role check here
 * in step with lib/requireAdminPage.ts and lib/authGuard.ts (same rule:
 * session role must be "admin").
 */
type Context = {
  userId: string;
  userRole: string;
};

async function createContext({ req }: CreateContextOptions): Promise<Context> {
  const session = await auth.api.getSession({ headers: req.headers });
  // AUDIT #165: refuse anyone who isn't an admin. See the Context doc above.
  if (!session || session.user.role !== "admin") {
    throw new Error("EdgeStore is admin-only");
  }
  return {
    userId: session.user.id,
    userRole: session.user.role,
  };
}

const es = initEdgeStore.context<Context>().create();

/**
 * The main router for the Edge Store buckets.
 *
 * `beforeUpload` / `beforeDelete` run server-side while EdgeStore decides whether
 * to grant a signed URL. Returning `false` denies the operation *before* any URL
 * is handed out, so a non-admin never touches the bucket. This is the security
 * boundary for uploads and deletes from issue #125.
 *
 * AUDIT #165: since #165, createContext above already refuses every non-admin,
 * so these hooks are the SECOND line of defence: they re-check the role on each
 * upload and delete. Keep both gated anyway. They must not depend on
 * createContext staying strict, and createContext must not depend on them.
 */
const edgeStoreRouter = es.router({
  publicFiles: es
    .fileBucket()
    .beforeUpload(({ ctx }) => ctx.userRole === "admin")
    .beforeDelete(({ ctx }) => ctx.userRole === "admin"),
});

const handler = createEdgeStoreNextHandler({
  router: edgeStoreRouter,
  createContext,
});

export { handler as GET, handler as POST };

// Phase 3: export the router's type so the client provider in `lib/edgestore.ts`
// can be instantiated as `createEdgeStoreProvider<EdgeStoreRouter>()`. That
// generic is what makes the forms' `edgestore.publicFiles.upload(...)` calls
// type-checked. Only the *type* is imported on the client, so no server code
// crosses the boundary.
export type EdgeStoreRouter = typeof edgeStoreRouter;
