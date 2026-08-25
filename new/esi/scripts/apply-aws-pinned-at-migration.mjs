#!/usr/bin/env node
/**
 * Apply esi_profile_moments.pinned_at on AWS RDS (test + main DBs).
 *
 * Live stack: EC2 esi-supabase-test → /opt/esi-supabase/.env
 *   GOTRUE_DATABASE_URL → esi (test) as esi_migrator
 *   GOTRUE_DATABASE_URL_MAIN → esi_main (prod) as esi_migrator
 *
 * Usage:
 *   node scripts/apply-aws-pinned-at-migration.mjs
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
  "alter table public.esi_profile_moments",
  "  add column if not exists pinned_at timestamptz null;",
  "create index if not exists esi_profile_moments_user_pinned_at_idx",
  "  on public.esi_profile_moments (user_id, pinned_at desc nulls last)",
  "  where pinned_at is not null;",
  "comment on column public.esi_profile_moments.pinned_at is",
  "  'When set, post appears in profile Pinned tab (owner pins; max enforced in API).';",
].join(" ");

const VERIFY =
  "select column_name, data_type from information_schema.columns " +
  "where table_schema='public' and table_name='esi_profile_moments' and column_name='pinned_at';";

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
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  `SQL=${JSON.stringify(SQL)}`,
  `VERIFY=${JSON.stringify(VERIFY)}`,
  "run_psql esi-test \"$URL\" \"$SQL\"",
  "run_psql esi-test-verify \"$URL\" \"$VERIFY\"",
  "run_psql esi-main \"$URL_MAIN\" \"$SQL\"",
  "run_psql esi-main-verify \"$URL_MAIN\" \"$VERIFY\"",
  "echo DONE",
];

function main() {
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-pinned-at.json");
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
    console.log("pinned_at applied on esi (test) and esi_main (prod).");
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
