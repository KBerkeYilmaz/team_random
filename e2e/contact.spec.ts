// e2e/contact.spec.ts
// Phase 4c (#200): the contact form and its API (`POST /api/email`, public by
// design).
//
// The e2e env sets APP_EMAIL and APP_PASSWORD to "" (support/constants.ts), so
// no spec can ever send mail: the route answers 503 `email-not-configured`
// before it creates a mail transport, and lib/sendMail.ts turns that into the
// "temporarily unavailable" toast (issue #127).
//
// Validation lives in the form (ContactForm's shared `contactSchema`,
// actions/schemas.ts), so the validation checks go through the UI on "/".
// NOTE for #199 (new homepage): this spec finds the form by its labels on "/".
// If the form moves or its labels change, update the locators here.

import { expect, test, toast } from "./support/fixtures";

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

test("the contact form shows validation errors and sends nothing", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (req) => {
    if (
      req.method() === "POST" &&
      new URL(req.url()).pathname === "/api/email"
    ) {
      posts.push(req.url());
    }
  });

  await page.goto("/");
  const submit = page.getByRole("button", { name: "Submit" });
  await submit.scrollIntoViewIfNeeded();
  await submit.click();
  await expect(
    page.getByText("Name must be at least 3 characters."),
  ).toBeVisible();
  await expect(page.getByText("Please enter a valid email.")).toBeVisible();
  await expect(
    page.getByText("Message must be at least 3 characters."),
  ).toBeVisible();

  // An invalid email alone is still rejected.
  await page.getByLabel("Full Name").fill("E2E Visitor");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Your message").fill("Hello from the e2e suite.");
  await submit.click();
  await expect(page.getByText("Please enter a valid email.")).toBeVisible();

  expect(posts, "POST /api/email requests").toEqual([]);
});

test("a valid submission reports that the form is not configured", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Full Name").fill("E2E Visitor");
  await page.getByLabel("Email").fill("visitor@example.test");
  await page.getByLabel("Your message").fill("Hello from the e2e suite.");

  const responsePromise = page.waitForResponse(
    (res) =>
      res.request().method() === "POST" &&
      new URL(res.url()).pathname === "/api/email",
  );
  await page.getByRole("button", { name: "Submit" }).click();
  expect((await responsePromise).status()).toBe(503);
  await expect(
    toast(
      page,
      "The contact form is temporarily unavailable. Please email us directly.",
    ),
  ).toBeVisible();
});
