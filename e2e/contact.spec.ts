// e2e/contact.spec.ts
// Phase 4c (#200): the contact API, `POST /api/email` (public by design).
//
// The e2e env sets APP_EMAIL and APP_PASSWORD to "" (support/constants.ts), so
// no spec can ever send mail: with the credentials blank, the route answers
// 503 `email-not-configured` before it creates a mail transport (issue #127).

import { expect, test } from "./support/fixtures";

test("POST /api/email answers 503 email-not-configured while mail credentials are blank", async ({
  request,
}) => {
  const response = await request.post("/api/email", {
    data: {
      name: "E2E Visitor",
      email: "visitor@example.test",
      message: "Hello from the e2e suite.",
    },
  });
  expect(response.status()).toBe(503);
  expect(await response.json()).toEqual({ error: "email-not-configured" });
});
