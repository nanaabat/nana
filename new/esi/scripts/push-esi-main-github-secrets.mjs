#!/usr/bin/env node
/**
 * Push esi-main values from .env.main.local → GitHub Actions secrets (ESI_MAIN_*).
 * Also refreshes VERCEL_TOKEN from the local Vercel CLI session when available.
 *
 * Usage (from new/esi):
 *   node scripts/push-esi-main-github-secrets.mjs
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const REPO = "nanaabat/nana";

const SECRET_MAP = [
  ["NEXT_PUBLIC_APP_URL", "ESI_MAIN_NEXT_PUBLIC_APP_URL"],
  ["NEXT_PUBLIC_SUPABASE_URL", "ESI_MAIN_NEXT_PUBLIC_SUPABASE_URL"],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "ESI_MAIN_NEXT_PUBLIC_SUPABASE_ANON_KEY"],
  ["SUPABASE_SERVICE_ROLE_KEY", "ESI_MAIN_SUPABASE_SERVICE_ROLE_KEY"],
  ["GOTRUE_JWT_SECRET", "ESI_MAIN_GOTRUE_JWT_SECRET"],
  ["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "ESI_MAIN_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"],
  ["STRIPE_SECRET_KEY", "ESI_MAIN_STRIPE_SECRET_KEY"],
  ["STRIPE_PRICE_BETA_MONTHLY", "ESI_MAIN_STRIPE_PRICE_BETA_MONTHLY"],
  ["STRIPE_PRICE_GOS_MONTHLY", "ESI_MAIN_STRIPE_PRICE_GOS_MONTHLY"],
  ["STRIPE_WEBHOOK_SECRET", "ESI_MAIN_STRIPE_WEBHOOK_SECRET"],
  ["ESI_BETA_REQUIRE_SUBSCRIPTION", "ESI_MAIN_ESI_BETA_REQUIRE_SUBSCRIPTION"],
  ["ESI_PRICE_BUFFER_PERCENT", "ESI_MAIN_ESI_PRICE_BUFFER_PERCENT"],
  ["ESI_ADMIN_EMAILS", "ESI_MAIN_ESI_ADMIN_EMAILS"],
  ["ESI_RESEND_API_KEY", "ESI_MAIN_ESI_RESEND_API_KEY"],
  ["ESI_EMAIL_FROM", "ESI_MAIN_ESI_EMAIL_FROM"],
  ["ESI_OOO_CORE_URL", "ESI_MAIN_OOO_CORE_URL"],
  ["OOO_CORE_AUTH_SECRET", "ESI_MAIN_OOO_CORE_AUTH_SECRET"],
  ["ESI_CRON_SECRET", "ESI_MAIN_ESI_CRON_SECRET"],
  ["CRON_SECRET", "ESI_MAIN_CRON_SECRET"],
  ["ESI_ISSUE_FORM_SECRET", "ESI_MAIN_ESI_ISSUE_FORM_SECRET"],
  ["ESI_ISSUE_PROMPTS_ENABLED", "ESI_MAIN_ESI_ISSUE_PROMPTS_ENABLED"],
];

const DEFAULTS = {
  NEXT_PUBLIC_APP_URL: "https://tryesi.com",
  ESI_BETA_REQUIRE_SUBSCRIPTION: "1",
  ESI_PRICE_BUFFER_PERCENT: "10.1",
};

function loadEnvFile(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[m[1]] = val;
  }
  return out;
}

function loadVercelCliToken() {
  const candidates = [
    path.join(os.homedir(), ".local", "share", "com.vercel.cli", "auth.json"),
    path.join(os.homedir(), "Library", "Application Support", "com.vercel.cli", "auth.json"),
    process.env.APPDATA
      ? path.join(process.env.APPDATA, "com.vercel.cli", "Data", "auth.json")
      : null,
  ].filter(Boolean);
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    try {
      const json = JSON.parse(fs.readFileSync(file, "utf8"));
      if (json.token?.trim()) return json.token.trim();
    } catch {
      // continue
    }
  }
  return "";
}

function ghSecretSet(name, value) {
  const r = spawnSync("gh", ["secret", "set", name, "--repo", REPO, "--body", value], {
    stdio: "pipe",
    encoding: "utf8",
  });
  if (r.status !== 0) {
    throw new Error(`gh secret set ${name} failed: ${(r.stderr || r.stdout || "").trim()}`);
  }
}

function main() {
  const env = loadEnvFile(path.join(ROOT, ".env.main.local"));
  let set = 0;

  for (const [envKey, secretName] of SECRET_MAP) {
    const value = (env[envKey] ?? DEFAULTS[envKey] ?? "").trim();
    if (!value) {
      console.log(`skip ${secretName} (${envKey} empty)`);
      continue;
    }
    ghSecretSet(secretName, value);
    console.log(`set ${secretName}`);
    set += 1;
  }

  const vercelToken = loadVercelCliToken();
  if (vercelToken) {
    ghSecretSet("VERCEL_TOKEN", vercelToken);
    console.log("set VERCEL_TOKEN (from local Vercel CLI)");
    set += 1;
  } else {
    console.warn("skip VERCEL_TOKEN run `npx vercel login` locally first");
  }

  if (set === 0) {
    console.error("Nothing set fill new/esi/.env.main.local");
    process.exit(1);
  }

  console.log(`Done updated ${set} GitHub secrets. Re-run "Esi web deploy (main → esi-main)" workflow.`);
}

main();
