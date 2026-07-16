#!/usr/bin/env python3
"""Parse Render /v1/services/{id}/deploys JSON; print status on stdout."""
from __future__ import annotations

import json
import sys
from pathlib import Path


def main() -> int:
    path = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/render_deploys.json")
    raw = path.read_text(encoding="utf-8", errors="replace")
    try:
        data = json.loads(raw)
    except Exception:
        print("parse_error")
        print(raw[:800], file=sys.stderr)
        return 0

    rows: list = []
    if isinstance(data, list):
        rows = data
    elif isinstance(data, dict):
        maybe = data.get("deploys") or data.get("items")
        if isinstance(maybe, list):
            rows = maybe
        else:
            print("empty")
            print(json.dumps(data)[:800], file=sys.stderr)
            return 0
    else:
        print("empty")
        return 0

    if not rows:
        print("empty")
        return 0

    first = rows[0]
    d = first.get("deploy") if isinstance(first, dict) and "deploy" in first else first
    if not isinstance(d, dict):
        print("empty")
        return 0

    print(d.get("status") or "unknown")
    parts = []
    for i, row in enumerate(rows[:3]):
        dd = row.get("deploy") if isinstance(row, dict) and "deploy" in row else row
        if not isinstance(dd, dict):
            continue
        c = dd.get("commit") if isinstance(dd.get("commit"), dict) else {}
        parts.append("[%d] %s %s" % (i, dd.get("status"), str(c.get("id") or "")[:12]))
    print(" | ".join(parts) if parts else "no rows", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
