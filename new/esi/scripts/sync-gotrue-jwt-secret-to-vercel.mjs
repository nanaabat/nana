#!/usr/bin/env node
/**
 * Copy GOTRUE_JWT_SECRET from esi-supabase-test EC2 into GitHub secrets
 * (and Vercel, when a token is available). Never prints the secret.
 *
 * Usage (from new/esi):
 *   node scripts/sync-gotrue-jwt-secret-to-vercel.mjs
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const REPO = "nanaabat/nana";

const INSTANCE_ID =
  process.env.ESI_SUPABASE_AWS_INSTANCE_ID || "i-09370716d37d97e1f";
const REGION = process.env.AWS_REGION || "us-east-2";

function loadJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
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
      /* next */
    }
  }
  return "";
}

const mainMeta = loadJson(path.join(ROOT, "vercel-esi-main.project.json"));
const testMeta = loadJson(path.join(ROOT, "vercel-esi-test.project.json"));
const TOKEN = process.env.VERCEL_TOKEN?.trim() || loadVercelCliToken();
const TEAM_ID =
  process.env.VERCEL_ORG_ID?.trim() || mainMeta.orgId?.trim() || "";

const remoteCommands = [
  "set -eu",
  "ENV=/opt/esi-supabase/.env",
  "pick() { sudo grep -E \"^$1=\" \"$ENV\" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '\\r' || true; }",
  "MAIN=$(pick GOTRUE_JWT_SECRET_MAIN)",
  "TEST=$(pick GOTRUE_JWT_SECRET)",
  "SHARED=$(pick JWT_SECRET)",
  'if [ -z "$MAIN" ]; then MAIN=$(sudo docker exec esi-supabase-auth-main-1 printenv GOTRUE_JWT_SECRET 2>/dev/null || true); fi',
  'if [ -z "$TEST" ]; then TEST=$(sudo docker exec esi-supabase-auth-1 printenv GOTRUE_JWT_SECRET 2>/dev/null || true); fi',
  'if [ -z "$MAIN" ]; then MAIN="$TEST"; fi',
  'if [ -z "$MAIN" ]; then MAIN="$SHARED"; fi',
  'if [ -z "$TEST" ]; then TEST="$SHARED"; fi',
  'if [ -z "$TEST" ]; then TEST="$MAIN"; fi',
  "printf 'CONTAINERS=%s\\n' \"$(sudo docker ps --format '{{.Names}}' | tr '\\n' ',')\"",
  'printf "MAIN_LEN=%s\\n" "${#MAIN}"',
  'printf "TEST_LEN=%s\\n" "${#TEST}"',
  'printf "SAME=%s\\n" "$([ "$MAIN" = "$TEST" ] && echo yes || echo no)"',
  "printf '%s\\n' '---MAIN---'",
  'printf %s "$MAIN"; printf "\\n"',
  "printf '%s\\n' '---TEST---'",
  'printf %s "$TEST"; printf "\\n"',
];

function ssmRun() {
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-gotrue-jwt.json");
  fs.writeFileSync(
    paramsPath,
    JSON.stringify({
      DocumentName: "AWS-RunShellScript",
      InstanceIds: [INSTANCE_ID],
      Parameters: { commands: remoteCommands },
    }),
  );
  const send = spawnSync(
    "aws",
    [
      "ssm",
      "send-command",
      "--region",
      REGION,
      "--cli-input-json",
      `file://${paramsPath.replace(/\\/g, "/")}`,
      "--output",
      "text",
      "--query",
      "Command.CommandId",
    ],
    { encoding: "utf8" },
  );
  try {
    fs.unlinkSync(paramsPath);
  } catch {
    /* ignore */
  }
  if (send.status !== 0) {
    throw new Error(send.stderr || send.stdout || "ssm send-command failed");
  }
  const commandId = send.stdout.trim();
  for (let i = 0; i < 30; i++) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000);
    const get = spawnSync(
      "aws",
      [
        "ssm",
        "get-command-invocation",
        "--region",
        REGION,
        "--command-id",
        commandId,
        "--instance-id",
        INSTANCE_ID,
        "--output",
        "json",
      ],
      { encoding: "utf8" },
    );
    if (get.status !== 0) continue;
    const body = JSON.parse(get.stdout);
    if (body.Status === "Pending" || body.Status === "InProgress") continue;
    if (body.Status !== "Success") {
      throw new Error(
        (body.StandardErrorContent || body.StatusDetails || `SSM ${body.Status}`).slice(0, 500),
      );
    }
    return String(body.StandardOutputContent || "");
  }
  throw new Error("Timed out waiting for SSM");
}

