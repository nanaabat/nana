/**
 * Dual-arch release pipeline (same semver; x64 is built first and owns legacy latest.yml).
 *
 * CI / default: builds x64 → ia32 → collate → dual latest.yml + verify.
 *
 * Manual staged testing (optional):
 *   ESI_MANUAL_TEST_GATES=1 npm run release:win:dual
 *     → builds x64 only; exit and test dist-x64/
 *   ESI_MANUAL_TEST_GATES=1 ESI_CONFIRM_X64_OK=1 npm run release:win:dual
 *     → builds ia32 only; exit and test dist-ia32/
 *   ESI_MANUAL_TEST_GATES=1 ESI_CONFIRM_X64_OK=1 ESI_CONFIRM_IA32_OK=1 npm run release:win:dual
 *     → collate + finalize only (both builds already done)
 *
 * CI sets ESI_SKIP_MANUAL_GATES=1 or rely on absence of ESI_MANUAL_TEST_GATES.
 */
const { spawnSync } = require("child_process");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function run(args, extraEnv = {}) {
  const r = spawnSync(npm, args, {
    stdio: "inherit",
    cwd: ROOT,
    env: { ...process.env, ...extraEnv },
    shell: process.platform === "win32",
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const manual = process.env.ESI_MANUAL_TEST_GATES === "1";
const skipManual = process.env.ESI_SKIP_MANUAL_GATES === "1" || process.env.CI === "true";

if (manual && !skipManual) {
  if (process.env.ESI_CONFIRM_X64_OK !== "1") {
    console.log(
      "\n[release-windows-dual] Stage 1/3: x64 only (priority). Test installer under dist-x64/ then re-run with ESI_CONFIRM_X64_OK=1\n"
    );
    run(["run", "build:win:x64"]);
    process.exit(0);
  }
  if (process.env.ESI_CONFIRM_IA32_OK !== "1") {
    console.log(
      "\n[release-windows-dual] Stage 2/3: ia32 only. Test installer under dist-ia32/ then re-run with ESI_CONFIRM_IA32_OK=1\n"
    );
    run(["run", "build:win:ia32"]);
    process.exit(0);
  }
  console.log("\n[release-windows-dual] Stage 3/3: collate + dual latest.yml (both arches tested).\n");
  run(["run", "collate:win:dist"]);
  run(["run", "finalize:win:dual"]);
  console.log("Done — dist/ ready to upload.");
  process.exit(0);
}

console.log("[release-windows-dual] Full pipeline: x64 → ia32 → collate → finalize…\n");
run(["run", "build:win:all"]);
run(["run", "finalize:win:dual"]);
console.log("Done — dist/ ready to upload (same semver; latest.yml = x64 channel).");
