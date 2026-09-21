import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";
import {
  issueDeviceLease,
  readDeviceLeaseHeader,
  revokeDeviceLease,
  sanitizeDeviceId,
} from "@/lib/echo/device-lease";
import { ECHO_DEVICE_LEASE_TTL_MS } from "@/lib/echo/echo-session-contract";

/**
 * Issue or revoke an AWS Echo device lease.
 * POST requires a live GoTrue session (first link / Dood / Desk Connect).
 * After that, CAD remints Core with x-echo-device-lease and does not rotate GoTrue.
 */
export async function POST(request: Request) {
  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`echo-lease-issue:${ip}`, 20)) {
    return jsonError(request, 429, { code: "rate_limited", message: "Too many requests" });
  }

  const user = await getCurrentUser();
  if (!user?.id) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Sign in once to create this PC's Echo lease.",
    });
  }

  const body = (await request.json().catch(() => null)) as { device_id?: string } | null;
  const deviceId = sanitizeDeviceId(body?.device_id);
  if (!deviceId) {
    return jsonError(request, 400, {
      code: "device_id_required",
      message: "device_id is required.",
    });
  }

  const issued = await issueDeviceLease({
    userId: user.id,
    email: user.email,
    deviceId,
  });
  if (!issued) {
    return jsonError(request, 503, {
      code: "lease_unavailable",
      message: "Could not write Echo device lease on AWS. Retry Connect (dc).",
    });
  }

  return jsonOk(request, {
    lease_id: issued.lease_id,
    lease_token: issued.lease_token,
    expires_at: issued.expires_at,
    ttl_ms: ECHO_DEVICE_LEASE_TTL_MS,
  });
}

export async function DELETE(request: Request) {
  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`echo-lease-revoke:${ip}`, 20)) {
    return jsonError(request, 429, { code: "rate_limited", message: "Too many requests" });
  }

  const presented =
    readDeviceLeaseHeader(request.headers) ||
    String(
      ((await request.json().catch(() => null)) as { lease_token?: string } | null)?.lease_token ||
        "",
    ).trim();
  if (!presented) {
    return jsonError(request, 400, {
      code: "lease_token_required",
      message: "lease_token is required.",
    });
  }

  const ok = await revokeDeviceLease(presented);
  return jsonOk(request, { revoked: ok });
}
