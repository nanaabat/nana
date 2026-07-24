/**
 * Desk stay-signed-in (Law 8 parity with Echo / Rhino).
 *
 * Hard locks:
 * 1. Proactive renew when JWT exp is within 10 minutes (never wait for 401).
 * 2. Refresh token must exist after Connect; missing refresh => Connect prompt immediately.
 * 3. Refresh secrets dual-persist (localStorage + main-process safeStorage backup).
 * 4. already_used: force re-hydrate from backup (replace stale LS) before Connect.
 * 5. Soft reconnect UI always exposes Connect (never Retry-only dead end).
 * 6. OTA restart: flush secrets + Chromium storage before quitAndInstall; installer
 *    waits briefly before force-kill so stay-signed-in survives update restart.
 *
 * Canonical helpers: `new/desktop/src/renderer/session-renewal.js`
 * Server route: `POST /api/desktop/auth/refresh`
 */
