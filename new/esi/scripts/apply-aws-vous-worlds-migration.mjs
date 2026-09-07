#!/usr/bin/env node
/**
 * Expand projects.vault_world check for Vous worlds on AWS RDS (test + main).
 *
 * Usage:
 *   node scripts/apply-aws-vous-worlds-migration.mjs
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const INSTANCE_ID =
  process.argv.includes("--instance-id")
    ? process.argv[process.argv.indexOf("--instance-id") + 1]
    : process.env.ESI_SUPABASE_AWS_INSTANCE_ID || "i-09370716d37d97e1f";

const REGION =
  process.argv.includes("--region")
    ? process.argv[process.argv.indexOf("--region") + 1]
    : process.env.AWS_REGION || "us-east-2";

const SQL = `
comment on column public.projects.vault_world is
  'Vous world: entertainment | engineering | robotics | gaming.';
update public.projects
set vault_world = 'entertainment'
where vault_world in ('fashion', 'sports', 'sports_car');
update public.projects set vault_world = 'engineering' where vault_world = 'industrial';
alter table public.projects drop constraint if exists projects_vault_world_check;
alter table public.projects
  add constraint projects_vault_world_check
  check (
    vault_world is null
    or vault_world in (
      'entertainment','engineering','robotics','gaming','industrial'
    )
  );
`.trim();

const VERIFY = `
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conname = 'projects_vault_world_check';
`.trim();

const SQL_B64 = Buffer.from(SQL, "utf8").toString("base64");
const VERIFY_B64 = Buffer.from(VERIFY, "utf8").toString("base64");

const remoteCommands = [
  "set -euo pipefail",
  "ENV=/opt/esi-supabase/.env",
  "url_from_env() {",
  "  local key=\"$1\"",
  "  sudo grep -E \"^${key}=\" \"$ENV\" | head -1 | cut -d= -f2-",
  "}",
  "run_psql_b64() {",
  "  local label=\"$1\"",
  "  local uri=\"$2\"",
  "  local b64=\"$3\"",
  "  echo \"== ${label} ==\"",
  "  if [ -z \"$uri\" ]; then",
  "    echo \"missing uri for ${label}\" >&2",
  "    exit 1",
  "  fi",
  "  local tmp",
  "  tmp=$(mktemp)",
  "  printf '%s' \"$b64\" | base64 -d > \"$tmp\"",
  "  sudo docker run --rm -v \"$tmp:/mig.sql:ro\" postgres:15-alpine psql \"$uri\" -v ON_ERROR_STOP=1 -f /mig.sql",
  "  rm -f \"$tmp\"",
  "}",
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  `SQL_B64=${JSON.stringify(SQL_B64)}`,
  `VERIFY_B64=${JSON.stringify(VERIFY_B64)}`,
  "run_psql_b64 esi-test \"$URL\" \"$SQL_B64\"",
  "run_psql_b64 esi-test-verify \"$URL\" \"$VERIFY_B64\"",
  "run_psql_b64 esi-main \"$URL_MAIN\" \"$SQL_B64\"",
  "run_psql_b64 esi-main-verify \"$URL_MAIN\" \"$VERIFY_B64\"",
  "echo DONE",
];

function main() {
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-vous-worlds.json");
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
  if (send.status !== 0) {
    console.error(send.stderr || send.stdout);
    process.exit(send.status || 1);
  }
  const commandId = send.stdout.trim();
  console.log(`SSM command: ${commandId}`);

  for (let i = 0; i < 60; i++) {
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
    let payload;
    try {
      payload = JSON.parse(get.stdout);
    } catch {
      continue;
    }
    const status = String(payload.Status || "");
    if (status === "Success") {
      console.log(payload.StandardOutputContent || "");
      console.log("Vous worlds migration applied on esi-test + esi-main.");
      process.exit(0);
    }
    if (status === "Failed" || status === "Cancelled" || status === "TimedOut") {
      console.error(payload.StandardErrorContent || payload.StandardOutputContent || status);
      process.exit(1);
    }
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
