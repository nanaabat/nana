#!/usr/bin/env node
/**
 * Apply vault Verse engagement columns + project_vault_traces on AWS RDS (test + main).
 *
 * Usage:
 *   node scripts/apply-aws-vault-verse-engagement-migration.mjs
 *
 * Needs AWS CLI + SSM. Does not print DB passwords.
 * SQL is base64-encoded so bash never expands $ dollar-quotes.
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
alter table public.projects add column if not exists vault_world text;
alter table public.projects add column if not exists share_count integer not null default 0;
alter table public.projects add column if not exists trace_count integer not null default 0;
create index if not exists idx_projects_vault_world on public.projects (vault_world) where visibility = 'public' and vault_world is not null;
create table if not exists public.project_vault_traces (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  overlay jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint project_vault_traces_body_len check (char_length(body) between 1 and 2000)
);
create index if not exists idx_project_vault_traces_project_created on public.project_vault_traces (project_id, created_at desc);
alter table public.project_vault_traces enable row level security;
drop policy if exists project_vault_traces_select_public on public.project_vault_traces;
create policy project_vault_traces_select_public on public.project_vault_traces for select using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and (
        p.visibility in ('public','unlisted')
        or p.owner_id = auth.uid()
        or exists (
          select 1 from public.project_collaborators c
          where c.project_id = p.id and c.user_id = auth.uid()
        )
      )
  )
);
drop policy if exists project_vault_traces_insert_own on public.project_vault_traces;
create policy project_vault_traces_insert_own on public.project_vault_traces for insert with check (
  auth.uid() = user_id
  and exists (
    select 1 from public.projects p
    where p.id = project_id
      and (
        p.visibility in ('public','unlisted')
        or p.owner_id = auth.uid()
        or exists (
          select 1 from public.project_collaborators c
          where c.project_id = p.id and c.user_id = auth.uid()
        )
      )
  )
);
drop policy if exists project_vault_traces_delete_own on public.project_vault_traces;
create policy project_vault_traces_delete_own on public.project_vault_traces for delete using (
  auth.uid() = user_id
);
create or replace function public.bump_project_trace_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if tg_op = 'INSERT' then
    update public.projects set trace_count = trace_count + 1 where id = new.project_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.projects set trace_count = greatest(0, trace_count - 1) where id = old.project_id;
    return old;
  end if;
  return null;
end;
$fn$;
drop trigger if exists trg_project_vault_traces_bump on public.project_vault_traces;
create trigger trg_project_vault_traces_bump
  after insert or delete on public.project_vault_traces
  for each row execute function public.bump_project_trace_count();
create or replace function public.increment_project_share_count(pid uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $fn$
declare next_count integer;
begin
  update public.projects
  set share_count = share_count + 1
  where id = pid and visibility in ('public','unlisted')
  returning share_count into next_count;
  return coalesce(next_count, 0);
end;
$fn$;
grant execute on function public.increment_project_share_count(uuid) to anon, authenticated;
`.trim();

const VERIFY = `
select column_name from information_schema.columns
where table_schema='public' and table_name='projects'
  and column_name in ('vault_world','share_count','trace_count')
order by column_name;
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
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-vault-verse-engagement.json");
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
      console.log("Migration applied on esi-test + esi-main.");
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
