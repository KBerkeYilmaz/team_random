// ESLint 9 "flat config" for team-random (Phase 4a — tooling guardrails).
//
// WHY THIS FILE EXISTS: the old `.eslintrc.json` extended `next/babel` — a Babel
// *preset*, not an ESLint config — so `next lint` crashed with "Failed to load
// config next/babel" before it checked a single line. Lint was effectively dead.
// This replaces the legacy eslintrc with ESLint 9's flat config and gives the
// repo a working, meaningful lint again. Run it with `npm run lint` (`eslint .`),
// NOT `next lint` (removed in Next 16).
//
// eslint-config-next VERSION HISTORY: Phase 4a shipped eslint-config-next 15 on the
// Next 14 app (config-next 14's pre-ESLint-9 plugin set — @rushstack/eslint-patch,
// eslint-plugin-react 7.34 — could not load under ESLint 9). Phase 5 (#194) moved
// the app to Next 16 and realigned config-next to 16, matching `next` again.
// config-next 16 ships NATIVE flat-config arrays (`eslint-config-next/core-web-vitals`)
// and dropped its legacy eslintrc build — consuming it through FlatCompat now crashes
// ("Converting circular structure to JSON") — so it is imported directly below.
// See phase4/tooling-tests-ci.md and phase5/next-16-react-19.md.
//
// COMPOSITION (order matters — later entries win on conflicts):
//   1. ignores                         — never lint build output, generated files,
//      or local scratch (.context/).
//   2. js.configs.recommended          — core JS correctness rules.
//   3. typescript-eslint recommended   — TS correctness rules. Kept as-is through
//      Phase 5: `eslint-config-next/typescript` is the same typescript-eslint
//      recommended set, so swapping to it would be churn with no rule gain.
//   4. eslint-config-next/core-web-vitals (native flat config) — this one entry
//      REGISTERS and configures the @next/next, react, react-hooks, jsx-a11y and
//      import plugins with Next's curated rules (plus the TS parser for .ts/.tsx)
//      — so we layer onto those plugins below rather than re-registering them
//      (flat config forbids defining a plugin name twice).
//   5. extra rules on the already-registered plugins: the FULL jsx-a11y recommended
//      ruleset (Next only enables a curated a11y subset) + an auto-fixable
//      `import/order` (kept a warning so it never blocks a commit; `--fix` sorts).
//   5b. .jsx registration — ESLint's default flat set is js/cjs/mjs and the TS/Next
//      layers add ts/tsx, so a plain `.jsx` file would otherwise be silently unlinted.
//   6. CommonJS config-file override (tailwind/postcss legitimately use require()).
//
// PASSING ON A NEVER-LINTED TREE: rules stay at recommended severity (errors are
// errors — an unused import fails lint, which is the regression the guardrail
// catches). The ~89 pre-existing findings are captured in a committed
// `eslint-suppressions.json` baseline (generated with `eslint --suppress-all`), so
// `npm run lint` is green today while any NEW violation still fails. The baseline
// holds only NON-auto-fixable findings: the auto-fixable ones (`prefer-const` /
// `no-var`) were fixed in source instead, so `eslint --fix` (the pre-commit hook,
// `lint:fix`) can never prune a baselined line out from under the baseline and fail
// the next lint. Later phases burn the rest down (dead-code/`any` cleanup; a11y in
// the frontend-polish phase); regenerate with `npm run lint -- --suppress-all` (or
// `--prune-suppressions`) after a batch.
//
// PHASE 5 (#194), react-hooks 7: eslint-config-next 16 bundles
// eslint-plugin-react-hooks 7, whose recommended set adds the React-Compiler-era
// `react-hooks/set-state-in-effect` rule (an ERROR). It flagged 6 pre-existing
// effects (CounterNumber, the Edit*Form dropzone widths, shadcn's carousel,
// wavy-background). All 6 were FIXED in source (useSyncExternalStore for the
// window / user-agent / Embla state, and dead state removed), not baselined.
// The baseline went DOWN, 87 → 85, because two dead `no-unused-vars` went too.

import js from "@eslint/js";
import nextVitals from "eslint-config-next/core-web-vitals";
import jsxA11y from "eslint-plugin-jsx-a11y";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // 1. Global ignores — build artifacts, generated files, and local scratch
  //    (.context/) are never source.
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "build/**",
      "out/**",
      "coverage/**",
      // Playwright e2e output (generated; gitignored, Phase 4c #200).
      "playwright-report/**",
      "test-results/**",
      "blob-report/**",
      "e2e/.state/**",
      "next-env.d.ts",
      // AUDIT #172 (issue #172): `.context/` is Conductor's gitignored,
      // workspace-local scratch folder (ephemeral — see root CLAUDE.md, Mandatory
      // rule 1); agents keep throwaway test scripts and notes in it. Flat config
      // does NOT read `.gitignore`, so `eslint .` was linting that scratch and
      // `npm run lint` failed on files that are never committed (one workspace hit
      // 5 errors, all from gitignored scratch scripts). It is never source, so it
      // is ignored like the build output above. lint-staged is unaffected: it only
      // sees staged files, and `.context/` is never staged.
      ".context/**",
    ],
  },

  // 2. Core JS recommended.
  js.configs.recommended,

  // 3. typescript-eslint recommended (equivalent to `next/typescript`).
  ...tseslint.configs.recommended,

  // 4. Next.js core-web-vitals (registers @next/next + react-hooks + jsx-a11y +
  //    import plugins with Next's curated rules) — native flat config since 16.
  ...nextVitals,

  // 5. Extra rules layered onto the plugins registered in (4). We reference the
  //    "jsx-a11y/*" and "import/*" namespaces WITHOUT re-declaring the plugins.
  {
    rules: {
      // Full jsx-a11y recommended set (broader than Next's curated subset).
      ...jsxA11y.configs.recommended.rules,
      // Deterministic, auto-fixable import ordering (warning, never blocks).
      "import/order": [
        "warn",
        {
          groups: [
            "builtin",
            "external",
            "internal",
            "parent",
            "sibling",
            "index",
          ],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
    },
  },

  // 5b. Plain .jsx sources. ESLint's default flat-config file set is js/cjs/mjs
  //     only, and the TS/Next layers above add ts/tsx — so a .jsx file would
  //     otherwise be SILENTLY skipped (never linted). Register the extension and
  //     enable JSX parsing so the core + jsx-a11y rules above actually run on it.
  {
    files: ["**/*.jsx"],
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },

  // 6. CommonJS config files legitimately use require() — the TS rule forbidding it
  //    does not apply to them (they are not ESM/TS source).
  {
    files: ["*.config.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
);
