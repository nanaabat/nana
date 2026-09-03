const path = require("path");
const fs = require("fs");
const util = require("util");
const { spawn } = require("child_process");
const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  net,
  shell,
  Menu,
  Tray,
  nativeImage,
  screen,
  session,
  Notification,
  safeStorage,
} = require("electron");
const { autoUpdater } = require("electron-updater");

/**
 * When stdout/stderr has no pipe reader (npm/Cursor/Explorer/OneDrive quirks on Windows),
 * Node's console.* can throw EPIPE synchronously and crash the main process.
 * Do NOT use console.* for main-process logging: on Windows, Electron can throw
 * EPIPE from the console implementation in a way that still surfaces as an
 * uncaught exception. Write directly to stdio streams with try/catch instead.
 */
function installStdioEpipeGuard() {
  for (const stream of [process.stdout, process.stderr]) {
    if (stream && typeof stream.on === "function") {
      stream.on("error", (err) => {
        if (err && err.code === "EPIPE") return;
      });
    }
  }
}

function mainLog(...args) {
  const line = util.format(...args) + "\n";
  try {
    if (process.stdout && process.stdout.writable && !process.stdout.destroyed) {
      process.stdout.write(line);
    }
  } catch {
    /* EPIPE / closed stdout */
  }
}
function mainWarn(...args) {
  const line = util.format(...args) + "\n";
  try {
    if (process.stderr && process.stderr.writable && !process.stderr.destroyed) {
      process.stderr.write(line);
    }
  } catch {
    /* EPIPE */
  }
}
function mainError(...args) {
  const line = util.format(...args) + "\n";
  try {
    if (process.stderr && process.stderr.writable && !process.stderr.destroyed) {
      process.stderr.write(line);
    }
  } catch {
    /* EPIPE */
  }
}

function patchConsoleAgainstEpipe() {
  for (const name of ["log", "info", "warn", "error", "debug"]) {
    const orig = console[name];
    if (typeof orig !== "function") continue;
    console[name] = function patchedConsole(...args) {
      try {
        return orig.apply(console, args);
      } catch {
        /* Any write failure to stdio (EPIPE, etc.) */
      }
    };
  }
}

installStdioEpipeGuard();
patchConsoleAgainstEpipe();

/* Dev: avoid stale cached HTML/CSS when iterating on renderer */
if (!app.isPackaged) {
  app.commandLine.appendSwitch("disable-http-cache");
}

/**
 * Hosted Esi web app URL (esi-test, esi-main, or localhost). Used for API + browser + auto-updater.
 * Priority: ESI_WEB_BASE_URL → NEXT_PUBLIC_APP_URL (dev) → %APPDATA%/Esi/esi-web-config.json
 * → bundled resources/esi-web-default.json (from CI build) → localhost.
 * @see docs/WEB_BASE_URL.md
 */
function readPersistedWebBaseUrl() {
  try {
    const p = path.join(app.getPath("userData"), "esi-web-config.json");
    if (fs.existsSync(p)) {
      const j = JSON.parse(fs.readFileSync(p, "utf8"));
      const u = j.webBaseUrl;
      if (typeof u === "string" && /^https?:\/\//i.test(u.trim())) {
        return u.trim().replace(/\/+$/, "");
      }
    }
  } catch (e) {
    mainWarn("[esi-desktop] esi-web-config.json:", e?.message ?? e);
  }
  return null;
}

/** Written at build time by `npm run web:default` from ESI_WEB_BASE_URL (see electron-builder extraResources). */
function readBundledWebDefault() {
  if (!app.isPackaged) return null;
  try {
    const p = path.join(process.resourcesPath, "esi-web-default.json");
    if (fs.existsSync(p)) {
      const j = JSON.parse(fs.readFileSync(p, "utf8"));
      const u = j.webBaseUrl;
      if (typeof u === "string" && /^https?:\/\//i.test(u.trim())) {
        return u.trim().replace(/\/+$/, "");
      }
    }
  } catch (e) {
    mainWarn("[esi-desktop] esi-web-default.json:", e?.message ?? e);
  }
  return null;
}

function parseAppUrlFromEnvFile(text) {
  const lines = String(text || "").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^NEXT_PUBLIC_APP_URL\s*=\s*(.+)$/);
    if (!m) continue;
    let v = String(m[1] || "").trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1).trim();
    }
    if (/^https?:\/\//i.test(v)) {
      return v.replace(/\/+$/, "");
    }
  }
  return null;
}

/**
 * Dev convenience: if desktop runs from repo without explicit env, read web URL from
 * monorepo env files (new/esi/.env*.local) before localhost fallback.
 *
 * Channel preference (which file to try first) comes from ESI_DESKTOP_CHANNEL only no Git.
 * Example: `set ESI_DESKTOP_CHANNEL=staging` then run the app to prefer `.env.test.local`.
 */
function readMonorepoEnvWebBaseUrl() {
  if (app.isPackaged) return null;
  try {
    const webRoot = path.resolve(__dirname, "../../../../");
    const envChannel = String(process.env.ESI_DESKTOP_CHANNEL || "").trim().toLowerCase();

    // Prefer channel-specific files first so staging/main dev flows use the right host.
    const preferred = [];
    if (envChannel === "test" || envChannel === "staging") {
      preferred.push(".env.test.local");
    }
    if (envChannel === "main" || envChannel === "prod") {
      preferred.push(".env.main.local");
    }
    const candidates = [
      ...preferred,
      ".env.test.local",
      ".env.main.local",
      ".env.local",
      ".env.development.local",
      ".env",
    ];
    const seen = new Set();
    for (const file of candidates) {
      if (seen.has(file)) continue;
      seen.add(file);
      const p = path.join(webRoot, file);
      if (!fs.existsSync(p)) continue;
      const parsed = parseAppUrlFromEnvFile(fs.readFileSync(p, "utf8"));
      if (parsed) return parsed;
    }
  } catch (e) {
    mainWarn("[esi-desktop] monorepo .env scan:", e?.message ?? e);
  }
  return null;
}

/** Public production web host (Promote target). Prefer over sticky esi-main.vercel.app installs. */
const PRODUCTION_WEB_BASE_URL = "https://tryesi.com";

/**
 * Map retired preview hosts to the public production origin so Desk auth/callbacks stay aligned.
 * Does not rewrite esi-test or custom hosts.
 */
function normalizeProductionWebBase(url) {
  if (!url || typeof url !== "string") return url;
  const clean = url.trim().replace(/\/+$/, "");
  if (clean === "https://esi-main.vercel.app" || clean === "http://esi-main.vercel.app") {
    return PRODUCTION_WEB_BASE_URL;
  }
  return clean;
}

/**
 * Hosted Esi web/API origin (same host for OAuth, /api/me, /api/projects, updater feed).
 *
 * Resolution order:
 * 1. ESI_WEB_BASE_URL or NEXT_PUBLIC_APP_URL (shell / CI)
 * 2. %APPDATA%/Esi/esi-web-config.json
 * 3. Packaged: resources/esi-web-default.json from `npm run web:default` at build time
 * 4. Unpackaged dev: monorepo env files (`new/esi/.env*.local`) NEXT_PUBLIC_APP_URL
 * 5. Unpackaged dev fallback: http://localhost:3000
 * 6. Packaged with no config: https://tryesi.com
 */
function getWebBaseUrl() {
  const fromEnv = process.env.ESI_WEB_BASE_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (fromEnv && String(fromEnv).trim()) {
    return normalizeProductionWebBase(String(fromEnv).trim());
  }
  const persisted = readPersistedWebBaseUrl();
  if (persisted) return normalizeProductionWebBase(persisted);
  const bundled = readBundledWebDefault();
  if (bundled) return normalizeProductionWebBase(bundled);
  const fromMonorepoEnv = readMonorepoEnvWebBaseUrl();
  if (fromMonorepoEnv) return normalizeProductionWebBase(fromMonorepoEnv);
  if (!app.isPackaged) {
    return "http://localhost:3000";
  }
  return PRODUCTION_WEB_BASE_URL;
}

function requireWebBaseUrl() {
  const u = getWebBaseUrl();
  if (u == null || (typeof u === "string" && !u.trim())) {
    throw new Error(
      "Esi web API base URL is not configured. Use an installer built with ESI_WEB_BASE_URL (esi-test / tryesi.com), set %APPDATA%\\Esi\\esi-web-config.json with {\"webBaseUrl\":\"https://…\"}, or set ESI_WEB_BASE_URL for development."
    );
  }
  return String(u).trim().replace(/\/+$/, "");
}

const COMMIT_HUD_W = 300;
const COMMIT_HUD_H = 380;
const HUD_BOUNDS_FILE = () => path.join(app.getPath("userData"), "esi-commit-hud-bounds.json");

let mainWindow;
let commitHudWindow;
let tray;
let terminalProc = null;
let folderWatcher = null;
let watchedFolderPath = "";
let lastFolderEventMs = 0;
/** When true, the next main window `close` event should really close (titlebar ✕), not hide to tray. */
let mainWindowAllowRealClose = false;

function sendTerminalEvent(channel, payload) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    mainWindow.webContents.send(channel, payload);
  } catch {
    /* ignore renderer delivery errors */
  }
}

function stopTerminal() {
  if (!terminalProc) return;
  try {
    terminalProc.kill();
  } catch {
    /* ignore */
  }
  terminalProc = null;
}

function stopFolderWatch() {
  if (!folderWatcher) return;
  try {
    folderWatcher.close();
  } catch {
    /* ignore */
  }
  folderWatcher = null;
  watchedFolderPath = "";
}

function sendFolderChangedEvent(payload) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    mainWindow.webContents.send("esi-desktop:folder-changed", payload || {});
  } catch {
    /* ignore renderer delivery errors */
  }
}

function startFolderWatch(folderPathRaw) {
  const root = typeof folderPathRaw === "string" ? folderPathRaw.trim() : "";
  if (!root || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, error: "folder_not_found" };
  }
  const normalized = path.resolve(root);
  if (folderWatcher && watchedFolderPath === normalized) {
    return { ok: true, folderPath: normalized, alreadyWatching: true };
  }
  stopFolderWatch();
  try {
    const watcher = fs.watch(
      normalized,
      { recursive: process.platform === "win32" || process.platform === "darwin" },
      (eventType, filename) => {
        const now = Date.now();
        if (now - lastFolderEventMs < 700) return;
        lastFolderEventMs = now;
        sendFolderChangedEvent({
          folderPath: normalized,
          eventType: String(eventType || ""),
          relativePath: filename ? String(filename).replace(/\\/g, "/") : "",
          at: now,
        });
      }
    );
    watcher.on("error", () => {
      stopFolderWatch();
    });
    folderWatcher = watcher;
    watchedFolderPath = normalized;
    return { ok: true, folderPath: normalized, alreadyWatching: false };
  } catch (e) {
    stopFolderWatch();
    return { ok: false, error: e?.code || "watch_failed", message: e?.message || String(e) };
  }
}

function startTerminal(cwdMaybe) {
  const cwd =
    typeof cwdMaybe === "string" && cwdMaybe.trim() && fs.existsSync(cwdMaybe)
      ? cwdMaybe.trim()
      : app.getPath("home");
  stopTerminal();
  const shellExe = process.platform === "win32" ? "powershell.exe" : "bash";
  const shellArgs =
    process.platform === "win32"
      ? ["-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass"]
      : ["-l"];
  const proc = spawn(shellExe, shellArgs, {
    cwd,
    env: { ...process.env, TERM: "xterm-256color" },
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  });
  terminalProc = proc;
  proc.stdout.setEncoding("utf8");
  proc.stderr.setEncoding("utf8");
  proc.stdout.on("data", (chunk) => {
    sendTerminalEvent("esi-desktop:terminal-data", { stream: "stdout", data: String(chunk || "") });
  });
  proc.stderr.on("data", (chunk) => {
    sendTerminalEvent("esi-desktop:terminal-data", { stream: "stderr", data: String(chunk || "") });
  });
  proc.on("exit", (code, signal) => {
    if (terminalProc === proc) terminalProc = null;
    sendTerminalEvent("esi-desktop:terminal-exit", { code: Number.isInteger(code) ? code : null, signal: signal || null });
  });
  proc.on("error", (err) => {
    sendTerminalEvent("esi-desktop:terminal-data", { stream: "stderr", data: `[terminal] ${err?.message || err}\n` });
  });
  sendTerminalEvent("esi-desktop:terminal-ready", { cwd, shell: shellExe });
  return { cwd, shell: shellExe };
}

/** Old builds wrote this; deleting avoids confusion. Does not stop a running old .exe see scripts/stop-old-esi.ps1 */
function removeLegacyBubbleArtifacts() {
  try {
    const legacy = path.join(app.getPath("userData"), "esi-bubble-bounds.json");
    if (fs.existsSync(legacy)) {
      fs.unlinkSync(legacy);
      mainLog("[esi-desktop] removed legacy esi-bubble-bounds.json");
    }
  } catch (e) {
    mainWarn("[esi-desktop] legacy bubble file cleanup:", e?.message ?? e);
  }
}

