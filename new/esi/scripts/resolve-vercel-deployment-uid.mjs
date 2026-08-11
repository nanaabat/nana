#!/usr/bin/env node
/**
 * Resolve a Vercel deployment UID + host for ESI promote.
 *
 * Prefers the same source as esi-attach-stage-domains.yml:
 *   GET /v6/deployments?projectId=&target=production → first READY (or match input).
 *
 * Usage:
 *   node resolve-vercel-deployment-uid.mjs [--input URL|dpl_*]
 *
 * Env: VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID_ESI_MAIN
 * Prints: "<uid> <host>" on success.
 */
const token = process.env.VERCEL_TOKEN || "";
const teamId = process.env.VERCEL_ORG_ID || "";
const projectId = process.env.VERCEL_PROJECT_ID_ESI_MAIN || "";

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  return "";
}

const input = String(argValue("--input") || process.env.INPUT_URL || "").trim();

if (!token || !teamId || !projectId) {
  console.error("Missing VERCEL_TOKEN, VERCEL_ORG_ID, or VERCEL_PROJECT_ID_ESI_MAIN");
  process.exit(1);
}

function hostOf(s) {
  const raw = String(s || "").trim();
  if (!raw) return "";
  try {
    return new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
  } catch {
    return raw.replace(/^https?:\/\//, "").split("/")[0];
  }
}

async function fetchDeploys(qs) {
  const url = `https://api.vercel.com/v6/deployments?projectId=${encodeURIComponent(projectId)}&teamId=${encodeURIComponent(teamId)}&${qs}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`deployments list HTTP ${res.status}: ${body.slice(0, 400)}`);
  }
  const j = await res.json();
  return j.deployments || [];
}

async function fetchByUid(uid) {
  const url = `https://api.vercel.com/v13/deployments/${encodeURIComponent(uid)}?teamId=${encodeURIComponent(teamId)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`deployment ${uid} HTTP ${res.status}: ${body.slice(0, 400)}`);
  }
  return res.json();
}

const ROLLING = new Set([
  "esi-main.vercel.app",
  "tryesi.com",
  "www.tryesi.com",
  "p4x2q8.tryesi.com",
]);

function print(d) {
  if (!d?.uid || !d?.url) {
    console.error("Resolved deployment missing uid/url");
    process.exit(2);
  }
  process.stdout.write(`${d.uid} ${hostOf(d.url)}`);
}

async function main() {
  const production = await fetchDeploys("target=production&limit=20");
  const latestReady = () => production.find((x) => x.readyState === "READY");

  if (!input) {
    const d = latestReady();
    if (!d) {
      console.error("No READY production deployment for esi-main");
      process.exit(2);
    }
    print(d);
    return;
  }

  if (/^dpl_/.test(input)) {
    const fromList = production.find((x) => x.uid === input);
    if (fromList) {
      print(fromList);
      return;
    }
    const d = await fetchByUid(input);
    print({ uid: d.uid || input, url: d.url });
    return;
  }

  const want = hostOf(input);
  let d = production.find((x) => hostOf(x.url) === want);
  if (!d && ROLLING.has(want)) d = latestReady();
  if (!d) {
    const any = await fetchDeploys("limit=40");
    d =
      any.find((x) => hostOf(x.url) === want && x.readyState === "READY") ||
      any.find((x) => hostOf(x.url) === want);
  }
  if (!d) {
    // Soft fallback only after list search: v13 by hostname (may fail for aliases).
    try {
      const byHost = await fetchByUid(want);
      if (byHost?.uid && byHost?.url) {
        print(byHost);
        return;
      }
    } catch (err) {
      console.error(String(err?.message || err));
    }
    console.error(`Could not resolve deployment for host ${want}`);
    process.exit(2);
  }
  print(d);
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exit(1);
});
