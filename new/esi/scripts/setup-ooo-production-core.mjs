#!/usr/bin/env node
/**
 * Production OOO Core (ooo-esi-main) separate from esi-test.
 * Primary URL: https://ooo-esi-main.onrender.com (lib/config/ooo-hosts.ts).
 *
 * 1. Ensures GitHub secrets ESI_MAIN_OOO_CORE_* (not shared with test)
 * 2. Optionally creates Render service via API (RENDER_API_KEY in .env.local)
 * 3. Syncs Vercel esi-main env + redeploys tryesi.com
 *
 * Usage:
 *   node scripts/setup-ooo-production-core.mjs
 *   node scripts/setup-ooo-production-core.mjs --print-secret
 *   node scripts/setup-ooo-production-core.mjs --sync-vercel
 *   node scripts/setup-ooo-production-core.mjs --sync-vercel --redeploy
 */

import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MAIN_OOO_URL = "https://ooo-esi-main.onrender.com";
const REPO = "https://github.com/nanaabat/nana";
const SERVICE_NAME = "ooo-esi-main";

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.join(__dirname, "..", ".env.local"));
loadEnvFile(path.join(__dirname, "..", ".env.main.local"));

const PRINT_SECRET = process.argv.includes("--print-secret");
const SYNC_VERCEL = process.argv.includes("--sync-vercel");
const REDEPLOY = process.argv.includes("--redeploy");
const CREATE_RENDER = !process.argv.includes("--skip-render");

function resolveMainSecret() {
  return (
    process.env.ESI_MAIN_OOO_CORE_AUTH_SECRET?.trim() ||
    process.env.OOO_CORE_AUTH_SECRET?.trim() ||
    ""
  );
}

function ensureMainSecretInEnvMainLocal(secret) {
  const file = path.join(__dirname, "..", ".env.main.local");
  if (!fs.existsSync(file)) {
    console.error("Missing .env.main.local copy from .env.main.local.example");
    process.exit(1);
  }
  let text = fs.readFileSync(file, "utf8");
  const lines = [
    `ESI_OOO_CORE_URL=${MAIN_OOO_URL}`,
    `NEXT_PUBLIC_ESI_OOO_CORE_URL=${MAIN_OOO_URL}`,
    `OOO_CORE_AUTH_SECRET=${secret}`,
  ];
  for (const line of lines) {
    const key = line.split("=")[0];
    const re = new RegExp(`^${key}=.*$`, "m");
    if (re.test(text)) text = text.replace(re, line);
    else text = `${text.trimEnd()}\n${line}\n`;
  }
  fs.writeFileSync(file, text);
  console.log("Updated .env.main.local with production OOO URLs + secret");
}

