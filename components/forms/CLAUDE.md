# components/forms/ — the form components

Read before adding or editing a form. All of these are `"use client"`.

## Uniform convention
`react-hook-form` `useForm<z.infer<Schema>>()` + `@hookform/resolvers/zod` `zodResolver`,
rendered with the shadcn `<Form>` / `<FormField>` primitives, `useToast()` for feedback,
and a `Loader2` spinner while submitting.

## Wiring
- **Server-action forms** `await` the action in `onSubmit` and branch on `result.error` /
  `result.message`: `NewMemberForm`, `EditMemberForm`, `NewWorkForm`, `EditWorkForm`,
  `EditUserForm`, `EditUserPasswordForm`.
- **No non-action form is left.** `ContactForm` (→ `sendEmail`, a `fetch` wrapper) was
  **deleted in #199** with the old homepage; the landing's "Let's talk" is a mailto link.
  `contactSchema` stays in `actions/schemas.ts` until #116 removes the email stack.
  `LoginForm` (→ `signIn.email`, Better Auth) was **deleted in #179** along with the
  `/login` page; its `loginSchema` is kept in `actions/schemas.ts` for the next login page.
- Image uploads go through `useEdgeStore()` **before** the action is called. EdgeStore is
  admin-only (#165), and its `<EdgeStoreProvider>` is mounted only in the `(dashboard)`
  layout. So these forms only work when rendered under the dashboard, which is true of
  every one today. Rendering one on a public page would crash it, because there would be
  no provider above it. In dev, `useEdgeStore()` throws "must be wrapped in a
  <EdgeStoreProvider />". In production it returns `undefined`, so the forms'
  `const { edgestore } = useEdgeStore()` throws a TypeError.
- The edit forms' image dropzone width comes from `components/forms/useDropzoneWidth.ts` (a
  `useSyncExternalStore` hook on window `resize`). Don't reintroduce a `useState` + `useEffect`
  copy: react-hooks 7's `set-state-in-effect` rule fails lint on it (Phase 5).

## Gotchas
- **Schema source is unified (as of Phase 4b / #153):** every form's Zod schema lives in
  `actions/schemas.ts` and is shared with its action/consumer via `z.infer` — member/work,
  `updatePasswordSchema` (`EditUserPasswordForm`), and editUser (`EditUserForm`) — plus
  `contactSchema`, whose form was deleted in #199, and `loginSchema`, currently unused since `LoginForm` was
  removed in #179 but kept for the next login page. No form carries an inline `z.object` anymore: edit
  the schema once and both the form (`zodResolver`) and the action (`safeParse`) follow.
  - `updatePasswordSchema` closed the old client `min(3)` vs server `min(8)` drift (#126) — all
    three password fields require `min(8)`. `editUserSchema` likewise single-sourced the
    EditUser/updateUser pair; its name-too-short message is the canonical "User name…" (was a
    copy-pasted "Member name…").
- The client `role !== "admin"` bail-out is a **UX hint only** — the action's
  `requireAdmin()` is the real boundary.
- `sendMail` honours `response.ok` (issue #127) and returns `{ error }` on a failed send.
  Its only caller was `ContactForm` (deleted in #199), so it has no caller now; #116
  removes it with the rest of the email stack.
