#!/usr/bin/env node
/**
 * Point tryesi.com DNS at Vercel (esi-main production).
 *
 * Prerequisites:
 *   1. Domain registered at GoDaddy (tryesi.com).
 *   2. API key from https://developer.godaddy.com/keys (Production).
 *   3. Turn OFF GoDaddy "Coming Soon" / Website Builder on the domain (see docs).
 *
 * Usage:
 *   Add to new/esi/.env.local:
 *     GODADDY_API_KEY=...
 *     GODADDY_API_SECRET=...
 *   node scripts/configure-godaddy-dns-for-vercel.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DOMAIN = process.env.GODADDY_DOMAIN || "tryesi.com";

/** Load GODADDY_* from .env.local in new/esi (not committed). */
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
    if (!process.env[key] && key.startsWith("GODADDY_")) {
      process.env[key] = val;
    }
  }
}

loadDotEnvLocal();

const KEY = process.env.GODADDY_API_KEY?.trim();
const SECRET = process.env.GODADDY_API_SECRET?.trim();
const DRY = process.argv.includes("--dry-run");

/** Vercel production edge IP for apex A records. */
const VERCEL_APEX_IP = "76.76.21.21";
/** Vercel CNAME target for www. */
const VERCEL_WWW_CNAME = "cname.vercel-dns.com";

const API = `https://api.godaddy.com/v1/domains/${DOMAIN}`;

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
  if (!res.ok) {
    throw new Error(`${method} ${path} failed (${res.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

async function listRecords() {
  return api("GET", "/records");
}

async function replaceRecord(type, name, records) {
  const encoded = encodeURIComponent(name);
  if (DRY) {
    console.log(`[dry-run] PUT /records/${type}/${encoded}`, records);
    return;
  }
  await api("PUT", `/records/${type}/${encoded}`, records);
  console.log(`updated ${type} ${name} →`, records.map((r) => r.data).join(", "));
}

async function deleteRecord(type, name) {
  const encoded = encodeURIComponent(name);
  if (DRY) {
    console.log(`[dry-run] DELETE /records/${type}/${encoded}`);
    return;
  }
  try {
    await api("DELETE", `/records/${type}/${encoded}`);
    console.log(`deleted ${type} ${name}`);
  } catch (err) {
    if (String(err.message).includes("404")) {
      console.log(`skip delete ${type} ${name} (not found)`);
      return;
    }
    throw err;
  }
}

async function main() {
  if (!KEY || !SECRET) {
    console.error(
      "Missing GODADDY_API_KEY or GODADDY_API_SECRET.\n" +
        "Create at https://developer.godaddy.com/keys then run:\n" +
        "  GODADDY_API_KEY=... GODADDY_API_SECRET=... node scripts/configure-godaddy-dns-for-vercel.mjs",
    );
    process.exit(1);
  }

  console.log(`Configuring ${DOMAIN} for Vercel (esi-main)${DRY ? " [dry-run]" : ""}...`);

  const before = await listRecords();
  console.log(`Current records: ${before.length}`);
  for (const r of before.filter((rec) => rec.type === "A" || rec.type === "CNAME")) {
    if (r.name === "@" || r.name === "www") {
      console.log(`  ${r.type} ${r.name} → ${r.data}`);
    }
  }

  // Apex → Vercel
  await replaceRecord("A", "@", [{ data: VERCEL_APEX_IP, ttl: 600 }]);

  // www → Vercel (not CNAME to apex direct to Vercel edge)
  await deleteRecord("CNAME", "www");
  await replaceRecord("CNAME", "www", [{ data: VERCEL_WWW_CNAME, ttl: 600 }]);

  // II.I product host (typeable stand-in for ii.i)
  await replaceRecord("CNAME", "ii", [{ data: VERCEL_WWW_CNAME, ttl: 600 }]);

  // Remove common GoDaddy parking A records on www if present
  try {
    await deleteRecord("A", "www");
  } catch {
    /* optional */
  }

  console.log("\nDone. DNS may take 5-30 minutes to propagate.");
  console.log("Also disable GoDaddy 'Coming Soon' / Website Builder if the domain still shows a parking page.");
  console.log("Verify: node scripts/verify-tryesi-dns.mjs");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
