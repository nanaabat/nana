#!/usr/bin/env node
/**
 * Enable custom Google OAuth credentials on Supabase (production + test).
 *
 * Requires in new/esi/.env.local:
 *   SUPABASE_ACCESS_TOKEN=sbp_...
 *   GOOGLE_OAUTH_CLIENT_ID=....apps.googleusercontent.com
 *   GOOGLE_OAUTH_CLIENT_SECRET=GOCSPX-...
 *
 * Usage:
 *   node scripts/sync-supabase-google-oauth.mjs
 *   node scripts/sync-supabase-google-oauth.mjs --project-ref etboiirlkvsrlfgwwsaj
 *   node scripts/sync-supabase-google-oauth.mjs --check
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadDotEnvLocal() {
  const file = path.join(__dirname, "..", ".env.local");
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

loadDotEnvLocal();

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN?.trim();
const CLIENT_ID = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
const CLIENT_SECRET = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();

const PROJECTS = {
  main: "etboiirlkvsrlfgwwsaj",
  test: "yxpoedffiylcjpbhzumt",
};

const CHECK = process.argv.includes("--check");
const ONLY_REF = process.argv.includes("--project-ref")
  ? process.argv[process.argv.indexOf("--project-ref") + 1]
  : null;

const TARGET_REFS = ONLY_REF ? [ONLY_REF] : Object.values(PROJECTS);

async function getAuthConfig(ref) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) throw new Error(`GET ${ref} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function patchGoogle(ref, body) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PATCH ${ref} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function verifyOAuthRedirect(ref, siteUrl) {
  const keysRes = await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  const keys = await keysRes.json();
  const anon = (Array.isArray(keys) ? keys.find((k) => k.name === "anon") : null)?.api_key;
  if (!anon) return false;

  const authHost = ref === PROJECTS.main ? "https://auth.tryesi.com" : `https://${ref}.supabase.co`;
  const redirectTo = `${siteUrl.replace(/\/$/, "")}/auth/callback`;
  const url = `${authHost}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
  const res = await fetch(url, { redirect: "manual", headers: { apikey: anon } });
  const loc = res.headers.get("location") ?? "";
  return res.status === 302 && loc.includes("accounts.google.com") && loc.includes(CLIENT_ID ?? "");
}

async function main() {
  if (!TOKEN) {
    console.error("Missing SUPABASE_ACCESS_TOKEN in .env.local");
    process.exit(1);
  }

  if (CHECK) {
    for (const ref of TARGET_REFS) {
      const cfg = await getAuthConfig(ref);
      console.log(`\n${ref}:`);
      console.log("  external_google_enabled:", cfg.external_google_enabled);
      console.log("  client_id:", cfg.external_google_client_id || "(empty)");
      console.log("  has_secret:", Boolean(cfg.external_google_secret));
      console.log("  site_url:", cfg.site_url);
      if (cfg.external_google_client_id && cfg.external_google_secret) {
        const ok = await verifyOAuthRedirect(ref, cfg.site_url);
        console.log("  oauth_redirect_ok:", ok);
      }
    }
    return;
  }

  if (!CLIENT_ID || !CLIENT_SECRET) {
    console.error(
      "Missing GOOGLE_OAUTH_CLIENT_ID or GOOGLE_OAUTH_CLIENT_SECRET in .env.local\n" +
        "Get them from https://console.cloud.google.com/apis/credentials → Esi Web",
    );
    process.exit(1);
  }

  for (const ref of TARGET_REFS) {
    const updated = await patchGoogle(ref, {
      external_google_enabled: true,
      external_google_client_id: CLIENT_ID,
      external_google_secret: CLIENT_SECRET,
    });
    console.log(`\n${ref}: synced Google OAuth`);
    console.log("  client_id:", updated.external_google_client_id);
    console.log("  has_secret:", Boolean(updated.external_google_secret));
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
