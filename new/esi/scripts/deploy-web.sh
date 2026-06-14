#!/usr/bin/env bash
# Deploy Esi web to Vercel. Usage: ./scripts/deploy-web.sh <test|main>
set -euo pipefail

ENV="${1:-main}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "[deploy-web] Deploying env=$ENV from $ROOT"
if [[ -z "${VERCEL_TOKEN:-}" ]]; then
  echo "[deploy-web] Set VERCEL_TOKEN or run 'vercel login' first."
fi

npx vercel deploy --prod --yes

echo "[deploy-web] Verify /api/ooo/session returns 401 or 200 (not 404)."
