#!/usr/bin/env node
/**
 * Push esi-main production env vars to Vercel (from GitHub Actions secrets or local export).
 * Load from .env.main.local or ESI_MAIN_* prefixed env vars before running locally.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadVercelProjectMeta() {
  const file = path.join(__dirname, "..", "vercel-esi-main.project.json");
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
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
      // try next path
    }
  }
  return "";
}

function loadDotEnvMainLocal() {
  const file = path.join(__dirname, "..", ".env.main.local");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadDotEnvMainLocal();

const projectMeta = loadVercelProjectMeta();
const PROJECT_ID =
  process.env.VERCEL_PROJECT_ID?.trim() || projectMeta.projectId?.trim() || "";
const TEAM_ID =
  process.env.VERCEL_ORG_ID?.trim() || projectMeta.orgId?.trim() || "";
const TOKEN = process.env.VERCEL_TOKEN?.trim() || loadVercelCliToken();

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
  "ESI_FEATURE_RELEASE_OWNERS",
  "ESI_LAST_TRYESI_PROMOTE_AT",
  "ESI_RESEND_API_KEY",
  "ESI_EMAIL_FROM",
  "ESI_BETA_INVITE_COHORT",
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
  "ESI_OBJECT_STORE_LEGACY_S3_BUCKET",
  "ESI_DESKTOP_RELEASE_BASE_URL",
  "ESI_DESKTOP_RELEASE_AUTH_TOKEN",
];

const DEFAULTS = {
  NEXT_PUBLIC_APP_URL: "https://tryesi.com",
  NEXT_PUBLIC_ESI_SITE_TIER: "main",
  ESI_BETA_REQUIRE_SUBSCRIPTION: "1",
  /** Match esi-test when unset keeps checkout totals aligned across stages. */
  ESI_PRICE_BUFFER_PERCENT: "10.1",
  ESI_EMAIL_FROM: "Esi <admin@tryesi.com>",
  /** 1000 generated single-use codes imported to Supabase. */
  ESI_BETA_INVITE_COHORT: "beta-2026-06-27",
  /** AWS primary (ooo-hosts.ts). GitHub secret name is ESI_MAIN_OOO_CORE_URL. */
  ESI_OOO_CORE_URL: "https://ooo-esi-main.tryesi.com",
  NEXT_PUBLIC_ESI_OOO_CORE_URL: "https://ooo-esi-main.tryesi.com",
  ESI_DESKTOP_RELEASE_BASE_URL:
    "https://github.com/nanaabat/nana/releases/download/desktop-main/",
  /** Flat pre 2026-08-20 mirror, {bucket}/{name} (docs/OBJECT_STORE_S3.md). */
  ESI_OBJECT_STORE_LEGACY_S3_BUCKET: "esi-object-store-test",
};

/** Retired keys: removed from the project so a stale value cannot shadow the code default. */
const REMOVE_KEYS = [
  // The legacy mirror has no tenant folder; a leftover "stub-main" prefix breaks legacy reads.
  "ESI_OBJECT_STORE_LEGACY_S3_PREFIX",
];

function resolveValue(key) {
  const mainKey = `ESI_MAIN_${key}`;
  let val = process.env[key] ?? process.env[mainKey] ?? DEFAULTS[key];
  // Secrets use ESI_MAIN_OOO_CORE_URL (not ESI_MAIN_ESI_OOO_CORE_URL from ESI_MAIN_${key}).
  if (!val?.trim() && (key === "ESI_OOO_CORE_URL" || key === "NEXT_PUBLIC_ESI_OOO_CORE_URL")) {
    val =
      process.env.ESI_OOO_CORE_URL ||
      process.env.ESI_MAIN_OOO_CORE_URL ||
      process.env.NEXT_PUBLIC_ESI_OOO_CORE_URL ||
      DEFAULTS.ESI_OOO_CORE_URL;
  }
  if (!val?.trim() && key === "OOO_CORE_AUTH_SECRET") {
    val =
      process.env.OOO_CORE_AUTH_SECRET ||
      process.env.ESI_MAIN_OOO_CORE_AUTH_SECRET;
  }
  if (!val?.trim() && key === "NEXT_PUBLIC_ESI_OOO_CORE_URL") {
    val = process.env.ESI_OOO_CORE_URL ?? process.env.ESI_MAIN_OOO_CORE_URL;
  }
  // Vercel Cron Authorization uses CRON_SECRET; keep it aligned with ESI_CRON_SECRET.
  if (!val?.trim() && key === "CRON_SECRET") {
    val =
      process.env.ESI_CRON_SECRET ??
      process.env.ESI_MAIN_ESI_CRON_SECRET ??
      process.env.ESI_MAIN_CRON_SECRET;
  }
  if (!val?.trim() && key === "ESI_CRON_SECRET") {
    val =
      process.env.CRON_SECRET ??
      process.env.ESI_MAIN_CRON_SECRET ??
      process.env.ESI_MAIN_ESI_CRON_SECRET;
  }
  if (!val?.trim() && key === "ESI_DESKTOP_RELEASE_AUTH_TOKEN") {
    val =
      process.env.ESI_DESKTOP_RELEASE_AUTH_TOKEN ||
      process.env.ESI_MAIN_ESI_DESKTOP_RELEASE_AUTH_TOKEN;
  }
  if (!val?.trim() && key === "ESI_DESKTOP_RELEASE_BASE_URL") {
    val =
      process.env.ESI_DESKTOP_RELEASE_BASE_URL ||
      process.env.ESI_MAIN_ESI_DESKTOP_RELEASE_BASE_URL ||
      DEFAULTS.ESI_DESKTOP_RELEASE_BASE_URL;
  }
  // Feature-promote public: default owners to OG admin list when unset (can narrow later).
  if (!val?.trim() && key === "ESI_FEATURE_RELEASE_OWNERS") {
    val = process.env.ESI_ADMIN_EMAILS ?? process.env.ESI_MAIN_ESI_ADMIN_EMAILS;
  }
  return val;
}

