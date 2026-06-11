#!/usr/bin/env bash
# Phase 0 demo script — runs once ooo-cli and ooo-api are implemented.
# Usage: ./scripts/demo-phase0.sh

set -euo pipefail

OOO_API="${OOO_API:-http://localhost:8080}"
PROJECT_NAME="${PROJECT_NAME:-demo-phase0}"

echo "OOO Phase 0 Demo"
echo "API: $OOO_API"
echo ""
echo "Steps (manual until CLI ships):"
echo "  1. ooo project create --name $PROJECT_NAME"
echo "  2. ooo record submit --file examples/submit-record-request.json"
echo "  3. ooo config get --at head --out /tmp/ooo-config.json"
echo "  4. ooo record submit --file examples/record-minimal.json"
echo "  5. ooo config diff --from <first-record> --to <second-record>"
echo ""
echo "See docs/implementation-plan.md for milestone details."
