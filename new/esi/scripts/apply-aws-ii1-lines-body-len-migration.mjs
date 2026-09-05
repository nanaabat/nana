#!/usr/bin/env node
/**
 * Apply 20260905010000_ii1_lines_body_len_media.sql on AWS RDS.
 * Raises esi_ii1_lines_body_len from 280 → 4000 so caption + media URLs ship.
 *
 * Usage:
 *   node scripts/apply-aws-ii1-lines-body-len-migration.mjs           # esi-test only
 *   node scripts/apply-aws-ii1-lines-body-len-migration.mjs --also-main
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const migrationPath = path.join(
  root,
  "supabase/migrations/20260905010000_ii1_lines_body_len_media.sql",
);

const INSTANCE_ID = process.argv.includes("--instance-id")
  ? process.argv[process.argv.indexOf("--instance-id") + 1]
  : process.env.ESI_SUPABASE_AWS_INSTANCE_ID || "i-09370716d37d97e1f";

const REGION = process.argv.includes("--region")
  ? process.argv[process.argv.indexOf("--region") + 1]
  : process.env.AWS_REGION || "us-east-2";

const ALSO_MAIN = process.argv.includes("--also-main");

const sql = fs.readFileSync(migrationPath, "utf8");
const sqlB64 = Buffer.from(sql, "utf8").toString("base64");

const VERIFY =
  "select pg_get_constraintdef(oid) from pg_constraint " +
  "where conname = 'esi_ii1_lines_body_len';";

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
  "MIG=/tmp/esi-ii1-lines-body-len-mig.sql",
  `echo ${JSON.stringify(sqlB64)} | base64 -d > \"$MIG\"`,
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  `VERIFY=${JSON.stringify(VERIFY)}`,
  "run_psql_file esi-test \"$URL\" \"$MIG\"",
  "run_psql esi-test-body-len \"$URL\" \"$VERIFY\"",
  ...(ALSO_MAIN
    ? [
        "run_psql_file esi-main \"$URL_MAIN\" \"$MIG\"",
        "run_psql esi-main-body-len \"$URL_MAIN\" \"$VERIFY\"",
      ]
    : ["echo \"Skipping esi-main (pass --also-main to apply prod)\""]),
  "rm -f \"$MIG\"",
  "echo DONE",
];

function main() {
  if (!fs.existsSync(migrationPath)) {
    console.error("Missing migration:", migrationPath);
    process.exit(1);
  }

  const paramsPath = path.join(os.tmpdir(), "esi-ssm-ii1-lines-body-len.json");
  fs.writeFileSync(
    paramsPath,
    JSON.stringify({
      DocumentName: "AWS-RunShellScript",
      InstanceIds: [INSTANCE_ID],
      Parameters: { commands: remoteCommands },
    }),
  );

  console.log(
    `Applying ii1 lines body_len via SSM → esi-test` +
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
    console.log(
      ALSO_MAIN
        ? "esi_ii1_lines_body_len applied on esi-test and esi-main."
        : "esi_ii1_lines_body_len applied on esi-test. Prod still needs --also-main.",
    );
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
