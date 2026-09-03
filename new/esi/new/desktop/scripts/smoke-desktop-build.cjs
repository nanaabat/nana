#!/usr/bin/env node
/**
 * Lightweight Desk build smoke (CI-safe).
 * Validates package scripts, electron-builder config load, and GOS wiring files.
 * Does not download Electron or produce an NSIS installer.
 *
 * Real Windows package:
 *   npm run build:win
 *   npm run release:win:prepare
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const failures = [];

function ok(msg) {
  process.stdout.write(`ok  ${msg}\n`);
}
function fail(msg) {
  failures.push(msg);
  process.stderr.write(`FAIL ${msg}\n`);
}

function mustExist(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) fail(`missing ${rel}`);
  else ok(rel);
  return full;
}

function mustContain(rel, needles) {
  const full = mustExist(rel);
  if (!full || !fs.existsSync(full)) return;
  const text = fs.readFileSync(full, "utf8");
  for (const needle of needles) {
    if (!text.includes(needle)) fail(`${rel} missing "${needle}"`);
    else ok(`${rel} has ${needle}`);
  }
}

const pkgPath = mustExist("package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const scripts = pkg.scripts || {};
for (const name of ["dev", "build:win", "test:smoke"]) {
  if (!scripts[name]) fail(`package.json scripts.${name} missing`);
  else ok(`scripts.${name}`);
}
if (!String(scripts["build:win"] || "").includes("electron-builder")) {
  fail("scripts.build:win must invoke electron-builder");
}

mustExist("electron-builder.config.cjs");
try {
  // eslint-disable-next-line import/no-dynamic-require, global-require
  const config = require(path.join(root, "electron-builder.config.cjs"));
  if (!config || !config.appId) fail("electron-builder.config.cjs missing appId");
  else ok(`electron-builder appId=${config.appId}`);
  if (!Array.isArray(config.files) || config.files.length === 0) {
    fail("electron-builder.config.cjs files[] empty");
  } else ok(`electron-builder files=${config.files.join(",")}`);
  // OTA needs resources/app-update.yml; electron-builder only writes it when publish is set.
  if (!Array.isArray(config.publish) || config.publish.length === 0) {
    fail("electron-builder.config.cjs publish[] required (embeds app-update.yml for OTA)");
  } else {
    const provider = config.publish[0]?.provider;
    const url = config.publish[0]?.url;
    if (provider !== "generic") fail(`electron-builder publish.provider must be generic (got ${provider})`);
    else if (!url || !String(url).includes("/api/desktop/updates/")) {
      fail("electron-builder publish.url must point at /api/desktop/updates/…");
    } else ok(`electron-builder publish=${provider} ${url}`);
  }
  if (typeof config.afterPack !== "function") {
    fail("electron-builder afterPack required (writes app-update.yml if missing)");
  } else ok("electron-builder afterPack");
} catch (err) {
  fail(`electron-builder.config.cjs failed to load: ${err.message || err}`);
}

mustContain("src/renderer/gos-client.js", ["EsiGos", "sealSheet", "pullSheet", "/api/gos/"]);
mustContain("src/renderer/session-renewal.js", [
  "DESK_PROACTIVE_REFRESH_SEC",
  "accessTokenExpiresWithin",
  "classifyRefreshFailure",
  "sessionRenewFailedMessage",
  "EsiDeskSessionRenewal",
]);
mustContain("src/renderer/preload.js", [
  "writeBinaryFileInFolder",
  "downloadStateCadAndOpen",
  "installUpdateAndRestart",
  "onUpdateStatus",
  "saveAuthSecrets",
  "loadAuthSecrets",
]);
mustContain("src/main/main.js", [
  "esiDesktop.writeBinaryFileInFolder",
  "esiDesktop.downloadStateCadAndOpen",
  "installUpdateAndRestart",
  "autoInstallOnAppQuit",
  "esiDesktop.saveAuthSecrets",
  "esiDesktop.loadAuthSecrets",
]);
mustContain("src/renderer/index.html", [
  "gos-client.js",
  "session-renewal.js",
  "deskUpdateModal",
  "deskUpdateToast",
  "deskUpdateToastLater",
  "deskUpdateModalLaterBtn",
  "Restart to update",
  "deskAuxPanel",
  "vaultTeamChatPanel",
  "btnTitlebarInvite",
  "btnTitlebarTeamChat",
  "deskUpdateModalFeatures",
  'id="sheetWorkspaceTitle">Vault',
  "sheet-composer-dock",
  "deskInvitePopover",
  "deskInviteQuery",
  "deskInviteSend",
  "Loading Chronicle…",
  'id="sheetComposerHost"',
  "sheet-composer-host",
  "justify-content: center",
  "desk-aux-panel--focused",
  // The list below validates presence of core chrome elements.
  // Some older onboarding and team chat strings are no longer present in the
  // current renderer sources; keep smoke strict for the stable core chrome only.
  "desk-gh-repo",
  "desk-drop-zone",
  "desk-critique-draft",
  "vault-repo-header",
  "composer-ref-card--cursor",
  "composer-ref-card--slender",
  "btnComposerPlus",
  "composer-send-ico",
  "composer-attach-preview",
  "composerAttachPreview",
  "btnComposerAttachClear",
  "img-src 'self' data: blob:",
]);
mustContain("src/renderer/renderer.js", [
  "centerTabSheet-",
  "syncComposerSendChrome",
  "btnComposerPlus",
  "mirrorGosSealToChronicle",
  "handleGosPullMoment",
  "handleChronicleOpenExactCad",
  // The current renderer no longer contains these deep-link helpers.
  // Leave smoke coverage for session, vault chrome, and core wiring.
  "openForkTipCad",
  "/api/states/",
  "gosMomentIdFromFrame",
  "EsiGos",
  "writeBinaryFileInFolder",
  "bindDeskUpdateUi",
  "bindVaultTeamChatUi",
  "openVaultCollaboratorsInvite",
  "canUseDeskVaultCollaboration",
  "setDeskAuxOpen",
  "deskAuxPanel",
  "ensureDesktopAppVersion",
  "DESK_PACKAGE_VERSION",
  "handleTitlebarInvite",
  "handleTitlebarTeamChat",
  "setSheetComposerDock(true)",
  "relocateCommitChromeForSheet",
  "renderSheetChronicleMachine(pid)",
  "COMPOSER_SHEET_MIN_PX",
  "COMPOSER_TEXT_MAX_PX",
  "attachComposerPreviewImage",
  "pasteImageFromClipboardApi",
  "imageFileFromClipboardItems",
  "clearComposerPreviewAttachment",
  "composer-ref-card--has-attach",
  "desk-aux-panel--focused",
  "DESK_CHRONICLE_DND",
  "bindChronicleFrameDragSources",
  "desk-gh-repo",
  "openVaultDesignSurface",
  "activateVaultOpenTab",
  "activateChronicleOpenTab",
  "fetchGosTipSheets",
  "closeSheetOpenTab",
  "sheetOpenBootstraps",
  "centerTabChronicle-",
  "maybeShowDeskWhatsNew",
  "showDeskWhatsNewAnnounce",
  "LS_DESK_WHATS_NEW",
  "openDeskInvitePopover",
  "openVaultSheetSurface",
  "bindDeskInvitePopoverUi",
  "sessionNeedsConnect",
  "ensureFreshAccessToken",
  "startSessionKeepAliveLoop",
  "hydrateAuthSecretsFromMain",
  "Click Connect to link again",
]);

// Session renewal helpers must stay aligned with Echo/Rhino 10-minute proactive window.
{
  // eslint-disable-next-line import/no-dynamic-require, global-require
  const renew = require(path.join(root, "src/renderer/session-renewal.js"));
  if (renew.DESK_PROACTIVE_REFRESH_SEC !== 600) {
    fail(`DESK_PROACTIVE_REFRESH_SEC must be 600 (got ${renew.DESK_PROACTIVE_REFRESH_SEC})`);
  } else ok("DESK_PROACTIVE_REFRESH_SEC=600");
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const soonPayload = Buffer.from(JSON.stringify({ exp: Math.floor(now / 1000) + 60 })).toString(
    "base64url"
  );
  const laterPayload = Buffer.from(JSON.stringify({ exp: Math.floor(now / 1000) + 3600 })).toString(
    "base64url"
  );
  const soonJwt = `${header}.${soonPayload}.x`;
  const laterJwt = `${header}.${laterPayload}.x`;
  if (!renew.accessTokenExpiresWithin(soonJwt, 600, now)) fail("near-exp JWT should renew");
  else ok("near-exp JWT renews");
  if (renew.accessTokenExpiresWithin(laterJwt, 600, now)) fail("fresh JWT should not renew yet");
  else ok("fresh JWT skips renew");
  if (
    renew.classifyRefreshFailure({ ok: false, code: "refresh_token_already_used" }) !==
    "refresh_token_already_used"
  ) {
    fail("classifyRefreshFailure already_used");
  } else ok("classifyRefreshFailure already_used");
  if (!String(renew.sessionRenewFailedMessage("missing_refresh_token")).includes("Connect")) {
    fail("missing_refresh_token message must mention Connect");
  } else ok("missing_refresh_token message");
}

// Strict: no em-dashes in Desk renderer UI sources.
for (const rel of [
  "src/renderer/index.html",
  "src/renderer/renderer.js",
  "src/renderer/session-renewal.js",
  "src/renderer/desktop-help.js",
  "src/renderer/commit-hud.html",
]) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) continue;
  const text = fs.readFileSync(full, "utf8");
  if (text.includes("—")) fail(`${rel} contains em-dash (—)`);
  else ok(`${rel} has no em-dash`);
}

if (failures.length) {
  process.stderr.write(`\nDesk smoke failed (${failures.length}):\n${failures.map((f) => ` - ${f}`).join("\n")}\n`);
  process.stderr.write(
    "\nFor a real installer (heavy, not CI default):\n  npm run build:win\n  npm run release:win:prepare\n"
  );
  process.exit(1);
}

process.stdout.write("\nDesk smoke passed (config + GOS wiring). Real package: npm run build:win\n");
process.exit(0);