function readHudBounds() {
  try {
    const raw = fs.readFileSync(HUD_BOUNDS_FILE(), "utf8");
    const j = JSON.parse(raw);
    if (typeof j.x === "number" && typeof j.y === "number") return { x: j.x, y: j.y };
  } catch {
    /* first run */
  }
  return null;
}

function saveHudBounds() {
  if (!commitHudWindow || commitHudWindow.isDestroyed()) return;
  const b = commitHudWindow.getBounds();
  try {
    fs.writeFileSync(HUD_BOUNDS_FILE(), JSON.stringify({ x: b.x, y: b.y }), "utf8");
  } catch (e) {
    mainWarn("[esi-desktop] commit HUD bounds save failed:", e?.message ?? e);
  }
}

function defaultHudPosition() {
  const d = screen.getPrimaryDisplay().workArea;
  return {
    x: d.x + d.width - COMMIT_HUD_W - 16,
    y: d.y + d.height - COMMIT_HUD_H - 16,
  };
}

/** Optional floating HUD (Next-style); not created at startup tray “Show commit HUD”. */
function createCommitHudWindow() {
  if (commitHudWindow && !commitHudWindow.isDestroyed()) {
    commitHudWindow.show();
    commitHudWindow.focus();
    return;
  }
  const saved = readHudBounds();
  const pos = saved || defaultHudPosition();

  commitHudWindow = new BrowserWindow({
    width: COMMIT_HUD_W,
    height: COMMIT_HUD_H,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: false,
    resizable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: true,
    focusable: true,
    backgroundColor: "#0a0a0a",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "../renderer/commit-hud-preload.js"),
    },
  });

  try {
    commitHudWindow.setAlwaysOnTop(true, "floating");
  } catch {
    commitHudWindow.setAlwaysOnTop(true);
  }

  commitHudWindow.loadFile(path.join(__dirname, "../renderer/commit-hud.html"));

  commitHudWindow.on("closed", () => {
    commitHudWindow = null;
  });

  commitHudWindow.on("moved", () => saveHudBounds());
}

/** Branded icon for window + tray. Packaged builds read extraResources; dev reads build/. */
function loadAppIcon() {
  const candidates = app.isPackaged
    ? [
        path.join(process.resourcesPath, "icon.ico"),
        path.join(process.resourcesPath, "icon.png"),
      ]
    : [
        path.join(__dirname, "../../build/icon.ico"),
        path.join(__dirname, "../../build/icon.png"),
      ];
  for (const p of candidates) {
    try {
      if (!fs.existsSync(p)) continue;
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) return img;
    } catch {
      /* try next */
    }
  }
  return nativeImage.createEmpty();
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return;
  }
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 720,
    minHeight: 480,
    title: "Desk",
    icon: loadAppIcon(),
    backgroundColor: "#0c0c0c",
    frame: false,
    show: true,
    /* Windows: keep native resize/snap/maximize behavior with a custom title bar */
    thickFrame: process.platform === "win32",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "../renderer/preload.js"),
    },
  });

  mainWindow.on("maximize", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("esi-desktop:window-maximized", true);
    }
  });
  mainWindow.on("unmaximize", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("esi-desktop:window-maximized", false);
    }
  });

  const indexHtml = path.join(__dirname, "../renderer/index.html");
  /* Avoid console.* here Windows EPIPE can still crash the main process. */
  mainWindow.loadFile(indexHtml);

  // Never open OAuth / web login inside Electron use the system browser (cookies + redirects work).
  mainWindow.webContents.setWindowOpenHandler((details) => {
    const url = details.url;
    if (typeof url === "string" && /^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch((err) => {
        mainError("[esi-desktop] setWindowOpenHandler → openExternal failed:", err?.message ?? err);
      });
    } else {
      mainWarn("[esi-desktop] blocked window.open to non-http(s) URL:", url);
    }
    return { action: "deny" };
  });

  if (process.platform === "darwin") {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { role: "appMenu" },
        { role: "fileMenu" },
        { role: "editMenu" },
        { role: "viewMenu" },
        { role: "windowMenu" },
      ])
    );
  } else {
    Menu.setApplicationMenu(null);
  }

  mainWindow.on("close", (e) => {
    if (app.isQuitting) return;
    if (mainWindowAllowRealClose) {
      mainWindowAllowRealClose = false;
      return;
    }
    e.preventDefault();
    mainWindow.hide();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function createTray() {
  try {
    let icon = loadAppIcon();
    if (icon.isEmpty()) {
      // Windows tray requires some image; 1×1 gray fallback
      icon = nativeImage.createFromBuffer(
        Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z/B/DwAF/wJ/lV8+hwAAAABJRU5ErkJggg==",
          "base64"
        )
      );
    } else if (process.platform === "win32") {
      icon = icon.resize({ width: 16, height: 16 });
    }
    tray = new Tray(icon);
    tray.setToolTip("Desk");
    tray.setContextMenu(
      Menu.buildFromTemplate([
        {
          label: "Open Desk",
          click: () => {
            if (mainWindow) {
              mainWindow.show();
              mainWindow.focus();
            } else {
              createMainWindow();
            }
          },
        },
        {
          label: "Show commit HUD",
          click: () => createCommitHudWindow(),
        },
        { type: "separator" },
        {
          label: "Quit",
          click: () => {
            app.isQuitting = true;
            if (commitHudWindow && !commitHudWindow.isDestroyed()) commitHudWindow.destroy();
            if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
            app.quit();
          },
        },
      ])
    );
    tray.on("click", () => {
      if (mainWindow) {
        if (mainWindow.isVisible()) mainWindow.focus();
        else {
          mainWindow.show();
          mainWindow.focus();
        }
      } else {
        createMainWindow();
      }
    });
  } catch (e) {
    mainWarn("[esi-desktop] tray not available:", e?.message ?? e);
  }
}

async function postJson(url, payload, extraHeaders = {}) {
  const res = await net.fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": `EsiDesktop/${app.getVersion()} (Electron; Windows)`,
      ...extraHeaders,
    },
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const message =
      (json && json.error) || `Request failed: ${res.status} ${res.statusText}`;
    const err = new Error(message);
    err.status = res.status;
    err.details = json || text;
    throw err;
  }

  return json ?? {};
}

async function getJson(url, extraHeaders = {}) {
  const res = await net.fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": `EsiDesktop/${app.getVersion()} (Electron; Windows)`,
      ...extraHeaders,
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const message =
      (json && json.error) || `Request failed: ${res.status} ${res.statusText}`;
    const err = new Error(message);
    err.status = res.status;
    err.details = json || text;
    throw err;
  }

  return json ?? {};
}

/** Desk OTA state (Cursor-style: download in background, restart to apply). */
let deskUpdateState = {
  status: "idle",
  currentVersion: null,
  version: null,
  percent: null,
  error: null,
  feedUrl: null,
  packaged: false,
};
let deskUpdateCheckTimer = null;
let deskUpdateChecking = false;
/** Version already on disk awaiting restart (may lag behind feed tip). */
let deskUpdateDownloadedVersion = null;
/** Last ready package kept if a supersede download fails mid-flight. */
let deskUpdatePreviousReadyVersion = null;
/**
 * Feed version we already started a supersede download for.
 * Prevents redownload loops when ready + periodic checks see the same newer tip.
 */
let deskUpdateSupersedeAttemptedFor = null;
/** Cached feed peek so ready-state checks stay cheap. */
let deskUpdateFeedPeek = { at: 0, version: null, feedUrl: null };

function broadcastDeskUpdateState() {
  const payload = { ...deskUpdateState };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("esi-desktop:update-status", payload);
  }
}

function setDeskUpdateState(patch) {
  deskUpdateState = {
    ...deskUpdateState,
    ...patch,
    currentVersion: app.getVersion(),
    packaged: Boolean(app.isPackaged),
  };
  broadcastDeskUpdateState();
}

/** Parse core SemVer (X.Y.Z) + optional prerelease; enough for OTA tip compares. */
function parseDeskSemver(v) {
  const s = String(v || "")
    .trim()
    .replace(/^v/i, "");
  if (!s) return null;
  const [core, pre = ""] = s.split("-");
  const nums = core.split(".").map((x) => {
    const n = parseInt(x, 10);
    return Number.isFinite(n) ? n : 0;
  });
  while (nums.length < 3) nums.push(0);
  return { nums: nums.slice(0, 3), pre: String(pre || "") };
}

/** True when a is strictly greater than b (SemVer-ish). */
function deskSemverGt(a, b) {
  const A = parseDeskSemver(a);
  const B = parseDeskSemver(b);
  if (!A || !B) return false;
  for (let i = 0; i < 3; i++) {
    if (A.nums[i] !== B.nums[i]) return A.nums[i] > B.nums[i];
  }
  if (!A.pre && B.pre) return true;
  if (A.pre && !B.pre) return false;
  if (A.pre === B.pre) return false;
  return A.pre > B.pre;
}

