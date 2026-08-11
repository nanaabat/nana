#!/usr/bin/env node
/**
 * One-shot: point ooo-esi-test / ooo-esi-main at AWS Core public IPs.
 * Loads GODADDY_* from new/esi/.env.local. Does not print secrets.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../../new/esi/.env.local");

for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^(GODADDY_API_KEY|GODADDY_API_SECRET)=(.*)$/);
  if (!m) continue;
  let v = m[2].trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1);
  }
  process.env[m[1]] = v;
}

const KEY = process.env.GODADDY_API_KEY?.trim();
const SECRET = process.env.GODADDY_API_SECRET?.trim();
if (!KEY || !SECRET) {
  console.error("missing-godaddy-creds");
  process.exit(1);
}

const DOMAIN = "tryesi.com";
const headers = {
  Authorization: `sso-key ${KEY}:${SECRET}`,
  "Content-Type": "application/json",
  Accept: "application/json",
};

const records = [
  { name: "ooo-esi-test", data: "3.139.94.116" },
  { name: "ooo-esi-main", data: "3.143.9.95" },
];

for (const r of records) {
  const url = `https://api.godaddy.com/v1/domains/${DOMAIN}/records/A/${r.name}`;
  const res = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify([{ data: r.data, ttl: 600 }]),
  });
  const text = await res.text();
  console.log(`${r.name} -> ${r.data}  status=${res.status} ${text || "ok"}`);
  if (!res.ok) process.exit(1);
}

console.log("dns-a-records-updated");
