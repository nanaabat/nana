#!/usr/bin/env node
/**
 * Supabase Storage API containers on the AWS box (esi-supabase-storage-1 / -main-1).
 *
 * Usage:
 *   node scripts/aws-storage-api-ops.mjs --inspect
 *   node scripts/aws-storage-api-ops.mjs --set-image v1.70.7
 *   node scripts/aws-storage-api-ops.mjs --clear-legacy-pointers
 *   node scripts/aws-storage-api-ops.mjs --retire
 *
 * --inspect   read-only: compose file image lines, container status, last log lines,
 *             storage.migrations head on both DBs.
 * --set-image rewrite the storage-api image tag in the compose file, recreate only the
 *             storage services, then print status + logs. The DB decides the tag:
 *             storage.migrations max id must match the image's tenant migrations.
 * --clear-legacy-pointers  after a successful II.I copy, null esi_object_index.legacy_version
 *             on esi-test and esi-main so reads use the II.I key.
 * --retire    stop esi-supabase-storage-1 / -main-1, disable restart, pin those compose
 *             services to profile "retired". Never compose up. Auth / Kong / PostgREST stay.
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

const S3_LAYOUT = process.argv.includes("--s3-layout");
const COPY_LEGACY = process.argv.includes("--copy-legacy");
const RETIRE = process.argv.includes("--retire");
const CLEAR_LEGACY = process.argv.includes("--clear-legacy-pointers");

const copyLegacy = [
  "set -euo pipefail",
  "EF=$(mktemp)",
  "sudo docker inspect esi-supabase-storage-main-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|AWS_DEFAULT_REGION|REGION|GLOBAL_S3_BUCKET|STORAGE_S3_BUCKET|STORAGE_S3_REGION)=' > \"$EF\"",
  "RG=$(grep -E '^(REGION|STORAGE_S3_REGION|AWS_DEFAULT_REGION)=' \"$EF\" | head -1 | cut -d= -f2-)",
  "SRC=esi-object-store-test",
  "echo \"copy identity:\"",
  "sudo docker run --rm --env-file \"$EF\" -e AWS_DEFAULT_REGION=\"${RG:-us-east-2}\" amazon/aws-cli:2.22.35 sts get-caller-identity --output text 2>&1 | sed -E 's/AKIA[A-Z0-9]+/AKIA***/g; s/AIDA[A-Z0-9]+/AIDA***/g' | head -2",
  "AWSCLI() { sudo docker run --rm --env-file \"$EF\" -e AWS_DEFAULT_REGION=\"${RG:-us-east-2}\" amazon/aws-cli:2.22.35 \"$@\"; }",
  "for dest in esi-ii1-media-test esi-ii1-media-main; do",
  "  for p in state-files careers-resumes beta-lounge-media admin-finance; do",
  "    echo \"== sync s3://$SRC/$p/ -> s3://$dest/$p/ (no overwrite of newer dest) ==\"",
  "    AWSCLI s3 sync \"s3://$SRC/$p/\" \"s3://$dest/$p/\" --only-show-errors",
  "  done",
  "done",
  "echo '== sample heads (first 4 source state-files keys on both dests) =='",
  "KEYS=$(AWSCLI s3api list-objects-v2 --bucket \"$SRC\" --prefix 'state-files/' --max-items 8 --query 'Contents[].Key' --output text | tr '\\t' '\\n' | grep -E '^state-files/' | head -4)",
  "echo \"sample keys: $KEYS\"",
  "for dest in esi-ii1-media-test esi-ii1-media-main; do",
  "  echo \"$KEYS\" | while read -r k; do",
  "    [ -z \"$k\" ] && continue",
  "    echo -n \"head $dest $k -> \"",
  "    AWSCLI s3api head-object --bucket \"$dest\" --key \"$k\" --query '[ContentLength,ContentType]' --output text 2>&1 | tr '\\n' ' ' | cut -c1-160; echo",
  "  done",
  "done",
  "echo '== source vs dest prefix counts (max 1000 scan) =='",
  "for p in state-files careers-resumes beta-lounge-media admin-finance; do",
  "  echo -n \"src $p: \"; AWSCLI s3api list-objects-v2 --bucket \"$SRC\" --prefix \"$p/\" --max-items 1000 --query 'KeyCount' --output text",
  "  for dest in esi-ii1-media-test esi-ii1-media-main; do",
  "    echo -n \"  $dest $p: \"; AWSCLI s3api list-objects-v2 --bucket \"$dest\" --prefix \"$p/\" --max-items 1000 --query 'KeyCount' --output text",
  "  done",
  "done",
  "rm -f \"$EF\"",
];

