#!/usr/bin/env node
/**
 * Apply one or more supabase/migrations files on the AWS-hosted Postgres (esi-test,
 * optionally esi-main) through SSM. No public DB URL exists for these tiers, so the
 * staging deploy gate uses this instead of `supabase db push`.
 *
 * Usage:
 *   node scripts/apply-aws-supabase-migrations.mjs --files a.sql,b.sql        # esi-test
 *   node scripts/apply-aws-supabase-migrations.mjs --files a.sql --also-main  # + esi-main
 *   MIGRATION_FILES="a.sql b.sql" node scripts/apply-aws-supabase-migrations.mjs
 *
 * Paths may be bare file names or repo paths (new/esi/supabase/migrations/x.sql).
 * Files run in sorted order with ON_ERROR_STOP=1, so a failed statement fails the gate.
 * Migrations in this repo are written idempotent (if not exists / drop if exists);
 * this script does not record versions in supabase_migrations.schema_migrations.
 *
 * Needs AWS creds with ssm:SendCommand + ssm:GetCommandInvocation on the instance
 * (GitHub OIDC role `ooo-core-gha-deploy`, or a local profile).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const migrationsDir = path.join(root, "supabase/migrations");

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const INSTANCE_ID =
  argValue("--instance-id") || process.env.ESI_SUPABASE_AWS_INSTANCE_ID || "i-09370716d37d97e1f";
const REGION = argValue("--region") || process.env.AWS_REGION || "us-east-2";
const ALSO_MAIN = process.argv.includes("--also-main");

const rawFiles = [argValue("--files") || "", process.env.MIGRATION_FILES || ""]
  .join(",")
  .split(/[,\s]+/)
  .map((f) => f.trim())
  .filter(Boolean);

const files = [...new Set(rawFiles.map((f) => path.basename(f)))]
  .filter((name) => name.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  console.error("No migration files given (--files a.sql,b.sql or MIGRATION_FILES).");
  process.exit(2);
}

const missing = files.filter((name) => !fs.existsSync(path.join(migrationsDir, name)));
if (missing.length > 0) {
  console.error("Missing migration files under supabase/migrations:", missing.join(", "));
  process.exit(2);
}

const sql = files
  .map((name) => {
    const body = fs.readFileSync(path.join(migrationsDir, name), "utf8");
    return `\\echo == migration ${name}\n${body}`;
  })
  .join("\n\n");
const sqlB64 = Buffer.from(sql, "utf8").toString("base64");

const remoteCommands = [
  "set -euo pipefail",
  "ENV=/opt/esi-supabase/.env",
  "url_from_env() {",
  '  sudo grep -E "^$1=" "$ENV" | head -1 | cut -d= -f2-',
  "}",
  "run_psql_file() {",
  '  local label="$1"; local uri="$2"; local file="$3"',
  '  echo "== ${label} =="',
  '  if [ -z "$uri" ]; then echo "missing uri for ${label}" >&2; exit 1; fi',
  '  sudo docker run --rm -v "$file:/tmp/mig.sql:ro" postgres:15-alpine \\',
  '    psql "$uri" -v ON_ERROR_STOP=1 -f /tmp/mig.sql',
  "}",
  "MIG=/tmp/esi-supabase-migrations.sql",
  `echo ${JSON.stringify(sqlB64)} | base64 -d > "$MIG"`,
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  'run_psql_file esi-test "$URL" "$MIG"',
  ...(ALSO_MAIN
    ? ['run_psql_file esi-main "$URL_MAIN" "$MIG"']
    : ['echo "Skipping esi-main (pass --also-main to apply prod)"']),
  'rm -f "$MIG"',
  "echo MIGRATIONS_APPLIED",
];

function maskUris(text) {
  return (text || "").replace(/postgresql:\/\/[^@\s]+@/g, "postgresql://***@");
}

function main() {
  const paramsPath = path.join(os.tmpdir(), `esi-ssm-supabase-migrations-${process.pid}.json`);
  fs.writeFileSync(
    paramsPath,
    JSON.stringify({
      DocumentName: "AWS-RunShellScript",
      InstanceIds: [INSTANCE_ID],
      Parameters: { commands: remoteCommands },
    }),
  );

  console.log(
    `Applying ${files.length} migration file(s) via SSM to esi-test${ALSO_MAIN ? " + esi-main" : ""}:`,
  );
  for (const name of files) console.log(`  ${name}`);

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
  fs.rmSync(paramsPath, { force: true });
  if (send.status !== 0) {
    console.error(send.stderr || send.stdout);
    process.exit(send.status || 1);
  }
  const commandId = send.stdout.trim();
  console.log(`SSM command: ${commandId}`);

  for (let i = 0; i < 120; i++) {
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
    const out = maskUris(body.StandardOutputContent);
    const err = maskUris(body.StandardErrorContent);
    if (out) console.log(out);
    if (err) console.error(err);
    if (body.Status !== "Success" || !out.includes("MIGRATIONS_APPLIED")) {
      console.error(`SSM finished with status ${body.Status}; migrations not confirmed.`);
      process.exit(1);
    }
    console.log(
      ALSO_MAIN
        ? "Migrations applied on esi-test and esi-main."
        : "Migrations applied on esi-test. Prod still needs --also-main (or the MEU workflow, target esi-main).",
    );
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
