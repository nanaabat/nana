/**
 * Echo device lease client (Law 8). Canonical copy.
 * CEP / Electron / Node hosts: copy this file next to the panel, or pack it in.
 * TypeScript source of truth: new/esi/lib/echo/echo-session-contract.ts
 *
 * Same parking permit for Rhino, Revit, Illustrator, Blender, AutoCAD, Maya,
 * Raspberry Pi, Andy / Isaac sims, and hosts that do not exist yet.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.EchoDeviceLease = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var HEADER = "x-echo-device-lease";
  var PATH = "/api/echo/device-lease";
  var SESSION_PATH = "/api/ooo/session";
  var TTL_MS = 30 * 24 * 60 * 60 * 1000;

  function trim(v) {
    return typeof v === "string" ? v.trim() : "";
  }

  function hasLiveDeviceLease(cfg, nowMs) {
    nowMs = typeof nowMs === "number" ? nowMs : Date.now();
    var lease = trim(cfg && cfg.deviceLeaseToken);
    if (!lease) return false;
    var raw = trim(cfg && cfg.deviceLeaseExpiresAt);
    if (!raw) return true;
    var exp = Date.parse(raw);
    return Number.isFinite(exp) ? exp > nowMs : true;
  }

  function authHeaders(cfg, nowMs) {
    var headers = {};
    var lease = trim(cfg && cfg.deviceLeaseToken);
    if (lease) headers[HEADER] = lease;
    var access = trim(cfg && cfg.accessToken);
    if (!hasLiveDeviceLease(cfg, nowMs) && access) {
      headers.Authorization = "Bearer " + access;
    }
    return headers;
  }

  function shouldSkipGoTrueRefresh(cfg, nowMs) {
    return hasLiveDeviceLease(cfg, nowMs);
  }

  /** Law 8: a live GoTrue ticket may claim this PC when it differs from the permit. */
  function shouldReissueDeviceLease(leaseUserId, ticketUserId) {
    var lease = trim(leaseUserId);
    var ticket = trim(ticketUserId);
    if (!ticket) return false;
    if (!lease) return true;
    return lease !== ticket;
  }

  return {
    HEADER: HEADER,
    PATH: PATH,
    SESSION_PATH: SESSION_PATH,
    TTL_MS: TTL_MS,
    hasLiveDeviceLease: hasLiveDeviceLease,
    authHeaders: authHeaders,
    shouldSkipGoTrueRefresh: shouldSkipGoTrueRefresh,
    shouldReissueDeviceLease: shouldReissueDeviceLease,
  };
});
