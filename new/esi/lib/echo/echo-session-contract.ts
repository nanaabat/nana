/**
 * Echo Esi session contract — Law 8 (all CAD hosts).
 * @see ../../../ooo/docs/ooo-laws.md
 * @see ../../../ooo/docs/echo-host-contract.md
 */

/** Monotonic contract version — bump when renewal rules change. */
export const ECHO_SESSION_CONTRACT_VERSION = "1.0.0";

/** Proactive refresh when JWT exp is within this many seconds. */
export const ECHO_SESSION_PROACTIVE_REFRESH_SEC = 600;

/** Local config path (Windows/macOS). */
export const ECHO_LOCAL_CONFIG_RELATIVE = ".esi/config.json";

export const ECHO_SESSION_REFRESH_PATH = "/api/desktop/auth/refresh";

export const ECHO_SESSION_STATUS_PATH = "/api/ooo/session";

/** Required keys in ~/.esi/config.json after Echo Setup. */
export const ECHO_SESSION_CONFIG_KEYS = ["appUrl", "accessToken", "refreshToken"] as const;

/**
 * Human rule — duplicated in OOO Laws so every connector author sees the same bar.
 */
export const ECHO_SESSION_LAW_SUMMARY =
  "No expiration prompts: renew accessToken silently via refreshToken; only re-run Echo Setup when refresh fails.";

export type EchoLocalConfig = {
  appUrl: string;
  accessToken: string;
  refreshToken?: string;
  ooo_endpoint?: string;
};
