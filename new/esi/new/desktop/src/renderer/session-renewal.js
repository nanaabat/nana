/**
 * Desk session renewal helpers (mirrors Echo / Rhino Law 8).
 * Pure + browser-safe. Required by smoke tests; loaded before renderer.js.
 *
 * Invariant: renew accessToken silently via refreshToken before JWT exp;
 * only prompt Connect when refresh is impossible (missing / burned / network).
 */
(function (root) {
  /** Match ECHO_SESSION_PROACTIVE_REFRESH_SEC and Rhino TokenExpiresWithin(10m). */
  const DESK_PROACTIVE_REFRESH_SEC = 600;

  function decodeJwtExpSec(token) {
    try {
      const parts = String(token || "").split(".");
      if (parts.length < 2) return null;
      let payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      while (payload.length % 4) payload += "=";
      const json = JSON.parse(
        typeof atob === "function"
          ? atob(payload)
          : Buffer.from(payload, "base64").toString("utf8")
      );
      const exp = Number(json?.exp);
      return Number.isFinite(exp) ? exp : null;
    } catch {
      return null;
    }
  }

  /**
   * @param {string|null|undefined} token
   * @param {number} withinSec
   * @param {number} [nowMs]
   * @returns {boolean} true when token is missing, unreadable, or expires within withinSec
   */
  function accessTokenExpiresWithin(token, withinSec = DESK_PROACTIVE_REFRESH_SEC, nowMs = Date.now()) {
    const exp = decodeJwtExpSec(token);
    if (exp == null) return true;
    return exp * 1000 - nowMs <= withinSec * 1000;
  }

  /**
   * Classify /api/desktop/auth/refresh failure payloads from main IPC.
   * @param {{ ok?: boolean, status?: number, error?: string, code?: string, details?: any }|null|undefined} res
   */
  function classifyRefreshFailure(res) {
    if (!res || res.ok) return null;
    const details = res.details && typeof res.details === "object" ? res.details : null;
    const codeRaw =
      (typeof res.code === "string" && res.code) ||
      (typeof details?.code === "string" && details.code) ||
      "";
    const blob = `${res.error || ""} ${codeRaw} ${JSON.stringify(details || {})}`;
    if (/refresh_token_already_used|already used/i.test(blob)) return "refresh_token_already_used";
    if (/missing_refresh|refresh_token is required/i.test(blob)) return "missing_refresh_token";
    if (!res.status || res.status === 0 || /network|fetch failed|ECONN|ENOTFOUND|timeout/i.test(blob)) {
      return "refresh_network";
    }
    if (res.status === 429) return "refresh_rate_limited";
    return "refresh_failed";
  }

  function sessionRenewFailedMessage(code) {
    switch (code) {
      case "missing_refresh_token":
        return "Stay-signed-in is not set up on this PC. Click Connect once so Desk can renew your session automatically.";
      case "refresh_token_already_used":
        return "Session was renewed elsewhere. Click Connect to link this Desk again. Sign out only when you choose Sign out.";
      case "refresh_network":
        return "Could not renew session (network). Retry when online, or click Connect if it keeps failing.";
      case "refresh_rate_limited":
        return "Too many renew attempts. Wait a moment, then Retry or Connect.";
      default:
        return "Could not renew session. Click Connect to link again. Sign out only when you choose Sign out.";
    }
  }

  const api = {
    DESK_PROACTIVE_REFRESH_SEC,
    decodeJwtExpSec,
    accessTokenExpiresWithin,
    classifyRefreshFailure,
    sessionRenewFailedMessage,
  };

  root.EsiDeskSessionRenewal = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this);
