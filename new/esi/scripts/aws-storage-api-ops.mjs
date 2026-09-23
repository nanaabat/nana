#!/usr/bin/env node
/**
 * Supabase Storage API containers on the AWS box (esi-supabase-storage-1 / -main-1).
 *
 * Usage:
 *   node scripts/aws-storage-api-ops.mjs --inspect
 *   node scripts/aws-storage-api-ops.mjs --set-image v1.70.7
 *
 * --inspect   read-only: compose file image lines, container status, last log lines,
 *             storage.migrations head on both DBs.
 * --set-image rewrite the storage-api image tag in the compose file, recreate only the
 *             storage services, then print status + logs. The DB decides the tag:
 *             storage.migrations max id must match the image's tenant migrations.
 *
 * Needs AWS CLI + SSM. Never prints DB passwords.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const INSTANCE_ID = process.argv.includes("--instance-id")
  ? process.argv[process.argv.indexOf("--instance-id") + 1]
  : process.env.ESI_SUPABASE_AWS_INSTANCE_ID || "i-09370716d37d97e1f";

const REGION = process.argv.includes("--region")
  ? process.argv[process.argv.indexOf("--region") + 1]
  : process.env.AWS_REGION || "us-east-2";

const SET_IMAGE = process.argv.includes("--set-image")
  ? String(process.argv[process.argv.indexOf("--set-image") + 1] || "").trim()
  : "";

if (SET_IMAGE && !/^v\d+\.\d+\.\d+$/.test(SET_IMAGE)) {
  console.error("--set-image expects a tag like v1.70.7");
  process.exit(2);
}

const MIG_SQL =
  "select max(id) as last_id, (select name from storage.migrations order by id desc limit 1) as last_name from storage.migrations;";

const common = [
  "set -uo pipefail",
  "ENV=/opt/esi-supabase/.env",
  "COMPOSE_DIR=/opt/esi-supabase",
  "url_from_env() { sudo grep -E \"^$1=\" \"$ENV\" | head -1 | cut -d= -f2-; }",
  "run_psql() {",
  "  echo \"== $1 ==\"",
  "  if [ -z \"$2\" ]; then echo \"missing uri for $1\" >&2; return 0; fi",
  "  sudo docker run --rm postgres:15-alpine psql \"$2\" -v ON_ERROR_STOP=0 -c \"$3\" || true",
  "}",
  "compose_file() {",
  "  for f in \"$COMPOSE_DIR/docker-compose.yml\" \"$COMPOSE_DIR/docker-compose.yaml\" \"$COMPOSE_DIR/compose.yml\" \"$COMPOSE_DIR/compose.yaml\"; do",
  "    if sudo test -f \"$f\"; then echo \"$f\"; return 0; fi",
  "  done",
  "  sudo docker inspect esi-supabase-storage-main-1 --format '{{ index .Config.Labels \"com.docker.compose.project.config_files\" }}' 2>/dev/null | cut -d, -f1",
  "}",
  "status() {",
  "  echo '== storage containers =='",
  "  sudo docker ps -a --format '{{.Names}} {{.Image}} {{.Status}}' | grep -i storage || true",
  "}",
  "logs_tail() {",
  "  for c in esi-supabase-storage-1 esi-supabase-storage-main-1; do",
  "    echo \"== logs $c ==\"",
  "    sudo docker logs --tail 3 \"$c\" 2>&1 | sed -E 's/(password|secret|key)=[^ ]+/\\1=***/Ig' | cut -c1-300 || true",
  "  done",
  "}",
  "URL=$(url_from_env GOTRUE_DATABASE_URL)",
  "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
  "CF=$(compose_file)",
  "echo \"compose file: ${CF:-not found}\"",
  "if [ -n \"$CF\" ]; then echo '== compose image lines =='; sudo grep -nE 'image:|container_name:|^  [a-z][a-z0-9_-]*:$' \"$CF\" | grep -iE -B1 -A1 'storage' || true; fi",
  "echo '== compose labels on storage-main =='",
  "sudo docker inspect esi-supabase-storage-main-1 --format '{{ index .Config.Labels \"com.docker.compose.project\" }} / {{ index .Config.Labels \"com.docker.compose.service\" }} / {{ index .Config.Labels \"com.docker.compose.project.working_dir\" }}' 2>/dev/null || true",
  "if [ -n \"$CF\" ]; then echo '== compose storage services (secrets masked) =='; sudo awk '/^  [a-zA-Z][a-zA-Z0-9_-]*:$/{svc=$0} /storage-api/{print \"service:\" svc; p=1} p&&/^  [a-zA-Z][a-zA-Z0-9_-]*:$/&&$0!=svc{p=0} p{print}' \"$CF\" | sed -E 's/((KEY|SECRET|PASSWORD|JWT|TOKEN|DATABASE_URL)[A-Z0-9_]*[:=][[:space:]]*).*/\\1***/I' | head -90; fi",
  "if [ -n \"$CF\" ]; then echo \"storage services detected: [$(sudo awk '/^  [A-Za-z][A-Za-z0-9_-]*:/{s=$1; sub(/:.*/,\"\",s)} /^    image:[[:space:]]*supabase\\/storage-api/{if (s!=\"\") print s}' \"$CF\" | sort -u | xargs)]\"; fi",
  "echo '== docker compose availability + project view =='",
  "(sudo docker compose version || sudo docker-compose version) 2>&1 | head -2 || true",
  "(cd \"$(dirname \"$CF\")\" && sudo docker compose -f \"$CF\" ps --format '{{.Name}} {{.Service}} {{.Status}}' 2>&1 | head -20) || true",
  `run_psql esi-test-storage-migrations "$URL" ${JSON.stringify(MIG_SQL)}`,
  `run_psql esi-main-storage-migrations "$URL_MAIN" ${JSON.stringify(MIG_SQL)}`,
  "status",
];