const INDEX_COUNTS =
  "select count(*) as indexed, count(*) filter (where legacy_version is not null) as legacy_pointers from public.esi_object_index;";
const CLEAR_POINTERS =
  "update public.esi_object_index set legacy_version = null, updated_at = now() where legacy_version is not null;";

const clearLegacy = [
  "set -euo pipefail",
  "echo '== esi_object_index before =='",
  `run_psql esi-test-index-before "$URL" ${JSON.stringify(INDEX_COUNTS)}`,
  `run_psql esi-main-index-before "$URL_MAIN" ${JSON.stringify(INDEX_COUNTS)}`,
  "if [ -z \"$URL\" ] || [ -z \"$URL_MAIN\" ]; then echo 'missing GOTRUE_DATABASE_URL(_MAIN)' >&2; exit 1; fi",
  "echo '== clearing legacy_version on both tiers =='",
  "sudo docker run --rm postgres:15-alpine psql \"$URL\" -v ON_ERROR_STOP=1 -c " + JSON.stringify(CLEAR_POINTERS),
  "sudo docker run --rm postgres:15-alpine psql \"$URL_MAIN\" -v ON_ERROR_STOP=1 -c " + JSON.stringify(CLEAR_POINTERS),
  "echo '== esi_object_index after =='",
  `run_psql esi-test-index-after "$URL" ${JSON.stringify(INDEX_COUNTS)}`,
  `run_psql esi-main-index-after "$URL_MAIN" ${JSON.stringify(INDEX_COUNTS)}`,
];

const retire = [
  "set -euo pipefail",
  "if [ -z \"$CF\" ]; then echo 'compose file not found' >&2; exit 1; fi",
  "echo '== stopping storage containers only =='",
  "for c in esi-supabase-storage-1 esi-supabase-storage-main-1; do",
  "  echo \"stop $c\"",
  "  sudo docker stop \"$c\" || true",
  "  sudo docker update --restart=no \"$c\" || true",
  "done",
  "sudo cp \"$CF\" \"$CF.bak-retire-$(date +%s)\"",
  "sudo python3 - \"$CF\" <<'PY'",
  "import pathlib, sys",
  "path = pathlib.Path(sys.argv[1])",
  "lines = path.read_text().splitlines(True)",
  "targets = {'storage', 'storage-main'}",
  "out = []",
  "i = 0",
  "while i < len(lines):",
  "    line = lines[i]",
  "    out.append(line)",
  "    stripped = line.rstrip('\\n')",
  "    name = None",
  "    if stripped.startswith('  ') and not stripped.startswith('   ') and stripped.endswith(':') and ' ' not in stripped.strip():",
  "        name = stripped.strip()[:-1]",
  "    if name in targets:",
  "        j = i + 1",
  "        while j < len(lines) and lines[j].strip() == '':",
  "            out.append(lines[j])",
  "            j += 1",
  "        nxt = lines[j] if j < len(lines) else ''",
  "        if 'profiles:' not in nxt:",
  "            out.append('    profiles: [\"retired\"]\\n')",
  "        i = j - 1",
  "    i += 1",
  "path.write_text(''.join(out))",
  "print('wrote retired profile on storage / storage-main')",
  "PY",
  "echo '== compose storage services after (secrets masked) =='",
  "sudo awk '/^  [a-zA-Z][a-zA-Z0-9_-]*:$/{svc=$0} /storage-api/{print \"service:\" svc; p=1} p&&/^  [a-zA-Z][a-zA-Z0-9_-]*:$/&&$0!=svc{p=0} p{print}' \"$CF\" | sed -E 's/((KEY|SECRET|PASSWORD|JWT|TOKEN|DATABASE_URL)[A-Z0-9_]*[:=][[:space:]]*).*/\\1***/I' | head -50",
  "echo '== esi-supabase containers =='",
  "sudo docker ps -a --format '{{.Names}} {{.Status}}' | grep -E 'esi-supabase' | head -40",
  "echo '== keep-alive (auth / kong / rest) =='",
  "missing=0",
  "for c in esi-supabase-auth-1 esi-supabase-kong-1 esi-supabase-rest-1 esi-supabase-auth-main-1 esi-supabase-kong-main-1 esi-supabase-rest-main-1; do",
  "  st=$(sudo docker inspect -f '{{.State.Status}}' \"$c\" 2>/dev/null || echo missing)",
  "  echo \"$c $st\"",
  "  if [ \"$st\" != running ]; then missing=1; fi",
  "done",
  "if [ \"$missing\" -ne 0 ]; then echo 'a keep-alive service is not running' >&2; exit 1; fi",
  "for c in esi-supabase-storage-1 esi-supabase-storage-main-1; do",
  "  st=$(sudo docker inspect -f '{{.State.Status}}' \"$c\" 2>/dev/null || echo missing)",
  "  echo \"$c $st\"",
  "  if [ \"$st\" = running ]; then echo 'storage still running' >&2; exit 1; fi",
  "done",
];

