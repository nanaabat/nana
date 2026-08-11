#!/usr/bin/env node
/**
 * Flip ESI Vercel env Core URLs to AWS primary hosts (ooo-esi-*.tryesi.com).
 * Usage (from new/esi):
 *   node scripts/flip-ooo-core-to-aws.mjs
 *   node scripts/flip-ooo-core-to-aws.mjs --redeploy
 *
 * Needs VERCEL_TOKEN in env or .env.local. Project ids from vercel-esi-*.project.json.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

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

loadDotEnv(path.join(root, ".env.local"));

const TOKEN = process.env.VERCEL_TOKEN?.trim();
if (!TOKEN) {
  console.error("Missing VERCEL_TOKEN (set in env or .env.local)");
  process.exit(1);
}

const REDEPLOY = process.argv.includes("--redeploy");
const TEST_URL = "https://ooo-esi-test.tryesi.com";
const MAIN_URL = "https://ooo-esi-main.tryesi.com";

function readProject(file) {
  const j = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  return {
    projectId: j.projectId || j.project_id,
    orgId: j.orgId || j.org_id || j.teamId,
  };
}

async function listEnv(projectId, teamId) {
  const url = `https://api.vercel.com/v9/projects/${projectId}/env?teamId=${teamId}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) throw new Error(`list env ${projectId}: ${res.status} ${await res.text()}`);
  return (await res.json()).envs ?? [];
}

async function upsertEnv(projectId, teamId, key, value) {
  const existing = (await listEnv(projectId, teamId)).filter((e) => e.key === key);
  for (const row of existing) {
    const del = await fetch(
      `https://api.vercel.com/v9/projects/${projectId}/env/${row.id}?teamId=${teamId}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${TOKEN}` } },
    );
    if (!del.ok) throw new Error(`delete ${key}: ${await del.text()}`);
  }
  const res = await fetch(
    `https://api.vercel.com/v10/projects/${projectId}/env?teamId=${teamId}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        key,
        value,
        type: "plain",
        target: ["production", "preview", "development"],
      }),
    },
  );
  if (!res.ok) throw new Error(`create ${key}: ${await res.text()}`);
  console.log(`set ${key}=${value}`);
}

async function redeploy(projectId, teamId, name) {
  const res = await fetch(
    `https://api.vercel.com/v13/deployments?teamId=${teamId}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        project: projectId,
        target: "production",
        gitSource: undefined,
      }),
    },
  );
  // Prefer hook via existing deployment trigger: deploy from latest
  if (!res.ok) {
    const text = await res.text();
    console.warn(`redeploy warn for ${name}: ${res.status} ${text.slice(0, 200)}`);
    return;
  }
  const j = await res.json();
  console.log(`redeploy ${name}: ${j.url || j.id || "ok"}`);
}

async function flipProject(label, projectFile, coreUrl) {
  const { projectId, orgId } = readProject(projectFile);
  if (!projectId || !orgId) throw new Error(`bad project file ${projectFile}`);
  console.log(`\n== ${label} (${projectId}) -> ${coreUrl}`);
  await upsertEnv(projectId, orgId, "ESI_OOO_CORE_URL", coreUrl);
  await upsertEnv(projectId, orgId, "NEXT_PUBLIC_ESI_OOO_CORE_URL", coreUrl);
  if (REDEPLOY) {
    await redeploy(projectId, orgId, label);
  }
}

// Also patch local .env.local Core URLs (no other keys)
function patchLocalEnv() {
  const file = path.join(root, ".env.local");
  if (!fs.existsSync(file)) return;
  let text = fs.readFileSync(file, "utf8");
  text = text.replace(
    /^ESI_OOO_CORE_URL=.*$/m,
    `ESI_OOO_CORE_URL=${TEST_URL}`,
  );
  text = text.replace(
    /^NEXT_PUBLIC_ESI_OOO_CORE_URL=.*$/m,
    `NEXT_PUBLIC_ESI_OOO_CORE_URL=${TEST_URL}`,
  );
  fs.writeFileSync(file, text);
  console.log("patched new/esi/.env.local Core URLs -> test AWS host");
}

await flipProject("esi-test", "vercel-esi-test.project.json", TEST_URL);
await flipProject("esi-main", "vercel-esi-main.project.json", MAIN_URL);
patchLocalEnv();
console.log("\nDone. Redeploy web if --redeploy was not passed (Vercel dashboard or git push).");
console.log("Render stays up for rollback; do not dual-write.");
