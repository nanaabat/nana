#!/usr/bin/env bash
# MVP 0 API demo — requires curl and a running `ooo serve` or uses spawned server.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA_DIR="${OOO_DATA_DIR:-/tmp/ooo-api-data}"
PORT="${OOO_PORT:-18080}"
BASE="${OOO_API:-http://127.0.0.1:${PORT}}"
PROJECT_ID="${PROJECT_ID:-proj_01JYPROJ0001}"

cd "$ROOT"

echo "OOO MVP 0 API Demo"
echo "API: $BASE"
echo ""

if ! curl -sf "$BASE/health" >/dev/null 2>&1; then
  echo "Starting ooo serve on port $PORT..."
  cargo run -q -p ooo-cli -- serve --port "$PORT" --data-dir "$DATA_DIR" &
  SERVER_PID=$!
  trap 'kill $SERVER_PID 2>/dev/null || true' EXIT
  for _ in $(seq 1 30); do
    curl -sf "$BASE/health" >/dev/null 2>&1 && break
    sleep 1
  done
fi

curl -sf -X POST "$BASE/v1/projects" \
  -H 'content-type: application/json' \
  -d "{\"name\":\"demo-phase0\",\"project_id\":\"$PROJECT_ID\"}"

for f in bootstrap-record.json genesis-record.json record-minimal.json; do
  curl -sf -X POST "$BASE/v1/projects/$PROJECT_ID/records" \
    -H 'content-type: application/json' \
    -d @"$ROOT/examples/$f"
  echo "submitted: $f"
done

echo ""
echo "Configuration at head:"
curl -sf "$BASE/v1/projects/$PROJECT_ID/configuration?at=head" | head -c 500
echo ""
echo ""
echo "Done. See scripts/demo-phase0-api.ps1 on Windows."
