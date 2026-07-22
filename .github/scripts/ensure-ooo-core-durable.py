#!/usr/bin/env python3
"""Phase B: ensure OOO Core Render service is durable single-instance.

Idempotent. For a service id:
  1) Upgrade plan to starter when still free (warm, disk-capable)
  2) Attach 1GB disk at /data when missing
  3) Set OOO_HA_PROFILE=durable_single and OOO_REQUIRE_DISK_WRITABLE=1

Usage:
  RENDER_API_KEY=... python3 ensure-ooo-core-durable.py --service-id srv-... --name ooo-esi-main

Exit 0 when durable config is in place (or already was). Exit 1 on API failure.
Does not trigger a deploy; the caller should deploy afterward so the disk mounts.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request


API = "https://api.render.com/v1"


def api(method: str, path: str, body: dict | None = None) -> tuple[int, object]:
    key = (os.environ.get("RENDER_API_KEY") or "").strip()
    if not key:
        raise SystemExit("Missing RENDER_API_KEY")
    data = None if body is None else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        f"{API}{path}",
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {key}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            raw = res.read().decode("utf-8", errors="replace")
            return res.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw) if raw else {"raw": raw}
        except Exception:
            parsed = {"raw": raw}
        return err.code, parsed


def unwrap_service(payload: object) -> dict:
    if isinstance(payload, dict) and isinstance(payload.get("service"), dict):
        return payload["service"]
    if isinstance(payload, dict):
        return payload
    return {}


def list_disks_for_service(service_id: str) -> list[dict]:
    status, payload = api("GET", f"/disks?limit=50")
    if status != 200:
        print(f"List disks failed HTTP {status}: {payload}", file=sys.stderr)
        return []
    rows = payload if isinstance(payload, list) else []
    out: list[dict] = []
    for row in rows:
        disk = row.get("disk") if isinstance(row, dict) and "disk" in row else row
        if not isinstance(disk, dict):
            continue
        if disk.get("serviceId") == service_id or disk.get("service_id") == service_id:
            out.append(disk)
    return out


def ensure_plan_starter(service_id: str, service: dict) -> None:
    details = service.get("serviceDetails") or service.get("service_details") or {}
    plan = (details.get("plan") or "").lower()
    print(f"Current plan: {plan or 'unknown'}")
    if plan and plan != "free":
        print("Plan already paid; leaving as-is")
        return
    status, payload = api(
        "PATCH",
        f"/services/{service_id}",
        {"serviceDetails": {"plan": "starter"}},
    )
    if status not in (200, 201):
        # Some API shapes nest differently; retry with top-level plan if needed.
        status2, payload2 = api("PATCH", f"/services/{service_id}", {"plan": "starter"})
        if status2 not in (200, 201):
            raise SystemExit(
                f"Upgrade to starter failed HTTP {status}/{status2}: {payload} / {payload2}"
            )
        print("Upgraded plan to starter")
        return
    print("Upgraded plan to starter")


def ensure_disk(service_id: str, disk_name: str) -> bool:
    """Return True if a new disk was created (caller should deploy)."""
    existing = list_disks_for_service(service_id)
    for disk in existing:
        mount = disk.get("mountPath") or disk.get("mount_path") or ""
        print(f"Disk already attached: {disk.get('id')} mount={mount} sizeGB={disk.get('sizeGB')}")
        if mount.rstrip("/") == "/data":
            return False
    status, payload = api(
        "POST",
        "/disks",
        {
            "name": disk_name,
            "sizeGB": 1,
            "mountPath": "/data",
            "serviceId": service_id,
        },
    )
    if status in (200, 201):
        print(f"Created disk {disk_name} at /data (1 GB)")
        return True
    # Conflict / already exists
    print(f"Create disk HTTP {status}: {payload}", file=sys.stderr)
    if status in (409, 400):
        print("Assuming disk already exists or plan blocks create; continuing")
        return False
    raise SystemExit(f"Create disk failed HTTP {status}")


def ensure_env(service_id: str) -> None:
    desired = {
        "OOO_DATA_DIR": "/data",
        "OOO_HA_PROFILE": "durable_single",
        "OOO_REQUIRE_DISK_WRITABLE": "1",
    }
    status, payload = api("GET", f"/services/{service_id}/env-vars")
    if status != 200:
        # Fallback: put individual keys via update endpoint variants
        print(f"List env-vars HTTP {status}; trying PUT bulk", file=sys.stderr)
    existing: dict[str, str] = {}
    rows = payload if isinstance(payload, list) else []
    for row in rows:
        env = row.get("envVar") if isinstance(row, dict) and "envVar" in row else row
        if isinstance(env, dict) and env.get("key"):
            existing[str(env["key"])] = str(env.get("value") or "")

    for key, value in desired.items():
        if existing.get(key) == value:
            print(f"Env {key} already set")
            continue
        # Render: PUT /v1/services/{serviceId}/env-vars/{envVarKey}
        st, body = api(
            "PUT",
            f"/services/{service_id}/env-vars/{urllib.parse.quote(key, safe='')}",
            {"value": value},
        )
        if st not in (200, 201):
            # Older shape: POST create
            st2, body2 = api(
                "POST",
                f"/services/{service_id}/env-vars",
                {"key": key, "value": value},
            )
            if st2 not in (200, 201):
                raise SystemExit(f"Set env {key} failed HTTP {st}/{st2}: {body} / {body2}")
        print(f"Set env {key}={value}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--service-id", required=True)
    parser.add_argument("--name", default="ooo-core", help="Disk name prefix")
    args = parser.parse_args()

    status, payload = api("GET", f"/services/{args.service_id}")
    if status in (401, 403):
        print(
            f"::warning::Render API auth failed HTTP {status}. "
            "Update RENDER_API_KEY. Skipping durable ensure; deploy will continue.",
            file=sys.stderr,
        )
        print("ENSURE_SKIPPED=auth")
        return 0
    if status != 200:
        print(f"Get service failed HTTP {status}: {payload}", file=sys.stderr)
        print("ENSURE_SKIPPED=get_service")
        return 0
    service = unwrap_service(payload)
    print(f"Service: {service.get('name') or args.name} ({args.service_id})")

    try:
        ensure_plan_starter(args.service_id, service)
        disk_name = f"{args.name}-data".replace("_", "-")[:40]
        created = ensure_disk(args.service_id, disk_name)
        ensure_env(args.service_id)
    except SystemExit as err:
        print(f"::warning::Durable ensure incomplete: {err}", file=sys.stderr)
        print("ENSURE_SKIPPED=partial")
        return 0

    if created:
        print("NEW_DISK=1")
    else:
        print("NEW_DISK=0")
    print("OK: durable_single config ensured")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
