/**
 * Alias: run the human-test build check (GOS ≠ Desk, 5× scenarios).
 *   npx tsx scripts/five-humans-office-hours-sim.ts
 *   npx tsx scripts/human-test-build-check.ts
 */

import { spawnSync } from "node:child_process";
import { join } from "node:path";

const cwd = join(__dirname, "..");
const viaTsx = spawnSync("npx", ["tsx", "scripts/human-test-build-check.ts"], {
  stdio: "inherit",
  cwd,
  shell: true,
});
process.exit(viaTsx.status ?? 1);
