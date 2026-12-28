// e2e/support/server.ts
// Phase 4c (#200): the process Playwright's `webServer` runs. It owns BOTH the
// in-memory MongoDB and the `next start` production server, in that order.
//
// WHY A WRAPPER, NOT globalSetup: Playwright starts top-level `webServer`
// entries BEFORE `globalSetup` runs (playwright.dev, TestConfig.webServer:
// "Top-level servers start before globalSetup and stop after
// globalTeardown"). The Next server needs MONGO_URI at boot, and MONGO_URI
// only exists once the memory server has started, so a memory server started
// in globalSetup would come too late. Starting it here, in the webServer
// process itself, makes the order explicit and independent of Playwright's
// hook ordering: memory server first, then `next start` with its URI.
//
// Safety properties (all of them, not just one):
//   1. MONGO_URI is built from the memory server this process started. It is
//      never read from the environment or from a `.env*` file.
//   2. The URI's host is asserted to be loopback before anything connects.
//   3. `next start` gets a CLEAN environment: a few OS basics (PATH, HOME,
//      TMPDIR) plus every lib/env.ts variable set explicitly (constants.ts).
//      Nothing else from the caller's shell is inherited, so an exported
//      MONGO_URI (or any other app variable) in the shell cannot leak in.
//   4. Every lib/env.ts key must be covered (checked against the schema source
//      below), so a new variable can't silently come from somewhere else.
//   5. The database lives in a temporary directory owned by the memory server
//      and is deleted when this process stops it. Nothing is ever dropped.
//
// Run by Playwright (playwright.config.ts → webServer.command). Not app code.

import { spawn, type ChildProcess } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { MongoMemoryServer } from "mongodb-memory-server-core";

import {
  assertLoopbackMongoUri,
  E2E_DB_NAME,
  E2E_HOST,
  E2E_PORT,
  E2E_SERVER_ENV,
  E2E_STATE_FILE,
  LIB_ENV_KEYS,
} from "./constants";

const repoRoot = path.resolve(__dirname, "..", "..");

// Guard 4: every key lib/env.ts validates must be in LIB_ENV_KEYS (and so be
// passed explicitly). lib/env.ts can't be imported here (it parses process.env
// and throws at import), so its schema keys are read from the source instead.
function assertEnvCoversLibEnv(env: Record<string, string>): void {
  const source = readFileSync(path.join(repoRoot, "lib", "env.ts"), "utf8");
  const schema = source.slice(source.indexOf("z.object({"));
  const schemaKeys = [...schema.matchAll(/^\s+([A-Z][A-Z0-9_]*):\s*z\./gm)].map(
    (m) => m[1],
  );
  const missing = schemaKeys.filter(
    (key) =>
      !(LIB_ENV_KEYS as readonly string[]).includes(key) || !(key in env),
  );
  if (schemaKeys.length === 0 || missing.length > 0) {
    throw new Error(
      `e2e safety guard: lib/env.ts validates ${missing.join(", ") || "no keys (parse failed)"} ` +
        "but the e2e harness does not set it explicitly. Add it to " +
        "E2E_SERVER_ENV / LIB_ENV_KEYS in e2e/support/constants.ts.",
    );
  }
}

async function main(): Promise<void> {
  // A state file left by a crashed run must never be read by this run's specs.
  rmSync(E2E_STATE_FILE, { force: true });

  if (!existsSync(path.join(repoRoot, ".next", "BUILD_ID"))) {
    throw new Error(
      "No production build found (.next/BUILD_ID). Run `npm run build` first, " +
        "with the placeholder env and `.env.local` moved out (see e2e/CLAUDE.md).",
    );
  }

  const mongod = await MongoMemoryServer.create({
    instance: { ip: "127.0.0.1", dbName: E2E_DB_NAME },
  });
  // Guard 1 + 2: the URI comes from the server we just started, then is checked.
  const mongoUri = mongod.getUri(E2E_DB_NAME);
  assertLoopbackMongoUri(mongoUri);

  const env: Record<string, string> = {
    ...E2E_SERVER_ENV,
    MONGO_URI: mongoUri,
  };
  assertEnvCoversLibEnv(env);

  mkdirSync(path.dirname(E2E_STATE_FILE), { recursive: true });
  writeFileSync(E2E_STATE_FILE, JSON.stringify({ mongoUri }));

  // Guard 3: a clean environment, not a copy of process.env.
  const childEnv: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    TMPDIR: process.env.TMPDIR,
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    ...env,
  };
  const nextBin = path.join(
    repoRoot,
    "node_modules",
    "next",
    "dist",
    "bin",
    "next",
  );
  const next: ChildProcess = spawn(
    process.execPath,
    [nextBin, "start", "-H", E2E_HOST, "-p", String(E2E_PORT)],
    { cwd: repoRoot, env: childEnv, stdio: "inherit" },
  );

  let stopping = false;
  const stop = async (code: number) => {
    if (stopping) return;
    stopping = true;
    next.kill("SIGTERM");
    await mongod.stop(); // also removes the memory server's temporary dbPath
    rmSync(E2E_STATE_FILE, { force: true });
    process.exit(code);
  };

  next.on("exit", (code) => void stop(code ?? 1));
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => void stop(0));
  }
}

main().catch((error) => {
  console.error("[e2e server]", error);
  rmSync(E2E_STATE_FILE, { force: true });
  process.exit(1);
});
