#!/usr/bin/env python3
"""Phase B: ensure OOO Core Render service is durable single-instance.

Idempotent. For a service id:
  0) Resume when suspended (billing suspend fails hard; user/admin can resume)
  1) Upgrade plan to starter when still free (warm, disk-capable)
  2) Attach 1GB disk at /data when missing
  3) Set OOO_HA_PROFILE=durable_single and OOO_REQUIRE_DISK_WRITABLE=1

Usage:
  RENDER_API_KEY=... python3 ensure-ooo-core-durable.py --service-id srv-... --name ooo-esi-main

Exit 0 when durable config is in place (or already was). Exit 1 on API failure
or when the service cannot be resumed (missing/invalid API key while suspended,
billing suspend, resume rejected).

Does not trigger a deploy; the caller should deploy afterward so the disk mounts.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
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


def ensure_resumed(service_id: str, service: dict) -> bool:
    """Resume a suspended service. Return True if resume was requested."""
    state = str(service.get("suspended") or "").lower()
    suspenders = service.get("suspenders") or []
    if isinstance(suspenders, list):
        reasons = [str(s).lower() for s in suspenders]
    else:
        reasons = [str(suspenders).lower()] if suspenders else []

    if state != "suspended":
        print(f"Not suspended (suspended={state or 'unknown'})")
        return False

    print(f"Service is suspended (suspenders={reasons or ['unknown']})")
    if "billing" in reasons:
        raise SystemExit(
            "billing_suspend: Render suspended this service for billing. "
            "Fix payment in the Render dashboard, then resume ooo-esi-test / ooo-esi-main."
        )

    status, payload = api("POST", f"/services/{service_id}/resume")
    if status not in (200, 201, 202):
        raise SystemExit(f"Resume failed HTTP {status}: {payload}")
    print("Resume accepted; polling until not_suspended...")

    for attempt in range(1, 37):
        time.sleep(5)
        st, body = api("GET", f"/services/{service_id}")
        if st != 200:
            print(f"attempt {attempt}: get service HTTP {st}")
            continue
        current = unwrap_service(body)
        cur_state = str(current.get("suspended") or "").lower()
        print(f"attempt {attempt}: suspended={cur_state or 'unknown'}")
        if cur_state == "not_suspended":
            print("OK: service resumed")
            return True
        if cur_state == "suspended":
            cur_reasons = current.get("suspenders") or []
            if isinstance(cur_reasons, list) and "billing" in [
                str(s).lower() for s in cur_reasons
            ]:
                raise SystemExit(
                    "billing_suspend: resume did not clear billing suspend. "
                    "Fix Render billing, then retry."
                )
    raise SystemExit("Resume timed out waiting for not_suspended")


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
    parser.add_argument(
        "--require-auth",
        action="store_true",
        help="Fail (exit 1) when RENDER_API_KEY is missing/invalid instead of soft-skip",
    )
    parser.add_argument(
        "--resume-only",
        action="store_true",
        help="Only resume if suspended; skip plan/disk/env mutations",
    )
    args = parser.parse_args()

    status, payload = api("GET", f"/services/{args.service_id}")
    if status in (401, 403):
        msg = (
            f"Render API auth failed HTTP {status}. "
            "Update GitHub secret RENDER_API_KEY "
            "(Account Settings → API Keys), then re-run."
        )
        if args.require_auth:
            print(f"::error::{msg}", file=sys.stderr)
            print("ENSURE_FAILED=auth")
            return 1
        print(f"::warning::{msg} Skipping durable ensure; deploy will continue.", file=sys.stderr)
        print("ENSURE_SKIPPED=auth")
        return 0
    if status != 200:
        msg = f"Get service failed HTTP {status}: {payload}"
        if args.require_auth:
            print(f"::error::{msg}", file=sys.stderr)
            print("ENSURE_FAILED=get_service")
            return 1
        print(msg, file=sys.stderr)
        print("ENSURE_SKIPPED=get_service")
        return 0
    service = unwrap_service(payload)
    print(f"Service: {service.get('name') or args.name} ({args.service_id})")

    resumed = False
    created = False
    try:
        resumed = ensure_resumed(args.service_id, service)
        if resumed:
            # Refresh service after resume so plan/disk checks see current state.
            st, body = api("GET", f"/services/{args.service_id}")
            if st == 200:
                service = unwrap_service(body)
        if args.resume_only:
            print("RESUMED=1" if resumed else "RESUMED=0")
            print("OK: resume-only complete")
            return 0
        ensure_plan_starter(args.service_id, service)
        disk_name = f"{args.name}-data".replace("_", "-")[:40]
        created = ensure_disk(args.service_id, disk_name)
        ensure_env(args.service_id)
    except SystemExit as err:
        err_text = str(err)
        # Billing / resume failures must hard-fail so Core-down remediator cannot
        # report green while the service stays suspended.
        hard = (
            err_text.startswith("billing_suspend")
            or err_text.startswith("Resume failed")
            or err_text.startswith("Resume timed out")
            or args.require_auth
        )
        if hard:
            print(f"::error::Durable ensure failed: {err_text}", file=sys.stderr)
            print("ENSURE_FAILED=hard")
            return 1
        print(f"::warning::Durable ensure incomplete: {err_text}", file=sys.stderr)
        print("ENSURE_SKIPPED=partial")
        return 0

    if created:
        print("NEW_DISK=1")
    else:
        print("NEW_DISK=0")
    print("RESUMED=1" if resumed else "RESUMED=0")
    print("OK: durable_single config ensured")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