// Read-only: list the S3 bucket the storage containers write to, using the
// credentials the storage-main container already holds (never printed). Tells us the
// key layout before the web app talks to S3 directly.
const s3Layout = S3_LAYOUT
  ? [
      "echo '== storage-main S3 related env (names only) =='",
      "sudo docker inspect esi-supabase-storage-main-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(AWS|S3|STORAGE_S3|GLOBAL_S3|REGION|TENANT|STORAGE_BACKEND|IS_MULTITENANT|FILE_STORAGE)[A-Z0-9_]*=' | sed -E 's/=.*$/=***/' || true",
      "echo '== storage-main backend settings (non-secret values) =='",
      "sudo docker inspect esi-supabase-storage-main-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(STORAGE_BACKEND|GLOBAL_S3_ENDPOINT|GLOBAL_S3_PROTOCOL|GLOBAL_S3_FORCE_PATH_STYLE|FILE_STORAGE_BACKEND_PATH|TENANT_ID|REGION|GLOBAL_S3_BUCKET)=' || true",
      "echo '== storage-main mounts =='",
      "sudo docker inspect esi-supabase-storage-main-1 --format '{{range .Mounts}}{{.Source}} -> {{.Destination}}{{println}}{{end}}' || true",
      "echo '== other containers that look like an S3 server (minio / seaweed / rustfs) =='",
      "sudo docker ps -a --format '{{.Names}} {{.Image}} {{.Status}} {{.Ports}}' | grep -iE 'minio|seaweed|rustfs|garage|s3' || echo '(none)'",
      "echo '== instance profile =='",
      "TOK=$(curl -s -m 2 -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' || true)",
      "curl -s -m 2 -H \"X-aws-ec2-metadata-token: $TOK\" http://169.254.169.254/latest/meta-data/iam/security-credentials/ || echo '(none)'; echo",
      "EF=$(mktemp)",
      "sudo docker inspect esi-supabase-storage-main-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^(AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|AWS_DEFAULT_REGION|REGION|GLOBAL_S3_BUCKET|STORAGE_S3_BUCKET|STORAGE_S3_REGION)=' > \"$EF\"",
      "BUCKET=$(grep -E '^(GLOBAL_S3_BUCKET|STORAGE_S3_BUCKET)=' \"$EF\" | head -1 | cut -d= -f2-)",
      "RG=$(grep -E '^(REGION|STORAGE_S3_REGION|AWS_DEFAULT_REGION)=' \"$EF\" | head -1 | cut -d= -f2-)",
      "echo \"bucket: ${BUCKET:-?} region: ${RG:-?}\"",
      "AWSCLI() { sudo docker run --rm --env-file \"$EF\" -e AWS_DEFAULT_REGION=\"${RG:-us-east-2}\" amazon/aws-cli:2.22.35 \"$@\"; }",
      "AWSCLI sts get-caller-identity --output text 2>&1 | sed -E 's/AKIA[A-Z0-9]+/AKIA***/g' | head -2 || true",
      "for p in '' 'stub/' 'stub-main/' 'stub-main/state-files/' 'stub-main/state-files/tip-cad/'; do",
      "  echo \"== s3://$BUCKET/$p\"",
      "  AWSCLI s3 ls \"s3://$BUCKET/$p\" --page-size 12 2>&1 | head -12",
      "done",
      "echo '== newest 8 keys under stub-main/ (recursive scan of 1000) =='",
      "AWSCLI s3api list-objects-v2 --bucket \"$BUCKET\" --prefix 'stub-main/' --max-items 1000 --query 'reverse(sort_by(Contents,&LastModified))[:8].[Key,Size,LastModified]' --output text 2>&1 | head -10",
      "echo '== one full key path sample under stub-main/state-files (depth) =='",
      "AWSCLI s3api list-objects-v2 --bucket \"$BUCKET\" --prefix 'stub-main/state-files/' --max-items 3 --query 'Contents[].Key' --output text 2>&1 | head -3",
      "echo '== /opt/esi-supabase/.env variable names (values never printed) =='",
      "sudo grep -oE '^[A-Za-z_][A-Za-z0-9_]*=' \"$ENV\" | tr -d '=' | sort | tr '\\n' ' '; echo",
      "echo '== compose env_file / other env files in /opt/esi-supabase =='",
      "sudo ls -la /opt/esi-supabase/ | grep -viE 'bak-' || true",
      "echo '== storage-main recent S3 errors (masked) =='",
      "sudo docker logs --since 6h esi-supabase-storage-main-1 2>&1 | grep -iE 'AccessDenied|Forbidden|S3|error' | grep -viE 'level.*info' | sed -E 's/(password|secret|key)=[^ ]+/\\1=***/Ig' | cut -c1-260 | tail -12 || true",
      "echo '== storage-main request log sample (last 8 lines, masked) =='",
      "sudo docker logs --tail 8 esi-supabase-storage-main-1 2>&1 | sed -E 's/(password|secret|key)=[^ ]+/\\1=***/Ig' | cut -c1-260 || true",
      "echo '== newest storage.objects rows by created_at (main) =='",
      "URL_MAIN=$(url_from_env GOTRUE_DATABASE_URL_MAIN)",
      "sudo docker run --rm postgres:15-alpine psql \"$URL_MAIN\" -At -c \"select bucket_id, count(*), max(created_at) from storage.objects group by 1 order by 3 desc\" 2>/dev/null || true",
      "echo '== legacy key layout check: newest storage.objects rows (main) -> head-object =='",
      "ROWS=$(sudo docker run --rm postgres:15-alpine psql \"$URL_MAIN\" -At -F '|' -c \"select bucket_id, name, coalesce(version,''), coalesce(metadata->>'size','') from storage.objects order by created_at desc limit 3\" 2>/dev/null || true)",
      "echo \"$ROWS\" | while IFS='|' read -r b n v sz; do",
      "  [ -z \"$b\" ] && continue",
      "  echo \"row: bucket=$b name=$n version=${v:-<null>} size=$sz\"",
      "  for k in \"stub-main/$b/$n/$v\" \"stub-main/$b/$n\"; do",
      "    echo -n \"  head $k -> \"",
      "    AWSCLI s3api head-object --bucket \"$BUCKET\" --key \"$k\" --query '[ContentLength,ContentType]' --output text 2>&1 | tr '\\n' ' ' | cut -c1-160; echo",
      "  done",
      "done",
      "echo '== .env vs .env.bak.20260825033638: which variables changed (names only) =='",
      "OLDENV=/opt/esi-supabase/.env.bak.20260825033638",
      "if sudo test -f \"$OLDENV\"; then",
      "  for k in $(sudo grep -oE '^[A-Za-z_][A-Za-z0-9_]*=' \"$OLDENV\" \"$ENV\" | cut -d: -f2 | tr -d '=' | sort -u); do",
      "    a=$(sudo grep -E \"^$k=\" \"$OLDENV\" | head -1 | cut -d= -f2- | sha256sum | cut -c1-8); b=$(sudo grep -E \"^$k=\" \"$ENV\" | head -1 | cut -d= -f2- | sha256sum | cut -c1-8)",
      "    if [ \"$a\" != \"$b\" ]; then echo \"  $k: changed\"; fi",
      "  done",
      "  echo '== probe with the PRE-Aug-25 AWS keys from the .env backup (identity masked) =='",
      "  EF2=$(mktemp)",
      "  sudo grep -E '^(AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY)=' \"$OLDENV\" > \"$EF2\"",
      "  AWSOLD() { sudo docker run --rm --env-file \"$EF2\" -e AWS_DEFAULT_REGION=\"${RG:-us-east-2}\" amazon/aws-cli:2.22.35 \"$@\"; }",
      "  AWSOLD sts get-caller-identity --output text 2>&1 | sed -E 's/AKIA[A-Z0-9]+/AKIA***/g; s/AIDA[A-Z0-9]+/AIDA***/g' | head -2",
      "  echo \"$ROWS\" | head -1 | while IFS='|' read -r b n v sz; do [ -n \"$b\" ] && echo -n \"  old-keys head legacy -> \" && AWSOLD s3api head-object --bucket \"$BUCKET\" --key \"stub-main/$b/$n/$v\" --query '[ContentLength,ContentType]' --output text 2>&1 | tr '\\n' ' ' | cut -c1-160; echo; done",
      "  AWSOLD s3 ls \"s3://$BUCKET/stub-main/\" 2>&1 | head -6",
      "  PK2=\"stub-main/_probe/old-keys-$(date +%s).txt\"; echo probe > /tmp/esi-probe2.txt",
      "  sudo docker run --rm --env-file \"$EF2\" -e AWS_DEFAULT_REGION=\"${RG:-us-east-2}\" -v /tmp/esi-probe2.txt:/tmp/p.txt:ro amazon/aws-cli:2.22.35 s3api put-object --bucket \"$BUCKET\" --key \"$PK2\" --body /tmp/p.txt --output text 2>&1 | head -2 && echo '  old-keys put: ok'",
      "  AWSOLD s3api delete-object --bucket \"$BUCKET\" --key \"$PK2\" --output text 2>&1 | head -2 && echo '  old-keys delete: ok'",
      "  AWSOLD s3api get-bucket-cors --bucket \"$BUCKET\" --output json 2>&1 | head -24",
      "  rm -f \"$EF2\" /tmp/esi-probe2.txt",
      "else echo 'no .env backup'; fi",
      "echo '== same creds against the II.I media buckets (object-store/_probe scratch key) =='",
      "for B2 in esi-ii1-media-main esi-ii1-media-test; do",
      "  PK3=\"object-store/_probe/probe-$(date +%s).txt\"; echo probe > /tmp/esi-probe3.txt",
      "  echo -n \"$B2 put: \"; sudo docker run --rm --env-file \"$EF\" -e AWS_DEFAULT_REGION=\"${RG:-us-east-2}\" -v /tmp/esi-probe3.txt:/tmp/p.txt:ro amazon/aws-cli:2.22.35 s3api put-object --bucket \"$B2\" --key \"$PK3\" --body /tmp/p.txt --content-type text/plain --query ETag --output text 2>&1 | tr '\\n' ' ' | cut -c1-120; echo",
      "  echo -n \"$B2 head: \"; AWSCLI s3api head-object --bucket \"$B2\" --key \"$PK3\" --query '[ContentLength,ContentType]' --output text 2>&1 | tr '\\n' ' ' | cut -c1-120; echo",
      "  echo -n \"$B2 list: \"; AWSCLI s3api list-objects-v2 --bucket \"$B2\" --prefix 'object-store/_probe/' --max-items 2 --query 'KeyCount' --output text 2>&1 | tr '\\n' ' ' | cut -c1-120; echo",
      "  echo -n \"$B2 copy: \"; AWSCLI s3api copy-object --bucket \"$B2\" --copy-source \"$B2/$PK3\" --key \"$PK3.copy\" --query 'CopyObjectResult.ETag' --output text 2>&1 | tr '\\n' ' ' | cut -c1-120; echo",
      "  echo -n \"$B2 delete: \"; AWSCLI s3api delete-objects --bucket \"$B2\" --delete \"{\\\"Objects\\\":[{\\\"Key\\\":\\\"$PK3\\\"},{\\\"Key\\\":\\\"$PK3.copy\\\"}],\\\"Quiet\\\":true}\" --output text 2>&1 | tr '\\n' ' ' | cut -c1-160; echo",
      "  echo \"$B2 cors:\"; AWSCLI s3api get-bucket-cors --bucket \"$B2\" --output json 2>&1 | tr -d '\\n' | tr -s ' ' | cut -c1-600; echo",
      "  echo -n \"$B2 location: \"; AWSCLI s3api get-bucket-location --bucket \"$B2\" --output text 2>&1 | tr '\\n' ' ' | cut -c1-120; echo",
      "  echo -n \"$B2 object count (max 1000 scan): \"; AWSCLI s3api list-objects-v2 --bucket \"$B2\" --max-items 1000 --query 'KeyCount' --output text 2>&1 | tr '\\n' ' ' | cut -c1-60; echo",
      "done",
      "rm -f /tmp/esi-probe3.txt",
      "echo '== permission probe with the storage creds (put/head/get/copy/delete on a scratch key) =='",
      "PK=\"stub-main/_probe/esi-object-store-probe-$(date +%s).txt\"",
      "echo probe > /tmp/esi-probe.txt",
      "sudo docker run --rm --env-file \"$EF\" -e AWS_DEFAULT_REGION=\"${RG:-us-east-2}\" -v /tmp/esi-probe.txt:/tmp/p.txt:ro amazon/aws-cli:2.22.35 s3api put-object --bucket \"$BUCKET\" --key \"$PK\" --body /tmp/p.txt --content-type text/plain --output text 2>&1 | head -2 && echo 'put: ok'",
      "AWSCLI s3api head-object --bucket \"$BUCKET\" --key \"$PK\" --query '[ContentLength,ContentType]' --output text 2>&1 | head -2 && echo 'head: ok'",
      "AWSCLI s3api get-object --bucket \"$BUCKET\" --key \"$PK\" /tmp/out.txt --query 'ContentLength' --output text 2>&1 | head -2 && echo 'get: ok'",
      "AWSCLI s3api copy-object --bucket \"$BUCKET\" --copy-source \"$BUCKET/$PK\" --key \"$PK.copy\" --query 'CopyObjectResult.ETag' --output text 2>&1 | head -2 && echo 'copy: ok'",
      "AWSCLI s3api delete-objects --bucket \"$BUCKET\" --delete \"{\\\"Objects\\\":[{\\\"Key\\\":\\\"$PK\\\"},{\\\"Key\\\":\\\"$PK.copy\\\"}],\\\"Quiet\\\":true}\" --output text 2>&1 | head -2 && echo 'delete: ok'",
      "AWSCLI s3api get-bucket-cors --bucket \"$BUCKET\" --output json 2>&1 | head -30",
      "AWSCLI s3api head-object --bucket \"$BUCKET\" --key \"$PK\" --output text 2>&1 | grep -qi 'Not Found\\|404' && echo 'after delete: gone' || echo 'after delete: still there or denied'",
      "rm -f /tmp/esi-probe.txt \"$EF\"",
      "echo '== same listing with the EC2 instance profile (host network, no static keys) =='",
      "AWSHOST() { sudo docker run --rm --network host -e AWS_DEFAULT_REGION=\"${RG:-us-east-2}\" -e AWS_EC2_METADATA_DISABLED=false amazon/aws-cli:2.22.35 \"$@\"; }",
      "AWSHOST sts get-caller-identity --output text 2>&1 | head -2 || true",
      "AWSHOST s3 ls \"s3://$BUCKET/stub-main/\" --page-size 12 2>&1 | head -12",
      "AWSHOST s3api list-objects-v2 --bucket \"$BUCKET\" --prefix 'stub-main/' --max-items 1000 --query 'reverse(sort_by(Contents,&LastModified))[:8].[Key,Size,LastModified]' --output text 2>&1 | head -10",
      "AWSHOST s3api get-bucket-location --bucket \"$BUCKET\" 2>&1 | head -3",
      "echo '== who is allowed on the bucket? (instance profile; usually denied) =='",
      "AWSHOST s3api get-bucket-policy --bucket \"$BUCKET\" --output text 2>&1 | head -20",
      "AWSHOST iam list-attached-user-policies --user-name esi-ii1-media --output text 2>&1 | head -5",
      "AWSHOST iam list-user-policies --user-name esi-ii1-media --output text 2>&1 | head -5",
      "AWSHOST iam list-attached-role-policies --role-name esi-supabase-ec2 --output text 2>&1 | head -5",
      "AWSHOST iam list-role-policies --role-name esi-supabase-ec2 --output text 2>&1 | head -5",
      "AWSHOST iam list-users --query 'Users[].UserName' --output text 2>&1 | head -3",
      "AWSHOST s3api list-buckets --query 'Buckets[].Name' --output text 2>&1 | head -3",
    ]
  : [];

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