function parseSecrets(raw) {
  const mainPart = raw.split("---MAIN---")[1]?.split("---TEST---")[0] ?? "";
  const testPart = raw.split("---TEST---")[1] ?? "";
  const unwrap = (s) => {
    let v = s.trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    return v.trim();
  };
  const main = unwrap(mainPart);
  const test = unwrap(testPart);
  const meta = Object.fromEntries(
    raw
      .split("\n")
      .filter((l) => /^(MAIN_LEN|TEST_LEN|SAME|CONTAINERS)=/.test(l))
      .map((l) => l.trim().split("=")),
  );
  return { main, test, meta };
}

function ghSecretSet(name, value) {
  const r = spawnSync("gh", ["secret", "set", name, "--repo", REPO], {
    input: value,
    stdio: ["pipe", "pipe", "pipe"],
    encoding: "utf8",
  });
  if (r.status !== 0) {
    throw new Error(`gh secret set ${name} failed: ${(r.stderr || r.stdout || "").trim()}`);
  }
}

async function listEnv(projectId) {
  const url = `https://api.vercel.com/v9/projects/${projectId}/env?teamId=${TEAM_ID}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) throw new Error(`list env failed: ${res.status} ${await res.text()}`);
  const json = await res.json();
  return json.envs ?? [];
}

async function upsertEnv(projectId, key, value) {
  const existing = (await listEnv(projectId)).filter((e) => e.key === key);
  for (const row of existing) {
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
        value,
        type: "encrypted",
        target: ["production", "preview"],
      }),
    },
  );
  if (!res.ok) throw new Error(`upsert ${key} failed: ${res.status} ${await res.text()}`);
}

async function main() {
  const { main, test, meta } = parseSecrets(ssmRun());
  if (!main) throw new Error("EC2 /opt/esi-supabase/.env has no GOTRUE JWT secret");

  console.log(
    `EC2 secret lengths: bash_main=${meta.MAIN_LEN || "?"} js_main=${main.length} bash_test=${meta.TEST_LEN || "?"} js_test=${test.length} same=${meta.SAME || "?"} containers=${meta.CONTAINERS || "?"}`,
  );

  ghSecretSet("ESI_MAIN_GOTRUE_JWT_SECRET", main);
  console.log("set GitHub secret ESI_MAIN_GOTRUE_JWT_SECRET");
  if (test) {
    ghSecretSet("ESI_TEST_GOTRUE_JWT_SECRET", test);
    console.log("set GitHub secret ESI_TEST_GOTRUE_JWT_SECRET");
  }

  if (!TOKEN || !TEAM_ID) {
    console.log("Vercel CLI is not logged in. GitHub secrets are set; Vercel upsert skipped.");
    process.exit(0);
  }

  const mainProject = mainMeta.projectId?.trim();
  const testProject = testMeta.projectId?.trim();
  if (!mainProject) throw new Error("Missing vercel-esi-main.project.json projectId");

  await upsertEnv(mainProject, "GOTRUE_JWT_SECRET", main);
  console.log(`synced GOTRUE_JWT_SECRET to esi-main (production + preview), ${main.length} chars`);

  if (testProject && test) {
    await upsertEnv(testProject, "GOTRUE_JWT_SECRET", test);
    console.log(`synced GOTRUE_JWT_SECRET to esi-test (production + preview), ${test.length} chars`);
  }

  console.log("Redeploy esi-main (and esi-test) so functions pick up the secret.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
