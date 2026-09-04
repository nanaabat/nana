#!/usr/bin/env node
/**
 * Push esi-main env vars via Vercel CLI (uses local `vercel login` session).
 * Loads from `.env.main.local` same keys as sync-esi-main-vercel-env.mjs.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

function loadDotEnvMainLocal() {
  const file = path.join(ROOT, ".env.main.local");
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

loadDotEnvMainLocal();

const KEYS = [
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "GOTRUE_JWT_SECRET",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_PRICE_BETA_MONTHLY",
  "STRIPE_PRICE_GOS_MONTHLY",
  "STRIPE_WEBHOOK_SECRET",
  "ESI_BETA_REQUIRE_SUBSCRIPTION",
  "ESI_PRICE_BUFFER_PERCENT",
  "ESI_ADMIN_EMAILS",
  "ESI_RESEND_API_KEY",
  "ESI_EMAIL_FROM",
  "ESI_OOO_CORE_URL",
  "NEXT_PUBLIC_ESI_OOO_CORE_URL",
  "ESI_RHINO_PLUGIN_RELEASE_BASE_URL",
  "OOO_CORE_AUTH_SECRET",
  "ESI_CRON_SECRET",
  "CRON_SECRET",
  "ESI_ISSUE_FORM_SECRET",
  "ESI_ISSUE_PROMPTS_ENABLED",
  "ESI_II1_MEDIA_S3_BUCKET",
  "ESI_II1_MEDIA_S3_REGION",
  "ESI_II1_MEDIA_AWS_ACCESS_KEY_ID",
  "ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY",
];

const DEFAULTS = {
  NEXT_PUBLIC_APP_URL: "https://tryesi.com",
  NEXT_PUBLIC_ESI_SITE_TIER: "main",
  ESI_BETA_REQUIRE_SUBSCRIPTION: "1",
  ESI_PRICE_BUFFER_PERCENT: "10.1",
};

function resolveValue(key) {
  const mainKey = `ESI_MAIN_${key}`;
  return process.env[key] ?? process.env[mainKey] ?? DEFAULTS[key];
}

function upsertViaCli(key, value) {
  const args = [
    "vercel",
    "env",
    "add",
    key,
    "production",
    "preview",
    "--force",
    "--yes",
    "--sensitive",
    "--value",
    value,
  ];
  const r = spawnSync("npx", args, {
    cwd: ROOT,
    shell: true,
    stdio: "pipe",
    encoding: "utf8",
  });
  if (r.status !== 0) {
    const err = (r.stderr || r.stdout || "").trim();
    throw new Error(`vercel env add ${key} failed: ${err}`);
  }
}

function main() {
  let synced = 0;
  for (const key of KEYS) {
    const value = resolveValue(key)?.trim();
    if (!value) {
      console.log(`skip ${key} (empty)`);
      continue;
    }
    upsertViaCli(key, value);
    console.log(`synced ${key}`);
    synced += 1;
  }

  const tier = resolveValue("NEXT_PUBLIC_ESI_SITE_TIER")?.trim();
  if (tier) {
    upsertViaCli("NEXT_PUBLIC_ESI_SITE_TIER", tier);
    console.log("synced NEXT_PUBLIC_ESI_SITE_TIER");
    synced += 1;
  }

  if (synced === 0) {
    console.error("No env vars synced fill new/esi/.env.main.local first");
    process.exit(1);
  }

  if (!resolveValue("NEXT_PUBLIC_SUPABASE_URL")?.trim()) {
    console.error("NEXT_PUBLIC_SUPABASE_URL is required");
    process.exit(1);
  }

  console.log(`Done synced ${synced} vars to esi-main (production + preview).`);
  console.log("Redeploy esi-main so serverless functions pick up new env.");
}

main();
