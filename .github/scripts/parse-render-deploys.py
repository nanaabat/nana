#!/usr/bin/env python3
"""Parse Render /v1/services/{id}/deploys JSON.

Modes (stdout):
  status   - latest deploy status (default; used by wait loop)
  live-id  - id of the most recent deploy with status=live
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


def load_rows(raw: str) -> list[Any]:
    try:
        data = json.loads(raw)
    except Exception:
        return []

    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        maybe = data.get("deploys") or data.get("items")
        if isinstance(maybe, list):
            return maybe
    return []


def as_deploy(row: Any) -> dict[str, Any] | None:
    if not isinstance(row, dict):
        return None
    d = row.get("deploy") if "deploy" in row else row
    return d if isinstance(d, dict) else None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "path",
        nargs="?",
        default="/tmp/render_deploys.json",
        help="Path to Render deploys JSON",
    )
    parser.add_argument(
        "--mode",
        choices=("status", "live-id"),
        default="status",
        help="What to print on stdout",
    )
    args = parser.parse_args()

    path = Path(args.path)
    raw = path.read_text(encoding="utf-8", errors="replace")
    rows = load_rows(raw)

    if not rows:
        if args.mode == "status":
            print("empty")
            print(raw[:800], file=sys.stderr)
        else:
            print("")
        return 0

    deploys: list[dict[str, Any]] = []
    for row in rows:
        d = as_deploy(row)
        if d is not None:
            deploys.append(d)

    if not deploys:
        if args.mode == "status":
            print("empty")
        else:
            print("")
        return 0

    if args.mode == "live-id":
        for d in deploys:
            if (d.get("status") or "") == "live" and d.get("id"):
                print(str(d["id"]))
                return 0
        print("")
        return 0

    # status (default)
    first = deploys[0]
    print(first.get("status") or "unknown")
    parts = []
    for i, dd in enumerate(deploys[:3]):
        c = dd.get("commit") if isinstance(dd.get("commit"), dict) else {}
        parts.append("[%d] %s %s" % (i, dd.get("status"), str(c.get("id") or "")[:12]))
    print(" | ".join(parts) if parts else "no rows", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