function parseLatestYmlVersion(text) {
  const m = String(text || "").match(/^\s*version:\s*([^\s#]+)\s*$/m);
  const version = m?.[1]?.trim();
  return version || null;
}

/**
 * Peek current feed tip without starting electron-updater.
 * Used when status is ready so we can skip to a newer tip without re-downloading the same package.
 */
async function peekDeskFeedLatestVersion({ force = false } = {}) {
  const feedUrl = deskUpdateState.feedUrl;
  if (!feedUrl) return null;
  const now = Date.now();
  if (
    !force &&
    deskUpdateFeedPeek.feedUrl === feedUrl &&
    deskUpdateFeedPeek.version &&
    now - deskUpdateFeedPeek.at < 60 * 1000
  ) {
    return deskUpdateFeedPeek.version;
  }
  const url = `${String(feedUrl).replace(/\/+$/, "")}/latest.yml`;
  try {
    const res = await net.fetch(url, {
      method: "GET",
      headers: {
        Accept: "text/yaml, text/plain, */*",
        "User-Agent": `EsiDesktop/${app.getVersion()} (Electron; Windows)`,
        "Cache-Control": "no-cache",
      },
    });
    if (!res.ok) {
      mainWarn(`[autoUpdater] feed peek failed: ${res.status} ${url}`);
      return deskUpdateFeedPeek.feedUrl === feedUrl ? deskUpdateFeedPeek.version : null;
    }
    const text = await res.text();
    const version = parseLatestYmlVersion(text);
    deskUpdateFeedPeek = { at: now, version, feedUrl };
    return version;
  } catch (e) {
    mainWarn("[autoUpdater] feed peek error:", e?.message ?? e);
    return deskUpdateFeedPeek.feedUrl === feedUrl ? deskUpdateFeedPeek.version : null;
  }
}

/** Human-readable OTA errors (signature mismatch is common while CI ships unsigned). */
function formatDeskUpdateError(err) {
  const msg = err?.message ?? String(err ?? "Update failed");
  if (/not signed by the application owner|not digitally signed|ERR_UPDATER_INVALID_SIGNATURE/i.test(msg)) {
    return (
      "Update blocked: the feed installer is not Authenticode-signed, but this Desk build requires publisher Aba, Inc. " +
      "Install the latest Desk Setup from the web host once (Settings → Web host → Open), or set ESI_WIN_SIGN_* secrets and republish a signed build."
    );
  }
  return msg;
}

/** True when the running Esi.exe has a Valid Authenticode signature. */
function isCurrentWindowsAppSigned() {
  if (process.platform !== "win32" || !app.isPackaged) return false;
  try {
    const { execFileSync } = require("child_process");
    const exe = String(process.execPath || "").replace(/'/g, "''");
    if (!exe) return false;
    const status = execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", `(Get-AuthenticodeSignature -LiteralPath '${exe}').Status`],
      { encoding: "utf8", timeout: 20000, windowsHide: true }
    )
      .trim()
      .replace(/\r/g, "");
    return status === "Valid";
  } catch {
    return false;
  }
}

/**
 * Match OTA Authenticode policy to this install:
 * signed Desk → require publisher match; unsigned Desk → skip (sha512 feed still enforced).
 * Needed while CI can publish unsigned Setup.exe without ESI_WIN_SIGN_* secrets.
 */
function configureUpdateSignaturePolicy() {
  if (process.platform !== "win32") return;
  try {
    const requireSig = isCurrentWindowsAppSigned();
    autoUpdater.verifyUpdateCodeSignature = requireSig;
    mainLog(
      `[autoUpdater] verifyUpdateCodeSignature=${requireSig} (installed Esi.exe ${
        requireSig ? "signed" : "unsigned"
      })`
    );
  } catch (e) {
    mainWarn("[autoUpdater] could not set verifyUpdateCodeSignature:", e?.message ?? e);
  }
}

async function runDeskUpdateCheck({ silent = true } = {}) {
  if (!app.isPackaged) {
    setDeskUpdateState({
      status: "unsupported",
      error: "Updates apply to installed Desk builds. Dev mode has no OTA feed.",
    });
    return { ok: false, reason: "unpackaged" };
  }
  if (deskUpdateChecking) return { ok: false, reason: "busy" };
  // Never interrupt an in-flight download (avoids cancel/restart thrash).
  if (deskUpdateState.status === "downloading") {
    broadcastDeskUpdateState();
    return { ok: false, reason: "busy", status: "downloading" };
  }

  // Ready with a package on disk: only re-download if feed tip is newer than cached.
  if (deskUpdateState.status === "ready") {
    const feedVer = await peekDeskFeedLatestVersion({ force: !silent });
    const cached = deskUpdateDownloadedVersion || deskUpdateState.version;
    if (!feedVer || !cached || !deskSemverGt(feedVer, cached)) {
      broadcastDeskUpdateState();
      return { ok: true, status: "ready", version: cached || null, feedVersion: feedVer };
    }
    if (deskUpdateSupersedeAttemptedFor === feedVer) {
      broadcastDeskUpdateState();
      return { ok: true, status: "ready", version: cached, feedVersion: feedVer, supersede: "pending" };
    }
    mainLog(
      `[autoUpdater] supersede ready package ${cached} → feed tip ${feedVer} (skip intermediate)`
    );
    deskUpdateSupersedeAttemptedFor = feedVer;
    deskUpdatePreviousReadyVersion = cached;
    deskUpdateDownloadedVersion = null;
    // Fall through into checkForUpdates so electron-updater pulls the tip only.
  }

  deskUpdateChecking = true;
  setDeskUpdateState({ status: "checking", error: null, percent: null });
  try {
    const result = await autoUpdater.checkForUpdates();
    return { ok: true, result: result?.updateInfo?.version || null };
  } catch (e) {
    const msg = formatDeskUpdateError(e);
    mainWarn("[autoUpdater] checkForUpdates failed:", msg);
    deskUpdateSupersedeAttemptedFor = null;
    if (!silent) {
      setDeskUpdateState({ status: "error", error: msg });
    } else if (deskUpdateState.status === "checking") {
      // If we still have a prior ready package, keep offering restart.
      const fallback = deskUpdateDownloadedVersion || deskUpdatePreviousReadyVersion;
      if (fallback) {
        deskUpdateDownloadedVersion = fallback;
        setDeskUpdateState({
          status: "ready",
          version: fallback,
          percent: 100,
          error: msg,
        });
      } else {
        setDeskUpdateState({ status: "idle", error: msg });
      }
    }
    return { ok: false, error: msg };
  } finally {
    deskUpdateChecking = false;
  }
}

async function setupAutoUpdates() {
  deskUpdateState.currentVersion = app.getVersion();
  deskUpdateState.packaged = Boolean(app.isPackaged);

  if (!app.isPackaged) {
    mainLog("[autoUpdater] skipped: unpackaged (npm run dev). Installed builds use OTA.");
    setDeskUpdateState({
      status: "unsupported",
      error: "Updates apply to installed Desk builds.",
    });
    return;
  }

  const base = getWebBaseUrl();
  if (!base || !/^https?:\/\//i.test(String(base))) {
    mainWarn("[autoUpdater] skipped: web base URL not configured (set ESI_WEB_BASE_URL or esi-web-config.json / bundled esi-web-default.json)");
    setDeskUpdateState({
      status: "error",
      error: "Web base URL not configured for update feed.",
    });
    return;
  }
  // Per-arch update channel (x64 / ia32 / arm64) so each Windows build follows its own latest.yml.
  const arch = process.arch;
  const feedBaseUrl = `${String(base).replace(/\/+$/, "")}/api/desktop/updates/windows/${arch}/`;

  mainLog(`[autoUpdater] Windows arch=${arch} feed=${feedBaseUrl} (expects latest.yml under this path)`);
  setDeskUpdateState({ feedUrl: feedBaseUrl, status: "idle", error: null });

  autoUpdater.logger = {
    info: (...a) => mainLog(...a),
    warn: (...a) => mainWarn(...a),
    error: (...a) => mainError(...a),
  };
  configureUpdateSignaturePolicy();
  // Download in the background; apply only when the user restarts (or quits).
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.setFeedURL({
    provider: "generic",
    url: feedBaseUrl,
  });

  autoUpdater.on("error", (err) => {
    mainError("[autoUpdater] error", err);
    // Allow a later supersede/retry for the same tip after a failure.
    deskUpdateSupersedeAttemptedFor = null;
    const fallback = deskUpdateDownloadedVersion || deskUpdatePreviousReadyVersion;
    if (fallback) {
      deskUpdateDownloadedVersion = fallback;
      setDeskUpdateState({
        status: "ready",
        version: fallback,
        percent: 100,
        error: formatDeskUpdateError(err),
      });
      return;
    }
    setDeskUpdateState({
      status: "error",
      error: formatDeskUpdateError(err),
    });
  });

  autoUpdater.on("checking-for-update", () => {
    setDeskUpdateState({ status: "checking", error: null });
  });

  autoUpdater.on("update-available", (info) => {
    const version = info?.version ? String(info.version) : null;
    mainLog(`[autoUpdater] update available: ${version || "(unknown)"}`);
    // Same package already cached: stay ready (do not redownload).
    if (
      version &&
      deskUpdateDownloadedVersion &&
      !deskSemverGt(version, deskUpdateDownloadedVersion) &&
      deskUpdateState.status === "ready"
    ) {
      mainLog(`[autoUpdater] feed ${version} already cached; skip redownload`);
      setDeskUpdateState({
        status: "ready",
        version: deskUpdateDownloadedVersion,
        percent: 100,
        error: null,
      });
      return;
    }
    setDeskUpdateState({
      status: "downloading",
      version,
      percent: 0,
      error: null,
    });
  });

  autoUpdater.on("update-not-available", () => {
    if (deskUpdateState.status !== "ready" && deskUpdateState.status !== "downloading") {
      setDeskUpdateState({ status: "idle", version: null, percent: null, error: null });
    }
  });

  autoUpdater.on("download-progress", (progress) => {
    const percent =
      typeof progress?.percent === "number" && Number.isFinite(progress.percent)
        ? Math.max(0, Math.min(100, progress.percent))
        : null;
    setDeskUpdateState({
      status: "downloading",
      percent,
      error: null,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    const version = info?.version ? String(info.version) : deskUpdateState.version;
    mainLog(`[autoUpdater] update downloaded: ${version || "(unknown)"} (restart to apply)`);
    deskUpdateDownloadedVersion = version || deskUpdateDownloadedVersion;
    deskUpdatePreviousReadyVersion = null;
    deskUpdateSupersedeAttemptedFor = null;
    setDeskUpdateState({
      status: "ready",
      version: deskUpdateDownloadedVersion,
      percent: 100,
      error: null,
    });
    // If a newer tip published while this download finished, pull tip once (no chain).
    void (async () => {
      try {
        const feedVer = await peekDeskFeedLatestVersion({ force: true });
        if (
          feedVer &&
          deskUpdateDownloadedVersion &&
          deskSemverGt(feedVer, deskUpdateDownloadedVersion) &&
          deskUpdateSupersedeAttemptedFor !== feedVer
        ) {
          mainLog(
            `[autoUpdater] tip moved during download (${deskUpdateDownloadedVersion} → ${feedVer}); superseding`
          );
          void runDeskUpdateCheck({ silent: true });
        }
      } catch (e) {
        mainWarn("[autoUpdater] post-download tip check failed:", e?.message ?? e);
      }
    })();
    try {
      if (Notification.isSupported()) {
        const n = new Notification({
          title: "Desk update ready",
          body: `Desk ${version || "update"} finished downloading. Restart to apply. Same install, not a website reinstall.`,
        });
        n.on("click", () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
          }
        });
        n.show();
      }
    } catch (e) {
      mainWarn("[autoUpdater] notification failed:", e?.message ?? e);
    }
  });

  await runDeskUpdateCheck({ silent: true });

  if (deskUpdateCheckTimer) clearInterval(deskUpdateCheckTimer);
  // Frequent while shipping: also re-check when the window gains focus (renderer).
  deskUpdateCheckTimer = setInterval(() => {
    void runDeskUpdateCheck({ silent: true });
  }, 45 * 60 * 1000);
}

// Windows taskbar / jumplist: without this, Explorer often shows the Electron atom after a while.
if (process.platform === "win32") {
  app.setAppUserModelId("com.esi.desktop");
}

/** Cursor-style: browser finishes login then opens esi://auth/complete to focus Desk. */
function registerEsiProtocolClient() {
  try {
    if (process.defaultApp) {
      if (process.argv.length >= 2) {
        app.setAsDefaultProtocolClient("esi", process.execPath, [path.resolve(process.argv[1])]);
      }
    } else {
      app.setAsDefaultProtocolClient("esi");
    }
  } catch (e) {
    mainWarn("[esi-desktop] setAsDefaultProtocolClient:", e?.message ?? e);
  }
}

function focusMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    return;
  }
  createMainWindow();
}

function handleEsiProtocolUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return;
  const u = String(rawUrl).trim();
  if (!/^esi:/i.test(u)) return;
  mainLog("[esi-desktop] protocol open:", u.slice(0, 120));
  focusMainWindow();
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("esi-desktop:auth-deep-link", { url: u });
    }
  } catch {
    /* ignore */
  }
}

registerEsiProtocolClient();

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

// Windows: deep link arrives as argv on second instance.
app.on("second-instance", (_event, argv) => {
  const proto = (argv || []).find((a) => typeof a === "string" && /^esi:/i.test(a));
  if (proto) handleEsiProtocolUrl(proto);
  focusMainWindow();
  if (!app.isPackaged && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.reloadIgnoringCache();
    if (commitHudWindow && !commitHudWindow.isDestroyed()) {
      commitHudWindow.webContents.reloadIgnoringCache();
    }
  }
});

// macOS deep links
app.on("open-url", (event, url) => {
  event.preventDefault();
  handleEsiProtocolUrl(url);
});

app.whenReady().then(async () => {
  registerEsiProtocolClient();
  removeLegacyBubbleArtifacts();
  if (!app.isPackaged) {
    try {
      await session.defaultSession.clearCache();
      mainLog("[esi-desktop] dev: session cache cleared (fresh index.html/CSS)");
    } catch (e) {
      mainWarn("[esi-desktop] clearCache:", e?.message ?? e);
    }
  }
  mainLog(
    `[esi-desktop] ${app.getVersion()} no round “E” bubble in this build. If you still see one, an OLD process is running; run scripts/stop-old-esi.ps1 or Task Manager → end Esi / electron for this app.`
  );
  {
    const wb = getWebBaseUrl();
    mainLog(
      `[esi-desktop] Web/API base: ${wb ?? "(not configured packaged builds need CI-baked esi-web-default.json or esi-web-config.json)"} (env → userData → bundled; dev fallback localhost only when unpackaged)`
    );
  }
  createMainWindow();
  createTray();
  // Cold start from esi:// on Windows (after the main window exists).
  const coldProto = (process.argv || []).find((a) => typeof a === "string" && /^esi:/i.test(a));
  if (coldProto) {
    handleEsiProtocolUrl(coldProto);
  }
  try {
    await setupAutoUpdates();
  } catch (e) {
    mainWarn("[autoUpdater] setup failed:", e?.message ?? e);
  }
});

app.on("window-all-closed", () => {
  if (app.isQuitting) return;
  if (process.platform === "darwin") return;
});

app.on("before-quit", () => {
  app.isQuitting = true;
  stopTerminal();
  stopFolderWatch();
});

function sendComposerDraftToMain(text) {
  const payload = typeof text === "string" ? text : "";
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const send = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("esi-desktop:composer-draft", payload);
    }
  };
  if (mainWindow.webContents.isLoading()) {
    mainWindow.webContents.once("did-finish-load", send);
  } else {
    send();
  }
}

ipcMain.handle("esiDesktop.commitHudClose", () => {
  if (commitHudWindow && !commitHudWindow.isDestroyed()) {
    commitHudWindow.destroy();
    commitHudWindow = null;
  }
  return true;
});

ipcMain.handle("esiDesktop.commitHudOpenMain", async (_e, { draft } = {}) => {
  const text = typeof draft === "string" ? draft : "";
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    sendComposerDraftToMain(text);
  } else {
    createMainWindow();
    sendComposerDraftToMain(text);
  }
  return true;
});

function dispatchMainWindowCommand(cmd) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (cmd === "minimize") {
    try {
      if (mainWindow.isMinimizable()) mainWindow.minimize();
    } catch (err) {
      mainWarn("[esi-desktop] minimize", err?.message ?? err);
    }
    return;
  }
  if (cmd === "toggle-maximize") {
    try {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
      /* esi-desktop:window-maximized is sent from maximize/unmaximize listeners */
    } catch (err) {
      mainWarn("[esi-desktop] toggle maximize", err?.message ?? err);
    }
    return;
  }
  if (cmd === "close") {
    mainWindowAllowRealClose = true;
    mainWindow.close();
  }
}

