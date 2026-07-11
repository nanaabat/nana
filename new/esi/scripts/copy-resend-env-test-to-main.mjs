#!/usr/bin/env node
/**
 * Copy ESI_RESEND_API_KEY + ESI_EMAIL_FROM from esi-test → esi-main on Vercel.
 * Uses VERCEL_TOKEN + project ids from env / vercel-*.project.json.
 * Never prints secret values.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadMeta(name) {
  const file = path.join(__dirname, "..", name);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

const TOKEN = process.env.VERCEL_TOKEN?.trim();
if (!TOKEN) {
  console.error("Missing VERCEL_TOKEN");
  process.exit(1);
}

const mainMeta = loadMeta("vercel-esi-main.project.json");
const testMeta = loadMeta("vercel-esi-test.project.json");

const MAIN_ID = process.env.VERCEL_PROJECT_ID_ESI_MAIN?.trim() || mainMeta.projectId;
const TEST_ID = process.env.VERCEL_PROJECT_ID_ESI_TEST?.trim() || testMeta.projectId;
const TEAM_ID =
  process.env.VERCEL_ORG_ID?.trim() || mainMeta.orgId || testMeta.orgId;

const KEYS = ["ESI_RESEND_API_KEY", "ESI_EMAIL_FROM"];
const DEFAULTS = {
  ESI_EMAIL_FROM: "Esi <admin@tryesi.com>",
};

async function listEnv(projectId) {
  const url = `https://api.vercel.com/v9/projects/${projectId}/env?teamId=${TEAM_ID}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) throw new Error(`list ${projectId} failed: ${res.status}`);
  return (await res.json()).envs ?? [];
}

async function readEnvValue(projectId, envId) {
  const headers = { Authorization: `Bearer ${TOKEN}` };
  // Project env decrypt: GET /v1/projects/{id}/env/{envId}
  const urls = [
    `https://api.vercel.com/v1/projects/${projectId}/env/${envId}?teamId=${TEAM_ID}`,
    `https://api.vercel.com/v9/projects/${projectId}/env/${envId}?teamId=${TEAM_ID}&decrypt=true`,
    `https://api.vercel.com/v10/projects/${projectId}/env/${envId}?teamId=${TEAM_ID}&decrypt=true`,
  ];
  let lastStatus = 0;
  for (const url of urls) {
    const res = await fetch(url, { headers });
    lastStatus = res.status;
    if (!res.ok) continue;
    const j = await res.json();
    const value = j.value ?? j.decryptedValue ?? "";
    if (typeof value === "string" && value.trim()) return value;
    // Log metadata only — never the secret
    console.log(
      `decrypt empty via ${url.split("/v")[1]?.slice(0, 12) ?? "?"} type=${j.type ?? "?"} decrypted=${j.decrypted ?? "?"}`,
    );
  }
  // Last resort: list with decrypt=true and find by id
  const listUrl = `https://api.vercel.com/v10/projects/${projectId}/env?teamId=${TEAM_ID}&decrypt=true`;
  const listRes = await fetch(listUrl, { headers });
  if (listRes.ok) {
    const list = (await listRes.json()).envs ?? [];
    const row = list.find((e) => e.id === envId);
    const value = row?.value ?? "";
    if (typeof value === "string" && value.trim()) return value;
    console.log(
      `list-decrypt empty id=${envId} type=${row?.type ?? "?"} hasValue=${Boolean(row?.value)}`,
    );
  }
  if (lastStatus && lastStatus !== 200) {
    throw new Error(`read env failed: lastStatus=${lastStatus}`);
  }
  return "";
}

async function upsertEnv(projectId, key, value) {
  const existing = (await listEnv(projectId)).filter((e) => e.key === key);
  for (const row of existing) {
    const del = await fetch(
      `https://api.vercel.com/v9/projects/${projectId}/env/${row.id}?teamId=${TEAM_ID}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${TOKEN}` } },
    );
    if (!del.ok) throw new Error(`delete ${key} failed: ${del.status}`);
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
        value,
        type: "encrypted",
        target: ["production", "preview"],
      }),
    },
  );
  if (!res.ok) throw new Error(`upsert ${key} failed: ${res.status} ${await res.text()}`);
}

async function main() {
  const testEnvs = await listEnv(TEST_ID);
  const mainEnvs = await listEnv(MAIN_ID);

  console.log("esi-test has RESEND", testEnvs.some((e) => e.key === "ESI_RESEND_API_KEY"));
  console.log("esi-test has FROM", testEnvs.some((e) => e.key === "ESI_EMAIL_FROM"));
  console.log("esi-main has RESEND", mainEnvs.some((e) => e.key === "ESI_RESEND_API_KEY"));
  console.log("esi-main has FROM", mainEnvs.some((e) => e.key === "ESI_EMAIL_FROM"));

  // Sensitive Vercel envs cannot be decrypted via API after create.
  // Prefer explicit GitHub/CI secrets, then esi-test decrypt, then defaults.
  const fromSecret = {
    ESI_RESEND_API_KEY:
      process.env.ESI_MAIN_ESI_RESEND_API_KEY?.trim() ||
      process.env.ESI_RESEND_API_KEY?.trim() ||
      "",
    ESI_EMAIL_FROM:
      process.env.ESI_MAIN_ESI_EMAIL_FROM?.trim() ||
      process.env.ESI_EMAIL_FROM?.trim() ||
      "",
  };

  let copied = 0;
  let syncedResendKey = false;
  for (const key of KEYS) {
    let value = fromSecret[key] || "";
    let source = value ? "github_secret" : "";
    if (!value) {
      const testRow = testEnvs.find((e) => e.key === key);
      if (testRow) {
        value = (await readEnvValue(TEST_ID, testRow.id)).trim();
        if (value) source = "esi-test";
      }
    }
    if (!value && DEFAULTS[key]) {
      value = DEFAULTS[key];
      source = "default";
    }
    if (!value) {
      console.log(
        `skip ${key} (sensitive/empty on esi-test; set GitHub secret ESI_MAIN_${key})`,
      );
      continue;
    }
    await upsertEnv(MAIN_ID, key, value);
    console.log(`synced ${key} → esi-main (from ${source})`);
    copied += 1;
    if (key === "ESI_RESEND_API_KEY") syncedResendKey = true;
  }

  if (!syncedResendKey) {
    console.error(
      "ESI_RESEND_API_KEY was not synced (Vercel sensitive vars cannot be read via API). Set GitHub secret ESI_MAIN_ESI_RESEND_API_KEY to a Resend key (re_...), then re-run this workflow.",
    );
    process.exit(1);
  }
  console.log(`Done. Copied/set ${copied} env var(s) on esi-main.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
