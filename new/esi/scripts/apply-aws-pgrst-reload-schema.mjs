#!/usr/bin/env node
/**
 * Reload PostgREST schema cache on esi-test + esi-main (after SSM DDL).
 *
 * Usage:
 *   node scripts/apply-aws-pgrst-reload-schema.mjs
 *
 * Needs AWS CLI + SSM. Does not print DB passwords.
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

const SQL = [
  "NOTIFY pgrst, 'reload schema';",
  "select column_name from information_schema.columns",
  "where table_schema='public' and table_name='projects'",
  "and column_name in ('cover_preview_url','cover_media_kind','cover_mime','trace_count')",
  "order by column_name;",
  "select column_name from information_schema.columns",
  "where table_schema='public' and table_name='project_vault_traces'",
  "and column_name in ('id','body','overlay','project_id','user_id')",
  "order by column_name;",
].join(" ");

const remoteCommands = [
  "set -euo pipefail",
  "ENV=/opt/esi-supabase/.env",
  "url_from_env() {",
  "  local key=\"$1\"",
  "  sudo grep -E \"^${key}=\" \"$ENV\" | head -1 | cut -d= -f2-",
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
  "restart_pgrst() {",
  "  echo '== restart postgrest containers =='",
  "  local ids",
  "  ids=$(sudo docker ps -q --filter name=rest 2>/dev/null || true)",
  "  if [ -n \"$ids\" ]; then",
  "    sudo docker restart $ids || true",
  "  else",
  "    ids=$(sudo docker ps -q --filter name=postgrest 2>/dev/null || true)",
  "    if [ -n \"$ids\" ]; then sudo docker restart $ids || true; fi",
  "  fi",
  "  sudo docker ps --format '{{.Names}} {{.Status}}' | grep -Ei 'rest|kong|supabase' || true",
  "}",
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  `SQL=${JSON.stringify(SQL)}`,
  "run_psql esi-test \"$URL\" \"$SQL\"",
  "run_psql esi-main \"$URL_MAIN\" \"$SQL\"",
  "restart_pgrst",
  "echo DONE",
];

function main() {
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-pgrst-reload.json");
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
    console.log("PostgREST schema reload signaled on esi-test + esi-main.");
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
