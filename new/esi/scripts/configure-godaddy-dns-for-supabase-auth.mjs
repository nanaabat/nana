#!/usr/bin/env node
/**
 * Point auth.tryesi.com at Supabase production (custom auth domain).
 *
 * Prerequisites:
 *   - GoDaddy API keys in new/esi/.env.local (GODADDY_API_KEY, GODADDY_API_SECRET)
 *   - Production Supabase project ref (default: etboiirlkvsrlfgwwsaj)
 *
 * Usage:
 *   node scripts/configure-godaddy-dns-for-supabase-auth.mjs
 *   node scripts/configure-godaddy-dns-for-supabase-auth.mjs --dry-run
 *   node scripts/configure-godaddy-dns-for-supabase-auth.mjs --txt "_acme-challenge.auth" "ca3-..."
 */

import { godaddyApi, godaddyRecordName, loadGodaddyEnv } from "./lib/godaddy-dns.mjs";

loadGodaddyEnv();

const DOMAIN = process.env.GODADDY_DOMAIN || "tryesi.com";
const AUTH_HOST = process.env.ESI_SUPABASE_AUTH_HOST || "auth.tryesi.com";
const PROJECT_REF = process.env.ESI_MAIN_SUPABASE_REF || "etboiirlkvsrlfgwwsaj";
const SUPABASE_TARGET = `${PROJECT_REF}.supabase.co`;
const DRY = process.argv.includes("--dry-run");

function parseTxtArgs() {
  const idx = process.argv.indexOf("--txt");
  if (idx === -1) return null;
  const name = process.argv[idx + 1];
  const value = process.argv[idx + 2];
  if (!name || !value) {
    console.error("Usage: --txt <record-name> <txt-value>");
    process.exit(1);
  }
  return { name, value };
}

async function main() {
  const api = godaddyApi(DOMAIN);
  const txtOverride = parseTxtArgs();

  console.log(
    `Configuring ${AUTH_HOST} → ${SUPABASE_TARGET} on ${DOMAIN}${DRY ? " [dry-run]" : ""}...`,
  );

  const before = await api.listRecords();
  for (const r of before.filter((rec) => rec.type === "CNAME" || rec.type === "TXT")) {
    if (r.name === "auth" || r.name.startsWith("_acme-challenge")) {
      console.log(`  existing ${r.type} ${r.name} → ${r.data}`);
    }
  }

  const authLabel = godaddyRecordName(AUTH_HOST, DOMAIN);
  await api.replaceRecord(
    "CNAME",
    authLabel,
    [{ data: SUPABASE_TARGET, ttl: 600 }],
    DRY,
  );

  if (txtOverride) {
    const txtLabel = godaddyRecordName(txtOverride.name, DOMAIN);
    await api.replaceRecord("TXT", txtLabel, [{ data: txtOverride.value, ttl: 600 }], DRY);
    console.log(`\nAdded TXT ${txtLabel} for Supabase domain verification.`);
  }

  console.log("\nDone. DNS may take 5-30 minutes to propagate.");
  console.log("Next: node scripts/setup-tryesi-auth-branding.mjs");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
