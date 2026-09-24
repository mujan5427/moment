/**
 * Unit suite with a coverage gate.
 *
 * Node's built-in V8 coverage (via `node --test --experimental-test-coverage`)
 * is what this repo enforces. Istanbul/c8 does not see modules loaded by
 * Node's native type-stripping loader, so c8 would report an empty or partial
 * graph for these `.ts` tests. V8 reports lines, branches, and functions.
 * It has no separate statements counter; line coverage is the statement
 * equivalent and is held to the same 90% bar.
 *
 * The include set is the domain code `npm test` loads. Next entry shells,
 * React components, the Prisma singleton, and the HTTP smoke script stay
 * out: those are covered by `api-smoke` and Playwright, not by this job.
 */
import { spawnSync } from "node:child_process";

const args = [
  "--test",
  "--experimental-strip-types",
  "--experimental-test-coverage",
  "--test-coverage-lines=90",
  "--test-coverage-branches=90",
  "--test-coverage-functions=90",
  "--test-coverage-include=src/lib/**/*.ts",
  "--test-coverage-include=src/i18n/routing.ts",
  "--test-coverage-include=scripts/smoke-targets.mjs",
  "--test-coverage-exclude=**/*.test.ts",
  "--test-coverage-exclude=src/lib/prisma.ts",
  "--test-coverage-exclude=src/lib/useApiErrorMessage.ts",
  "src/**/*.test.ts",
  "scripts/**/*.test.mjs",
];

const result = spawnSync(process.execPath, args, { stdio: "inherit" });
process.exit(result.status ?? 1);
