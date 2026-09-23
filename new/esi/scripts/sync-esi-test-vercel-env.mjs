#!/usr/bin/env node
/**
 * Push esi-test production env vars to Vercel (from GitHub Actions secrets or local export).
 * Required for real auth + Rhino OOO sync without these, esi-test shows "Continue as demo".
 *
 * Primary OOO Core default: https://ooo-esi-test.tryesi.com
 * (see new/esi/lib/config/ooo-hosts.ts — do not default to Render/Fly).
 */

const PROJECT_ID = process.env.VERCEL_PROJECT_ID;
const TEAM_ID = process.env.VERCEL_ORG_ID;
const TOKEN = process.env.VERCEL_TOKEN;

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
  "ESI_II1_MEDIA_S3_BUCKET",
  "ESI_II1_MEDIA_S3_REGION",
  "ESI_II1_MEDIA_AWS_ACCESS_KEY_ID",
  "ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY",
  "ESI_OBJECT_STORE_LEGACY_S3_BUCKET",
  "ESI_DESKTOP_RELEASE_BASE_URL",
  "ESI_DESKTOP_RELEASE_AUTH_TOKEN",
];

const DEFAULTS = {
  NEXT_PUBLIC_APP_URL: "https://esi-test.vercel.app",
  ESI_OOO_CORE_URL:
    process.env.ESI_TEST_OOO_CORE_URL?.trim() ||
    process.env.ESI_OOO_CORE_URL?.trim() ||
    "https://ooo-esi-test.tryesi.com",
  NEXT_PUBLIC_ESI_OOO_CORE_URL:
    process.env.ESI_TEST_OOO_CORE_URL?.trim() ||
    process.env.NEXT_PUBLIC_ESI_OOO_CORE_URL?.trim() ||
    process.env.ESI_OOO_CORE_URL?.trim() ||
    "https://ooo-esi-test.tryesi.com",
  ESI_RHINO_PLUGIN_RELEASE_BASE_URL:
    "https://github.com/nanaabat/nana/releases/download/rhino-beta/",
  ESI_BETA_REQUIRE_SUBSCRIPTION: "1",
  ESI_DESKTOP_RELEASE_BASE_URL:
    "https://github.com/nanaabat/nana/releases/download/desktop-test/",
  /** Flat pre 2026-08-20 mirror, {bucket}/{name} (docs/OBJECT_STORE_S3.md). */
  ESI_OBJECT_STORE_LEGACY_S3_BUCKET: "esi-object-store-test",
};

/** Retired keys: removed from the project so a stale value cannot shadow the code default. */
const REMOVE_KEYS = [
  // The legacy mirror has no tenant folder; a leftover "stub" prefix breaks legacy reads.
  "ESI_OBJECT_STORE_LEGACY_S3_PREFIX",
];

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

async function upsertEnv(key, value) {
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
        target: ["production", "preview"],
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

let synced = 0;
for (const key of REMOVE_KEYS) {
  const n = await removeEnv(key);
  if (n) console.log(`removed ${key} (${n})`);
}
for (const key of KEYS) {
  const value = process.env[key] ?? DEFAULTS[key];
  if (!value?.trim()) {
    console.log(`skip ${key} (empty)`);
    continue;
  }
  await upsertEnv(key, value.trim());
  console.log(`synced ${key}`);
  synced += 1;
}

if (synced === 0) {
  console.error("No env vars synced set GitHub secrets or export from .env.test.local");
  process.exit(1);
}

if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()) {
  console.error("NEXT_PUBLIC_SUPABASE_URL is required for real auth");
  process.exit(1);
}

console.log(`Done synced ${synced} vars to esi-test (production + preview).`);