/** Primary path: ipcRenderer.send (most reliable from preload in frameless windows). */
ipcMain.on("esi-desktop:window-command", (_event, cmd) => {
  if (typeof cmd !== "string") return;
  dispatchMainWindowCommand(cmd);
});

ipcMain.handle("esiDesktop.windowMinimize", () => {
  dispatchMainWindowCommand("minimize");
  return true;
});

ipcMain.handle("esiDesktop.windowToggleMaximize", () => {
  if (!mainWindow || mainWindow.isDestroyed()) return { maximized: false };
  dispatchMainWindowCommand("toggle-maximize");
  return { maximized: mainWindow ? mainWindow.isMaximized() : false };
});

/** Titlebar ✕: close the window (standard desktop UX). Tray can open a new window. */
ipcMain.handle("esiDesktop.windowClose", () => {
  dispatchMainWindowCommand("close");
  return true;
});

ipcMain.handle("esiDesktop.appQuit", () => {
  app.quit();
});

ipcMain.handle("esiDesktop.getAppVersion", () => app.getVersion());

ipcMain.handle("esiDesktop.getUpdateStatus", () => ({
  ...deskUpdateState,
  currentVersion: app.getVersion(),
  packaged: Boolean(app.isPackaged),
}));

ipcMain.handle("esiDesktop.checkForUpdates", async () => runDeskUpdateCheck({ silent: false }));

ipcMain.handle("esiDesktop.installUpdateAndRestart", async () => {
  if (!app.isPackaged) {
    return { ok: false, error: "unpackaged" };
  }
  if (deskUpdateState.status !== "ready") {
    return { ok: false, error: "not_ready", status: deskUpdateState.status };
  }
  try {
    // Keep Sign-in across OTA: flush tokens to disk before NSIS force-kills Esi.exe.
    if (mainWindow && !mainWindow.isDestroyed()) {
      try {
        await mainWindow.webContents.executeJavaScript(
          `(async () => {
            if (typeof window.__esiFlushAuthForUpdate === "function") {
              return await window.__esiFlushAuthForUpdate();
            }
            return { ok: false, skipped: true };
          })()`,
          true
        );
      } catch (e) {
        mainWarn("[autoUpdater] auth flush before install failed:", e?.message ?? e);
      }
    }
    try {
      await session.defaultSession.flushStorageData();
    } catch (e) {
      mainWarn("[autoUpdater] flushStorageData failed:", e?.message ?? e);
    }
    // Brief grace so LevelDB + secrets.bin settle before installer taskkill.
    await new Promise((r) => setTimeout(r, 500));
    // Apply the already-downloaded NSIS/differential update and relaunch.
    autoUpdater.quitAndInstall(false, true);
    return { ok: true };
  } catch (e) {
    const msg = e?.message ?? String(e);
    mainError("[autoUpdater] quitAndInstall failed:", msg);
    setDeskUpdateState({ status: "error", error: msg });
    return { ok: false, error: msg };
  }
});

ipcMain.handle("esiDesktop.terminal.start", async (_event, { cwd } = {}) => startTerminal(cwd));
ipcMain.handle("esiDesktop.terminal.input", async (_event, { data } = {}) => {
  if (!terminalProc || !terminalProc.stdin || terminalProc.killed) return { ok: false, error: "not_running" };
  const text = typeof data === "string" ? data : "";
  try {
    terminalProc.stdin.write(text);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.message || String(e) };
  }
});
ipcMain.handle("esiDesktop.terminal.kill", async () => {
  stopTerminal();
  return { ok: true };
});

ipcMain.handle("esiDesktop.adjustZoom", (_event, delta) => {
  if (!mainWindow) return 0;
  const z = mainWindow.webContents.getZoomLevel();
  const next = Math.max(-3, Math.min(3, z + Number(delta)));
  mainWindow.webContents.setZoomLevel(next);
  return next;
});

ipcMain.handle("esiDesktop.resetZoom", () => {
  if (mainWindow) mainWindow.webContents.setZoomLevel(0);
  return 0;
});

ipcMain.handle("esiDesktop.windowIsMaximized", () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

ipcMain.handle("esiDesktop.getWebBaseUrl", async () => getWebBaseUrl());

ipcMain.handle("esiDesktop.getWebLoginUrl", async () => {
  const b = getWebBaseUrl();
  if (!b) return "";
  return `${String(b).replace(/\/+$/, "")}/login`;
});

/** Returns display name/email from GET /api/me (Bearer) for sidebar account label. */
ipcMain.handle("esiDesktop.fetchWebProfile", async (_event, { token } = {}) => {
  if (!token || typeof token !== "string") {
    return { ok: false, error: "missing_token" };
  }
  const base = getWebBaseUrl();
  if (!base) {
    return { ok: false, error: "web_base_not_configured" };
  }
  const url = `${String(base).replace(/\/+$/, "")}/api/me`;
  try {
    const json = await getJson(url, { Authorization: `Bearer ${token}` });
    const ent = json.ooo_entitlements;
    const oooEntitlements =
      ent && typeof ent === "object"
        ? {
            modules: Array.isArray(ent.modules) ? ent.modules : [],
            bundle_hint: typeof ent.bundle_hint === "string" ? ent.bundle_hint : null,
            source: typeof ent.source === "string" ? ent.source : null,
          }
        : null;
    return {
      ok: true,
      displayName: typeof json.displayName === "string" ? json.displayName : "",
      email: typeof json.email === "string" ? json.email : "",
      ownerHandle: typeof json.ownerHandle === "string" ? json.ownerHandle : "",
      plan: typeof json.plan === "string" ? json.plan : "free",
      usage:
        json.usage && typeof json.usage === "object"
          ? {
              storage_used_bytes: Number(json.usage.storage_used_bytes || 0),
              storage_limit_bytes: Number(json.usage.storage_limit_bytes || 0),
            }
          : null,
      ooo_entitlements: oooEntitlements,
    };
  } catch (e) {
    return {
      ok: false,
      error: e?.message ?? String(e),
      status: e?.status,
    };
  }
});

ipcMain.handle("esiDesktop.getInfo", async () => {
  const base = getWebBaseUrl();
  if (!base) {
    return { ok: false, error: "web_base_not_configured" };
  }
  const url = `${String(base).replace(/\/+$/, "")}/api/desktop/info`;
  return getJson(url);
});

/** Shared with Rhino: ~/.esi/host-model.json */
function hostModelPrefPath() {
  const home = require("os").homedir();
  return path.join(home, ".esi", "host-model.json");
}

function esiHomeDir() {
  return path.join(require("os").homedir(), ".esi");
}

function resolveEchoProfileId(appUrl) {
  let raw = String(appUrl || "").trim();
  let host = raw.toLowerCase();
  try {
    if (!raw.includes("://")) raw = `https://${raw}`;
    host = new URL(raw).hostname.toLowerCase();
  } catch {
    host = raw.replace(/^https?:\/\//, "").split("/")[0] || raw;
  }
  if (host === "esi-test.vercel.app" || host.startsWith("esi-test") || host.startsWith("m7k9n2")) {
    return "esi-test";
  }
  if (
    host === "tryesi.com" ||
    host === "www.tryesi.com" ||
    host.startsWith("p4x2q8") ||
    host.includes("tryesi")
  ) {
    return "tryesi";
  }
  const slug = host.replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  return slug || "unknown";
}

function echoProfilePath(profileId) {
  return path.join(esiHomeDir(), "profiles", `${profileId}.json`);
}

function echoRefreshLockDir(profileId) {
  return path.join(esiHomeDir(), "profiles", `${profileId}.refresh.lockdir`);
}

function tryAcquireEchoRefreshLock(profileId, timeoutMs = 20000) {
  const lockDir = echoRefreshLockDir(profileId);
  fs.mkdirSync(path.dirname(lockDir), { recursive: true });
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
      try {
        fs.mkdirSync(lockDir);
        return lockDir;
      } catch {
        const until = Date.now() + 250;
        while (Date.now() < until) {
          /* wait */
        }
      }
  }
  return null;
}

function releaseEchoRefreshLock(lockDir) {
  if (!lockDir) return;
  try {
    fs.rmdirSync(lockDir);
  } catch {
    /* ignore */
  }
}

function readEchoHomeTokens(profileId) {
  try {
    const p = echoProfilePath(profileId);
    if (!fs.existsSync(p)) return null;
    const cfg = JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
    const access =
      typeof cfg.accessToken === "string" && cfg.accessToken.trim() ? cfg.accessToken.trim() : null;
    const refresh =
      typeof cfg.refreshToken === "string" && cfg.refreshToken.trim() ? cfg.refreshToken.trim() : null;
    if (!access && !refresh) return null;
    return { access_token: access, refresh_token: refresh, cfg };
  } catch {
    return null;
  }
}

function writeEchoHomeTokens({ profileId, appUrl, access_token, refresh_token, extra = {} }) {
  const dir = path.join(esiHomeDir(), "profiles");
  fs.mkdirSync(dir, { recursive: true });
  const existing = readEchoHomeTokens(profileId)?.cfg || {};
  const cfg = {
    ...existing,
    ...extra,
    appUrl: appUrl || existing.appUrl || "",
    accessToken: access_token || existing.accessToken,
    refreshToken: refresh_token || existing.refreshToken,
    activeProfile: profileId,
  };
  const json = `${JSON.stringify(cfg, null, 2)}\n`;
  const tmp = path.join(dir, `.tmp-${process.pid}-${Date.now()}.json`);
  fs.writeFileSync(tmp, json, "utf8");
  fs.copyFileSync(tmp, echoProfilePath(profileId));
  const cfgPath = path.join(esiHomeDir(), "config.json");
  let writeActive = true;
  try {
    if (fs.existsSync(cfgPath)) {
      const cur = JSON.parse(fs.readFileSync(cfgPath, "utf8").replace(/^\uFEFF/, ""));
      const curId = cur.activeProfile || resolveEchoProfileId(cur.appUrl);
      if (curId && curId !== profileId) writeActive = false;
    }
  } catch {
    /* ignore */
  }
  if (writeActive) fs.copyFileSync(tmp, cfgPath);
  try {
    fs.unlinkSync(tmp);
  } catch {
    /* ignore */
  }
}

ipcMain.handle("esiDesktop.readHostModelPref", async () => {
  try {
    const p = hostModelPrefPath();
    if (!fs.existsSync(p)) return { ok: true, model_id: null };
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    const id = typeof raw?.modelId === "string" ? raw.modelId.trim() : null;
    return { ok: true, model_id: id || null };
  } catch (e) {
    return { ok: false, error: String(e?.message || e), model_id: null };
  }
});

ipcMain.handle("esiDesktop.writeHostModelPref", async (_event, { model_id } = {}) => {
  try {
    const id = String(model_id || "").trim();
    if (!id) return { ok: false, error: "model_id required" };
    const dir = path.dirname(hostModelPrefPath());
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      hostModelPrefPath(),
      JSON.stringify({ modelId: id }, null, 2),
      "utf8",
    );
    return { ok: true, model_id: id };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
});

ipcMain.handle("esiDesktop.openExternal", async (_event, targetUrl) => {
  if (typeof targetUrl !== "string" || !String(targetUrl).trim()) {
    const msg = "openExternal: URL must be a non-empty string";
    mainError("[esi-desktop]", msg, targetUrl);
    throw new Error(msg);
  }
  const u = String(targetUrl).trim();
  if (!/^https?:\/\//i.test(u)) {
    const msg = `openExternal: only http(s) URLs are allowed, got: ${u.slice(0, 80)}`;
    mainError("[esi-desktop]", msg);
    throw new Error(msg);
  }
  await shell.openExternal(u);
  return true;
});

/** In-app sign-in window (not the system browser). Persists cookies for this app only. */
let authWindow = null;

ipcMain.handle("esiDesktop.openAuthWindow", async (_event, targetUrl) => {
  if (typeof targetUrl !== "string" || !String(targetUrl).trim()) {
    throw new Error("openAuthWindow: URL required");
  }
  const u = String(targetUrl).trim();
  if (!/^https?:\/\//i.test(u)) {
    throw new Error("openAuthWindow: only http(s) URLs are allowed");
  }
  if (authWindow && !authWindow.isDestroyed()) {
    authWindow.focus();
    await authWindow.loadURL(u);
    return { ok: true, reused: true };
  }
  authWindow = new BrowserWindow({
    width: 480,
    height: 720,
    minWidth: 360,
    minHeight: 480,
    title: "Desk sign-in",
    icon: loadAppIcon(),
    backgroundColor: "#0c0c0c",
    autoHideMenuBar: true,
    parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined,
    modal: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      partition: "persist:esi-desktop-auth",
    },
  });
  authWindow.on("closed", () => {
    authWindow = null;
  });
  await authWindow.loadURL(u);
  return { ok: true, reused: false };
});

ipcMain.handle("esiDesktop.closeAuthWindow", async () => {
  if (authWindow && !authWindow.isDestroyed()) {
    authWindow.close();
  }
  authWindow = null;
  return { ok: true };
});

