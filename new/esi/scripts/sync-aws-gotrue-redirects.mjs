#!/usr/bin/env node
/**
 * Ensure AWS self-hosted GoTrue (auth.tryesi.com) allows ii.tryesi.com callbacks.
 *
 * Live stack: EC2 `esi-supabase-test` → /opt/esi-supabase/.env
 *   ADDITIONAL_REDIRECT_URLS_MAIN → GOTRUE_URI_ALLOW_LIST on auth-main
 *
 * Usage:
 *   node scripts/sync-aws-gotrue-redirects.mjs
 *   node scripts/sync-aws-gotrue-redirects.mjs --instance-id i-09370716d37d97e1f --region us-east-2
 *
 * Needs AWS CLI + SSM. Does not use Supabase Cloud Management API.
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

const REQUIRED_MAIN = [
  "https://esixvv.com/auth/callback",
  "https://esixvv.com/auth/callback?intent=login",
  "https://esixvv.com/auth/callback?intent=signup",
  "https://esixvv.com/**",
  "https://www.esixvv.com/auth/callback",
  "https://www.esixvv.com/**",
  "https://wedoudin.com/auth/callback",
  "https://wedoudin.com/auth/callback?intent=login",
  "https://wedoudin.com/auth/callback?intent=signup",
  "https://wedoudin.com/**",
  "https://www.wedoudin.com/auth/callback",
  "https://www.wedoudin.com/**",
  "https://tryesi.com/auth/callback",
  "https://tryesi.com/auth/callback?intent=login",
  "https://tryesi.com/auth/callback?intent=signup",
  "https://tryesi.com/**",
  "https://www.tryesi.com/auth/callback",
  "https://www.tryesi.com/**",
  "https://p4x2q8.tryesi.com/auth/callback",
  "https://p4x2q8.tryesi.com/**",
  "https://ii.tryesi.com/auth/callback",
  "https://ii.tryesi.com/auth/callback?intent=login",
  "https://ii.tryesi.com/auth/callback?intent=signup",
  "https://ii.tryesi.com/**",
  "https://vault.tryesi.com/auth/callback",
  "https://vault.tryesi.com/auth/callback?intent=login",
  "https://vault.tryesi.com/auth/callback?intent=signup",
  "https://vault.tryesi.com/**",
];

const remoteCommands = [
  "set -e",
  "ENV=/opt/esi-supabase/.env",
  'sudo cp "$ENV" "$ENV.bak.$(date +%Y%m%d%H%M%S)"',
  `NEED='${REQUIRED_MAIN.join(",")}'`,
  'CUR=$(sudo grep -E \'^ADDITIONAL_REDIRECT_URLS_MAIN=\' "$ENV" | cut -d= -f2- || true)',
  'MERGED="$CUR"',
  'IFS=\',\' read -ra PARTS <<< "$NEED"',
  'for p in "${PARTS[@]}"; do',
  '  p=$(echo "$p" | xargs)',
  '  [ -z "$p" ] && continue',
  '  case ",$MERGED," in',
  '    *",$p,"*) ;;',
  '    *) MERGED="${MERGED},${p}" ;;',
  "  esac",
  "done",
  'MERGED=$(echo "$MERGED" | sed \'s/^,//\' | sed \'s/,,*/,/g\')',
  'sudo sed -i "s|^ADDITIONAL_REDIRECT_URLS_MAIN=.*|ADDITIONAL_REDIRECT_URLS_MAIN=${MERGED}|" "$ENV"',
  'if sudo grep -q "^SITE_URL_MAIN=" "$ENV"; then sudo sed -i "s|^SITE_URL_MAIN=.*|SITE_URL_MAIN=https://esixvv.com|" "$ENV"; else echo "SITE_URL_MAIN=https://esixvv.com" | sudo tee -a "$ENV" >/dev/null; fi',
  "cd /opt/esi-supabase",
  "sudo docker compose up -d --force-recreate auth-main",
  "sleep 2",
  "sudo docker exec esi-supabase-auth-main-1 printenv GOTRUE_URI_ALLOW_LIST",
];

function main() {
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-gotrue-redirects.json");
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

  for (let i = 0; i < 30; i++) {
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
    console.log(body.StandardOutputContent || "");
    if (body.StandardErrorContent) console.error(body.StandardErrorContent);
    if (body.Status !== "Success") process.exit(1);
    console.log("Updated ADDITIONAL_REDIRECT_URLS_MAIN and restarted auth-main.");
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
