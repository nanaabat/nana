/**
 * Echo Esi session contract - Law 8 (all CAD hosts).
 * @see ../../../ooo/docs/ooo-laws.md
 * @see ../../../ooo/docs/echo-host-contract.md
 * @see ./echo-host-profiles.ts
 */

import {
  ECHO_ACTIVE_PROFILE_KEY,
  ECHO_PROFILES_DIR_RELATIVE,
} from "@/lib/echo/echo-host-profiles";

/** Monotonic contract version - bump when renewal rules change. */
export const ECHO_SESSION_CONTRACT_VERSION = "1.5.0";

/** Proactive refresh when JWT exp is within this many seconds. */
export const ECHO_SESSION_PROACTIVE_REFRESH_SEC = 600;

/** CAD parking permit lifetime (Autodesk-style offline window). */
export const ECHO_DEVICE_LEASE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Extend the lease when remaining time drops to this (Rhino: refresh after ~10% used). */
export const ECHO_DEVICE_LEASE_RENEW_REMAINING_MS = Math.floor(ECHO_DEVICE_LEASE_TTL_MS * 0.9);

/** Header every host sends so APIs accept the lease without a live GoTrue JWT. */
export const ECHO_DEVICE_LEASE_HEADER = "x-echo-device-lease";

/**
 * What kind of machine holds the lease. Not a CAD ToolRef.
 * Raspberry Pi, a robot, and a laptop all use the same lease API.
 */
export const ECHO_DEVICE_KINDS = [
  "desktop",
  "cad-plugin",
  "headless",
  "raspberrypi",
  "robot",
  "simulator",
] as const;

export type EchoDeviceKind = (typeof ECHO_DEVICE_KINDS)[number];

export const ECHO_DEVICE_LEASE_PATH = "/api/echo/device-lease";

/** Local config path (Windows/macOS). Active session + activeProfile. */
export const ECHO_LOCAL_CONFIG_RELATIVE = ".esi/config.json";

/** Per-host auth under ~/.esi/profiles/{esi-test|tryesi}.json */
export const ECHO_LOCAL_PROFILES_DIR_RELATIVE = ECHO_PROFILES_DIR_RELATIVE;

export const ECHO_SESSION_REFRESH_PATH = "/api/desktop/auth/refresh";

/** Per-host lock so Rhino / Illustrator / Desk / Setup never rotate the same refresh together. */
export const ECHO_SESSION_REFRESH_LOCK_SUFFIX = ".refresh.lock";

export const ECHO_SESSION_STATUS_PATH = "/api/ooo/session";

/** Required keys in ~/.esi/config.json after Dood / first link. */
export const ECHO_SESSION_CONFIG_KEYS = [
  "appUrl",
  "accessToken",
  "refreshToken",
  ECHO_ACTIVE_PROFILE_KEY,
] as const;

/**
 * Human rule - duplicated in OOO Laws so every connector author sees the same bar.
 */
export const ECHO_SESSION_LAW_SUMMARY =
  "No expiration prompts: idle is not logout. The AWS device lease (parking permit) is the session for Dood, Desk, Blender, Raspberry Pi, robotics simulators, and every CAD host until a better contract replaces this one. GoTrue refresh is first-link only. Models inherit that session inside Dood. Re-run Dood only when the lease is missing or revoked, or when the adapter binary must update. Keep esi-test and tryesi profiles side by side under .esi/profiles.";

export type EchoLocalConfig = {
  appUrl: string;
  accessToken: string;
  refreshToken?: string;
  ooo_endpoint?: string;
  /** Active host profile id (esi-test | tryesi | hostname slug). */
  activeProfile?: string;
  /** Stable id for this PC + profile. */
  deviceId?: string;
  /** AWS device lease secret (not a GoTrue refresh token). */
  deviceLeaseToken?: string;
  deviceLeaseExpiresAt?: string;
  /** Optional machine class (desktop, raspberrypi, robot, simulator). */
  deviceKind?: EchoDeviceKind | string;
};

export type EchoLeaseConfigSlice = {
  accessToken?: string | null;
  deviceLeaseToken?: string | null;
  deviceLeaseExpiresAt?: string | null;
};

/** True when this machine can skip GoTrue and talk to Esi with the parking permit. */
export function hasLiveDeviceLease(
  cfg: EchoLeaseConfigSlice | null | undefined,
  nowMs = Date.now(),
): boolean {
  const lease = typeof cfg?.deviceLeaseToken === "string" ? cfg.deviceLeaseToken.trim() : "";
  if (!lease) return false;
  const raw = typeof cfg?.deviceLeaseExpiresAt === "string" ? cfg.deviceLeaseExpiresAt.trim() : "";
  if (!raw) return true;
  const exp = Date.parse(raw);
  return Number.isFinite(exp) ? exp > nowMs : true;
}

/**
 * Headers for /api/ooo/session and other Esi APIs.
 * Lease wins. Bearer is only for first-link before a lease exists.
 */
export function echoDeviceLeaseAuthHeaders(
  cfg: EchoLeaseConfigSlice | null | undefined,
  nowMs = Date.now(),
): Record<string, string> {
  const headers: Record<string, string> = {};
  const lease = typeof cfg?.deviceLeaseToken === "string" ? cfg.deviceLeaseToken.trim() : "";
  if (lease) headers[ECHO_DEVICE_LEASE_HEADER] = lease;
  const live = hasLiveDeviceLease(cfg, nowMs);
  const access = typeof cfg?.accessToken === "string" ? cfg.accessToken.trim() : "";
  if (!live && access) headers.Authorization = `Bearer ${access}`;
  return headers;
}
