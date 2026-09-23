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
  // Object store index (S3 direct); seeds from storage.objects, idempotent.
  "20260923120000_esi_object_index.sql",
].map((name) => path.join(root, "supabase/migrations", name));

const INSTANCE_ID = process.argv.includes("--instance-id")
  ? process.argv[process.argv.indexOf("--instance-id") + 1]
  : process.env.ESI_SUPABASE_AWS_INSTANCE_ID || "i-09370716d37d97e1f";

const REGION = process.argv.includes("--region")
  ? process.argv[process.argv.indexOf("--region") + 1]
  : process.env.AWS_REGION || "us-east-2";

const ALSO_MAIN = process.argv.includes("--also-main");
/** Read-only MEU pipeline probe (masked ids). Never writes. */
const DIAGNOSE = process.argv.includes("--diagnose");

const DIAG_VAULTS = (process.env.MEU_DIAG_VAULTS || "")
  .split(",")
  .map((v) => v.trim())
  .filter((v) => /^proj_[A-Za-z0-9]+$/.test(v));
const DIAG_PROJECT = /^[0-9a-f-]{36}$/i.test(process.env.MEU_DIAG_PROJECT || "")
  ? process.env.MEU_DIAG_PROJECT
  : "";

function diagnoseSql() {
  const vaultList = DIAG_VAULTS.map((v) => `'${v}'`).join(",") || "''";
  const lines = [
    "\\echo == vault links",
    `select vault_id, left(owner_id::text,8) as owner8, esi_project_id, created_at from ooo_vault_links where vault_id in (${vaultList});`,
    "\\echo == ooo_events last 3 days by actor",
    "select left(actor_user_id::text,8) as actor8, event_kind, count(*), min(happened_at), max(happened_at), max(created_at) as last_insert from ooo_events where created_at > now() - interval '3 days' group by 1,2 order by 3 desc;",
    "\\echo == ooo_moments last 3 days by owner",
    "select left(owner_id::text,8) as owner8, vault_id, count(*), max(recorded_at) from ooo_moments where recorded_at > now() - interval '3 days' group by 1,2 order by 3 desc;",
    "\\echo == esi_mnem_burns all time",
    "select left(user_id::text,8) as user8, channel, kind, count(*), sum(mnems), min(created_at), max(created_at) from esi_mnem_burns group by 1,2,3 order by 4 desc;",
    "\\echo == recent sign-ins (masked)",
    "select left(id::text,8) as user8, created_at::date as joined, last_sign_in_at from auth.users order by last_sign_in_at desc nulls last limit 6;",
  ];
  if (DIAG_PROJECT) {
    lines.push(
      "\\echo == project owner",
      `select left(owner_id::text,8) as owner8, title, created_at from projects where id='${DIAG_PROJECT}';`,
      "\\echo == project events (latest 12)",
      `select left(actor_user_id::text,8) as actor8, event_kind, event_name, client_event_id, happened_at, created_at from ooo_events where project_id='${DIAG_PROJECT}' order by created_at desc limit 12;`,
      "\\echo == project burns",
      `select left(user_id::text,8) as user8, kind, count(*), max(created_at) from esi_mnem_burns where project_id='${DIAG_PROJECT}' group by 1,2;`,
    );
  }
  return lines.join("\n");
}

const sql = DIAGNOSE
  ? diagnoseSql()
  : migrationPaths.map((file) => fs.readFileSync(file, "utf8")).join("\n\n");
const sqlB64 = Buffer.from(sql, "utf8").toString("base64");

