// e2e/crud.spec.ts
// Phase 4c (#200): dashboard CRUD as an admin, through the real UI and server
// actions: create, edit and delete for members and works. Every step is also
// checked in the database.
//
// EdgeStore: these flows exercise ONLY the paths that need no upload (no image
// is attached, which every form allows). EdgeStore's client init is stubbed
// with `page.route` (support/fixtures.ts → stubEdgeStore), because with the
// placeholder keys the real init would fail against EdgeStore's hosted API. The
// stub also aborts and records any other /api/edgestore/* call, and each test
// asserts that none was made. Since #198 the provider mounts in the (dashboard)
// layout; the stubs match by URL, so they don't depend on where it mounts.

import { ObjectId } from "mongodb";

import { e2eDb, MEMBERS, uniqueMarker, WORKS } from "./support/db";
import { expect, test, toast } from "./support/fixtures";

test.beforeEach(async ({ signInAs }) => {
  await signInAs("admin");
});

/** Waits until the document is gone (the delete actions are not awaited by the UI). */
async function expectDeleted(collection: string, id: string) {
  const db = await e2eDb();
  await expect
    .poll(() =>
      db.collection(collection).countDocuments({ _id: new ObjectId(id) }),
    )
    .toBe(0);
}

test("members: create, edit and delete", async ({ page, stubEdgeStore }) => {
  const { uploadCalls } = await stubEdgeStore();
  const db = await e2eDb();
  const name = uniqueMarker("Member");

  // Create.
  await page.goto("/dashboard/members");
  await page.getByRole("button", { name: "Create New Member" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByLabel("Last Name").fill("Created");
  await dialog.getByLabel("Title").fill("Original title");
  await dialog.getByRole("button", { name: "Submit" }).click();
  await expect(toast(page, "New member created !")).toBeVisible();

  const created = await db.collection(MEMBERS).findOne({ memberName: name });
  expect(created).toMatchObject({
    memberLastName: "Created",
    memberTitle: "Original title",
  });
  const id = created!._id.toString();

  // The list shows it (filtered, since the table pages at 5 rows).
  await page.reload();
  await page.getByPlaceholder("Filter Name...").fill(name);
  await expect(page.getByRole("cell", { name })).toBeVisible();

  // Edit.
  await page.goto(`/dashboard/members/${id}`);
  await expect(page.getByText(`${name} Created`)).toBeVisible();
  const title = page.getByLabel("Title");
  await title.fill("Edited title");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(toast(page, "Update Successful !")).toBeVisible();
  await expect
    .poll(
      async () =>
        (await db.collection(MEMBERS).findOne({ memberName: name }))
          ?.memberTitle,
    )
    .toBe("Edited title");

  // Delete.
  await page.getByRole("button", { name: "Delete Member" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Continue" })
    .click();
  await expect(page).toHaveURL(/\/dashboard\/members$/);
  await expectDeleted(MEMBERS, id);

  expect(uploadCalls, "EdgeStore upload calls").toEqual([]);
});

test("works: create, edit and delete", async ({ page, stubEdgeStore }) => {
  const { uploadCalls } = await stubEdgeStore();
  const db = await e2eDb();
  const title = uniqueMarker("Work");

  // Create.
  await page.goto("/dashboard/works");
  await page.getByRole("button", { name: "Create New Work" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByLabel("Tech Stack").fill("Next.js");
  await dialog.getByLabel("Readme").fill("Original readme");
  await dialog.getByRole("button", { name: "Submit" }).click();
  await expect(toast(page, `Work "${title}" created!`)).toBeVisible();

  const created = await db.collection(WORKS).findOne({ workTitle: title });
  expect(created).toMatchObject({
    workTechStack: "Next.js",
    workReadme: "Original readme",
  });
  const id = created!._id.toString();

  await page.reload();
  await page.getByPlaceholder("Filter Title...").fill(title);
  await expect(page.getByRole("cell", { name: title })).toBeVisible();

  // Edit.
  await page.goto(`/dashboard/works/${id}`);
  const readme = page.getByLabel("Readme");
  await expect(readme).toHaveValue("Original readme");
  await readme.fill("Edited readme");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(toast(page, "Work updated successfully!")).toBeVisible();
  await expect
    .poll(
      async () =>
        (await db.collection(WORKS).findOne({ workTitle: title }))?.workReadme,
    )
    .toBe("Edited readme");

  // Delete.
  await page.getByRole("button", { name: "Delete Work" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Continue" })
    .click();
  await expect(page).toHaveURL(/\/dashboard\/works$/);
  await expectDeleted(WORKS, id);

  expect(uploadCalls, "EdgeStore upload calls").toEqual([]);
});
