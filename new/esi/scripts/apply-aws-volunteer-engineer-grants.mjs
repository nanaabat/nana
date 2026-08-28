#!/usr/bin/env node
/**
 * Grant volunteer_engineer complimentary seats on AWS RDS (esi + optional esi_main) via SSM.
 *
 * Emails file: one address per line (# comments ok). Default:
 *   secrets/volunteer-engineers/emails.txt
 *
 * Usage:
 *   node scripts/apply-aws-volunteer-engineer-grants.mjs
 *   node scripts/apply-aws-volunteer-engineer-grants.mjs --also-main
 *   node scripts/apply-aws-volunteer-engineer-grants.mjs --emails=path/to/list.txt --days=365
 *
 * Skips emails with no auth.users row. Never writes esi_team_admins.
 * Needs AWS CLI + SSM. Does not print DB passwords.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const INSTANCE_ID = process.argv.includes("--instance-id")
  ? process.argv[process.argv.indexOf("--instance-id") + 1]
  : process.env.ESI_SUPABASE_AWS_INSTANCE_ID || "i-09370716d37d97e1f";

const REGION = process.argv.includes("--region")
  ? process.argv[process.argv.indexOf("--region") + 1]
  : process.env.AWS_REGION || "us-east-2";

const ALSO_MAIN = process.argv.includes("--also-main");

const emailsArg = process.argv.includes("--emails")
  ? process.argv[process.argv.indexOf("--emails") + 1]
  : null;
const emailsPath = emailsArg
  ? path.resolve(emailsArg)
  : path.join(root, "secrets/volunteer-engineers/emails.txt");

const daysIdx = process.argv.indexOf("--days");
const DAYS = Math.max(
  1,
  Number(daysIdx >= 0 ? process.argv[daysIdx + 1] : "365") || 365,
);

if (!fs.existsSync(emailsPath)) {
  console.error(
    "Missing emails file:",
    emailsPath,
    "\nCreate secrets/volunteer-engineers/emails.txt (see README there).",
  );
  process.exit(1);
}

const emails = fs
  .readFileSync(emailsPath, "utf8")
  .split(/\r?\n/)
  .map((l) => l.replace(/#.*$/, "").trim().toLowerCase())
  .filter((l) => l.includes("@"));

if (emails.length === 0) {
  console.error("No emails in", emailsPath);
  process.exit(1);
}

const emailArraySql = emails
  .map((e) => `'${e.replace(/'/g, "''")}'`)
  .join(",");

const sql = `
DO $$
DECLARE
  r record;
  granted int := 0;
  skipped int := 0;
  period_end timestamptz := now() + (${DAYS} || ' days')::interval;
BEGIN
  FOR r IN
    SELECT u.id AS user_id, lower(u.email) AS email
    FROM auth.users u
    WHERE lower(u.email) = ANY (ARRAY[${emailArraySql}]::text[])
  LOOP
    INSERT INTO public.user_subscriptions AS s (
      user_id, status, current_period_end,
      stripe_customer_id, stripe_subscription_id, invite_code_id,
      canceled_at, product, updated_at, created_at
    ) VALUES (
      r.user_id, 'active', period_end,
      NULL, NULL, NULL,
      NULL, 'volunteer_engineer', now(), now()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      status = 'active',
      current_period_end = EXCLUDED.current_period_end,
      stripe_customer_id = NULL,
      stripe_subscription_id = NULL,
      canceled_at = NULL,
      product = 'volunteer_engineer',
      updated_at = now();
    granted := granted + 1;
    RAISE NOTICE 'granted % %', r.email, r.user_id;
  END LOOP;

  SELECT count(*) INTO skipped
  FROM unnest(ARRAY[${emailArraySql}]::text[]) AS e(email)
  WHERE NOT EXISTS (
    SELECT 1 FROM auth.users u WHERE lower(u.email) = e.email
  );
  RAISE NOTICE 'volunteer_engineer done granted=% unresolved=%', granted, skipped;
END $$;

SELECT 'volunteer_engineer_active' AS metric, count(*)::text AS value
FROM user_subscriptions
WHERE status IN ('active','trialing')
  AND product = 'volunteer_engineer'
  AND coalesce(nullif(trim(stripe_subscription_id),''),'') = '';
`;

const sqlB64 = Buffer.from(sql, "utf8").toString("base64");

const remoteCommands = [
  "set -euo pipefail",
  "ENV=/opt/esi-supabase/.env",
  'url_from_env() { local key="$1"; sudo grep -E "^${key}=" "$ENV" | head -1 | cut -d= -f2-; }',
  'run_psql_file() { local label="$1"; local uri="$2"; local file="$3"; echo "== ${label} =="; sudo docker run --rm -v "$file:/tmp/mig.sql:ro" postgres:15-alpine psql "$uri" -v ON_ERROR_STOP=1 -f /tmp/mig.sql; }',
  "MIG=/tmp/esi-volunteer-engineer.sql",
  `echo ${JSON.stringify(sqlB64)} | base64 -d > "$MIG"`,
  'URL=$(url_from_env GOTRUE_DATABASE_URL)',
  'URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)',
  'run_psql_file esi-test "$URL" "$MIG"',
  ...(ALSO_MAIN
    ? ['run_psql_file esi-main "$URL_MAIN" "$MIG"']
    : ['echo "Skipping esi-main (pass --also-main for prod)"']),
  'rm -f "$MIG"',
  "echo DONE",
];

const paramsPath = path.join(os.tmpdir(), "esi-ssm-volunteer-grants.json");
fs.writeFileSync(
  paramsPath,
  JSON.stringify({
    DocumentName: "AWS-RunShellScript",
    InstanceIds: [INSTANCE_ID],
    Parameters: { commands: remoteCommands },
  }),
);

console.log(
  `Granting volunteer_engineer (${emails.length} emails, ${DAYS}d) via SSM → esi-test` +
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
console.log("SSM command:", commandId);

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
  const scrub = (s) =>
    (s || "").replace(/postgresql:\/\/[^@\s]+@/g, "postgresql://***@");
  if (body.StandardOutputContent) console.log(scrub(body.StandardOutputContent));
  if (body.StandardErrorContent) console.error(scrub(body.StandardErrorContent));
  process.exit(body.Status === "Success" ? 0 : 1);
}
console.error("Timed out waiting for SSM");
process.exit(1);
