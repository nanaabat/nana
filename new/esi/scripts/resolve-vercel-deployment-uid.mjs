#!/usr/bin/env node
/**
 * Resolve a Vercel deployment UID + host for ESI promote.
 *
 * Prefers the same source as esi-attach-stage-domains.yml:
 *   GET /v6/deployments?projectId=&target=production → READY for this commit.
 *
 * Without --sha, the first READY production deployment is used.
 * With --sha, wait until that commit's production deploy is READY.
 * Alias the previous READY build only when no commit is requested.
 *
 * Usage:
 *   node resolve-vercel-deployment-uid.mjs [--input URL|dpl_*] [--sha GITHUB_SHA]
 *
 * Env: VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID_ESI_MAIN
 * Prints: "<uid> <host>" on success.
 */
import { pathToFileURL } from "node:url";

const WAIT_MS = 8 * 60 * 1000;
const POLL_MS = 15 * 1000;

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  return "";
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

export function deploymentCommitSha(deployment) {
  const meta = deployment?.meta || {};
  return String(meta.githubCommitSha || meta.gitCommitSha || "")
    .trim()
    .toLowerCase();
}

/** READY row for sha, or the newest READY row when sha is empty. */
export function pickReadyDeployment(deployments, sha) {
  const ready = (deployments || []).filter((row) => row?.readyState === "READY" && row.uid && row.url);
  const want = String(sha || "").trim().toLowerCase();
  if (!want) return ready[0] || null;
  return ready.find((row) => deploymentCommitSha(row) === want) || null;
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const token = process.env.VERCEL_TOKEN || "";
  const teamId = process.env.VERCEL_ORG_ID || "";
  const projectId = process.env.VERCEL_PROJECT_ID_ESI_MAIN || "";
  const input = String(argValue("--input") || process.env.INPUT_URL || "").trim();
  const expectSha = String(argValue("--sha") || process.env.EXPECT_SHA || "").trim();

  if (!token || !teamId || !projectId) {
    console.error("Missing VERCEL_TOKEN, VERCEL_ORG_ID, or VERCEL_PROJECT_ID_ESI_MAIN");
    process.exit(1);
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

  async function waitForCommit(sha) {
    const deadline = Date.now() + WAIT_MS;
    let last = [];
    while (Date.now() <= deadline) {
      last = await fetchDeploys("target=production&limit=20");
      const match = pickReadyDeployment(last, sha);
      if (match) {
        console.error(`Matched READY production deployment ${match.uid} for ${sha}`);
        return match;
      }
      const building = last.find((row) => deploymentCommitSha(row) === sha.toLowerCase());
      console.error(
        building
          ? `Deployment ${building.uid} for ${sha} is ${building.readyState}. Waiting for READY.`
          : `No production deployment yet for ${sha}. Waiting for esi-main deploy.`,
      );
      if (Date.now() + POLL_MS > deadline) break;
      await sleep(POLL_MS);
    }
    console.error(`No READY production deployment for commit ${sha}.`);
    console.error("Wait for Esi web deploy (main to esi-main) to finish, then Promote again.");
    if (last.length && !last.some((row) => deploymentCommitSha(row))) {
      console.error("Listed deployments have no githubCommitSha, so the commit could not be matched.");
    }
    process.exit(2);
  }

  if (!input && expectSha) {
    print(await waitForCommit(expectSha));
    return;
  }

  const production = await fetchDeploys("target=production&limit=20");
  const latestReady = () => pickReadyDeployment(production, "");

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

function invokedDirectly() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

if (invokedDirectly()) {
  main().catch((err) => {
    console.error(err?.stack || err);
    process.exit(1);
  });
}
