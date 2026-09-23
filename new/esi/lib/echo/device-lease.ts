/**
 * AWS RDS Echo device leases. CAD parking permit, independent of GoTrue refresh.
 * @see echo-session-contract.ts
 */

import { createHash, randomBytes, timingSafeEqual } from "crypto";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { env } from "@/config/env";
import { resolveEchoProfileId } from "@/lib/echo/echo-host-profiles";
import {
  ECHO_DEVICE_LEASE_HEADER,
  ECHO_DEVICE_LEASE_TTL_MS,
  ECHO_DEVICE_LEASE_RENEW_REMAINING_MS,
} from "@/lib/echo/echo-session-contract";

export type EchoDeviceLeaseRow = {
  id: string;
  user_id: string;
  user_email: string | null;
  host_profile: string;
  device_id: string;
  expires_at: string;
};

function isMissingTable(message: string): boolean {
  return /echo_device_leases|does not exist/i.test(message);
}

export function hashDeviceLeaseToken(token: string): string {
  return createHash("sha256").update(token.trim(), "utf8").digest("hex");
}

export function mintDeviceLeaseToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sanitizeDeviceId(raw: string | null | undefined): string | null {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "")
    .slice(0, 80);
  return v.length >= 8 ? v : null;
}

export function hostProfileForThisApp(): string {
  return resolveEchoProfileId(env.NEXT_PUBLIC_APP_URL);
}

export function readDeviceLeaseHeader(
  headers: Headers | { get(name: string): string | null },
): string | null {
  const raw = headers.get(ECHO_DEVICE_LEASE_HEADER)?.trim();
  return raw && raw.length >= 16 && raw.length <= 256 ? raw : null;
}

function asUser(userId: string, email: string | null | undefined): User {
  const now = new Date().toISOString();
  return {
    id: userId,
    email: email ?? undefined,
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: now,
  } as User;
}

async function emailForUserId(userId: string, stored: string | null): Promise<string | null> {
  if (stored?.includes("@")) return stored;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return stored;
  try {
    const { data } = await admin.auth.admin.getUserById(userId);
    return data.user?.email?.trim() || stored;
  } catch {
    return stored;
  }
}

export async function issueDeviceLease(input: {
  userId: string;
  email?: string | null;
  deviceId: string;
}): Promise<{ lease_id: string; lease_token: string; expires_at: string } | null> {
  const deviceId = sanitizeDeviceId(input.deviceId);
  const userId = input.userId.trim();
  if (!deviceId || !userId) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const hostProfile = hostProfileForThisApp();
  const token = mintDeviceLeaseToken();
  const tokenHash = hashDeviceLeaseToken(token);
  const expiresAt = new Date(Date.now() + ECHO_DEVICE_LEASE_TTL_MS).toISOString();
  const email = input.email?.trim() || null;

  // Law 8: one parking permit per machine per host profile. Revoke every active
  // row for this device (any prior user) before minting for the signed-in account.
  const { error: revokeErr } = await admin
    .from("echo_device_leases")
    .update({ revoked_at: new Date().toISOString() })
    .eq("host_profile", hostProfile)
    .eq("device_id", deviceId)
    .is("revoked_at", null);
  if (revokeErr && !isMissingTable(revokeErr.message)) {
    console.error("[echo-device-lease] revoke prior failed", revokeErr.message.slice(0, 200));
  }
  if (revokeErr && isMissingTable(revokeErr.message)) return null;

  const { data, error } = await admin
    .from("echo_device_leases")
    .insert({
      user_id: userId,
      user_email: email,
      host_profile: hostProfile,
      device_id: deviceId,
      token_hash: tokenHash,
      expires_at: expiresAt,
    })
    .select("id, expires_at")
    .maybeSingle();

  if (error) {
    if (!isMissingTable(error.message)) {
      console.error("[echo-device-lease] insert failed", error.message.slice(0, 200));
    }
    return null;
  }
  if (!data?.id) return null;
  return { lease_id: data.id, lease_token: token, expires_at: data.expires_at ?? expiresAt };
}

export async function lookupDeviceLease(
  presentedToken: string,
): Promise<EchoDeviceLeaseRow | null> {
  const token = presentedToken.trim();
  if (!token) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const hash = hashDeviceLeaseToken(token);
  const hostProfile = hostProfileForThisApp();

  try {
    const { data, error } = await admin
      .from("echo_device_leases")
      .select("id, user_id, user_email, host_profile, device_id, expires_at, revoked_at")
      .eq("token_hash", hash)
      .eq("host_profile", hostProfile)
      .maybeSingle();
    if (error) {
      if (!isMissingTable(error.message)) {
        console.error("[echo-device-lease] lookup failed", error.message.slice(0, 200));
      }
      return null;
    }
    if (!data?.id || !data.user_id) return null;
    if (data.revoked_at) return null;
    const expires = data.expires_at ? Date.parse(String(data.expires_at)) : 0;
    if (!expires || expires < Date.now()) return null;

    const remaining = expires - Date.now();
    const nowIso = new Date().toISOString();
    const patch: Record<string, string> = { last_seen_at: nowIso };
    if (remaining <= ECHO_DEVICE_LEASE_RENEW_REMAINING_MS) {
      patch.expires_at = new Date(Date.now() + ECHO_DEVICE_LEASE_TTL_MS).toISOString();
    }
    void admin.from("echo_device_leases").update(patch).eq("id", data.id);

    return {
      id: data.id,
      user_id: data.user_id,
      user_email: data.user_email ?? null,
      host_profile: data.host_profile,
      device_id: data.device_id,
      expires_at: patch.expires_at ?? data.expires_at,
    };
  } catch (err) {
    console.error(
      "[echo-device-lease] lookup threw",
      err instanceof Error ? err.message.slice(0, 200) : "error",
    );
    return null;
  }
}

export async function revokeDeviceLease(presentedToken: string): Promise<boolean> {
  const token = presentedToken.trim();
  if (!token) return false;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { error } = await admin
    .from("echo_device_leases")
    .update({ revoked_at: new Date().toISOString() })
    .eq("token_hash", hashDeviceLeaseToken(token))
    .is("revoked_at", null);
  if (error && !isMissingTable(error.message)) {
    console.error("[echo-device-lease] revoke failed", error.message.slice(0, 200));
    return false;
  }
  return !error;
}

export async function resolveUserFromDeviceLease(
  presentedToken: string,
): Promise<User | null> {
  const row = await lookupDeviceLease(presentedToken);
  if (!row) return null;
  const email = await emailForUserId(row.user_id, row.user_email);
  return asUser(row.user_id, email);
}

export async function resolveUserFromDeviceLeaseHeaders(
  headers: Headers | { get(name: string): string | null },
): Promise<User | null> {
  const token = readDeviceLeaseHeader(headers);
  if (!token) return null;
  return resolveUserFromDeviceLease(token);
}

/** Timing-safe equality for same-length hashes. */
export function hashesMatch(a: string, b: string): boolean {
  try {
    const left = Buffer.from(a, "hex");
    const right = Buffer.from(b, "hex");
    if (left.length !== right.length || left.length === 0) return false;
    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

/**
 * Law 8 first-link / re-claim: a live GoTrue ticket may take this PC when it
 * differs from the parking permit user. No project-count vote.
 */
export function shouldReissueDeviceLease(input: {
  leaseUserId: string | null | undefined;
  ticketUserId: string | null | undefined;
}): boolean {
  const lease = String(input.leaseUserId ?? "").trim() || null;
  const ticket = String(input.ticketUserId ?? "").trim() || null;
  if (!ticket) return false;
  if (!lease) return true;
  return lease !== ticket;
}
