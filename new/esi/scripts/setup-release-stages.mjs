#!/usr/bin/env node
/**
 * One-time release stage setup: GoDaddy DNS, Vercel domains, Supabase auth URLs.
 *
 *   node scripts/setup-release-stages.mjs
 *   node scripts/setup-release-stages.mjs --dns --vercel --supabase
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ARGS = new Set(process.argv.slice(2));
const RUN_ALL = ARGS.size === 0;
const RUN_DNS = RUN_ALL || ARGS.has("--dns");
const RUN_VERCEL = RUN_ALL || ARGS.has("--vercel");
const RUN_SUPABASE = RUN_ALL || ARGS.has("--supabase");

function loadDotEnvLocal() {
  const file = path.join(__dirname, "..", ".env.local");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

loadDotEnvLocal();

function runNode(script, extraArgs = []) {
  const r = spawnSync(process.execPath, [path.join(__dirname, script), ...extraArgs], {
    stdio: "inherit",
    cwd: path.join(__dirname, ".."),
    env: process.env,
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

async function vercelAddDomain(project, domain) {
  console.log(`\nVercel: add ${domain} → ${project}`);
  const r = spawnSync(
    "npx",
    ["vercel", "domains", "add", domain, project],
    { stdio: "inherit", shell: true, cwd: path.join(__dirname, "..") },
  );
  if (r.status !== 0) {
    console.warn(`::warn:: Could not add ${domain} — add manually in Vercel dashboard`);
  }
}

async function patchVercelMainGit() {
  const token = process.env.VERCEL_TOKEN?.trim();
  const teamId = process.env.VERCEL_ORG_ID?.trim();
  const projectId = process.env.VERCEL_PROJECT_ID?.trim();
  if (!token || !projectId) {
    console.log("\nSkip Vercel git settings — set VERCEL_TOKEN + VERCEL_PROJECT_ID in .env.local");
    console.log("Manual: Vercel → esi-main → Settings → Git → disable auto Production deploys");
    console.log("Use GitHub workflow 'Promote to tryesi.com' for public traffic.");
    return;
  }
  const url = `https://api.vercel.com/v9/projects/${projectId}${teamId ? `?teamId=${teamId}` : ""}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      autoAssignCustomDomains: false,
    }),
  });
  if (res.ok) {
    console.log("\nVercel esi-main: autoAssignCustomDomains=false (tryesi.com moves only via promote workflow)");
  } else {
    console.warn(`\nCould not PATCH esi-main project (${res.status}) — set auto-assign off in dashboard`);
  }
}

async function main() {
  console.log("=== Esi release stages setup ===\n");
  console.log("  developer  → m7k9n2.tryesi.com + esi-test (staging, test backends)");
  console.log("  admin beta → p4x2q8.tryesi.com (main preview, prod backends, admins only)");
  console.log("  production → tryesi.com (manual promote)\n");

  if (RUN_DNS) {
    runNode("configure-godaddy-dns-release-stages.mjs");
  }

  if (RUN_VERCEL) {
    await vercelAddDomain("esi-test", "m7k9n2.tryesi.com");
    await vercelAddDomain("esi-main", "p4x2q8.tryesi.com");
    await patchVercelMainGit();
  }

  if (RUN_SUPABASE) {
    runNode("sync-supabase-auth-urls.mjs", [
      "--project-ref",
      "etboiirlkvsrlfgwwsaj",
      "--site-url",
      "https://tryesi.com",
    ]);
    runNode("sync-supabase-auth-urls.mjs", ["--project-ref", "yxpoedffiylcjpbhzumt"]);
  }

  console.log("\nDone. Verify:");
  console.log("  node scripts/verify-tryesi-dns.mjs");
  console.log("  dig m7k9n2.tryesi.com CNAME +short");
  console.log("  dig p4x2q8.tryesi.com CNAME +short");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
