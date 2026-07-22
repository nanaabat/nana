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
mustContain("src/renderer/preload.js", ["writeBinaryFileInFolder", "installUpdateAndRestart", "onUpdateStatus"]);
mustContain("src/main/main.js", ["esiDesktop.writeBinaryFileInFolder", "installUpdateAndRestart", "autoInstallOnAppQuit"]);
mustContain("src/renderer/index.html", [
  "gos-client.js",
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
  "Message this vault",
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
  'title.textContent = vaultTitle',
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
]);

// Strict: no em-dashes in Desk renderer UI sources.
for (const rel of [
  "src/renderer/index.html",
  "src/renderer/renderer.js",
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