/** Path-only route under the configured web base (e.g. /dashboard, /projects/abc). Rejects schemes and "//". */
function sanitizeWebPathname(p) {
  const raw = typeof p === "string" ? p.trim() : "";
  if (!raw || raw === "/") return "/";
  const s = raw.startsWith("/") ? raw : `/${raw}`;
  if (/\s/.test(s)) throw new Error("invalid web path");
  if (/\/\//.test(s) || /:/.test(s)) throw new Error("invalid web path");
  return s;
}

/**
 * Open the Esi web app at a path on the configured host (same rules as getWebBaseUrl).
 * Used by welcome "Open web", menus, and deep links.
 */
ipcMain.handle("esiDesktop.openWebPath", async (_event, { path: pathname } = {}) => {
  const b = requireWebBaseUrl();
  if (!/^https?:\/\//i.test(b)) {
    throw new Error("Web base URL is not configured (expected http/https).");
  }
  const suffix =
    pathname == null || pathname === "" ? "/" : sanitizeWebPathname(String(pathname));
  const url = `${b}${suffix}`;
  await shell.openExternal(url);
  return { ok: true, url };
});

/** Native OS folder picker (Windows/macOS/Linux). Renderer sets local draft label from folderName. */
ipcMain.handle("esiDesktop.pickProjectFolder", async () => {
  const w = BrowserWindow.getFocusedWindow() || mainWindow;
  if (!w || w.isDestroyed()) {
    return { canceled: true, folderPath: null, folderName: null };
  }
  const r = await dialog.showOpenDialog(w, {
    properties: ["openDirectory"],
    title: "Select project folder",
    buttonLabel: "Select folder",
  });
  if (r.canceled || !r.filePaths?.length) {
    return { canceled: true, folderPath: null, folderName: null };
  }
  const folderPath = r.filePaths[0];
  return {
    canceled: false,
    folderPath,
    folderName: path.basename(folderPath),
  };
});

ipcMain.handle("esiDesktop.scanProjectFolder", async (_event, { folderPath, maxFiles } = {}) => {
  const root = typeof folderPath === "string" ? folderPath.trim() : "";
  if (!root) throw new Error("folderPath is required");
  const limit = Number.isFinite(Number(maxFiles)) ? Math.max(20, Math.min(5000, Number(maxFiles))) : 1500;
  const out = [];
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return {
      ok: true,
      folderPath: root,
      folderName: path.basename(root),
      files: [],
      truncated: false,
      missing: true,
    };
  }

  function walk(dir) {
    if (out.length >= limit) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
      if (out.length >= limit) break;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(full);
        continue;
      }
      if (!e.isFile()) continue;
      const st = fs.statSync(full);
      const rel = path.relative(root, full).replace(/\\/g, "/");
      out.push({
        relative_path: rel,
        filename: path.basename(full),
        created_at_ms:
          Number.isFinite(st.birthtimeMs) && st.birthtimeMs > 0
            ? Math.floor(st.birthtimeMs)
            : Math.floor(st.mtimeMs || Date.now()),
      });
    }
  }

  walk(root);

  const rootReadmeNames = ["README.md", "readme.md", "Readme.md", "README.txt", "README.markdown", "readme.markdown"];
  for (const name of rootReadmeNames) {
    const full = path.join(root, name);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;
    const rel = name.replace(/\\/g, "/");
    const dup = out.some((x) => String(x.relative_path || "").replace(/\\/g, "/") === rel);
    if (!dup) {
      const st = fs.statSync(full);
      out.push({
        relative_path: rel,
        filename: path.basename(full),
        created_at_ms:
          Number.isFinite(st.birthtimeMs) && st.birthtimeMs > 0
            ? Math.floor(st.birthtimeMs)
            : Math.floor(st.mtimeMs || Date.now()),
      });
    }
    break;
  }

  return {
    ok: true,
    folderPath: root,
    folderName: path.basename(root),
    files: out,
    truncated: out.length >= limit,
  };
});

/**
 * Resolve a relative path under an absolute root. Uses direct join first; on Windows,
 * falls back to case-insensitive segment matching so Explorer/OneDrive casing mismatches
 * still open the same file as the vault scan.
 */
function resolvePathUnderRoot(rootAbs, relRaw) {
  const normalizedRel = String(relRaw || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!normalizedRel || normalizedRel.includes("..")) return null;
  const direct = path.normalize(path.join(rootAbs, normalizedRel));
  const relCheck = path.relative(rootAbs, direct);
  if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) return null;
  try {
    if (fs.existsSync(direct)) {
      const st = fs.statSync(direct);
      if (st.isFile()) return direct;
      return null;
    }
  } catch {
    return null;
  }
  if (process.platform !== "win32") return null;
  const parts = normalizedRel.split("/").filter(Boolean);
  let cur = rootAbs;
  for (const seg of parts) {
    if (!fs.existsSync(cur) || !fs.statSync(cur).isDirectory()) return null;
    let entries;
    try {
      entries = fs.readdirSync(cur);
    } catch {
      return null;
    }
    const match = entries.find((e) => e.toLowerCase() === seg.toLowerCase());
    if (!match) return null;
    cur = path.join(cur, match);
  }
  try {
    if (!fs.existsSync(cur)) return null;
    const st = fs.statSync(cur);
    return st.isFile() ? cur : null;
  } catch {
    return null;
  }
}

function detectMimeFromExt(filePath) {
  const ext = String(path.extname(String(filePath || "") || "").toLowerCase());
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".bmp") return "image/bmp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".tif" || ext === ".tiff") return "image/tiff";
  if (ext === ".svg") return "image/svg+xml";
  return "application/octet-stream";
}

function inferViewportMetadataFromFilename(nameRaw) {
  const name = String(nameRaw || "").toLowerCase();
  let viewMode = "rendered";
  if (name.includes("wire")) viewMode = "wireframe";
  else if (name.includes("ghost")) viewMode = "ghosted";
  else if (name.includes("shade")) viewMode = "shaded";
  else if (name.includes("render")) viewMode = "rendered";
  let renderEngine = "native";
  if (name.includes("vray") || name.includes("v-ray")) renderEngine = "vray";
  else if (name.includes("lumion")) renderEngine = "lumion";
  else if (name.includes("enscape")) renderEngine = "enscape";
  else if (name.includes("cycles")) renderEngine = "cycles";
  else if (name.includes("eevee")) renderEngine = "eevee";
  return { viewMode, renderEngine };
}

const OOO_PICK_EXTS = {
  model: new Set([".3dm", ".step", ".stp", ".iges", ".igs", ".dwg", ".dxf"]),
  drawings: new Set([".pdf", ".dwg", ".dxf", ".svg"]),
  boards: new Set([".ai", ".indd", ".psd", ".pdf", ".png", ".jpg", ".jpeg", ".tif", ".tiff"]),
  image: new Set([".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".tif", ".tiff", ".svg"]),
};

function laneForAutoPickPath(relativePath) {
  const p = String(relativePath || "").toLowerCase();
  const ext = String(path.extname(p || "").toLowerCase());
  if (OOO_PICK_EXTS.model.has(ext)) return "model";
  if (OOO_PICK_EXTS.drawings.has(ext)) return "drawings";
  if (OOO_PICK_EXTS.boards.has(ext)) return "boards";
  if (p.includes("render") || p.includes("export") || p.includes("anim")) return "renders";
  if (p.includes("board") || p.includes("sheet") || p.includes("layout") || p.includes("presentation")) return "boards";
  return "other";
}

function scoreAutoPickCandidate(relativePath, mtimeMs, laneKey, nowMs) {
  const ext = String(path.extname(String(relativePath || "").toLowerCase()));
  const lane = laneForAutoPickPath(relativePath);
  const ageMs = Math.max(0, nowMs - Number(mtimeMs || 0));
  const recencyMin = ageMs / 60000;
  let score = 0;

  // Strongly favor very recent saves (Rhino-style overwrite workflow).
  if (recencyMin <= 1) score += 240;
  else if (recencyMin <= 3) score += 180;
  else if (recencyMin <= 10) score += 120;
  else if (recencyMin <= 60) score += 60;
  else if (recencyMin <= 360) score += 20;

  if (OOO_PICK_EXTS.image.has(ext)) score += 30;
  if (OOO_PICK_EXTS.model.has(ext)) score += 40;
  if (OOO_PICK_EXTS.drawings.has(ext)) score += 25;
  if (OOO_PICK_EXTS.boards.has(ext)) score += 18;

  // Lane-aware boost: selected lane should get the best candidate first.
  const lk = String(laneKey || "").toLowerCase();
  if (lk === "model" && lane === "model") score += 110;
  else if (lk === "drawings" && lane === "drawings") score += 110;
  else if (lk === "boards" && lane === "boards") score += 110;
  else if (lk === "renders" && lane === "renders") score += 90;

  return { lane, score };
}

function gatherOooAutoPickCandidates(folderPath, laneKey, maxFiles = 3000, maxCandidates = 20) {
  const root = typeof folderPath === "string" ? folderPath.trim() : "";
  if (!root || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) return [];
  const limitFiles = Number.isFinite(Number(maxFiles)) ? Math.max(50, Math.min(10000, Number(maxFiles))) : 3000;
  const limitCandidates = Number.isFinite(Number(maxCandidates))
    ? Math.max(1, Math.min(200, Number(maxCandidates)))
    : 20;
  const out = [];
  const now = Date.now();
  let seen = 0;

  function walk(dir) {
    if (seen >= limitFiles) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
      if (seen >= limitFiles) break;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        const low = String(e.name || "").toLowerCase();
        if (low === ".git" || low === "node_modules" || low === ".next" || low === "dist" || low === "build") continue;
        if (low === ".ooo" && !full.toLowerCase().includes(`${path.sep}.ooo${path.sep}previews`)) continue;
        walk(full);
        continue;
      }
      if (!e.isFile()) continue;
      seen += 1;
      let st;
      try {
        st = fs.statSync(full);
      } catch {
        continue;
      }
      const rel = path.relative(root, full).replace(/\\/g, "/");
      if (!rel || rel.includes("..")) continue;
      const ext = String(path.extname(rel).toLowerCase());
      // Only score design-relevant primary candidates.
      if (!OOO_PICK_EXTS.model.has(ext) && !OOO_PICK_EXTS.drawings.has(ext) && !OOO_PICK_EXTS.boards.has(ext)) {
        continue;
      }
      const mtimeMs = Math.floor(Number(st.mtimeMs || Date.now()));
      const scored = scoreAutoPickCandidate(rel, mtimeMs, laneKey, now);
      out.push({
        relative_path: rel,
        filename: path.basename(full),
        modified_at_ms: mtimeMs,
        lane: scored.lane,
        score: scored.score,
      });
    }
  }

  walk(root);
  out.sort((a, b) => Number(b.score || 0) - Number(a.score || 0) || Number(b.modified_at_ms || 0) - Number(a.modified_at_ms || 0));
  return out.slice(0, limitCandidates);
}

function findRecentPreviewCandidate(folderPath, maxFiles = 4000) {
  const root = typeof folderPath === "string" ? folderPath.trim() : "";
  if (!root || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) return null;
  const allowed = new Set([".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".tif", ".tiff", ".svg"]);
  const now = Date.now();
  const recencyCutoffMs = now - 5 * 60 * 1000; // last 5 minutes by default
  function scanDirForRecent(dirPath, options = {}) {
    const {
      max = maxFiles,
      skipDotOoo = true,
    } = options;
    let seen = 0;
    let best = null;
    function walk(dir) {
      if (seen >= max) return;
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const e of entries) {
        if (seen >= max) break;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          const low = e.name.toLowerCase();
          if (low === ".git" || low === "node_modules") continue;
          if (skipDotOoo && low === ".ooo") continue;
          walk(full);
          continue;
        }
        if (!e.isFile()) continue;
        seen += 1;
        const ext = path.extname(e.name).toLowerCase();
        if (!allowed.has(ext)) continue;
        let st;
        try {
          st = fs.statSync(full);
        } catch {
          continue;
        }
        const mtime = Number(st.mtimeMs || 0);
        if (!Number.isFinite(mtime) || mtime < recencyCutoffMs) continue;
        if (!best || mtime > best.mtimeMs) best = { fullPath: full, mtimeMs: mtime, fileName: e.name };
      }
    }
    walk(dirPath);
    return best;
  }

  // Priority 1: deterministic plugin/desktop captures under .ooo/previews
  const preferredDir = path.join(root, ".ooo", "previews");
  if (fs.existsSync(preferredDir) && fs.statSync(preferredDir).isDirectory()) {
    const preferred = scanDirForRecent(preferredDir, { max: Math.min(2000, maxFiles), skipDotOoo: false });
    if (preferred) return preferred;
  }
  // Priority 2: fallback to the whole vault folder.
  return scanDirForRecent(root, { max: maxFiles, skipDotOoo: true });
}

