#!/usr/bin/env node
/**
 * Ensure Supabase Auth allows callbacks for esi-test, esi-main, tryesi.com, and localhost.
 *
 * Requires a personal access token from https://supabase.com/dashboard/account/tokens
 * with auth_config_write on the project.
 *
 * Usage:
 *   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs
 *   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs --project-ref etboiirlkvsrlfgwwsaj
 *   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs --project-ref etboiirlkvsrlfgwwsaj --site-url https://tryesi.com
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
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnvLocal();

const PROJECT_REF =
  process.argv.includes("--project-ref")
    ? process.argv[process.argv.indexOf("--project-ref") + 1]
    : process.env.SUPABASE_PROJECT_REF || "etboiirlkvsrlfgwwsaj";

const SITE_URL_ARG = process.argv.includes("--site-url")
  ? process.argv[process.argv.indexOf("--site-url") + 1]
  : null;

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN?.trim();
const API = `https://api.supabase.com/v1/projects/${PROJECT_REF}/config/auth`;

const REQUIRED = [
  "https://esi-test.vercel.app/**",
  "https://esi-main.vercel.app/**",
  "https://esixvv.com/**",
  "https://www.esixvv.com/**",
  "https://wedoudin.com/**",
  "https://www.wedoudin.com/**",
  "https://tryesi.com/**",
  "https://ii.tryesi.com/**",
  "https://vault.tryesi.com/**",
  "https://m7k9n2.tryesi.com/**",
  "https://p4x2q8.tryesi.com/**",
  "https://www.tryesi.com/**",
  "http://localhost:3000/**",
  "http://127.0.0.1:3000/**",
];

/** Production project Site URL is esixvv.com. tryesi.com stays in the allow list. */
const DEFAULT_SITE_URL_BY_REF = {
  etboiirlkvsrlfgwwsaj: "https://esixvv.com",
  yxpoedffiylcjpbhzumt: "https://esi-test.vercel.app",
};

async function main() {
  if (!TOKEN) {
    console.error(
      "Missing SUPABASE_ACCESS_TOKEN. Create one at https://supabase.com/dashboard/account/tokens",
    );
    process.exit(1);
  }

  const headers = {
    Authorization: `Bearer ${TOKEN}`,
    "Content-Type": "application/json",
  };

  const getRes = await fetch(API, { headers });
  if (!getRes.ok) {
    console.error("GET auth config failed:", getRes.status, await getRes.text());
    process.exit(1);
  }

  const current = await getRes.json();
  const existing = String(current.uri_allow_list || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const merged = [...new Set([...existing, ...REQUIRED])];
  const uri_allow_list = merged.join(",");

  const site_url =
    SITE_URL_ARG?.trim() ||
    DEFAULT_SITE_URL_BY_REF[PROJECT_REF] ||
    current.site_url;

  const patchBody = { uri_allow_list };
  if (site_url && site_url !== current.site_url) {
    patchBody.site_url = site_url;
  }

  const patchRes = await fetch(API, {
    method: "PATCH",
    headers,
    body: JSON.stringify(patchBody),
  });

  if (!patchRes.ok) {
    console.error("PATCH auth config failed:", patchRes.status, await patchRes.text());
    process.exit(1);
  }

  const updated = await patchRes.json();
  console.log(`Project: ${PROJECT_REF}`);
  console.log("Updated uri_allow_list:");
  console.log(updated.uri_allow_list || uri_allow_list);
  console.log("Site URL:", updated.site_url || site_url);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
