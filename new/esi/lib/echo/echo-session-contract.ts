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
export const ECHO_SESSION_CONTRACT_VERSION = "1.2.1";

/** Proactive refresh when JWT exp is within this many seconds. */
export const ECHO_SESSION_PROACTIVE_REFRESH_SEC = 600;

/** Local config path (Windows/macOS). Active session + activeProfile. */
export const ECHO_LOCAL_CONFIG_RELATIVE = ".esi/config.json";

/** Per-host auth under ~/.esi/profiles/{esi-test|tryesi}.json */
export const ECHO_LOCAL_PROFILES_DIR_RELATIVE = ECHO_PROFILES_DIR_RELATIVE;

export const ECHO_SESSION_REFRESH_PATH = "/api/desktop/auth/refresh";

/** Per-host lock so Rhino / Illustrator / Desk / Setup never rotate the same refresh together. */
export const ECHO_SESSION_REFRESH_LOCK_SUFFIX = ".refresh.lock";

export const ECHO_SESSION_STATUS_PATH = "/api/ooo/session";

/** Required keys in ~/.esi/config.json after Echo Setup. */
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
  "No expiration prompts: renew accessToken silently via refreshToken; only re-run Echo Setup when refresh fails. Keep esi-test and tryesi profiles side by side under .esi/profiles. Serialize refresh with a per-host lock file; server returns the successor pair if a rotated refresh is posted again.";

export type EchoLocalConfig = {
  appUrl: string;
  accessToken: string;
  refreshToken?: string;
  ooo_endpoint?: string;
  /** Active host profile id (esi-test | tryesi | hostname slug). */
  activeProfile?: string;
};