ipcMain.handle("esiDesktop.autoSubmitNativePreviewForState", async (_event, payload = {}) => {
  const stateId = typeof payload.stateId === "string" ? payload.stateId.trim() : "";
  const token = typeof payload.token === "string" ? payload.token.trim() : "";
  const folderPath = typeof payload.folderPath === "string" ? payload.folderPath.trim() : "";
  if (!stateId) return { ok: false, error: "state_id_required" };
  if (!token) return { ok: false, error: "token_required" };
  if (!folderPath) return { ok: false, error: "folder_path_required" };

  const picked = findRecentPreviewCandidate(folderPath);
  if (!picked?.fullPath) return { ok: false, skipped: true, reason: "no_recent_preview_candidate" };

  let fileBytes;
  try {
    fileBytes = fs.readFileSync(picked.fullPath);
  } catch (e) {
    return { ok: false, error: "read_failed", message: e?.message || String(e) };
  }
  const mimeType = detectMimeFromExt(picked.fullPath);
  const meta = inferViewportMetadataFromFilename(picked.fileName);
  const base = requireWebBaseUrl();
  const url = `${base}/api/states/${encodeURIComponent(stateId)}/preview/native`;

  const form = new FormData();
  form.append("preview_file", new Blob([fileBytes], { type: mimeType }), picked.fileName);
  form.append("view_mode", meta.viewMode);
  form.append("render_engine", meta.renderEngine);
  form.append("source_surface", "desktop-folder-watch");
  form.append("camera_name", "auto-detected");

  const res = await net.fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "User-Agent": `EsiDesktop/${app.getVersion()} (Electron; Windows)`,
    },
    body: form,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    return {
      ok: false,
      error: "native_preview_upload_failed",
      status: res.status,
      details: json || text,
    };
  }
  return {
    ok: true,
    stateId,
    sourceFile: picked.fileName,
    viewMode: meta.viewMode,
    renderEngine: meta.renderEngine,
    response: json || {},
  };
});

/** OOO-native candidate selection for one-step commit primary attach (no git). */
ipcMain.handle(
  "esiDesktop.getOooAutoPickCandidates",
  async (_event, { folderPath, laneKey, maxFiles, maxCandidates } = {}) => {
    const root = typeof folderPath === "string" ? folderPath.trim() : "";
    if (!root) return { ok: false, error: "folderPath_required" };
    if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
      return { ok: false, error: "folder_not_found" };
    }
    try {
      const candidates = gatherOooAutoPickCandidates(root, laneKey, maxFiles, maxCandidates);
      return { ok: true, folderPath: root, candidates };
    } catch (e) {
      return { ok: false, error: "scan_failed", message: e?.message || String(e) };
    }
  }
);

ipcMain.handle("esiDesktop.watchProjectFolder", async (_event, { folderPath } = {}) => {
  return startFolderWatch(folderPath);
});

ipcMain.handle("esiDesktop.unwatchProjectFolder", async () => {
  stopFolderWatch();
  return { ok: true };
});

/** Write a README (or other text file) inside a linked project folder; path must stay under folderPath. */
ipcMain.handle("esiDesktop.writeReadmeInFolder", async (_event, payload = {}) => {
  const root = typeof payload.folderPath === "string" ? payload.folderPath.trim() : "";
  if (!root) return { ok: false, error: "folderPath_required" };
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, error: "folder_not_found" };
  }
  const rootAbs = path.resolve(root);
  const relRaw = String(payload.relativePath || "README.md").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!relRaw || relRaw.includes("..")) return { ok: false, error: "invalid_relative_path" };
  const dest = path.normalize(path.join(rootAbs, relRaw));
  const relCheck = path.relative(rootAbs, dest);
  if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) {
    return { ok: false, error: "path_escape" };
  }
  const overwrite = Boolean(payload.overwrite);
  if (fs.existsSync(dest) && !overwrite) {
    return { ok: false, error: "exists", filePath: dest };
  }
  const text = typeof payload.content === "string" ? payload.content : "";
  try {
    fs.writeFileSync(dest, text, "utf8");
  } catch (e) {
    return { ok: false, error: e?.code || "write_failed", message: e?.message || String(e) };
  }
  return { ok: true, filePath: dest };
});

/** Write binary bytes under folderPath (base64). Same path rules as writeReadmeInFolder. */
ipcMain.handle("esiDesktop.writeBinaryFileInFolder", async (_event, payload = {}) => {
  const root = typeof payload.folderPath === "string" ? payload.folderPath.trim() : "";
  if (!root) return { ok: false, error: "folderPath_required" };
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, error: "folder_not_found" };
  }
  const rootAbs = path.resolve(root);
  const relRaw = String(payload.relativePath || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!relRaw || relRaw.includes("..")) return { ok: false, error: "invalid_relative_path" };
  const dest = path.normalize(path.join(rootAbs, relRaw));
  const relCheck = path.relative(rootAbs, dest);
  if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) {
    return { ok: false, error: "path_escape" };
  }
  const overwrite = Boolean(payload.overwrite);
  if (fs.existsSync(dest) && !overwrite) {
    return { ok: false, error: "exists", filePath: dest };
  }
  const b64 = typeof payload.base64 === "string" ? payload.base64 : "";
  if (!b64) return { ok: false, error: "base64_required" };
  try {
    const dir = path.dirname(dest);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dest, Buffer.from(b64, "base64"));
  } catch (e) {
    return { ok: false, error: e?.code || "write_failed", message: e?.message || String(e) };
  }
  return { ok: true, filePath: dest };
});

/**
 * Write fork tip CAD (or other binary) under Downloads/ESI Forks when no vault folder is linked.
 * Open Exact on Desktop must not require Bind first.
 */
ipcMain.handle("esiDesktop.writeBinaryFileToDownloads", async (_event, payload = {}) => {
  const b64 = typeof payload.base64 === "string" ? payload.base64 : "";
  if (!b64) return { ok: false, error: "base64_required" };
  let name = String(payload.filename || "fork-tip.bin")
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    .replace(/[<>:"|?*\u0000-\u001f]/g, "_")
    .trim();
  if (!name || name === "." || name === "..") name = "fork-tip.bin";
  const sub = String(payload.subdir || "ESI Forks")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\.\./g, "")
    .trim() || "ESI Forks";
  try {
    const root = path.join(app.getPath("downloads"), sub);
    fs.mkdirSync(root, { recursive: true });
    let dest = path.join(root, name);
    const overwrite = Boolean(payload.overwrite);
    if (fs.existsSync(dest) && !overwrite) {
      const ext = path.extname(name);
      const base = path.basename(name, ext);
      dest = path.join(root, `${base}-${Date.now()}${ext || ".bin"}`);
    }
    fs.writeFileSync(dest, Buffer.from(b64, "base64"));
    return { ok: true, filePath: dest };
  } catch (e) {
    return { ok: false, error: e?.code || "write_failed", message: e?.message || String(e) };
  }
});

/** Read a UTF-8 text file under folderPath (same path rules as write). */
ipcMain.handle("esiDesktop.readTextFileInFolder", async (_event, payload = {}) => {
  const root = typeof payload.folderPath === "string" ? payload.folderPath.trim() : "";
  if (!root) return { ok: false, error: "folderPath_required" };
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, error: "folder_not_found" };
  }
  const rootAbs = path.resolve(root);
  const relRaw = String(payload.relativePath || "README.md").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!relRaw || relRaw.includes("..")) return { ok: false, error: "invalid_relative_path" };
  const dest = resolvePathUnderRoot(rootAbs, relRaw);
  if (!dest) return { ok: false, error: "not_found" };
  try {
    const content = fs.readFileSync(dest, "utf8");
    return { ok: true, content, filePath: dest };
  } catch (e) {
    return { ok: false, error: e?.code || "read_failed", message: e?.message || String(e) };
  }
});

/** Read a binary file under folderPath and return base64 + metadata for renderer uploads. */
/**
 * Find a file by relative path or basename under folderPath.
 * Also checks one parent level when the sheet is a sibling of the bound subfolder
 * (common: Bind "plimpton 2026" but Chronicle sheet is "plimpton (2).indd" in parent).
 */
ipcMain.handle("esiDesktop.resolveSheetInFolder", async (_event, payload = {}) => {
  const root = typeof payload.folderPath === "string" ? payload.folderPath.trim() : "";
  if (!root) return { ok: false, error: "folderPath_required" };
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, error: "folder_not_found" };
  }
  const rootAbs = path.resolve(root);
  const relRaw = String(payload.relativePath || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!relRaw || relRaw.includes("..")) return { ok: false, error: "invalid_relative_path" };

  const direct = resolvePathUnderRoot(rootAbs, relRaw);
  if (direct) {
    return {
      ok: true,
      folderPath: rootAbs,
      relativePath: path.relative(rootAbs, direct).replace(/\\/g, "/"),
      filePath: direct,
      where: "exact",
    };
  }

  const base = path.basename(relRaw);
  const maxHits = 40;
  const hits = [];
  function walk(dir) {
    if (hits.length >= maxHits) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (hits.length >= maxHits) break;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === ".gos" || e.name === ".tv" || e.name === ".ooo" || e.name === ".git" || e.name === "node_modules") continue;
        walk(full);
        continue;
      }
      if (!e.isFile()) continue;
      if (e.name.toLowerCase() === base.toLowerCase()) {
        hits.push(full);
      }
    }
  }
  walk(rootAbs);
  if (hits.length === 1) {
    const filePath = hits[0];
    return {
      ok: true,
      folderPath: rootAbs,
      relativePath: path.relative(rootAbs, filePath).replace(/\\/g, "/"),
      filePath,
      where: "basename_under_bind",
    };
  }
  if (hits.length > 1) {
    return {
      ok: false,
      error: "ambiguous_basename",
      message: `Multiple files named ${base} under the linked folder. Open the exact sheet from the vault tree.`,
      matches: hits.slice(0, 8).map((p) => path.relative(rootAbs, p).replace(/\\/g, "/")),
    };
  }

  // Sibling of bound subfolder: …/plimpton/file.indd when bind is …/plimpton/plimpton 2026
  const parentAbs = path.resolve(rootAbs, "..");
  if (parentAbs && parentAbs !== rootAbs) {
    const sibling = resolvePathUnderRoot(parentAbs, base);
    if (sibling) {
      return {
        ok: true,
        folderPath: parentAbs,
        relativePath: path.basename(sibling),
        filePath: sibling,
        where: "parent_sibling",
      };
    }
  }

  return { ok: false, error: "not_found", message: `${base} was not found under the linked folder.` };
});

ipcMain.handle("esiDesktop.readBinaryFileInFolder", async (_event, payload = {}) => {
  const root = typeof payload.folderPath === "string" ? payload.folderPath.trim() : "";
  if (!root) return { ok: false, error: "folderPath_required" };
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, error: "folder_not_found" };
  }
  const rootAbs = path.resolve(root);
  const relRaw = String(payload.relativePath || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!relRaw || relRaw.includes("..")) return { ok: false, error: "invalid_relative_path" };
  const dest = resolvePathUnderRoot(rootAbs, relRaw);
  if (!dest) return { ok: false, error: "not_found" };
  try {
    const bytes = fs.readFileSync(dest);
    const st = fs.statSync(dest);
    return {
      ok: true,
      base64: bytes.toString("base64"),
      filePath: dest,
      filename: path.basename(dest),
      mime: detectMimeFromExt(dest),
      mtimeMs: Math.floor(Number(st.mtimeMs || Date.now())),
    };
  } catch (e) {
    return { ok: false, error: e?.code || "read_failed", message: e?.message || String(e) };
  }
});

/** Stat a file under folderPath (fast path check for CAD / large binaries). */
ipcMain.handle("esiDesktop.statFileInFolder", async (_event, payload = {}) => {
  const root = typeof payload.folderPath === "string" ? payload.folderPath.trim() : "";
  if (!root) return { ok: false, error: "folderPath_required" };
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, error: "folder_not_found" };
  }
  const rootAbs = path.resolve(root);
  const relRaw = String(payload.relativePath || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!relRaw || relRaw.includes("..")) return { ok: false, error: "invalid_relative_path" };
  const dest = resolvePathUnderRoot(rootAbs, relRaw);
  if (!dest) return { ok: false, error: "not_found" };
  try {
    const st = fs.statSync(dest);
    if (!st.isFile()) return { ok: false, error: "not_a_file" };
    return {
      ok: true,
      filePath: dest,
      size: st.size,
      mtimeMs: Math.floor(Number(st.mtimeMs || Date.now())),
    };
  } catch (e) {
    return { ok: false, error: e?.code || "stat_failed", message: e?.message || String(e) };
  }
});

/** Open a folder or file in the system file manager (Explorer / Finder). */
ipcMain.handle("esiDesktop.openPathInShell", async (_event, { targetPath } = {}) => {
  const p = typeof targetPath === "string" ? targetPath.trim() : "";
  if (!p) return { ok: false, error: "path_required" };
  try {
    const err = await shell.openPath(p);
    if (err) {
      return {
        ok: false,
        error: "open_failed",
        message: typeof err === "string" ? err : String(err),
      };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.code || "open_failed", message: e?.message || String(e) };
  }
});

