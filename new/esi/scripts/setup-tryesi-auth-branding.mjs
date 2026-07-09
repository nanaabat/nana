#!/usr/bin/env node
/**
 * Brand Google sign-in for production: auth.tryesi.com + Site URL tryesi.com.
 *
 * Requires SUPABASE_ACCESS_TOKEN from https://supabase.com/dashboard/account/tokens
 * (scopes: auth_config_write, custom_domain_write).
 *
 * Steps:
 *   1. CNAME auth.tryesi.com → <project-ref>.supabase.co (GoDaddy)
 *   2. Initialize + verify + activate Supabase custom hostname
 *   3. Set Site URL + redirect wildcards on production Supabase
 *   4. Print Google Cloud OAuth checklist (custom credentials → "Esi" branding)
 *
 * Usage:
 *   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/setup-tryesi-auth-branding.mjs
 *   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/setup-tryesi-auth-branding.mjs --skip-dns
 *   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/setup-tryesi-auth-branding.mjs --activate-only
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { godaddyApi, godaddyRecordName, loadGodaddyEnv } from "./lib/godaddy-dns.mjs";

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
loadGodaddyEnv();

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN?.trim();
const DOMAIN_TOKEN = process.env.SUPABASE_CUSTOM_DOMAIN_TOKEN?.trim() || TOKEN;
const PROJECT_REF = process.env.ESI_MAIN_SUPABASE_REF || "etboiirlkvsrlfgwwsaj";
const DOMAIN = process.env.GODADDY_DOMAIN || "tryesi.com";
const AUTH_HOST = process.env.ESI_SUPABASE_AUTH_HOST || "auth.tryesi.com";
const SITE_URL = process.env.ESI_MAIN_WEB_URL || "https://tryesi.com";
const SUPABASE_TARGET = `${PROJECT_REF}.supabase.co`;

const SKIP_DNS = process.argv.includes("--skip-dns");
const ACTIVATE_ONLY = process.argv.includes("--activate-only");
const DRY = process.argv.includes("--dry-run");

const MGMT = "https://api.supabase.com/v1";

function mgmtHeaders(token = TOKEN) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

async function mgmt(method, path, body, token = TOKEN) {
  const res = await fetch(`${MGMT}${path}`, {
    method,
    headers: mgmtHeaders(token),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`${method} ${path} → ${res.status}: ${text}`);
  }
  return json;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ensureCname() {
  if (SKIP_DNS) {
    console.log("Skipping GoDaddy CNAME (--skip-dns)");
    return;
  }
  const script = path.join(__dirname, "configure-godaddy-dns-for-supabase-auth.mjs");
  const args = [script];
  if (DRY) args.push("--dry-run");
  const result = spawnSync(process.execPath, args, { stdio: "inherit", cwd: path.join(__dirname, "..") });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function extractTxtRecords(payload) {
  const records = [];
  const result = payload?.data?.result ?? payload?.result ?? payload;
  const sslRecords = result?.ssl?.validation_records ?? [];
  for (const row of sslRecords) {
    if (row?.txt_name && row?.txt_value) {
      records.push({ name: row.txt_name, value: row.txt_value });
    }
  }
  const ownership = result?.ownership_verification;
  if (ownership?.name && ownership?.value) {
    records.push({ name: ownership.name, value: ownership.value });
  }
  return records;
}

async function upsertTxtRecords(records) {
  if (!records.length) return;
  const api = godaddyApi(DOMAIN);
  for (const rec of records) {
    const label = godaddyRecordName(rec.name, DOMAIN);
    console.log(`Adding TXT ${label} …`);
    if (!DRY) {
      await api.replaceRecord("TXT", label, [{ data: rec.value, ttl: 600 }]);
    } else {
      console.log(`[dry-run] TXT ${label} = ${rec.value}`);
    }
  }
}

async function getCustomHostname() {
  try {
    return await mgmt("GET", `/projects/${PROJECT_REF}/custom-hostname`, undefined, DOMAIN_TOKEN);
  } catch (err) {
    if (
      String(err.message).includes("404") ||
      String(err.message).includes("Custom Domain add-on") ||
      String(err.message).includes("No custom hostname configuration found")
    ) {
      return null;
    }
    throw err;
  }
}

async function initializeCustomHostname() {
  const existing = await getCustomHostname();
  if (existing?.custom_hostname === AUTH_HOST && existing?.status !== "not_used") {
    console.log(`Custom hostname already registered: ${AUTH_HOST} (${existing.status})`);
    return existing;
  }

  console.log(`Initializing custom hostname ${AUTH_HOST} …`);
  let created;
  try {
    created = await mgmt(
      "POST",
      `/projects/${PROJECT_REF}/custom-hostname/initialize`,
      { custom_hostname: AUTH_HOST },
      DOMAIN_TOKEN,
    );
  } catch (err) {
    if (String(err.message).includes("Custom Domain add-on")) {
      console.error(`
BLOCKED: Custom Domain add-on is not enabled on production Supabase (${PROJECT_REF}).

Enable it in the dashboard (Pro plan + ~$10/mo add-on):
  https://supabase.com/dashboard/project/${PROJECT_REF}/settings/general

→ Custom Domains → Enable add-on → enter auth.tryesi.com
(DNS CNAME auth → ${PROJECT_REF}.supabase.co is already set in GoDaddy.)

Then re-run:
  node scripts/setup-tryesi-auth-branding.mjs --skip-dns
`);
      return null;
    }
    throw err;
  }
  console.log("Initialize status:", created.status ?? created);
  const txt = extractTxtRecords(created);
  if (txt.length) {
    console.log(`Supabase returned ${txt.length} TXT record(s) for verification.`);
    await upsertTxtRecords(txt);
  }
  return created;
}

async function reverifyCustomHostname(maxAttempts = 8) {
  for (let i = 1; i <= maxAttempts; i++) {
    console.log(`Reverify attempt ${i}/${maxAttempts} …`);
    try {
      const res = await mgmt("POST", `/projects/${PROJECT_REF}/custom-hostname/reverify`, undefined, DOMAIN_TOKEN);
      console.log("Reverify:", res.status ?? res);
      const status = res?.status ?? res?.data?.result?.status;
      if (status === "active" || status === "2_active") {
        return res;
      }
      const txt = extractTxtRecords(res);
      if (txt.length) await upsertTxtRecords(txt);
    } catch (err) {
      console.warn(String(err.message));
    }
    if (i < maxAttempts) await sleep(30_000);
  }
  return null;
}

async function activateCustomHostname() {
  console.log("Activating custom hostname …");
  const res = await mgmt("POST", `/projects/${PROJECT_REF}/custom-hostname/activate`, undefined, DOMAIN_TOKEN);
  console.log("Activate:", res.status ?? res);
  return res;
}

async function syncAuthUrls() {
  const script = path.join(__dirname, "sync-supabase-auth-urls.mjs");
  const args = [
    script,
    "--project-ref",
    PROJECT_REF,
    "--site-url",
    SITE_URL,
  ];
  const env = { ...process.env, SUPABASE_ACCESS_TOKEN: TOKEN };
  const result = spawnSync(process.execPath, args, {
    stdio: "inherit",
    cwd: path.join(__dirname, ".."),
    env,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function printGoogleChecklist() {
  const authUrl = `https://${AUTH_HOST}`;
  console.log(`
══════════════════════════════════════════════════════════════
 Google OAuth branding (do once in Google Cloud Console)
══════════════════════════════════════════════════════════════

1. https://console.cloud.google.com/apis/credentials
   → OAuth consent screen:
     - App name: Esi  (or "Try Esi")
     - User support email: your email
     - Authorized domains: tryesi.com

2. Create OAuth 2.0 Client ID → Web application
   Authorized redirect URIs (add BOTH until cutover is done):
     - https://${PROJECT_REF}.supabase.co/auth/v1/callback
     - ${authUrl}/auth/v1/callback

3. Supabase → production project → Authentication → Providers → Google
   - Enable "Use your own OAuth credentials"
   - Paste Client ID + Client Secret from step 2

4. After custom domain is active, update production env:
     NEXT_PUBLIC_SUPABASE_URL=${authUrl}
   Then run:
     node scripts/sync-esi-main-vercel-env.mjs
   And redeploy esi-main.

Google will then show "Continue to ${AUTH_HOST}" instead of *.supabase.co.
══════════════════════════════════════════════════════════════
`);
}

async function main() {
  if (!TOKEN) {
    console.error(
      "Missing SUPABASE_ACCESS_TOKEN.\n" +
        "Create one at https://supabase.com/dashboard/account/tokens\n" +
        "Required scopes: auth_config_write, custom_domain_write\n\n" +
        "Then run:\n" +
        "  SUPABASE_ACCESS_TOKEN=sbp_... node scripts/setup-tryesi-auth-branding.mjs",
    );
    process.exit(1);
  }

  console.log(`Production Supabase: ${PROJECT_REF}`);
  console.log(`Custom auth host:    ${AUTH_HOST}`);
  console.log(`Site URL:            ${SITE_URL}`);
  console.log(`CNAME target:        ${SUPABASE_TARGET}\n`);

  await ensureCname();

  if (!ACTIVATE_ONLY) {
    const initialized = await initializeCustomHostname();
    if (initialized) {
      await reverifyCustomHostname();
    } else if (initialized === null) {
      await syncAuthUrls();
      printGoogleChecklist();
      console.log("\nAuth URLs synced. Enable Custom Domain add-on, then re-run this script.");
      return;
    }
  }

  const current = await getCustomHostname();
  const status = current?.status ?? "unknown";
  console.log(`\nCustom hostname status: ${status}`);

  const alreadyLive = status === "active" || status === "2_active";
  if (!alreadyLive && !DRY) {
    console.log("\nAttempting activation (safe to retry after DNS/SSL propagate) …");
    try {
      await activateCustomHostname();
    } catch (err) {
      console.warn(String(err.message));
      console.log(
        "\nActivation not ready yet. Re-run in 10-30 minutes:\n" +
          "  SUPABASE_ACCESS_TOKEN=sbp_... node scripts/setup-tryesi-auth-branding.mjs --skip-dns --activate-only",
      );
    }
  } else if (alreadyLive) {
    console.log("Custom hostname already active.");
  }

  await syncAuthUrls();
  printGoogleChecklist();

  console.log("Verify auth host responds:");
  console.log(`  curl -s ${`https://${AUTH_HOST}/auth/v1/health`}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
