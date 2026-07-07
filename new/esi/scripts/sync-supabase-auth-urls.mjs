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
 *   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/sync-supabase-auth-urls.mjs --project-ref yxpoedffiylcjpbhzumt
 */

const PROJECT_REF =
  process.argv.includes("--project-ref")
    ? process.argv[process.argv.indexOf("--project-ref") + 1]
    : process.env.SUPABASE_PROJECT_REF || "etboiirlkvsrlfgwwsaj";

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN?.trim();
const API = `https://api.supabase.com/v1/projects/${PROJECT_REF}/config/auth`;

const REQUIRED = [
  "https://esi-test.vercel.app/**",
  "https://esi-main.vercel.app/**",
  "https://tryesi.com/**",
  "https://www.tryesi.com/**",
  "http://localhost:3000/**",
  "http://127.0.0.1:3000/**",
];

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

  const patchRes = await fetch(API, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ uri_allow_list }),
  });

  if (!patchRes.ok) {
    console.error("PATCH auth config failed:", patchRes.status, await patchRes.text());
    process.exit(1);
  }

  const updated = await patchRes.json();
  console.log("Updated uri_allow_list:");
  console.log(updated.uri_allow_list || uri_allow_list);
  console.log("\nSite URL (unchanged):", updated.site_url || current.site_url);
  console.log(
    "\nIf sign-in still jumps hosts, set Site URL to the host you use most, but both wildcard entries above must stay.",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