const VERIFY =
  "select to_regclass('public.esi_mnem_burns')::text as reg, " +
  "exists(select 1 from information_schema.columns where table_schema='public' " +
  "and table_name='esi_mnem_burns' and column_name='dedupe_key') as dedupe_ready;" +
  " select to_regclass('public.esi_object_index')::text as object_index, " +
  "(select count(*) from public.esi_object_index) as indexed_objects, " +
  "(select count(*) from public.esi_object_index where legacy_version is not null) as legacy_pointers;";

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
  "run_psql_file_soft() {",
  "  local label=\"$1\"",
  "  local uri=\"$2\"",
  "  local file=\"$3\"",
  "  echo \"== ${label} ==\"",
  "  if [ -z \"$uri\" ]; then",
  "    echo \"missing uri for ${label}\" >&2",
  "    exit 1",
  "  fi",
  "  sudo docker run --rm -v \"$file:/tmp/mig.sql:ro\" postgres:15-alpine \\",
  "    psql \"$uri\" -v ON_ERROR_STOP=0 -f /tmp/mig.sql",
  "}",
  "MIG=/tmp/esi-mnem-burns-mig.sql",
  `echo ${JSON.stringify(sqlB64)} | base64 -d > \"$MIG\"`,
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  `VERIFY=${JSON.stringify(VERIFY)}`,
  ...(DIAGNOSE
    ? [
        ALSO_MAIN
          ? "run_psql_file_soft esi-main-diagnose \"$URL_MAIN\" \"$MIG\""
          : "run_psql_file_soft esi-test-diagnose \"$URL\" \"$MIG\"",
        // Is the table in PostgREST's schema cache? anon + RLS gives 200 [] when yes,
        // 404 PGRST205 when the cache is stale.
        "echo '== postgrest schema cache probe =='",
        `REST_CTR=${ALSO_MAIN ? "esi-supabase-rest-main-1" : "esi-supabase-rest-1"}`,
        "sudo docker run --rm --network \"container:${REST_CTR}\" curlimages/curl:8.10.1 -s -w '\\nHTTP %{http_code}\\n' 'http://localhost:3000/esi_mnem_burns?select=id&limit=1' || true",
        "echo '== storage container status + last log lines =='",
        "sudo docker ps -a --format '{{.Names}} {{.Status}}' | grep -i storage || true",
        `sudo docker logs --tail 4 ${ALSO_MAIN ? "esi-supabase-storage-main-1" : "esi-supabase-storage-1"} 2>&1 | sed -E 's/(password|secret|key)=[^ ]+/\\1=***/Ig' | cut -c1-400 || true`,
        "echo '== storage container image + env (secrets masked) =='",
        `STG_CTR=${ALSO_MAIN ? "esi-supabase-storage-main-1" : "esi-supabase-storage-1"}`,
        "sudo docker inspect --format '{{.Config.Image}} created={{.Created}}' \"$STG_CTR\" || true",
        "sudo docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' \"$STG_CTR\" | sed -E 's/^([A-Z0-9_]*(KEY|SECRET|PASSWORD|JWT|TOKEN|DATABASE_URL|MULTITENANT_DATABASE_URL)[A-Z0-9_]*)=.*/\\1=***/I' | sort || true",
        "echo '== storage image history (old containers) =='",
        "sudo docker ps -a --format '{{.Names}} {{.Image}} {{.Status}}' | grep -i storage || true",
        "echo '== storage.migrations (latest 12) + objects per bucket =='",
        `STG_SQL="select id, name, hash, executed_at from storage.migrations order by id desc limit 12; select bucket_id, count(*), pg_size_pretty(sum((metadata->>'size')::bigint)) as bytes from storage.objects group by 1 order by 2 desc; select id, name, public from storage.buckets order by 1;"`,
        ALSO_MAIN
          ? "sudo docker run --rm postgres:15-alpine psql \"$URL_MAIN\" -v ON_ERROR_STOP=0 -c \"$STG_SQL\" || true"
          : "sudo docker run --rm postgres:15-alpine psql \"$URL\" -v ON_ERROR_STOP=0 -c \"$STG_SQL\" || true",
        "echo esi_mnem_burns diagnose complete",
      ]
    : [
        "run_psql_file esi-test \"$URL\" \"$MIG\"",
        "run_psql esi-test-verify \"$URL\" \"$VERIFY\"",
        ...(ALSO_MAIN
          ? [
              "run_psql_file esi-main \"$URL_MAIN\" \"$MIG\"",
              "run_psql esi-main-verify \"$URL_MAIN\" \"$VERIFY\"",
            ]
          : ["echo \"Skipping esi-main (pass --also-main to apply prod)\""]),
      ]),
  "rm -f \"$MIG\"",
  "echo DONE",
];

function main() {
  const missing = DIAGNOSE ? [] : migrationPaths.filter((file) => !fs.existsSync(file));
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
    DIAGNOSE
      ? `Diagnosing MEU pipeline via SSM on ${ALSO_MAIN ? "esi-main" : "esi-test"} (read-only)`
      : `Applying esi_mnem_burns via SSM → esi-test` + (ALSO_MAIN ? " + esi-main" : " only"),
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
    if (DIAGNOSE) return;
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