const setImage = SET_IMAGE
  ? [
      `TAG=${JSON.stringify(SET_IMAGE)}`,
      "if [ -z \"$CF\" ]; then echo 'compose file not found' >&2; exit 1; fi",
      // Storage services in the compose file (the running containers were started outside
      // compose, so labels are empty; derive service names from the file itself).
      // HARD GUARD: compose up must always get explicit service names. An empty list would
      // force-recreate auth / kong / rest as well.
      "SVCS=$(sudo awk '/^  [A-Za-z][A-Za-z0-9_-]*:/{s=$1; sub(/:.*/,\"\",s)} /^    image:[[:space:]]*supabase\\/storage-api/{if (s!=\"\") print s}' \"$CF\" | sort -u | xargs)",
      "echo \"compose services: [$SVCS]\"",
      "if [ -z \"$SVCS\" ] || [ \"$(echo $SVCS | wc -w)\" -lt 1 ]; then echo 'no storage-api services found in compose; refusing to recreate' >&2; exit 1; fi",
      "for s in $SVCS; do case \"$s\" in storage|storage-main) ;; *) echo \"unexpected service name '$s'; refusing\" >&2; exit 1;; esac; done",
      "sudo cp \"$CF\" \"$CF.bak-$(date +%s)\"",
      "sudo sed -i -E \"s#(image:[[:space:]]*supabase/storage-api:)[A-Za-z0-9._-]+#\\1${TAG}#g\" \"$CF\"",
      "echo '== compose image lines after =='",
      "sudo grep -nE 'supabase/storage-api' \"$CF\" || true",
      "cd \"$(dirname \"$CF\")\"",
      "if sudo docker compose version >/dev/null 2>&1; then DC='sudo docker compose'; else DC='sudo docker-compose'; fi",
      "$DC -f \"$CF\" pull $SVCS",
      // Move the hand-made containers aside (rollback stays possible), then let compose own them
      // so kong resolves the service aliases again.
      "TS=$(date +%s)",
      "for c in esi-supabase-storage-1 esi-supabase-storage-main-1; do",
      "  if sudo docker inspect \"$c\" >/dev/null 2>&1; then",
      "    sudo docker stop \"$c\" >/dev/null 2>&1 || true",
      "    sudo docker rename \"$c\" \"$c-old-$TS\" || true",
      "  fi",
      "done",
      "$DC -f \"$CF\" up -d --no-deps --force-recreate $SVCS",
      "sleep 30",
      "status",
      "logs_tail",
      "echo '== kong -> storage resolution =='",
      "for k in esi-supabase-kong-1:storage esi-supabase-kong-main-1:storage-main; do",
      "  kc=${k%%:*}; svc=${k##*:}",
      "  echo -n \"$kc -> $svc: \"",
      "  sudo docker exec \"$kc\" sh -c \"getent hosts $svc >/dev/null 2>&1 && echo resolves || (nslookup $svc >/dev/null 2>&1 && echo resolves || echo NO)\" || echo 'exec failed'",
      "done",
      "echo '== storage health (inside container network) =='",
      "for c in esi-supabase-storage-1 esi-supabase-storage-main-1; do",
      "  echo -n \"$c: \"",
      "  sudo docker run --rm --network \"container:$c\" curlimages/curl:8.10.1 -s -o /dev/null -w '%{http_code}\\n' http://localhost:5000/status || echo 'probe failed'",
      "done",
    ]
  : ["logs_tail"];

const remoteCommands = [...common, ...setImage, "echo DONE"];

function main() {
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-storage-ops.json");
  fs.writeFileSync(
    paramsPath,
    JSON.stringify({
      DocumentName: "AWS-RunShellScript",
      InstanceIds: [INSTANCE_ID],
      Parameters: { commands: remoteCommands, executionTimeout: ["900"] },
    }),
  );

  console.log(SET_IMAGE ? `Setting storage-api image to ${SET_IMAGE} via SSM` : "Inspecting storage-api via SSM (read-only)");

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

  for (let i = 0; i < 150; i++) {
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
    const mask = (s) => (s || "").replace(/postgresql:\/\/[^@\s]+@/g, "postgresql://***@");
    if (body.StandardOutputContent) console.log(mask(body.StandardOutputContent));
    if (body.StandardErrorContent) console.error(mask(body.StandardErrorContent));
    if (body.Status !== "Success") process.exit(1);
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
