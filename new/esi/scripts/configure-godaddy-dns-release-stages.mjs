#!/usr/bin/env node
/**
 * One-time DNS for release stages on tryesi.com:
 *   m7k9n2.tryesi.com → esi-test (developer stage opaque subdomain)
 *   p4x2q8.tryesi.com → esi-main (admin beta opaque subdomain)
 *
 * Apex + www unchanged (production).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOMAIN = process.env.GODADDY_DOMAIN || "tryesi.com";
const VERCEL_CNAME = "cname.vercel-dns.com";
const DRY = process.argv.includes("--dry-run");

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
    if (!process.env[m[1]] && m[1].startsWith("GODADDY_")) process.env[m[1]] = val;
  }
}

loadDotEnvLocal();

const KEY = process.env.GODADDY_API_KEY?.trim();
const SECRET = process.env.GODADDY_API_SECRET?.trim();
const API = `https://api.godaddy.com/v1/domains/${DOMAIN}`;

const STAGE_CNAMES = [
  { name: "m7k9n2", label: "developer (esi-test)" },
  { name: "p4x2q8", label: "admin beta (esi-main preview)" },
  { name: "ii", label: "II.I phone home" },
  { name: "vault", label: "Vault phone home (Verse / Vaurs / Vous)" },
];

function headers() {
  return {
    Authorization: `sso-key ${KEY}:${SECRET}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: headers(),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} (${res.status}): ${text}`);
  return text ? JSON.parse(text) : null;
}

async function upsertCname(name) {
  const encoded = encodeURIComponent(name);
  const records = [{ data: VERCEL_CNAME, ttl: 600 }];
  if (DRY) {
    console.log(`[dry-run] CNAME ${name} → ${VERCEL_CNAME}`);
    return;
  }
  await api("PUT", `/records/CNAME/${encoded}`, records);
  console.log(`CNAME ${name}.${DOMAIN} → ${VERCEL_CNAME}`);
}

async function main() {
  if (!KEY || !SECRET) {
    console.error("Missing GODADDY_API_KEY / GODADDY_API_SECRET in .env.local");
    process.exit(1);
  }
  console.log(`Release stage DNS on ${DOMAIN}${DRY ? " [dry-run]" : ""}\n`);
  for (const { name, label } of STAGE_CNAMES) {
    console.log(`→ ${name} (${label})`);
    await upsertCname(name);
  }
  console.log("\nNext: node scripts/setup-release-stages.mjs --vercel --supabase");
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
