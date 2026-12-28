// lib/env.test.ts
// Phase 4d (issue #201): keeps the committed `.env.example` template in lock-step
// with `lib/env.ts`, the single source of truth for environment variables.
//
// WHY A TEST AND NOT A GENERATOR
// The modernization plan once called for `.env.example` to be *generated* from
// `lib/env.ts`. A generator would need the Zod schema to also carry the
// human-facing parts of the template (the comments that say where each secret
// comes from, the Required/Optional grouping, which non-secret values to pin),
// and it would be one more script to run and forget. What we actually want is
// "the two never drift", and a test gives exactly that for free: `npm run test`
// runs it locally and the required `typecheck-and-build` CI job runs it on every
// PR. The template stays hand-written and readable; this file fails loudly when
// it stops matching the schema.
//
// WHAT IT PINS
//   1. The variable names in `.env.example` are exactly the keys `lib/env.ts`
//      produces — none missing, none extra.
//   2. Every variable under the "Required" heading really is required: leaving
//      it unset makes `lib/env.ts` throw, naming that variable.
//   3. Every variable under the "Optional" heading has a `lib/env.ts` default,
//      and the value pinned in the template equals that default (blank for an
//      empty-string default).
//   4. The "(N)" counts in the two headings match the number of variables under
//      them, so the prose can't drift either.
//
// HOW IT LOADS `lib/env.ts`
// `lib/env.ts` does not export its schema; it parses `process.env` once, at
// import time, and throws on failure. So each case stubs the environment with
// `vi.stubEnv`, clears the module cache with `vi.resetModules()` and imports the
// module fresh. Every variable named in the template is stubbed explicitly (set,
// or deleted with `undefined`), so the result doesn't depend on the shell or on
// the placeholder env the CI job sets. The stubbed values are the same harmless
// placeholders `.github/workflows/build-check.yml` uses; nothing connects
// anywhere, because `lib/env.ts` only validates.
import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

type Section = "required" | "optional";

interface TemplateVar {
  name: string;
  value: string;
  section: Section;
}

interface Template {
  vars: TemplateVar[];
  // The "(N)" count each section heading claims.
  headingCounts: Partial<Record<Section, number>>;
}

// Minimal hand parser for the template's own format (`KEY=value` lines under
// `# ── Required (N)` / `# ── Optional (N)` headings). Deliberately no dotenv
// dependency: the template uses no quoting, escaping or interpolation.
function parseTemplate(): Template {
  const source = readFileSync(
    new URL("../.env.example", import.meta.url),
    "utf8",
  );
  const vars: TemplateVar[] = [];
  const headingCounts: Template["headingCounts"] = {};
  let section: Section | undefined;

  for (const line of source.split(/\r?\n/)) {
    const heading = line.match(/^#\s*──\s*(Required|Optional)\s*\((\d+)\)/);
    if (heading) {
      section = heading[1].toLowerCase() as Section;
      headingCounts[section] = Number(heading[2]);
      continue;
    }
    const assignment = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    if (assignment) {
      if (!section) {
        throw new Error(
          `.env.example: ${assignment[1]} appears before any Required/Optional heading`,
        );
      }
      vars.push({ name: assignment[1], value: assignment[2], section });
    }
  }
  return { vars, headingCounts };
}

// CI's placeholder values (build-check.yml) for the required variables, so a
// stubbed import passes validation. Keyed by name; anything not listed here gets
// a generic placeholder.
const PLACEHOLDERS: Record<string, string> = {
  MONGO_URI: "mongodb://127.0.0.1:27017/ci_placeholder",
  BETTER_AUTH_SECRET: "ci_dummy_secret_ci_dummy_secret_32b",
  BETTER_AUTH_URL: "http://localhost:3000",
  EDGE_STORE_ACCESS_KEY: "ci_dummy_access_key",
  EDGE_STORE_SECRET_KEY: "ci_dummy_secret_key",
};

const template = parseTemplate();
const requiredVars = template.vars.filter((v) => v.section === "required");
const optionalVars = template.vars.filter((v) => v.section === "optional");

// Set every required variable to a placeholder and delete every optional one,
// then delete the names in `unset` too. Returns a freshly evaluated `lib/env.ts`.
async function importEnv(unset: string[] = []) {
  for (const { name } of requiredVars) {
    vi.stubEnv(name, PLACEHOLDERS[name] ?? "ci_placeholder");
  }
  for (const { name } of optionalVars) {
    vi.stubEnv(name, undefined);
  }
  for (const name of unset) {
    vi.stubEnv(name, undefined);
  }
  vi.resetModules();
  return import("@/lib/env");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe(".env.example matches lib/env.ts", () => {
  it("parses a non-empty template with both sections", () => {
    expect(requiredVars.length).toBeGreaterThan(0);
    expect(optionalVars.length).toBeGreaterThan(0);
  });

  it("lists exactly the variables lib/env.ts validates", async () => {
    const { env } = await importEnv();
    expect(template.vars.map((v) => v.name).sort()).toEqual(
      Object.keys(env).sort(),
    );
  });

  it("lists each variable once", () => {
    const names = template.vars.map((v) => v.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(requiredVars.map((v) => [v.name]))(
    "%s (Required) makes lib/env.ts throw when unset",
    async (name) => {
      await expect(importEnv([name])).rejects.toThrow(name);
    },
  );

  it.each(optionalVars.map((v) => [v.name, v.value]))(
    "%s (Optional) defaults to the template's pinned value %j",
    async (name, value) => {
      const { env } = await importEnv();
      expect(String(env[name as keyof typeof env])).toBe(value);
    },
  );

  it("heading counts match the variables under each heading", () => {
    expect(template.headingCounts).toEqual({
      required: requiredVars.length,
      optional: optionalVars.length,
    });
  });
});