function ensureCadFilenameMain(name, fallback = "tip.3dm") {
  let base = String(name || "")
    .trim()
    .replace(/[/\\?%*:|"<>]/g, "_")
    .replace(/\\/g, "/")
    .split("/")
    .pop();
  if (!base || base === "." || base === "..") base = fallback;
  if (!/\.[a-z0-9]{2,8}$/i.test(base)) base = `${base}.3dm`;
  return base;
}

/**
 * Chronicle Download / Open in CAD: fetch tip bytes in main (no renderer CORS / base64 IPC),
 * write to linked folder or Downloads, optionally shell.openPath into Rhino.
 */
ipcMain.handle("esiDesktop.downloadStateCadAndOpen", async (_event, payload = {}) => {
  const apiBase = String(payload.apiBase || "").replace(/\/+$/, "");
  const token = String(payload.token || "").trim();
  const stateId = String(payload.stateId || "").trim();
  const openAfter = payload.openAfter !== false;
  const folderPath = typeof payload.folderPath === "string" ? payload.folderPath.trim() : "";
  const downloadsSubdir =
    String(payload.downloadsSubdir || "ESI Chronicle")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/\.\./g, "")
      .trim() || "ESI Chronicle";
  const filenameHint = String(payload.filenameHint || "tip.3dm").trim();

  if (!apiBase || !token || !stateId) {
    return {
      ok: false,
      error: "missing_args",
      message: "Sign in and open a vault tip first.",
      stage: "args",
    };
  }

  try {
    const metaUrl = `${apiBase}/api/states/${encodeURIComponent(stateId)}/download?format=json`;
    const metaRes = await net.fetch(metaUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "User-Agent": `EsiDesktop/${app.getVersion()} (Electron; Windows)`,
      },
    });
    const metaText = await metaRes.text();
    let meta = null;
    try {
      meta = metaText ? JSON.parse(metaText) : null;
    } catch {
      meta = null;
    }
    if (!metaRes.ok || !meta?.url) {
      return {
        ok: false,
        error: "meta_failed",
        message: (meta && meta.error) || `Could not start download (${metaRes.status}).`,
        stage: "meta",
      };
    }

    const declaredSize =
      meta.byte_size != null
        ? Number(meta.byte_size)
        : meta.byteSize != null
          ? Number(meta.byteSize)
          : null;
    if (declaredSize === 0) {
      return {
        ok: false,
        error: "empty_file",
        message: "Tip CAD on the server is empty. Seal again in Rhino, then retry.",
        stage: "meta",
      };
    }

    const filename = ensureCadFilenameMain(meta.filename || filenameHint);
    const fileRes = await net.fetch(String(meta.url), {
      method: "GET",
      headers: {
        "User-Agent": `EsiDesktop/${app.getVersion()} (Electron; Windows)`,
      },
    });
    if (!fileRes.ok) {
      return {
        ok: false,
        error: "fetch_failed",
        message: `Could not fetch CAD bytes (${fileRes.status}).`,
        stage: "fetch",
      };
    }
    const buf = Buffer.from(await fileRes.arrayBuffer());
    if (!buf.length) {
      // Never write or shell.openPath an empty file.
      return { ok: false, error: "empty_file", message: "Downloaded CAD was empty.", stage: "fetch" };
    }

    let dest = null;
    let where = "downloads";
    if (folderPath && fs.existsSync(folderPath) && fs.statSync(folderPath).isDirectory()) {
      const rootAbs = path.resolve(folderPath);
      dest = path.normalize(path.join(rootAbs, filename));
      const relCheck = path.relative(rootAbs, dest);
      if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) {
        return { ok: false, error: "path_escape", message: "Invalid save path.", stage: "write" };
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      where = "folder";
    } else {
      const root = path.join(app.getPath("downloads"), downloadsSubdir);
      fs.mkdirSync(root, { recursive: true });
      dest = path.join(root, filename);
      fs.writeFileSync(dest, buf);
      where = "downloads";
    }

    let opened = false;
    let openError = null;
    if (openAfter && dest) {
      const err = await shell.openPath(dest);
      if (err) openError = typeof err === "string" ? err : String(err);
      else opened = true;
    }

    return {
      ok: true,
      filePath: dest,
      filename,
      opened,
      openError,
      where,
      vaultBind: meta.vault_bind || meta.vaultBind || null,
    };
  } catch (e) {
    return {
      ok: false,
      error: e?.code || "download_failed",
      message: e?.message || String(e),
      stage: "exception",
    };
  }
});

/** Native multi-file picker, then copy basenames into folderPath (overwrite allowed). */
ipcMain.handle("esiDesktop.pickAndCopyFilesIntoFolder", async (_event, { folderPath } = {}) => {
  const root = typeof folderPath === "string" ? folderPath.trim() : "";
  if (!root || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return { ok: false, error: "folder_not_found" };
  }
  const w = BrowserWindow.getFocusedWindow() || mainWindow;
  if (!w || w.isDestroyed()) return { ok: false, error: "no_window" };
  const r = await dialog.showOpenDialog(w, {
    title: "Choose files to copy into the linked vault folder",
    properties: ["openFile", "multiSelections"],
    buttonLabel: "Copy into vault",
  });
  if (r.canceled || !r.filePaths?.length) return { ok: false, canceled: true };
  const rootAbs = path.resolve(root);
  const copied = [];
  const failed = [];
  for (const fp of r.filePaths) {
    const absSrc = path.resolve(fp);
    if (!fs.existsSync(absSrc) || !fs.statSync(absSrc).isFile()) {
      failed.push(path.basename(fp));
      continue;
    }
    const base = path.basename(absSrc);
    const dest = path.normalize(path.join(rootAbs, base));
    const relCheck = path.relative(rootAbs, dest);
    if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) {
      failed.push(base);
      continue;
    }
    try {
      fs.copyFileSync(absSrc, dest);
      copied.push(base);
    } catch {
      failed.push(base);
    }
  }
  return { ok: copied.length > 0, copied, failed, canceled: false };
});

/** Branches auto-seeded in an earlier desktop build; stripped on bind so only `main` + user branches remain. */
const LEGACY_OOO_BRANCH_KEYS = ["feat/ai-integration", "production", "staging"];

function collaborationBlockFromDesktop({ ownerUserId, viewerUserId }) {
  const o = ownerUserId != null && String(ownerUserId).trim() ? String(ownerUserId).trim() : null;
  const v = viewerUserId != null && String(viewerUserId).trim() ? String(viewerUserId).trim() : null;
  let hint = null;
  if (o && v) hint = v === o ? "owner" : "collaborator";
  return {
    schema_version: 0,
    owner_user_id: o,
    last_viewer_user_id: v,
    desktop_role_hint: hint,
  };
}

function mergeBlockDefault() {
  return {
    schema_version: 0,
    pending_into: null,
    notes:
      "Reserved for OOO branch merge (e.g. feature branch → main). Filled when the merge command and review flow ship.",
  };
}

function sanitizeBranchRootsMap(obj) {
  const src = obj && typeof obj === "object" && !Array.isArray(obj) ? { ...obj } : {};
  for (const k of LEGACY_OOO_BRANCH_KEYS) delete src[k];
  if (!Object.prototype.hasOwnProperty.call(src, "main")) src.main = "";
  return src;
}

function sanitizeBranchPointersMap(obj) {
  const src = obj && typeof obj === "object" && !Array.isArray(obj) ? { ...obj } : {};
  const out = {};
  for (const [k, v] of Object.entries(src)) {
    const key = String(k || "").trim();
    if (!key) continue;
    if (v == null || v === "") {
      out[key] = null;
      continue;
    }
    const id = String(v).trim();
    out[key] = id || null;
  }
  if (!Object.prototype.hasOwnProperty.call(out, "main")) out.main = null;
  return out;
}

function sanitizeBranchMetaMap(obj) {
  const src = obj && typeof obj === "object" && !Array.isArray(obj) ? { ...obj } : {};
  const out = {};
  for (const [k, v] of Object.entries(src)) {
    const key = String(k || "").trim();
    if (!key) continue;
    const row = v && typeof v === "object" && !Array.isArray(v) ? v : {};
    const seed = row.seed_head == null ? null : String(row.seed_head || "").trim() || null;
    out[key] = {
      seed_head: seed,
      first_commit_pending_fork: Boolean(row.first_commit_pending_fork),
    };
  }
  if (!Object.prototype.hasOwnProperty.call(out, "main")) {
    out.main = { seed_head: null, first_commit_pending_fork: false };
  }
  return out;
}

function buildOooEchoConfig({ webOrigin, vaultId, vaultTitle, vaultSlug, ownerUserId, viewerUserId }) {
  // Keep this aligned with `packages/ooo-cli`'s `ooo init` output (Echo bundle pins),
  // so desktop "binding" behaves like CLI init + `vault.id` assignment.
  const cleanWeb = typeof webOrigin === "string" ? webOrigin.trim().replace(/\/+$/, "") : "";
  return {
    schema_version: 1,
    vocabulary: "ooo-v1",
    bundle_id: "OOO-ECHO-r1",
    bundle_code: "OOO-ECHO",
    bundle_revision: 1,
    echo_model_legacy: "OOO-ECHO-v1",
    echo_components: {
      fs: "FS-v1",
      commit: "COMMIT-v1",
      map: "MAP-v1",
      ptr: "PTR-v1",
    },
    vault: {
      id: vaultId ?? null,
      title: vaultTitle ?? null,
      slug: vaultSlug ?? null,
      /** OOO working-branch name; feature branches + merge flow will extend this. */
      working_branch: "main",
    },
    web_origin: cleanWeb || null,
    /** Default git-style branch name for OOO working-branch UI. */
    branch_default: "main",
    /** Only `main` until the user adds branches (desktop UI or manual edit). */
    branch_roots: { main: "" },
    /** Cheap branch pointers: branch name -> latest state id (null until first commit). */
    branch_pointers: { main: null },
    /** Branch metadata for lineage semantics, including first-commit forks_from. */
    branch_meta: { main: { seed_head: null, first_commit_pending_fork: false } },
    tags: [],
    collaboration: collaborationBlockFromDesktop({ ownerUserId, viewerUserId }),
    merge: mergeBlockDefault(),
    note:
      "Desktop bind wrote .ooo/config.json (local anchor) for this vault. CLI-compatible; edit with care.",
  };
}

ipcMain.handle(
  "esiDesktop.bindOooFolder",
  async (_event, { folderPath, vaultId, vaultTitle, vaultSlug, webOrigin, rebind, ownerUserId, viewerUserId } = {}) => {
    const root = typeof folderPath === "string" ? folderPath.trim() : "";
    const vId = typeof vaultId === "string" ? vaultId.trim() : "";
    const canRebind = Boolean(rebind);
    const cleanWeb = typeof webOrigin === "string" ? webOrigin.trim() : "";

    if (!root) return { ok: false, error: "folderPath_required" };
    if (!vId) return { ok: false, error: "vaultId_required" };

    const oooDir = path.join(root, ".ooo");
    const configPath = path.join(oooDir, "config.json");
    const created = !fs.existsSync(configPath);

    if (created) {
      fs.mkdirSync(oooDir, { recursive: true });
      const cfg = buildOooEchoConfig({
        webOrigin: cleanWeb,
        vaultId: vId,
        vaultTitle: vaultTitle ?? null,
        vaultSlug: vaultSlug ?? null,
        ownerUserId,
        viewerUserId,
      });
      fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), "utf8");
      return { ok: true, created: true, updatedVaultId: vId, existingVaultId: null };
    }

    // Validate existing config then update (or refuse if bound to a different vault).
    let existing = null;
    try {
      existing = JSON.parse(fs.readFileSync(configPath, "utf8"));
    } catch (e) {
      if (!canRebind) {
        return { ok: false, error: "ooo_config_invalid_json", details: String(e?.message ?? e) };
      }
    }

    const existingVaultId = existing?.vault?.id ?? null;
    if (existingVaultId && existingVaultId !== vId && !canRebind) {
      return {
        ok: false,
        error: "vault_bound_to_different_vault",
        existingVaultId,
      };
    }

    const next = existing && typeof existing === "object" ? existing : {};
    const prevVault = existing?.vault && typeof existing.vault === "object" ? existing.vault : {};
    const prevBranch =
      typeof prevVault.working_branch === "string" && prevVault.working_branch.trim()
        ? prevVault.working_branch.trim()
        : "main";
    next.vault = {
      id: vId,
      title: vaultTitle ?? null,
      slug: vaultSlug ?? null,
      working_branch: prevBranch,
    };
    next.branch_roots = sanitizeBranchRootsMap(existing?.branch_roots);
    next.branch_pointers = sanitizeBranchPointersMap(existing?.branch_pointers);
    next.branch_meta = sanitizeBranchMetaMap(existing?.branch_meta);
    for (const k of Object.keys(next.branch_roots || {})) {
      if (!Object.prototype.hasOwnProperty.call(next.branch_pointers, k)) next.branch_pointers[k] = null;
      if (!Object.prototype.hasOwnProperty.call(next.branch_meta, k)) {
        next.branch_meta[k] = { seed_head: null, first_commit_pending_fork: false };
      }
    }
    if (!next.branch_default) next.branch_default = existing?.branch_default || "main";
    if (!Array.isArray(next.tags)) next.tags = Array.isArray(existing?.tags) ? existing.tags : [];
    const prevCollab = existing?.collaboration && typeof existing.collaboration === "object" ? existing.collaboration : {};
    const ownerSnap =
      ownerUserId != null && String(ownerUserId).trim()
        ? String(ownerUserId).trim()
        : prevCollab.owner_user_id ?? null;
    next.collaboration = collaborationBlockFromDesktop({
      ownerUserId: ownerSnap,
      viewerUserId,
    });
    next.merge =
      existing?.merge && typeof existing.merge === "object"
        ? { ...mergeBlockDefault(), ...existing.merge }
        : mergeBlockDefault();
    next.web_origin =
      typeof cleanWeb === "string" && cleanWeb.trim() ? cleanWeb.trim().replace(/\/+$/, "") : null;
    if (!next.vocabulary) next.vocabulary = "ooo-v1";
    if (!next.schema_version) next.schema_version = 1;

    fs.mkdirSync(oooDir, { recursive: true });
    fs.writeFileSync(configPath, JSON.stringify(next, null, 2), "utf8");
    return { ok: true, created: false, updatedVaultId: vId, existingVaultId };
  }
);

