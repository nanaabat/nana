#!/usr/bin/env node
/**
 * Vault foundation smoke.
 *
 * Local (before deploy):
 *   node scripts/vault-foundation-smoke.mjs --local
 *
 * Remote manifest + APIs (manifest needs session on deployed hosts):
 *   node scripts/vault-foundation-smoke.mjs --base https://m7k9n2.tryesi.com
 *   SMOKE_COOKIE="..." node scripts/vault-foundation-smoke.mjs --project <uuid>
 */

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LOCAL_ONLY = process.argv.includes("--local");
const BASE = (
  process.argv.find((a, i) => process.argv[i - 1] === "--base") ||
  process.env.SMOKE_BASE ||
  "https://m7k9n2.tryesi.com"
).replace(/\/+$/, "");

const PROJECT_ID = process.argv.find((a, i) => process.argv[i - 1] === "--project") || "";
const COOKIE = process.env.SMOKE_COOKIE || "";

let failed = 0;

function ok(label) {
  process.stdout.write(`[ok] ${label}\n`);
}

function fail(label, detail = "") {
  failed += 1;
  process.stderr.write(`[fail] ${label}${detail ? `: ${detail}` : ""}\n`);
}

async function getJson(path, opts = {}) {
  const headers = { accept: "application/json", ...(opts.headers || {}) };
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { _raw: text.slice(0, 200) };
  }
  return { res, body };
}

function skip(label, detail = "") {
  process.stdout.write(`[skip] ${label}${detail ? `: ${detail}` : ""}\n`);
}

function runLocalTests() {
  const tests = [
    "tests/unit/vault-core-model.test.ts",
    "tests/unit/vault-schema-helpers.test.ts",
    "tests/unit/sheet-thread.test.ts",
    "tests/unit/ooo-positioning.test.ts",
  ];
  const result = spawnSync("npm", ["test", "--", "--run", ...tests], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: "pipe",
    shell: true,
  });
  if (result.status !== 0) {
    fail("local vault unit tests", (result.stderr || result.stdout || "").trim().slice(0, 300));
    return;
  }
  ok("local vault unit tests (manifest + core model)");
}

async function checkManifest() {
  const { res, body } = await getJson(
    "/api/ooo/engine-manifest",
    COOKIE ? { headers: { cookie: COOKIE } } : {},
  );
  if (res.status === 401 && !COOKIE) {
    skip(
      "engine-manifest on host",
      "requires SMOKE_COOKIE on deployed hosts; use --local before deploy",
    );
    return;
  }
  if (!res.ok) {
    fail("engine-manifest", String(res.status));
    return;
  }
  if ((body.schema_version ?? 0) < 3) {
    fail("engine-manifest schema_version", `got ${body.schema_version}`);
  } else {
    ok(`engine-manifest schema_version=${body.schema_version}`);
  }
  const vcm = body.positioning?.vault_core_model;
  if (!vcm || vcm.schema !== "vault_core_model_v1") {
    fail("vault_core_model in manifest");
  } else {
    ok("vault_core_model in manifest");
  }
  if (!body.positioning?.teros?.engine?.name) {
    fail("TEROS in manifest");
  } else {
    ok("TEROS in manifest");
  }
  const bind = vcm?.echo_sheet_bind;
  if (!bind?.thread_optional) {
    fail("echo_sheet_bind.thread_optional");
  } else {
    ok("echo_sheet_bind (optional thread)");
  }
  const seal = vcm?.seal_immutability?.definition || "";
  if (!/immutable/i.test(seal)) {
    fail("seal immutability definition");
  } else {
    ok("seal immutability definition");
  }
}

async function checkProjectApis() {
  if (!PROJECT_ID || !COOKIE) {
    process.stdout.write("[skip] project connect/sheets (set --project and SMOKE_COOKIE)\n");
    return;
  }
  const headers = { cookie: COOKIE };

  const connect = await getJson(`/api/projects/${PROJECT_ID}/ooo/connect`, { headers });
  if (!connect.res.ok) {
    fail("ooo/connect", String(connect.res.status));
    return;
  }
  const vid = String(connect.body.vault_id || "");
  const pid = String(connect.body.project_id || "");
  if (!/^proj_[0-9a-f]+$/i.test(vid)) {
    fail("ooo/connect vault_id", `expected proj_*, got ${vid.slice(0, 40)}`);
  } else {
    ok(`ooo/connect vault_id=${vid.slice(0, 20)}...`);
  }
  if (pid && pid !== PROJECT_ID) {
    fail("ooo/connect project_id mismatch");
  } else {
    ok("ooo/connect project_id present");
  }
  if (!connect.body.echo_sheet_bind?.thread_optional) {
    fail("ooo/connect echo_sheet_bind");
  } else {
    ok("ooo/connect echo_sheet_bind");
  }

  const sheets = await getJson(`/api/projects/${PROJECT_ID}/sheets`, { headers });
  if (!sheets.res.ok) {
    fail("sheets", String(sheets.res.status));
    return;
  }
  if (!("threads" in sheets.body)) {
    fail("sheets response missing threads array");
  } else {
    ok("sheets returns threads");
  }
  if (!sheets.body.vault_id) {
    fail("sheets response missing vault_id");
  } else {
    ok("sheets returns vault_id");
  }
}

async function main() {
  if (LOCAL_ONLY) {
    process.stdout.write("Vault foundation smoke (local)\n");
    runLocalTests();
    if (failed) {
      process.stderr.write(`\n${failed} check(s) failed.\n`);
      process.exit(1);
    }
    process.stdout.write("\nLocal vault foundation checks passed.\n");
    return;
  }

  process.stdout.write(`Vault foundation smoke → ${BASE}\n`);
  await checkManifest();
  await checkProjectApis();
  if (failed) {
    process.stderr.write(`\n${failed} check(s) failed.\n`);
    process.exit(1);
  }
  process.stdout.write("\nAll vault foundation checks passed.\n");
}

main().catch((e) => {
  fail("unexpected", e instanceof Error ? e.message : String(e));
  process.exit(1);
});