async function renderApi(method, apiPath, body) {
  const token = process.env.RENDER_API_KEY?.trim();
  if (!token) return null;
  const res = await fetch(`https://api.render.com${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, json, text };
}

async function findOrCreateRenderService(secret) {
  const list = await renderApi("GET", "/v1/services?limit=100");
  if (!list) {
    console.log("No RENDER_API_KEY skip Render API (use dashboard blueprint sync)");
    return false;
  }
  if (!list.ok) {
    console.warn("Render list failed:", list.status, list.text);
    return false;
  }
  const services = Array.isArray(list.json) ? list.json.map((row) => row.service ?? row) : [];
  const existing = services.find((s) => s.name === SERVICE_NAME || s.slug === SERVICE_NAME);
  if (existing) {
    console.log(`Render service exists: ${existing.name} (${existing.id})`);
    return true;
  }

  const owners = await renderApi("GET", "/v1/owners?limit=20");
  const ownerId = owners?.json?.[0]?.owner?.id ?? owners?.json?.[0]?.id;
  if (!ownerId) {
    console.warn("Could not resolve Render owner id");
    return false;
  }

  // Phase B: durable single-instance (Starter + disk). Do not set numInstances > 1
  // while Core state is local filesystem under /data.
  const create = await renderApi("POST", "/v1/services", {
    type: "web_service",
    name: SERVICE_NAME,
    ownerId,
    repo: REPO,
    branch: "main",
    rootDir: "ooo",
    serviceDetails: {
      runtime: "docker",
      plan: "starter",
      region: "virginia",
      numInstances: 1,
      healthCheckPath: "/health",
      envSpecificDetails: {
        dockerfilePath: "./Dockerfile",
        dockerCommand: "",
      },
      envVars: [
        { key: "OOO_DATA_DIR", value: "/data" },
        { key: "OOO_HA_PROFILE", value: "durable_single" },
        { key: "OOO_REQUIRE_DISK_WRITABLE", value: "1" },
        { key: "OOO_CORE_AUTH_SECRET", value: secret },
      ],
    },
  });

  if (!create?.ok) {
    console.warn("Render create failed:", create?.status, create?.text);
    console.log("\nCreate manually: dashboard.render.com → Blueprint → Sync render.yaml");
    return false;
  }
  const createdId = create.json?.service?.id || create.json?.id;
  if (createdId) {
    const disk = await renderApi("POST", "/v1/disks", {
      name: "ooo-esi-main-data",
      sizeGB: 1,
      mountPath: "/data",
      serviceId: createdId,
    });
    if (disk?.ok) console.log("Attached 1 GB disk at /data");
    else console.warn("Disk attach failed (add via Dashboard Disks):", disk?.status, disk?.text);
  }
  console.log("Created Render service ooo-esi-main (Phase B durable). First build may take 10-15 min");
  return true;
}

function ghSecretSet(name, value) {
  const r = spawnSync("gh", ["secret", "set", name, "--body", value], {
    stdio: "inherit",
    shell: true,
  });
  return r.status === 0;
}

function syncVercel() {
  const script = path.join(__dirname, "sync-esi-main-vercel-env.mjs");
  if (!process.env.VERCEL_TOKEN) {
    console.log("Syncing Vercel via CLI env add…");
    for (const [key, val] of [
      ["ESI_OOO_CORE_URL", MAIN_OOO_URL],
      ["NEXT_PUBLIC_ESI_OOO_CORE_URL", MAIN_OOO_URL],
      ["OOO_CORE_AUTH_SECRET", resolveMainSecret()],
    ]) {
      spawnSync("npx", ["vercel", "env", "rm", key, "production", "--yes"], {
        cwd: path.join(__dirname, "..", ".."),
        stdio: "ignore",
        shell: true,
      });
      const p = spawnSync("npx", ["vercel", "env", "add", key, "production"], {
        input: val,
        cwd: path.join(__dirname, "..", ".."),
        stdio: ["pipe", "inherit", "inherit"],
        shell: true,
      });
      if (p.status !== 0) console.warn(`vercel env add ${key} failed`);
      else console.log(`vercel: ${key}`);
    }
    return;
  }
  const r = spawnSync(process.execPath, [script], {
    stdio: "inherit",
    cwd: path.join(__dirname, ".."),
    env: {
      ...process.env,
      VERCEL_PROJECT_ID: process.env.VERCEL_PROJECT_ID,
      VERCEL_ORG_ID: process.env.VERCEL_ORG_ID,
      VERCEL_TOKEN: process.env.VERCEL_TOKEN,
    },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function redeployTryesi() {
  const r = spawnSync(
    "npx",
    ["vercel", "ls", "esi-main", "--status", "READY"],
    { cwd: path.join(__dirname, "..", ".."), encoding: "utf8", shell: true },
  );
  const m = r.stdout?.match(/esi-main-[a-z0-9]+-turksonnanaabaa-3361s-projects\.vercel\.app/);
  if (!m) {
    console.warn("Could not find ready production deployment redeploy from Vercel dashboard");
    return;
  }
  console.log(`Redeploying ${m[0]}…`);
  spawnSync("npx", ["vercel", "redeploy", m[0]], {
    cwd: path.join(__dirname, "..", ".."),
    stdio: "inherit",
    shell: true,
  });
}

async function waitForHealth(maxAttempts = 40) {
  for (let i = 1; i <= maxAttempts; i++) {
    try {
      const res = await fetch(`${MAIN_OOO_URL}/health`);
      if (res.ok) {
        console.log(`${MAIN_OOO_URL}/health → OK`);
        return true;
      }
      console.log(`waiting for health (${res.status}) ${i}/${maxAttempts}`);
    } catch {
      console.log(`waiting for DNS/build ${i}/${maxAttempts}`);
    }
    await new Promise((r) => setTimeout(r, 15_000));
  }
  return false;
}

async function main() {
  let secret = resolveMainSecret();
  if (!secret) {
    secret = crypto.randomBytes(32).toString("base64url");
    console.log("Generated new production OOO_CORE_AUTH_SECRET");
  }

  if (PRINT_SECRET) {
    console.log(secret);
    return;
  }

  console.log("=== Production OOO Core (ooo-esi-main) ===\n");
  console.log("Test stays on:  https://ooo-esi-test.onrender.com");
  console.log("Prod will use:  https://ooo-esi-main.onrender.com\n");

  ensureMainSecretInEnvMainLocal(secret);

  if (spawnSync("gh", ["--version"], { stdio: "ignore" }).status === 0) {
    ghSecretSet("ESI_MAIN_OOO_CORE_URL", MAIN_OOO_URL);
    ghSecretSet("ESI_MAIN_OOO_CORE_AUTH_SECRET", secret);
    console.log("GitHub secrets ESI_MAIN_OOO_CORE_* updated");
  }

  if (CREATE_RENDER) {
    await findOrCreateRenderService(secret);
  }

  if (SYNC_VERCEL) {
    syncVercel();
    if (REDEPLOY) redeployTryesi();
  } else {
    console.log("\nNext: node scripts/setup-ooo-production-core.mjs --sync-vercel --redeploy");
  }

  console.log("\nAfter Render build completes, verify:");
  console.log(`  curl ${MAIN_OOO_URL}/health`);
  console.log("  npm run echo:smoke --prefix new/esi");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
