#!/usr/bin/env node
/**
 * Upsert ESI_LAST_TRYESI_PROMOTE_AT on esi-main production (Feature-promote evidence).
 * Used after GitHub Promote aliases tryesi.com, or via seed-feature-promote-env workflow.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadProjectIdFromMeta() {
  const file = path.join(__dirname, "..", "vercel-esi-main.project.json");
  if (!fs.existsSync(file)) return "";
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")).projectId?.trim() || "";
  } catch {
    return "";
  }
}

const TEAM_ID = process.env.VERCEL_ORG_ID?.trim() || "";
const TOKEN = process.env.VERCEL_TOKEN?.trim() || "";
const STAMP =
  process.env.ESI_LAST_TRYESI_PROMOTE_AT?.trim() ||
  process.env.ESI_MAIN_ESI_LAST_TRYESI_PROMOTE_AT?.trim() ||
  new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

let PROJECT_ID =
  process.env.VERCEL_PROJECT_ID?.trim() ||
  process.env.VERCEL_PROJECT_ID_ESI_MAIN?.trim() ||
  loadProjectIdFromMeta();

if (!TEAM_ID || !TOKEN) {
  console.error("Missing VERCEL_ORG_ID or VERCEL_TOKEN");
  process.exit(1);
}

async function resolveProjectId() {
  if (PROJECT_ID) return PROJECT_ID;
  const res = await fetch(
    `https://api.vercel.com/v9/projects/esi-main?teamId=${TEAM_ID}`,
    { headers: { Authorization: `Bearer ${TOKEN}` } },
  );
  if (!res.ok) throw new Error(`resolve esi-main failed: ${res.status}`);
  const id = (await res.json()).id?.trim() || "";
  if (!id) throw new Error("esi-main project id empty");
  return id;
}

async function listEnv(projectId) {
  const res = await fetch(
    `https://api.vercel.com/v9/projects/${projectId}/env?teamId=${TEAM_ID}`,
    { headers: { Authorization: `Bearer ${TOKEN}` } },
  );
  if (!res.ok) throw new Error(`list env failed: ${res.status} ${await res.text()}`);
  return (await res.json()).envs ?? [];
}

async function main() {
  const projectId = await resolveProjectId();
  const key = "ESI_LAST_TRYESI_PROMOTE_AT";

  for (const row of (await listEnv(projectId)).filter((e) => e.key === key)) {
    const del = await fetch(
      `https://api.vercel.com/v9/projects/${projectId}/env/${row.id}?teamId=${TEAM_ID}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${TOKEN}` } },
    );
    if (!del.ok) throw new Error(`delete ${key} failed: ${await del.text()}`);
  }

  const res = await fetch(
    `https://api.vercel.com/v10/projects/${projectId}/env?teamId=${TEAM_ID}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        key,
        value: STAMP,
        type: "encrypted",
        target: ["production"],
      }),
    },
  );
  if (!res.ok) throw new Error(`upsert ${key} failed: ${res.status} ${await res.text()}`);
  console.log(`Stamped ${key}=${STAMP} on esi-main production`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