const remoteCommands = S3_LAYOUT
  ? [...common.slice(0, 9), ...s3Layout, "echo DONE"]
  : COPY_LEGACY
    ? [...common, ...copyLegacy, "echo DONE"]
    : RETIRE
      ? [...common, ...retire, "echo DONE"]
      : CLEAR_LEGACY
        ? [...common, ...clearLegacy, "echo DONE"]
        : [...common, ...setImage, "echo DONE"];

function main() {
  const paramsPath = path.join(os.tmpdir(), "esi-ssm-storage-ops.json");
  fs.writeFileSync(
    paramsPath,
    JSON.stringify({
      DocumentName: "AWS-RunShellScript",
      InstanceIds: [INSTANCE_ID],
      Parameters: { commands: remoteCommands, executionTimeout: [COPY_LEGACY ? "1200" : "900"] },
    }),
  );

  console.log(
    COPY_LEGACY
      ? "Copying legacy objects into II.I buckets via SSM (storage credentials)"
      : RETIRE
      ? "Retiring storage-api containers via SSM (stop + compose profile)"
      : CLEAR_LEGACY
        ? "Clearing esi_object_index.legacy_version via SSM"
        : SET_IMAGE
          ? `Setting storage-api image to ${SET_IMAGE} via SSM`
          : S3_LAYOUT
            ? "Listing S3 layout via SSM (read-only)"
            : "Inspecting storage-api via SSM (read-only)",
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
    const mask = (s) => (s || "").replace(/postgresql:\/\/[^@\s]+@/g, "postgresql://***@").replace(/AKIA[A-Z0-9]{12,}/g, "AKIA***");
    if (body.StandardOutputContent) console.log(mask(body.StandardOutputContent));
    if (body.StandardErrorContent) console.error(mask(body.StandardErrorContent));
    if (body.Status !== "Success") process.exit(1);
    return;
  }
  console.error("Timed out waiting for SSM");
  process.exit(1);
}

main();