ipcMain.handle("esiDesktop.startAuth", async (_event, { device_id, exchange_key_hash }) => {
  try {
    const url = `${requireWebBaseUrl()}/api/desktop/auth/start`;
    const json = await postJson(url, { device_id, exchange_key_hash });
    return {
      ok: true,
      authUrl: json.authUrl ?? json.auth_url ?? null,
      auth_url: json.auth_url ?? json.authUrl ?? null,
      expiresAt: json.expiresAt ?? null,
      exchange_key_hash: json.exchange_key_hash ?? null,
    };
  } catch (err) {
    const status = typeof err.status === "number" ? err.status : 0;
    return {
      ok: false,
      status,
      error: String(err.message || err).slice(0, 4000),
      details: ipcSafeJsonClone(err.details),
    };
  }
});

function ipcSafeJsonClone(value) {
  if (value == null) return null;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return typeof value === "string" ? value.slice(0, 8000) : String(value).slice(0, 8000);
  }
}

/**
 * Desktop auth exchange must NOT rely on thrown Error.status reaching the renderer:
 * Electron IPC structured-clone drops custom Error properties, so 409 vs 401 could not be distinguished.
 * Always return a plain, clone-safe object so the renderer can poll 409 and surface 401/500.
 */
ipcMain.handle("esiDesktop.exchangeAuth", async (_event, { exchange_key, device_id }) => {
  try {
    const url = `${requireWebBaseUrl()}/api/desktop/auth/exchange`;
    const json = await postJson(url, { exchange_key, device_id });
    const token = json.token ?? null;
    const refreshToken = json.refresh_token ?? null;
    // Durable backup immediately so OTA restart does not force Connect.
    try {
      writeDeskAuthSecretsToDisk({
        refresh_token: refreshToken,
        access_token: token,
      });
    } catch (e) {
      mainWarn("[auth-secrets] exchange persist failed:", e?.message ?? e);
    }
    return {
      ok: true,
      token,
      refresh_token: refreshToken,
      token_type: json.token_type ?? null,
      user_id: json.user_id ?? null,
    };
  } catch (err) {
    const status = typeof err.status === "number" ? err.status : 0;
    return {
      ok: false,
      status,
      error: String(err.message || err).slice(0, 4000),
      details: ipcSafeJsonClone(err.details),
    };
  }
});

function deskAuthSecretsPath() {
  return path.join(app.getPath("userData"), "esi-desktop-auth-secrets.bin");
}

function encodeDeskAuthSecrets(payload) {
  const json = JSON.stringify({
    refresh_token: typeof payload?.refresh_token === "string" ? payload.refresh_token : null,
    access_token: typeof payload?.access_token === "string" ? payload.access_token : null,
    device_id: typeof payload?.device_id === "string" ? payload.device_id : null,
    device_lease_token:
      typeof payload?.device_lease_token === "string" ? payload.device_lease_token : null,
    device_lease_expires_at:
      typeof payload?.device_lease_expires_at === "string" ? payload.device_lease_expires_at : null,
    saved_at: Date.now(),
  });
  if (safeStorage && typeof safeStorage.isEncryptionAvailable === "function" && safeStorage.isEncryptionAvailable()) {
    return safeStorage.encryptString(json);
  }
  return Buffer.from(json, "utf8");
}

function writeDeskAuthSecretsToDisk({
  refresh_token = null,
  access_token = null,
  device_id = null,
  device_lease_token = null,
  device_lease_expires_at = null,
} = {}) {
  const refresh =
    typeof refresh_token === "string" && refresh_token.trim() ? refresh_token.trim() : null;
  const access =
    typeof access_token === "string" && access_token.trim() ? access_token.trim() : null;
  const deviceId = typeof device_id === "string" && device_id.trim() ? device_id.trim() : null;
  const leaseToken =
    typeof device_lease_token === "string" && device_lease_token.trim()
      ? device_lease_token.trim()
      : null;
  const leaseExpiresAt =
    typeof device_lease_expires_at === "string" && device_lease_expires_at.trim()
      ? device_lease_expires_at.trim()
      : null;
  const target = deskAuthSecretsPath();
  if (!refresh && !access && !deviceId && !leaseToken && !leaseExpiresAt) {
    try {
      fs.unlinkSync(target);
    } catch {
      /* missing is fine */
    }
    return { ok: true, cleared: true };
  }
  fs.writeFileSync(
    target,
    encodeDeskAuthSecrets({
      refresh_token: refresh,
      access_token: access,
      device_id: deviceId,
      device_lease_token: leaseToken,
      device_lease_expires_at: leaseExpiresAt,
    })
  );
  return { ok: true };
}

function decodeDeskAuthSecrets(buf) {
  if (!buf || !Buffer.isBuffer(buf) || buf.length === 0) return null;
  let text = null;
  try {
    if (safeStorage && typeof safeStorage.decryptString === "function") {
      text = safeStorage.decryptString(buf);
    }
  } catch {
    text = null;
  }
  if (!text) {
    try {
      text = buf.toString("utf8");
    } catch {
      return null;
    }
  }
  try {
    const parsed = JSON.parse(text);
    return {
      refresh_token:
        typeof parsed?.refresh_token === "string" && parsed.refresh_token.trim()
          ? parsed.refresh_token.trim()
          : null,
      access_token:
        typeof parsed?.access_token === "string" && parsed.access_token.trim()
          ? parsed.access_token.trim()
          : null,
      device_id:
        typeof parsed?.device_id === "string" && parsed.device_id.trim()
          ? parsed.device_id.trim()
          : null,
      device_lease_token:
        typeof parsed?.device_lease_token === "string" && parsed.device_lease_token.trim()
          ? parsed.device_lease_token.trim()
          : null,
      device_lease_expires_at:
        typeof parsed?.device_lease_expires_at === "string" &&
        parsed.device_lease_expires_at.trim()
          ? parsed.device_lease_expires_at.trim()
          : null,
      saved_at: Number(parsed?.saved_at) || null,
    };
  } catch {
    return null;
  }
}

ipcMain.handle("esiDesktop.saveAuthSecrets", async (_event, payload = {}) => {
  try {
    const written = writeDeskAuthSecretsToDisk({
      refresh_token: payload?.refresh_token,
      access_token: payload?.access_token,
      device_id: payload?.device_id,
      device_lease_token: payload?.device_lease_token,
      device_lease_expires_at: payload?.device_lease_expires_at,
    });
    try {
      const appUrl = requireWebBaseUrl();
      const profileId = resolveEchoProfileId(appUrl);
      if (
        payload?.refresh_token ||
        payload?.access_token ||
        payload?.device_id ||
        payload?.device_lease_token ||
        payload?.device_lease_expires_at
      ) {
        writeEchoHomeTokens({
          profileId,
          appUrl,
          access_token: payload?.access_token,
          refresh_token: payload?.refresh_token,
          extra: {
            deviceId: payload?.device_id ?? null,
            deviceLeaseToken: payload?.device_lease_token ?? null,
            deviceLeaseExpiresAt: payload?.device_lease_expires_at ?? null,
          },
        });
      }
    } catch (e) {
      mainWarn("[auth-secrets] ~/.esi persist failed:", e?.message ?? e);
    }
    return written;
  } catch (err) {
    mainWarn("[auth-secrets] save failed:", err?.message ?? err);
    return { ok: false, error: String(err?.message || err).slice(0, 400) };
  }
});

ipcMain.handle("esiDesktop.loadAuthSecrets", async () => {
  try {
    let fromHome = null;
    try {
      const appUrl = requireWebBaseUrl();
      fromHome = readEchoHomeTokens(resolveEchoProfileId(appUrl));
    } catch {
      fromHome = null;
    }
    const target = deskAuthSecretsPath();
    let decoded = null;
    if (fs.existsSync(target)) {
      decoded = decodeDeskAuthSecrets(fs.readFileSync(target));
    }
    const refresh_token = fromHome?.refresh_token || decoded?.refresh_token || null;
    const access_token = fromHome?.access_token || decoded?.access_token || null;
    const device_id =
      (typeof fromHome?.cfg?.deviceId === "string" && fromHome.cfg.deviceId.trim()
        ? fromHome.cfg.deviceId.trim()
        : null) ||
      decoded?.device_id ||
      null;
    const device_lease_token =
      (typeof fromHome?.cfg?.deviceLeaseToken === "string" && fromHome.cfg.deviceLeaseToken.trim()
        ? fromHome.cfg.deviceLeaseToken.trim()
        : null) ||
      decoded?.device_lease_token ||
      null;
    const device_lease_expires_at =
      (typeof fromHome?.cfg?.deviceLeaseExpiresAt === "string" &&
      fromHome.cfg.deviceLeaseExpiresAt.trim()
        ? fromHome.cfg.deviceLeaseExpiresAt.trim()
        : null) ||
      decoded?.device_lease_expires_at ||
      null;
    return {
      ok: true,
      refresh_token,
      access_token,
      device_id,
      device_lease_token,
      device_lease_expires_at,
      saved_at: decoded?.saved_at ?? null,
    };
  } catch (err) {
    mainWarn("[auth-secrets] load failed:", err?.message ?? err);
    return { ok: false, refresh_token: null, access_token: null, error: String(err?.message || err).slice(0, 400) };
  }
});

ipcMain.handle("esiDesktop.refreshAuth", async (_event, { refresh_token }) => {
  const appUrl = requireWebBaseUrl();
  const profileId = resolveEchoProfileId(appUrl);
  const lockDir = tryAcquireEchoRefreshLock(profileId);
  try {
    const disk = readEchoHomeTokens(profileId);
    let presented =
      (disk?.refresh_token && disk.refresh_token.trim()) ||
      (typeof refresh_token === "string" && refresh_token.trim() ? refresh_token.trim() : "");
    if (!presented) {
      return { ok: false, status: 400, error: "refresh_token is required", code: "missing_refresh_token" };
    }
    const url = `${appUrl}/api/desktop/auth/refresh`;
    const json = await postJson(url, { refresh_token: presented });
    const token = json.token ?? null;
    const nextRefresh =
      typeof json.refresh_token === "string" && json.refresh_token.trim()
        ? json.refresh_token.trim()
        : presented;
    try {
      writeDeskAuthSecretsToDisk({
        refresh_token: nextRefresh,
        access_token: token,
      });
    } catch (e) {
      mainWarn("[auth-secrets] refresh persist failed:", e?.message ?? e);
    }
    try {
      writeEchoHomeTokens({
        profileId,
        appUrl,
        access_token: token,
        refresh_token: nextRefresh,
      });
    } catch (e) {
      mainWarn("[auth-secrets] ~/.esi refresh persist failed:", e?.message ?? e);
    }
    return {
      ok: true,
      token,
      refresh_token: json.refresh_token ?? nextRefresh,
      token_type: json.token_type ?? null,
    };
  } catch (err) {
    const status = typeof err.status === "number" ? err.status : 0;
    const details = ipcSafeJsonClone(err.details);
    const code =
      details && typeof details === "object" && typeof details.code === "string"
        ? details.code
        : null;
    return {
      ok: false,
      status,
      error: String(err.message || err).slice(0, 4000),
      code,
      details,
    };
  } finally {
    releaseEchoRefreshLock(lockDir);
  }
});

ipcMain.handle(
  "esiDesktop.claimPairing",
  async (_event, { token, pairing_code, device_name, device_id }) => {
    const url = `${requireWebBaseUrl()}/api/desktop/pairing/claim`;
    return postJson(
      url,
      {
        pairing_code,
        device_name: device_name ?? null,
        device_id: device_id ?? null,
      },
      token ? { Authorization: `Bearer ${token}` } : {}
    );
  }
);
