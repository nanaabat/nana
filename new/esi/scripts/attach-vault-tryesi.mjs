#!/usr/bin/env node
/**
 * Attach vault.tryesi.com to esi-main (same production deploy as tryesi.com).
 * DNS only upserts the `vault` CNAME. Apex and www are not touched.
 *
 *   node scripts/attach-vault-tryesi.mjs
 *   node scripts/attach-vault-tryesi.mjs --dns-only
 *   node scripts/attach-vault-tryesi.mjs --vercel-only
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { godaddyApi, loadGodaddyEnv } from "./lib/godaddy-dns.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const DOMAIN = "tryesi.com";
const HOST = "vault.tryesi.com";
const VERCEL_CNAME = "cname.vercel-dns.com";
const ARGS = new Set(process.argv.slice(2));
const DNS_ONLY = ARGS.has("--dns-only");
const VERCEL_ONLY = ARGS.has("--vercel-only");

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

function loadVercelCliToken() {
  const candidates = [
    path.join(os.homedir(), ".local", "share", "com.vercel.cli", "auth.json"),
    path.join(os.homedir(), "Library", "Application Support", "com.vercel.cli", "auth.json"),
    process.env.APPDATA
      ? path.join(process.env.APPDATA, "com.vercel.cli", "Data", "auth.json")
      : null,
    process.env.APPDATA
      ? path.join(process.env.APPDATA, "com.vercel.cli", "auth.json")
      : null,
  ].filter(Boolean);

  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    try {
      const json = JSON.parse(fs.readFileSync(file, "utf8"));
      if (json.token?.trim()) return json.token.trim();
    } catch {
      /* try next */
    }
  }
  return "";
}

loadDotEnv(path.join(root, ".env.local"));
loadGodaddyEnv();

const projectMeta = JSON.parse(
  fs.readFileSync(path.join(root, "vercel-esi-main.project.json"), "utf8"),
);
const PROJECT_ID =
  process.env.VERCEL_PROJECT_ID_ESI_MAIN?.trim() ||
  process.env.VERCEL_PROJECT_ID?.trim() ||
  projectMeta.projectId;
const TEAM_ID =
  process.env.VERCEL_ORG_ID?.trim() || projectMeta.orgId;
const TOKEN =
  process.env.VERCEL_TOKEN?.trim() ||
  loadVercelCliToken() ||
  process.env.VERCEL_OIDC_TOKEN?.trim();

function teamQs() {
  return TEAM_ID ? `?teamId=${encodeURIComponent(TEAM_ID)}` : "";
}

async function vercel(method, urlPath, body) {
  const res = await fetch(`https://api.vercel.com${urlPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function attachDns() {
  console.log(`DNS: CNAME vault.${DOMAIN} → ${VERCEL_CNAME}`);
  const api = godaddyApi(DOMAIN);
  await api.replaceRecord("CNAME", "vault", [{ data: VERCEL_CNAME, ttl: 600 }]);
}

async function attachVercel() {
  if (!TOKEN) {
    throw new Error("Missing VERCEL_TOKEN (env, .env.local, or Vercel CLI login)");
  }
  if (!PROJECT_ID) {
    throw new Error("Missing esi-main project id");
  }

  console.log(`Vercel: add ${HOST} → esi-main (${PROJECT_ID})`);
  const added = await vercel(
    "POST",
    `/v10/projects/${PROJECT_ID}/domains${teamQs()}`,
    { name: HOST },
  );
  console.log(`  add HTTP ${added.status}`, added.json?.name || added.json?.error || "");
  if (added.status >= 400 && added.status !== 409) {
    const code = added.json?.error?.code || added.json?.error?.message || "";
    if (!String(code).toLowerCase().includes("already")) {
      throw new Error(`Add domain failed: ${JSON.stringify(added.json)}`);
    }
  }

  const verify = await vercel(
    "POST",
    `/v9/projects/${PROJECT_ID}/domains/${HOST}/verify${teamQs()}`,
  );
  console.log(`  verify HTTP ${verify.status} verified=${Boolean(verify.json?.verified)}`);

  const list = await vercel(
    "GET",
    `/v6/deployments?projectId=${PROJECT_ID}&target=production&limit=10${TEAM_ID ? `&teamId=${TEAM_ID}` : ""}`,
  );
  const ready = (list.json?.deployments || []).find((d) => d.readyState === "READY");
  if (!ready?.uid) {
    throw new Error("No READY esi-main production deployment to alias");
  }
  console.log(`Alias ${HOST} → ${ready.uid} (${ready.url})`);
  const aliased = await vercel(
    "POST",
    `/v2/deployments/${ready.uid}/aliases${teamQs()}`,
    { alias: HOST },
  );
  console.log(`  alias HTTP ${aliased.status}`);
  if (aliased.status !== 200 && aliased.status !== 201) {
    throw new Error(`Alias failed: ${JSON.stringify(aliased.json)}`);
  }
}

async function probe() {
  const urls = [`https://${HOST}/`, `https://${HOST}/projects?tab=verse`];
  for (const url of urls) {
    try {
      const res = await fetch(url, { redirect: "follow" });
      console.log(`Probe ${url} → ${res.status} vercel=${Boolean(res.headers.get("x-vercel-id"))}`);
    } catch (err) {
      console.log(`Probe ${url} → ${err.message} (DNS may still be propagating)`);
    }
  }
}

async function main() {
  if (!DNS_ONLY) {
    /* vercel may run first so cert request exists when DNS lands */
  }
  if (!VERCEL_ONLY) {
    await attachDns();
  }
  if (!DNS_ONLY) {
    await attachVercel();
  }
  await probe();
  console.log(`\nOpen https://${HOST}/ for vault phone home (Verse).`);
  console.log(`II.I stays on https://ii.tryesi.com/ (separate dock).`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
