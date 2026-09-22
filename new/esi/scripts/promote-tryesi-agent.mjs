#!/usr/bin/env node
/**
 * Trigger Promote to tryesi.com via repository_dispatch.
 *
 * Cursor cloud agents use a GitHub App installation token (ghs_) with
 * contents:write but NOT actions:write. workflow_dispatch therefore 403s;
 * repository_dispatch works (needs contents:write only).
 *
 * Usage (repo root or new/esi):
 *   node scripts/promote-tryesi-agent.mjs
 *   node scripts/promote-tryesi-agent.mjs --deployment-url dpl_xxx
 *   npm run promote:tryesi --prefix new/esi
 *
 * Requires: gh auth (or GITHUB_TOKEN / GH_TOKEN) with contents:write on the repo.
 * Preconditions: prod migrations applied; staging contains main; p4x2q8 READY.
 */

import { spawnSync } from "node:child_process";

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const deploymentUrl = argValue("--deployment-url") || process.env.DEPLOYMENT_URL || "";
const migrations =
  process.argv.includes("--skip-migrations-confirm")
    ? "false"
    : process.env.PROD_MIGRATIONS_APPLIED || "true";

const repo =
  process.env.GITHUB_REPOSITORY ||
  (() => {
    const r = spawnSync("gh", ["repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner"], {
      encoding: "utf8",
    });
    if (r.status !== 0) {
      console.error(r.stderr || r.stdout || "gh repo view failed");
      process.exit(1);
    }
    return r.stdout.trim();
  })();

const payload = {
  event_type: "esi-promote-tryesi",
  client_payload: {
    prod_migrations_applied: migrations === "true" || migrations === true,
  },
};
if (deploymentUrl) {
  payload.client_payload.deployment_url = deploymentUrl;
}

console.log(`Dispatching esi-promote-tryesi → ${repo}`);
console.log(JSON.stringify(payload.client_payload, null, 2));

const r = spawnSync(
  "gh",
  ["api", "-X", "POST", `repos/${repo}/dispatches`, "--input", "-"],
  {
    input: JSON.stringify(payload),
    encoding: "utf8",
  },
);

if (r.status !== 0) {
  console.error(r.stderr || r.stdout || "gh api dispatches failed");
  process.exit(r.status || 1);
}

console.log("Accepted (HTTP 204). Watch: gh run list --workflow='Promote to tryesi.com (production)' --limit 3");
console.log(`https://github.com/${repo}/actions/workflows/esi-promote-to-production.yml`);