if (!PROJECT_ID || !TEAM_ID || !TOKEN) {
  console.error("Missing VERCEL_PROJECT_ID, VERCEL_ORG_ID, or VERCEL_TOKEN");
  process.exit(1);
}

async function listEnv() {
  const url = `https://api.vercel.com/v9/projects/${PROJECT_ID}/env?teamId=${TEAM_ID}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) throw new Error(`list env failed: ${res.status} ${await res.text()}`);
  const json = await res.json();
  return json.envs ?? [];
}

async function upsertEnv(key, value, targets = ["production", "preview"]) {
  const existing = (await listEnv()).filter((e) => e.key === key);
  for (const row of existing) {
    const del = await fetch(
      `https://api.vercel.com/v9/projects/${PROJECT_ID}/env/${row.id}?teamId=${TEAM_ID}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${TOKEN}` } },
    );
    if (!del.ok) throw new Error(`delete ${key} failed: ${await del.text()}`);
  }

  const res = await fetch(
    `https://api.vercel.com/v10/projects/${PROJECT_ID}/env?teamId=${TEAM_ID}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        key,
        value,
        type: "encrypted",
        target: targets,
      }),
    },
  );
  if (!res.ok) throw new Error(`upsert ${key} failed: ${res.status} ${await res.text()}`);
}

async function removeEnv(key) {
  const existing = (await listEnv()).filter((e) => e.key === key);
  for (const row of existing) {
    const del = await fetch(
      `https://api.vercel.com/v9/projects/${PROJECT_ID}/env/${row.id}?teamId=${TEAM_ID}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${TOKEN}` } },
    );
    if (!del.ok) throw new Error(`remove ${key} failed: ${await del.text()}`);
  }
  return existing.length;
}

async function main() {
  let synced = 0;
  for (const key of REMOVE_KEYS) {
    const n = await removeEnv(key);
    if (n) console.log(`removed ${key} (${n})`);
  }
  for (const key of KEYS) {
    const value = resolveValue(key);
    if (!value?.trim()) {
      console.log(`skip ${key} (empty)`);
      continue;
    }
    // Preview shares prod Supabase — never enable prompt emails on preview targets.
    // tryesi Promote stamp is production-only evidence for Feature-promote → public.
    const productionOnly =
      key === "ESI_ISSUE_PROMPTS_ENABLED" || key === "ESI_LAST_TRYESI_PROMOTE_AT";
    const targets = productionOnly ? ["production"] : ["production", "preview"];
    await upsertEnv(key, value.trim(), targets);
    console.log(`synced ${key}${productionOnly ? " (production only)" : ""}`);
    synced += 1;
  }

  const tier = resolveValue("NEXT_PUBLIC_ESI_SITE_TIER");
  if (tier?.trim()) {
    await upsertEnv("NEXT_PUBLIC_ESI_SITE_TIER", tier.trim());
    console.log("synced NEXT_PUBLIC_ESI_SITE_TIER");
    synced += 1;
  }

  if (synced === 0) {
    console.error("No env vars synced set GitHub secrets or export from .env.main.local");
    process.exit(1);
  }

  if (!resolveValue("NEXT_PUBLIC_SUPABASE_URL")?.trim()) {
    console.error("NEXT_PUBLIC_SUPABASE_URL is required for real auth");
    process.exit(1);
  }

  const sk = resolveValue("STRIPE_SECRET_KEY")?.trim() || "";
  const pk = resolveValue("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY")?.trim() || "";
  if (sk && pk) {
    const skLive = sk.startsWith("sk_live_");
    const pkLive = pk.startsWith("pk_live_");
    if (skLive !== pkLive) {
      console.error(
        "REFUSING SYNC: STRIPE_SECRET_KEY and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY must both be live or both test.",
      );
      process.exit(1);
    }
    if (!skLive || !pkLive) {
      console.error(
        "REFUSING SYNC: esi-main / tryesi.com requires sk_live_ + pk_live_ Stripe keys (got test keys).",
      );
      process.exit(1);
    }
  }

  console.log(`Done synced ${synced} vars to esi-main (production + preview).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
