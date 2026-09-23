"""
Echo device lease client (Law 8). Canonical Python copy.

Use this in Blender addons, Raspberry Pi daemons, Andy / Isaac sims,
and any future host that is not .NET or CEP.

TypeScript source of truth: new/esi/lib/echo/echo-session-contract.ts
Stdlib only (urllib). No pip required.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Any, Mapping

HEADER = "x-echo-device-lease"
PATH = "/api/echo/device-lease"
SESSION_PATH = "/api/ooo/session"
TTL_MS = 30 * 24 * 60 * 60 * 1000


def _trim(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def has_live_device_lease(cfg: Mapping[str, Any] | None, now_ms: int | None = None) -> bool:
    if not cfg:
        return False
    lease = _trim(cfg.get("deviceLeaseToken"))
    if not lease:
        return False
    raw = _trim(cfg.get("deviceLeaseExpiresAt"))
    if not raw:
        return True
    if now_ms is None:
        now_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
    try:
        exp = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return True
    return int(exp.timestamp() * 1000) > now_ms


def auth_headers(cfg: Mapping[str, Any] | None, now_ms: int | None = None) -> dict[str, str]:
    headers: dict[str, str] = {}
    if not cfg:
        return headers
    lease = _trim(cfg.get("deviceLeaseToken"))
    if lease:
        headers[HEADER] = lease
    access = _trim(cfg.get("accessToken"))
    if not has_live_device_lease(cfg, now_ms) and access:
        headers["Authorization"] = f"Bearer {access}"
    return headers


def should_skip_gotrue_refresh(cfg: Mapping[str, Any] | None, now_ms: int | None = None) -> bool:
    return has_live_device_lease(cfg, now_ms)


def should_reissue_device_lease(
    lease_user_id: str | None,
    ticket_user_id: str | None,
) -> bool:
    """Law 8: a live GoTrue ticket may claim this PC when it differs from the permit."""
    lease = _trim(lease_user_id)
    ticket = _trim(ticket_user_id)
    if not ticket:
        return False
    if not lease:
        return True
    return lease != ticket


def esi_home() -> str:
    return os.path.join(os.path.expanduser("~"), ".esi")


def load_esi_config(profile_id: str | None = None) -> dict[str, Any]:
    home = esi_home()
    candidates = []
    if profile_id:
        candidates.append(os.path.join(home, "profiles", f"{profile_id}.json"))
    candidates.append(os.path.join(home, "config.json"))
    for path in candidates:
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8-sig") as fh:
            data = json.load(fh)
        if isinstance(data, dict):
            return data
    return {}


def issue_device_lease(app_url: str, access_token: str, device_id: str, timeout_sec: int = 20) -> dict[str, Any]:
    """First link only. Needs a live GoTrue JWT. Persist lease_token into ~/.esi after success."""
    url = app_url.rstrip("/") + PATH
    body = json.dumps({"device_id": device_id}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {access_token}",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_ooo_session(app_url: str, cfg: Mapping[str, Any], timeout_sec: int = 20) -> dict[str, Any]:
    url = app_url.rstrip("/") + SESSION_PATH
    headers = {"Accept": "application/json", **auth_headers(cfg)}
    req = urllib.request.Request(url, method="GET", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
            return {"ok": True, "status": resp.status, "session": payload}
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            session = json.loads(raw)
        except json.JSONDecodeError:
            session = None
        return {"ok": False, "status": err.code, "session": session}
