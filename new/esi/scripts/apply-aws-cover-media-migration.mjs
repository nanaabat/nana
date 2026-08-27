#!/usr/bin/env node
/**
 * Apply projects cover_media_* columns on AWS RDS (test + main DBs).
 *
 * Live stack: EC2 esi-supabase-test → /opt/esi-supabase/.env
 *   GOTRUE_DATABASE_URL → esi (test) as esi_migrator
 *   GOTRUE_DATABASE_URL_MAIN → esi_main (prod) as esi_migrator
 *
 * Usage:
 *   node scripts/apply-aws-cover-media-migration.mjs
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

/** Exact migration body (heredoc on remote; no shell expansion of $$). */
const SQL = `alter table public.projects
  add column if not exists cover_media_url text,
  add column if not exists cover_media_kind text,
  add column if not exists cover_from_moment_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'projects_cover_media_kind_check'
  ) then
    alter table public.projects
      add constraint projects_cover_media_kind_check
      check (
        cover_media_kind is null
        or cover_media_kind in ('photo', 'video')
      );
  end if;
end $$;

comment on column public.projects.cover_media_url is
  'Manual II cover media ref (mm: or s3m:). Used as vault pin / feed visual in.';
comment on column public.projects.cover_media_kind is
  'photo or video for cover_media_url.';
comment on column public.projects.cover_from_moment_id is
  'Optional source moment id when cover was set from a published post.';
`;

const VERIFY =
  "select column_name, data_type from information_schema.columns " +
  "where table_schema='public' and table_name='projects' " +
  "and column_name in ('cover_media_url','cover_media_kind','cover_from_moment_id') " +
  "order by column_name;";

const remoteCommands = [
  "set -euo pipefail",
  "ENV=/opt/esi-supabase/.env",
  "url_from_env() {",
  "  local key=\"$1\"",
  "  sudo grep -E \"^${key}=\" \"$ENV\" | head -1 | cut -d= -f2-",
  "}",
  "SQL_FILE=/tmp/esi-projects-cover-media.sql",
  // Write migration via base64 so DO $$ is never shell-expanded.
  `echo ${Buffer.from(SQL, "utf8").toString("base64")} | base64 -d > "$SQL_FILE"`,
  "run_psql() {",
  "  local label=\"$1\"",
  "  local uri=\"$2\"",
  "  local mode=\"$3\"",
  "  echo \"== ${label} ==\"",
  "  if [ -z \"$uri\" ]; then",
  "    echo \"missing uri for ${label}\" >&2",
  "    exit 1",
  "  fi",
  "  if [ \"$mode\" = \"file\" ]; then",
  "    sudo docker run --rm -v \"$SQL_FILE:$SQL_FILE:ro\" postgres:15-alpine psql \"$uri\" -v ON_ERROR_STOP=1 -f \"$SQL_FILE\"",
  "  else",
  "    sudo docker run --rm postgres:15-alpine psql \"$uri\" -v ON_ERROR_STOP=1 -c \"$VERIFY\"",
  "  fi",
  "}",
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  `VERIFY=${JSON.stringify(VERIFY)}`,
  "run_psql esi-test \"$URL\" file",
  "run_psql esi-test-verify \"$URL\" verify",
  "run_psql esi-main \"$URL_MAIN\" file",
  "run_psql esi-main-verify \"$URL_MAIN\" verify",
  "rm -f \"$SQL_FILE\"",
  "echo DONE",
];

function main() {
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-cover-media.json");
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
    console.log("cover_media_* applied on esi (test) and esi_main (prod).");
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
