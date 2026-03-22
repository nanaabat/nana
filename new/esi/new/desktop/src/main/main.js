const path = require("path");
const fs = require("fs");
const {
  app,
  BrowserWindow,
  ipcMain,
  net,
  shell,
  Menu,
  Tray,
  nativeImage,
  screen,
  session,
} = require("electron");
const { autoUpdater } = require("electron-updater");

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
    console.warn("[esi-desktop] esi-web-config.json:", e?.message ?? e);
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
    console.warn("[esi-desktop] esi-web-default.json:", e?.message ?? e);
  }
  return null;
}

function getWebBaseUrl() {
  const fromEnv = process.env.ESI_WEB_BASE_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (fromEnv && String(fromEnv).trim()) {
    return String(fromEnv).trim().replace(/\/+$/, "");
  }
  const persisted = readPersistedWebBaseUrl();
  if (persisted) return persisted;
  const bundled = readBundledWebDefault();
  if (bundled) return bundled;
  return "http://localhost:3000";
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
      console.log("[esi-desktop] removed legacy esi-bubble-bounds.json");
    }
  } catch (e) {
    console.warn("[esi-desktop] legacy bubble file cleanup:", e?.message ?? e);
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
    console.warn("[esi-desktop] commit HUD bounds save failed:", e?.message ?? e);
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
  console.log("[esi-desktop] loading UI from", path.resolve(indexHtml));
  mainWindow.loadFile(indexHtml);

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
    console.warn("[esi-desktop] tray not available:", e?.message ?? e);
  }
}

async function postJson(url, payload, extraHeaders = {}) {
  const res = await net.fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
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
    headers: { ...extraHeaders },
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
  // Per-arch update channel (x64 / ia32 / arm64) so each Windows build follows its own latest.yml.
  const arch = process.arch;
  const feedBaseUrl = `${getWebBaseUrl()}/api/desktop/updates/windows/${arch}/`;

  console.log(`[autoUpdater] Windows arch=${arch} feed=${feedBaseUrl} (expects latest.yml under this path)`);

  autoUpdater.logger = console;
  autoUpdater.autoDownload = true;
  autoUpdater.setFeedURL({
    provider: "generic",
    url: feedBaseUrl,
  });

  autoUpdater.on("error", (err) => {
    console.error("[autoUpdater] error", err);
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
    console.warn("[autoUpdater] checkForUpdates failed:", e?.message ?? e);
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
      console.log("[esi-desktop] dev: session cache cleared (fresh index.html/CSS)");
    } catch (e) {
      console.warn("[esi-desktop] clearCache:", e?.message ?? e);
    }
  }
  console.log(
    `[esi-desktop] ${app.getVersion()} — no round “E” bubble in this build. If you still see one, an OLD process is running; run scripts/stop-old-esi.ps1 or Task Manager → end Esi / electron for this app.`
  );
  console.log(
    `[esi-desktop] Web/API base: ${getWebBaseUrl()} (env, userData/esi-web-config.json, or bundled esi-web-default.json)`
  );
  createMainWindow();
  createTray();
  try {
    await setupAutoUpdates();
  } catch (e) {
    console.warn("[autoUpdater] setup failed:", e?.message ?? e);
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
      console.warn("[esi-desktop] minimize", err?.message ?? err);
    }
    return;
  }
  if (cmd === "toggle-maximize") {
    try {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
      /* esi-desktop:window-maximized is sent from maximize/unmaximize listeners */
    } catch (err) {
      console.warn("[esi-desktop] toggle maximize", err?.message ?? err);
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

ipcMain.handle("esiDesktop.getWebLoginUrl", async () => `${getWebBaseUrl()}/login`);

/** Returns display name/email from GET /api/me (Bearer) for sidebar account label. */
ipcMain.handle("esiDesktop.fetchWebProfile", async (_event, { token } = {}) => {
  if (!token || typeof token !== "string") {
    return { ok: false, error: "missing_token" };
  }
  const url = `${getWebBaseUrl()}/api/me`;
  try {
    const json = await getJson(url, { Authorization: `Bearer ${token}` });
    return {
      ok: true,
      displayName: typeof json.displayName === "string" ? json.displayName : "",
      email: typeof json.email === "string" ? json.email : "",
      ownerHandle: typeof json.ownerHandle === "string" ? json.ownerHandle : "",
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
  const url = `${getWebBaseUrl()}/api/desktop/info`;
  return getJson(url);
});

ipcMain.handle("esiDesktop.openExternal", async (_event, targetUrl) => {
  if (typeof targetUrl === "string" && /^https?:\/\//i.test(targetUrl)) {
    await shell.openExternal(targetUrl);
  }
});

ipcMain.handle("esiDesktop.startAuth", async (_event, { device_id, exchange_key_hash }) => {
  const url = `${getWebBaseUrl()}/api/desktop/auth/start`;
  return postJson(url, { device_id, exchange_key_hash });
});

ipcMain.handle("esiDesktop.exchangeAuth", async (_event, { exchange_key }) => {
  const url = `${getWebBaseUrl()}/api/desktop/auth/exchange`;
  return postJson(url, { exchange_key });
});

ipcMain.handle(
  "esiDesktop.claimPairing",
  async (_event, { token, pairing_code, device_name, device_id }) => {
    const url = `${getWebBaseUrl()}/api/desktop/pairing/claim`;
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
