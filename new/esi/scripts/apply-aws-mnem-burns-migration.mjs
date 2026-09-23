#!/usr/bin/env node
/**
 * Apply 20260922120000_esi_mnem_burns.sql on AWS RDS.
 *
 * Usage:
 *   node scripts/apply-aws-mnem-burns-migration.mjs           # esi-test only
 *   node scripts/apply-aws-mnem-burns-migration.mjs --also-main
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const migrationPaths = [
  "20260922120000_esi_mnem_burns.sql",
  "20260922233000_esi_mnem_burns_dedupe.sql",
].map((name) => path.join(root, "supabase/migrations", name));

const INSTANCE_ID = process.argv.includes("--instance-id")
  ? process.argv[process.argv.indexOf("--instance-id") + 1]
  : process.env.ESI_SUPABASE_AWS_INSTANCE_ID || "i-09370716d37d97e1f";

const REGION = process.argv.includes("--region")
  ? process.argv[process.argv.indexOf("--region") + 1]
  : process.env.AWS_REGION || "us-east-2";

const ALSO_MAIN = process.argv.includes("--also-main");

const sql = migrationPaths.map((file) => fs.readFileSync(file, "utf8")).join("\n\n");
const sqlB64 = Buffer.from(sql, "utf8").toString("base64");

const VERIFY =
  "select to_regclass('public.esi_mnem_burns')::text as reg, " +
  "exists(select 1 from information_schema.columns where table_schema='public' " +
  "and table_name='esi_mnem_burns' and column_name='dedupe_key') as dedupe_ready;";

const remoteCommands = [
  "set -euo pipefail",
  "ENV=/opt/esi-supabase/.env",
  "url_from_env() {",
  "  local key=\"$1\"",
  "  sudo grep -E \"^${key}=\" \"$ENV\" | head -1 | cut -d= -f2-",
  "}",
  "run_psql_file() {",
  "  local label=\"$1\"",
  "  local uri=\"$2\"",
  "  local file=\"$3\"",
  "  echo \"== ${label} ==\"",
  "  if [ -z \"$uri\" ]; then",
  "    echo \"missing uri for ${label}\" >&2",
  "    exit 1",
  "  fi",
  "  sudo docker run --rm -v \"$file:/tmp/mig.sql:ro\" postgres:15-alpine \\",
  "    psql \"$uri\" -v ON_ERROR_STOP=1 -f /tmp/mig.sql",
  "}",
  "run_psql() {",
  "  local label=\"$1\"",
  "  local uri=\"$2\"",
  "  local sql=\"$3\"",
  "  echo \"== ${label} ==\"",
  "  if [ -z \"$uri\" ]; then",
  "    echo \"missing uri for ${label}\" >&2",
  "    exit 1",
  "  fi",
  "  sudo docker run --rm postgres:15-alpine psql \"$uri\" -v ON_ERROR_STOP=1 -c \"$sql\"",
  "}",
  "MIG=/tmp/esi-mnem-burns-mig.sql",
  `echo ${JSON.stringify(sqlB64)} | base64 -d > \"$MIG\"`,
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  `VERIFY=${JSON.stringify(VERIFY)}`,
  "run_psql_file esi-test \"$URL\" \"$MIG\"",
  "run_psql esi-test-verify \"$URL\" \"$VERIFY\"",
  ...(ALSO_MAIN
    ? [
        "run_psql_file esi-main \"$URL_MAIN\" \"$MIG\"",
        "run_psql esi-main-verify \"$URL_MAIN\" \"$VERIFY\"",
      ]
    : ["echo \"Skipping esi-main (pass --also-main to apply prod)\""]),
  "rm -f \"$MIG\"",
  "echo DONE",
];

function main() {
  const missing = migrationPaths.filter((file) => !fs.existsSync(file));
  if (missing.length > 0) {
    console.error("Missing migration:", missing.join(", "));
    process.exit(1);
  }

  const paramsPath = path.join(os.tmpdir(), "esi-ssm-mnem-burns.json");
  fs.writeFileSync(
    paramsPath,
    JSON.stringify({
      DocumentName: "AWS-RunShellScript",
      InstanceIds: [INSTANCE_ID],
      Parameters: { commands: remoteCommands },
    }),
  );

  console.log(
    `Applying esi_mnem_burns via SSM → esi-test` +
      (ALSO_MAIN ? " + esi-main" : " only"),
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
  if (send.status !== 0) {
    console.error(send.stderr || send.stdout);
    process.exit(send.status || 1);
  }
  const commandId = send.stdout.trim();
  console.log(`SSM command: ${commandId}`);

  for (let i = 0; i < 90; i++) {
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
    const out = (body.StandardOutputContent || "").replace(
      /postgresql:\/\/[^@\s]+@/g,
      "postgresql://***@",
    );
    const err = (body.StandardErrorContent || "").replace(
      /postgresql:\/\/[^@\s]+@/g,
      "postgresql://***@",
    );
    if (out) console.log(out);
    if (err) console.error(err);
    if (body.Status !== "Success") process.exit(1);
    if (!out.includes("esi_mnem_burns") || !/\|\s+t\b/.test(out)) {
      console.error("Verify did not confirm esi_mnem_burns with dedupe_key");
      process.exit(1);
    }
    console.log(
      ALSO_MAIN
        ? "esi_mnem_burns applied on esi-test and esi-main."
        : "esi_mnem_burns applied on esi-test. Prod still needs --also-main.",
    );
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
