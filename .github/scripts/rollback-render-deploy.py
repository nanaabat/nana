#!/usr/bin/env python3
"""Roll a Render service back to a previous live deploy via API.

Usage:
  RENDER_API_KEY=... python3 rollback-render-deploy.py \\
    --service-id srv-... --deploy-id dep-...

Prints the HTTP status and response body. Exit 0 only on HTTP 201.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--service-id", required=True)
    parser.add_argument("--deploy-id", required=True)
    args = parser.parse_args()

    api_key = (os.environ.get("RENDER_API_KEY") or "").strip()
    if not api_key:
        print("Missing RENDER_API_KEY", file=sys.stderr)
        return 2

    url = f"https://api.render.com/v1/services/{args.service_id}/rollback"
    body = json.dumps({"deployId": args.deploy_id}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            raw = res.read().decode("utf-8", errors="replace")
            print(f"HTTP {res.status}")
            print(raw[:2000])
            return 0 if res.status == 201 else 1
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        print(f"HTTP {err.code}", file=sys.stderr)
        print(raw[:2000], file=sys.stderr)
        return 1
    except Exception as err:
        print(f"rollback request failed: {err}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
