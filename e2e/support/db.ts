// e2e/support/db.ts
// Phase 4c (#200): direct access to the e2e database, for seeding and asserting.
//
// Only ever connects to the in-memory MongoDB that support/server.ts started:
// the URI is read from the state file that wrapper wrote (never from the
// environment or a `.env*` file), and its host is asserted to be loopback
// before the client is created. Helpers here insert and delete documents BY ID;
// nothing in the suite drops a collection or a database.

import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

import { MongoClient, ObjectId, type Db } from "mongodb";

import { assertLoopbackMongoUri, E2E_STATE_FILE } from "./constants";

let client: MongoClient | undefined;

/** The e2e database, connected lazily once per worker. */
export async function e2eDb(): Promise<Db> {
  if (!client) {
    const { mongoUri } = JSON.parse(readFileSync(E2E_STATE_FILE, "utf8")) as {
      mongoUri: string;
    };
    assertLoopbackMongoUri(mongoUri);
    client = new MongoClient(mongoUri);
    await client.connect();
  }
  return client.db();
}

export async function closeE2eDb(): Promise<void> {
  await client?.close();
  client = undefined;
}

export type Role = "admin" | "user";

export type SeededSession = {
  userId: ObjectId;
  email: string;
  /** The raw session token, stored in the `session` collection. */
  token: string;
};

/**
 * Seeds one Better Auth user with the given role, plus a live session for it,
 * directly in Better Auth's MongoDB collections. Sign-in is switched off (#180)
 * and there is no login page, so this is how a spec gets a logged-in caller.
 * Production auth is untouched: no flag, plugin or endpoint is added to the app.
 *
 * Document shapes match better-auth 1.6.23 with this app's config:
 *   - collections `user` and `session` (the adapter's default model names, no
 *     pluralisation; lib/auth.ts sets no `modelName`);
 *   - `_id` and the `session.userId` reference are ObjectIds, because the
 *     mongo adapter (@better-auth/mongo-adapter) stores `id` as `_id` and
 *     converts every field that references `user.id` to ObjectId;
 *   - the admin plugin's user fields (`role`, `banned`, `banReason`,
 *     `banExpires`) and session field (`impersonatedBy`).
 * No `account` document is needed: `getSession` reads only `session` + `user`;
 * an account (the credential/password row) only matters for signing in.
 */
export async function seedSession(role: Role): Promise<SeededSession> {
  const db = await e2eDb();
  const now = new Date();
  const userId = new ObjectId();
  const suffix = randomBytes(4).toString("hex");
  const email = `e2e-${role}-${suffix}@example.test`;
  await db.collection("user").insertOne({
    _id: userId,
    name: `E2E ${role} ${suffix}`,
    email,
    emailVerified: true,
    image: null,
    role,
    banned: false,
    banReason: null,
    banExpires: null,
    createdAt: now,
    updatedAt: now,
  });

  // Better Auth tokens are 32 random alphanumeric characters; any opaque
  // string without a "." works, because the cookie is `<token>.<signature>`.
  const token = randomBytes(24).toString("base64url").replace(/[-_]/g, "x");
  await db.collection("session").insertOne({
    _id: new ObjectId(),
    token,
    userId,
    // lib/auth.ts sets session.expiresIn to 1 hour; mirror it.
    expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
    ipAddress: "127.0.0.1",
    userAgent: "playwright-e2e",
    impersonatedBy: null,
    createdAt: now,
    updatedAt: now,
  });
  return { userId, email, token };
}

/**
 * The domain collections, named as Mongoose names them: the `Member` and `Work`
 * models (models/member.ts, models/work.ts) set no explicit collection, so
 * Mongoose pluralises and lowercases the model name.
 */
export const MEMBERS = "members";
export const WORKS = "works";

/** A short random marker, so every spec's documents are unique and findable. */
export function uniqueMarker(prefix: string): string {
  return `${prefix}${randomBytes(4).toString("hex")}`;
}

/** Inserts a member with the schema's required fields; returns its string id. */
export async function seedMember(memberName: string): Promise<string> {
  const db = await e2eDb();
  const now = new Date();
  const { insertedId } = await db.collection(MEMBERS).insertOne({
    memberName,
    memberLastName: "Seeded",
    memberTitle: "Seeded title",
    memberBio: "",
    createdAt: now,
    updatedAt: now,
  });
  return insertedId.toString();
}

/** Inserts a work with the schema's required fields; returns its string id. */
export async function seedWork(workTitle: string): Promise<string> {
  const db = await e2eDb();
  const now = new Date();
  const { insertedId } = await db.collection(WORKS).insertOne({
    workTitle,
    workReadme: "Seeded readme",
    workTechStack: "Seeded stack",
    workImages: [],
    createdAt: now,
    updatedAt: now,
  });
  return insertedId.toString();
}
