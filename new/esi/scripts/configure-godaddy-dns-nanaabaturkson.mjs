#!/usr/bin/env node
/**
 * Point nanaabaturkson.com at the Vercel project that serves esixvv.com.
 *
 * Only the apex A record and the www CNAME. Does not touch MX, TXT,
 * auth.tryesi.com, or legacy.tryesi.com.
 *
 * Usage (from new/esi):
 *   node scripts/configure-godaddy-dns-nanaabaturkson.mjs
 *   node scripts/configure-godaddy-dns-nanaabaturkson.mjs --dry-run
 *
 * Credentials: GODADDY_API_KEY and GODADDY_API_SECRET in the environment
 * or in new/esi/.env.local (not committed).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DOMAIN = "nanaabaturkson.com";

/** Vercel production edge IP for apex A records. Same target as tryesi.com. */
const VERCEL_APEX_IP = "76.76.21.21";
/** Vercel CNAME target for www. */
const VERCEL_WWW_CNAME = "cname.vercel-dns.com";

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
const API = `https://api.godaddy.com/v1/domains/${DOMAIN}`;

function headers() {
  return {
    Authorization: `sso-key ${KEY}:${SECRET}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

async function api(method, recordPath, body) {
  const res = await fetch(`${API}${recordPath}`, {
    method,
    headers: headers(),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${method} ${recordPath} failed (${res.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

async function replaceRecord(type, name, records) {
  if (name !== "@" && name !== "www") {
    throw new Error(`Refusing to change ${type} ${name} on ${DOMAIN}`);
  }
  const encoded = encodeURIComponent(name);
  if (DRY) {
    console.log(`[dry-run] PUT /records/${type}/${encoded}`, records);
    return;
  }
  await api("PUT", `/records/${type}/${encoded}`, records);
  console.log(`updated ${type} ${name} →`, records.map((r) => r.data).join(", "));
}

async function deleteRecord(type, name) {
  if (name !== "www" || type !== "A") {
    throw new Error(`Refusing to delete ${type} ${name} on ${DOMAIN}`);
  }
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
  if (DOMAIN !== "nanaabaturkson.com") {
    throw new Error("This script only configures nanaabaturkson.com");
  }
  if (!KEY || !SECRET) {
    console.error(
      "Missing GODADDY_API_KEY or GODADDY_API_SECRET.\n" +
        "Create at https://developer.godaddy.com/keys then run:\n" +
        "  node scripts/configure-godaddy-dns-nanaabaturkson.mjs",
    );
    process.exit(1);
  }

  console.log(`Configuring ${DOMAIN} for Vercel (apex A + www CNAME only)${DRY ? " [dry-run]" : ""}...`);
  const before = await api("GET", "/records");
  console.log(`Current records: ${before.length}`);
  for (const record of before) {
    if ((record.type === "A" || record.type === "CNAME") && (record.name === "@" || record.name === "www")) {
      console.log(`  ${record.type} ${record.name} → ${record.data}`);
    }
  }

  await replaceRecord("A", "@", [{ data: VERCEL_APEX_IP, ttl: 600 }]);
  await deleteRecord("A", "www");
  await replaceRecord("CNAME", "www", [{ data: VERCEL_WWW_CNAME, ttl: 600 }]);

  console.log("\nDone. Left every other record on this domain alone.");
  console.log("DNS may take a few minutes to propagate.");
  console.log("Expected:");
  console.log(`  A     @   ${VERCEL_APEX_IP}`);
  console.log(`  CNAME www ${VERCEL_WWW_CNAME}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
