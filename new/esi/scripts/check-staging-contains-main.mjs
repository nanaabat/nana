#!/usr/bin/env node
/**
 * Release-train git gate: staging must include main before Promote.
 *
 * Pass when origin/main is an ancestor of origin/staging
 * (staging == main, or staging is strictly ahead).
 *
 * Usage (from repo root or new/esi):
 *   node scripts/check-staging-contains-main.mjs
 */

import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");

function sh(cmd) {
  return execSync(cmd, { cwd: repoRoot, encoding: "utf8" }).trim();
}

function main() {
  sh("git fetch origin main staging --quiet");
  const main = sh("git rev-parse origin/main");
  const staging = sh("git rev-parse origin/staging");
  console.log(`origin/main:    ${main}`);
  console.log(`origin/staging: ${staging}`);

  if (main === staging) {
    console.log("OK: staging and main tip match.");
    return;
  }

  try {
    sh(`git merge-base --is-ancestor ${main} ${staging}`);
    const ahead = sh(`git rev-list --count ${main}..${staging}`);
    console.log(`OK: staging contains main (${ahead} commit(s) ahead).`);
  } catch {
    const behind = sh(`git rev-list --count ${staging}..${main}`);
    console.error(
      `FAIL: staging is missing ${behind} commit(s) from main.\n` +
        "Do not Promote tryesi.com until esi-test has this build.\n" +
        "Sync: git push origin origin/main:refs/heads/staging  (fast-forward)\n" +
        "Or merge main → staging, then QA on esi-test.",
    );
    process.exit(1);
  }
}

main();
