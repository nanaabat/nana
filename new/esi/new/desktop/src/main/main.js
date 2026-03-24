const path = require("path");
const fs = require("fs");
const util = require("util");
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

function detectGitBranchForDev(webRoot) {
  try {
    // new/esi/new/desktop/src/main -> new/esi ; git root is usually one level above (nana)
    const repoRoot = path.resolve(webRoot, "../..");
    const headPath = path.join(repoRoot, ".git", "HEAD");
    if (!fs.existsSync(headPath)) return null;
    const head = String(fs.readFileSync(headPath, "utf8") || "").trim();
    const m = head.match(/^ref:\s+refs\/heads\/(.+)$/);
    if (m && m[1]) return m[1].trim();
  } catch {
    /* best-effort only */
  }
  return null;
}

/**
 * Dev convenience: if desktop runs from repo without explicit env, read web URL from
 * monorepo env files (new/esi/.env*.local) before localhost fallback.
 */
function readMonorepoEnvWebBaseUrl() {
  if (app.isPackaged) return null;
  try {
    const webRoot = path.resolve(__dirname, "../../../../");
    const envChannel = String(process.env.ESI_DESKTOP_CHANNEL || "").trim().toLowerCase();
    const branch = detectGitBranchForDev(webRoot);

    // Prefer channel-specific files first so staging/main dev flows use the right host.
    const preferred = [];
    if (envChannel === "test" || envChannel === "staging" || branch === "staging") {
      preferred.push(".env.test.local");
    }
    if (envChannel === "main" || envChannel === "prod" || branch === "main" || branch === "master") {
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

/**
 * Hosted Esi web/API origin (same host for OAuth, /api/me, /api/projects, updater feed).
 *
 * Resolution order (no production URL is hardcoded in source):
 * 1. ESI_WEB_BASE_URL or NEXT_PUBLIC_APP_URL (shell / CI)
 * 2. %APPDATA%/Esi/esi-web-config.json
 * 3. Packaged: resources/esi-web-default.json from `npm run web:default` at build time (CI sets ESI_WEB_BASE_URL per channel: esi-test vs esi-main)
 * 4. Unpackaged dev: monorepo env files (`new/esi/.env*.local`) NEXT_PUBLIC_APP_URL
 * 5. Unpackaged dev fallback only: http://localhost:3000
 * 6. Packaged with no config: null (must fix install or config file)
 */
function getWebBaseUrl() {
  const fromEnv = process.env.ESI_WEB_BASE_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (fromEnv && String(fromEnv).trim()) {
    return String(fromEnv).trim().replace(/\/+$/, "");
  }
  const persisted = readPersistedWebBaseUrl();
  if (persisted) return persisted;
  const bundled = readBundledWebDefault();
  if (bundled) return bundled;
  const fromMonorepoEnv = readMonorepoEnvWebBaseUrl();
  if (fromMonorepoEnv) return fromMonorepoEnv;
  if (!app.isPackaged) {
    return "http://localhost:3000";
  }
  return null;
}

function requireWebBaseUrl() {
  const u = getWebBaseUrl();
  if (u == null || (typeof u === "string" && !u.trim())) {
    throw new Error(
      "Esi web API base URL is not configured. Use an installer built with ESI_WEB_BASE_URL (esi-test / esi-main), set %APPDATA%\\Esi\\esi-web-config.json with {\"webBaseUrl\":\"https://…\"}, or set ESI_WEB_BASE_URL for development."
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
/** When true, the next main window `close` event should really close (titlebar ✕), not hide to tray. */
let mainWindowAllowRealClose = false;

/** Old builds wrote this; deleting avoids confusion. Does not stop a running old .exe — see scripts/stop-old-esi.ps1 */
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

/** Optional floating HUD (Next-style); not created at startup — tray “Show commit HUD”. */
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

/** 1×1 gray PNG — Windows tray requires some image */
const TRAY_ICON_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z/B/DwAF/wJ/lV8+hwAAAABJRU5ErkJggg==",
  "base64"
);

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
    title: "Esi Desktop",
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
  /* Avoid console.* here — Windows EPIPE can still crash the main process. */
  mainWindow.loadFile(indexHtml);

  // Never open OAuth / web login inside Electron — use the system browser (cookies + redirects work).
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
    const icon = nativeImage.createFromBuffer(TRAY_ICON_PNG);
    tray = new Tray(icon);
    tray.setToolTip("Esi Desktop");
    tray.setContextMenu(
      Menu.buildFromTemplate([
        {
          label: "Open Esi Desktop",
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

async function setupAutoUpdates() {
  const base = getWebBaseUrl();
  if (!base || !/^https?:\/\//i.test(String(base))) {
    mainWarn("[autoUpdater] skipped: web base URL not configured (set ESI_WEB_BASE_URL or esi-web-config.json / bundled esi-web-default.json)");
    return;
  }
  // Per-arch update channel (x64 / ia32 / arm64) so each Windows build follows its own latest.yml.
  const arch = process.arch;
  const feedBaseUrl = `${String(base).replace(/\/+$/, "")}/api/desktop/updates/windows/${arch}/`;

  mainLog(`[autoUpdater] Windows arch=${arch} feed=${feedBaseUrl} (expects latest.yml under this path)`);

  autoUpdater.logger = {
    info: (...a) => mainLog(...a),
    warn: (...a) => mainWarn(...a),
    error: (...a) => mainError(...a),
  };
  autoUpdater.autoDownload = true;
  autoUpdater.setFeedURL({
    provider: "generic",
    url: feedBaseUrl,
  });

  autoUpdater.on("error", (err) => {
    mainError("[autoUpdater] error", err);
  });

  autoUpdater.on("update-available", () => {
    if (mainWindow) mainWindow.webContents.send("esi-desktop:update-available");
  });

  autoUpdater.on("update-downloaded", () => {
    if (mainWindow) mainWindow.webContents.send("esi-desktop:update-downloaded");
    autoUpdater.quitAndInstall(false, true);
  });

  try {
    await autoUpdater.checkForUpdates();
  } catch (e) {
    mainWarn("[autoUpdater] checkForUpdates failed:", e?.message ?? e);
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

app.on("second-instance", () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    // Dev: a second `npm run dev` would otherwise exit and leave this stale window.
    if (!app.isPackaged) {
      mainWindow.webContents.reloadIgnoringCache();
      if (commitHudWindow && !commitHudWindow.isDestroyed()) {
        commitHudWindow.webContents.reloadIgnoringCache();
      }
    }
  } else {
    createMainWindow();
  }
});

app.whenReady().then(async () => {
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
    `[esi-desktop] ${app.getVersion()} — no round “E” bubble in this build. If you still see one, an OLD process is running; run scripts/stop-old-esi.ps1 or Task Manager → end Esi / electron for this app.`
  );
  {
    const wb = getWebBaseUrl();
    mainLog(
      `[esi-desktop] Web/API base: ${wb ?? "(not configured — packaged builds need CI-baked esi-web-default.json or esi-web-config.json)"} (env → userData → bundled; dev fallback localhost only when unpackaged)`
    );
  }
  createMainWindow();
  createTray();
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
      const rel = path.relative(root, full).replace(/\\/g, "/");
      out.push({
        relative_path: rel,
        filename: path.basename(full),
      });
    }
  }

  walk(root);
  return {
    ok: true,
    folderPath: root,
    folderName: path.basename(root),
    files: out,
    truncated: out.length >= limit,
  };
});

ipcMain.handle("esiDesktop.startAuth", async (_event, { device_id, exchange_key_hash }) => {
  const url = `${requireWebBaseUrl()}/api/desktop/auth/start`;
  return postJson(url, { device_id, exchange_key_hash });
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
ipcMain.handle("esiDesktop.exchangeAuth", async (_event, { exchange_key }) => {
  try {
    const url = `${requireWebBaseUrl()}/api/desktop/auth/exchange`;
    const json = await postJson(url, { exchange_key });
    return {
      ok: true,
      token: json.token ?? null,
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
