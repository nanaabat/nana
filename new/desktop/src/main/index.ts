import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  net,
  Notification,
  screen,
  safeStorage,
  shell,
} from "electron";
import { autoUpdater } from "electron-updater";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, promises as fs, watch, type FSWatcher } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";

type DesktopConfig = {
  deviceId: string;
  apiBaseUrl: string;
  linkedProjectId: string | null;
  linkedProjectTitle: string | null;
  watchedFolderPath: string | null;
};

type FolderFilePayload = {
  id: string;
  name: string;
  relativePath: string;
  size: number;
  type: string;
  lastModified: number;
  base64: string;
};

type DesktopHttpRequestPayload = {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  json?: unknown;
  formFields?: Array<{ name: string; value: string }>;
  files?: Array<{
    fieldName: string;
    filename: string;
    mimeType: string;
    base64: string;
  }>;
};

type DesktopUpdateStatus = {
  stage:
    | "idle"
    | "checking"
    | "available"
    | "not-available"
    | "downloading"
    | "downloaded"
    | "error"
    | "unsupported";
  message: string;
  version: string | null;
  percent: number | null;
};

type DesktopSidecarState = {
  expanded: boolean;
};

type SidecarAnchor = {
  x: number;
  y: number;
};

type SidecarDragState = {
  startMouseX: number;
  startMouseY: number;
  startWindowX: number;
  startWindowY: number;
} | null;

const DEFAULT_DEV_API_BASE_URL = "http://localhost:3000";
const DEFAULT_PROD_API_BASE_URL = "https://esi.design";
const CONFIG_FILENAME = "desktop-config.json";
const TOKEN_FILENAME = "desktop-token.bin";
const AUTO_UPDATE_CHECK_INTERVAL_MS = 1000 * 60 * 30;
const gotSingleInstanceLock = app.isPackaged ? app.requestSingleInstanceLock() : true;

// Avoid cache permission failures on Windows (especially in synced/locked profiles)
// by pinning Chromium cache/session data to writable temp directories.
try {
  const cacheSuffix = `esi-${process.pid}-${Date.now()}`;
  app.commandLine.appendSwitch("disk-cache-dir", join(tmpdir(), `${cacheSuffix}-disk-cache`));
  app.commandLine.appendSwitch("disable-http-cache");
  app.commandLine.appendSwitch("disable-gpu-shader-disk-cache");
  app.setPath("sessionData", join(tmpdir(), `${cacheSuffix}-session-cache`));
} catch {
  // If Electron rejects this path, continue with default behavior.
}

let mainWindow: BrowserWindow | null = null;
let sidecarWindow: BrowserWindow | null = null;
let currentWatcher: FSWatcher | null = null;
let watcherFolderPath: string | null = null;
let watcherFlushTimeout: NodeJS.Timeout | null = null;
const pendingChangedPaths = new Set<string>();
let updateListenersRegistered = false;
let sidecarState: DesktopSidecarState = {
  expanded: false,
};
let sidecarAnchor: SidecarAnchor | null = null;
let sidecarDragState: SidecarDragState = null;
let updateCheckTimer: NodeJS.Timeout | null = null;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadUrlWithRetry(window: BrowserWindow, url: string, attempts = 20, delayMs = 500) {
  let lastError: unknown = null;
  for (let i = 0; i < attempts; i++) {
    try {
      if (!window || window.isDestroyed()) {
        throw new Error("BrowserWindow was destroyed before loadURL");
      }
      await window.loadURL(url);
      return;
    } catch (error) {
      lastError = error;
      await sleep(delayMs);
    }
  }
  throw lastError ?? new Error(`Could not load URL: ${url}`);
}

/** Prefer unpacked `dist/` (see `asarUnpack`) so Windows can load `file:` reliably; fallback to asar path. */
function getRendererIndexHtmlPath(): string {
  if (!app.isPackaged) {
    return join(__dirname, "../../dist/index.html");
  }
  const unpacked = join(process.resourcesPath, "app.asar.unpacked", "dist", "index.html");
  if (existsSync(unpacked)) {
    return unpacked;
  }
  return join(__dirname, "../../dist/index.html");
}

async function loadPackagedOrDevRenderer(window: BrowserWindow, query: Record<string, string> | undefined) {
  if (process.env["ELECTRON_RENDERER_URL"]) {
    const base = process.env["ELECTRON_RENDERER_URL"];
    if (query && Object.keys(query).length > 0) {
      const u = new URL(base);
      for (const [k, v] of Object.entries(query)) {
        u.searchParams.set(k, v);
      }
      await loadUrlWithRetry(window, u.toString());
    } else {
      await loadUrlWithRetry(window, base);
    }
    return;
  }
  const indexPath = getRendererIndexHtmlPath();
  const fileUrl = pathToFileURL(indexPath);
  if (query && Object.keys(query).length > 0) {
    fileUrl.search = new URLSearchParams(query).toString();
  }
  console.log("[desktop] Loading renderer:", fileUrl.href);
  await loadUrlWithRetry(window, fileUrl.href);
}

function emitUpdateStatus(status: DesktopUpdateStatus) {
  sendToRenderer("desktop:update-status", status);
}

function emitSidecarState() {
  sendToRenderer("desktop:sidecar-state", sidecarState);
}

function showDesktopNotification(title: string, body: string) {
  if (!Notification.isSupported()) return;
  new Notification({
    title,
    body,
    silent: false,
  }).show();
}

function focusOpenWindows() {
  if (mainWindow) {
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.show();
    mainWindow.focus();
  }

  if (sidecarWindow) {
    sidecarWindow.showInactive();
  }
}

/**
 * OTA updates must use the same host that serves `latest.yml` + installers.
 * Packaged builds always use production (or ESI_UPDATE_FEED_BASE), not the user's API field,
 * so a stale localhost config never breaks auto-update.
 *
 * Optional: set `ESI_UPDATE_FEED_BASE` (e.g. https://staging.example.com) before launch.
 */
function resolveUpdateFeedRoot(apiBaseUrl: string): string {
  const override = process.env.ESI_UPDATE_FEED_BASE?.trim();
  if (override) {
    return override.replace(/\/+$/, "");
  }
  if (app.isPackaged) {
    return DEFAULT_PROD_API_BASE_URL;
  }
  return apiBaseUrl.replace(/\/+$/, "");
}

function buildUpdateFeedUrl(apiBaseUrl: string) {
  return `${resolveUpdateFeedRoot(apiBaseUrl)}/api/desktop/updates/windows`;
}

function registerAutoUpdaterListeners() {
  if (updateListenersRegistered) return;
  updateListenersRegistered = true;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  // Keep renderer state in sync with updater lifecycle.
  autoUpdater.on("checking-for-update", () => {
    emitUpdateStatus({
      stage: "checking",
      message: "Checking for updates...",
      version: null,
      percent: null,
    });
  });

  autoUpdater.on("update-available", (info) => {
    emitUpdateStatus({
      stage: "available",
      message: `Update ${info.version} found. Downloading now...`,
      version: info.version ?? null,
      percent: 0,
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    emitUpdateStatus({
      stage: "not-available",
      message: "You already have the latest version installed.",
      version: info?.version ?? null,
      percent: null,
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    emitUpdateStatus({
      stage: "downloading",
      message: `Downloading update... ${Math.round(progress.percent)}%`,
      version: null,
      percent: progress.percent,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    emitUpdateStatus({
      stage: "downloaded",
      message: `Update ${info.version} is ready and will install when Esi closes or restarts.`,
      version: info.version ?? null,
      percent: 100,
    });
    showDesktopNotification(
      "Esi update ready",
      `Version ${info.version} will install automatically when you close or restart Esi.`
    );
  });

  autoUpdater.on("error", (error) => {
    emitUpdateStatus({
      stage: "error",
      message: error?.message || "Update check failed.",
      version: null,
      percent: null,
    });
  });
}

async function checkForDesktopUpdates(apiBaseUrl: string): Promise<DesktopUpdateStatus> {
  if (!app.isPackaged) {
    const status: DesktopUpdateStatus = {
      stage: "unsupported",
      message: "Auto-update checks only run in the installed app.",
      version: null,
      percent: null,
    };
    emitUpdateStatus(status);
    return status;
  }

  registerAutoUpdaterListeners();
  const feedUrl = buildUpdateFeedUrl(apiBaseUrl);
  console.log("[desktop] OTA feed:", feedUrl);

  try {
    autoUpdater.setFeedURL({
      provider: "generic",
      url: feedUrl,
    });
    await autoUpdater.checkForUpdates();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[desktop] checkForUpdates failed:", error);
    const errStatus: DesktopUpdateStatus = {
      stage: "error",
      message: message.includes("ENOTFOUND") || message.includes("ERR_NAME_NOT_RESOLVED")
        ? "Could not reach update server. Check your connection."
        : message,
      version: null,
      percent: null,
    };
    emitUpdateStatus(errStatus);
    return errStatus;
  }

  return {
    stage: "checking",
    message: `Checking ${feedUrl}`,
    version: null,
    percent: null,
  } satisfies DesktopUpdateStatus;
}

function scheduleAutomaticUpdateChecks(apiBaseUrl: string) {
  if (updateCheckTimer) {
    clearInterval(updateCheckTimer);
    updateCheckTimer = null;
  }
  if (!app.isPackaged) return;

  void checkForDesktopUpdates(apiBaseUrl).catch(() => undefined);
  updateCheckTimer = setInterval(() => {
    void checkForDesktopUpdates(apiBaseUrl).catch(() => undefined);
  }, AUTO_UPDATE_CHECK_INTERVAL_MS);
}

function mimeTypeForFile(filePath: string): string {
  switch (extname(filePath).toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".gif":
      return "image/gif";
    case ".webp":
      return "image/webp";
    case ".pdf":
      return "application/pdf";
    case ".svg":
      return "image/svg+xml";
    case ".txt":
    case ".md":
      return "text/plain";
    default:
      return "application/octet-stream";
  }
}

function configPath() {
  return join(app.getPath("userData"), CONFIG_FILENAME);
}

function tokenPath() {
  return join(app.getPath("userData"), TOKEN_FILENAME);
}

function sendToRenderer(channel: string, payload: unknown) {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(channel, payload);
  }
}

const SIDECAR_WIDTH = 320;
const SIDECAR_HEIGHT = 430;

function sidecarBounds() {
  const workArea = screen.getPrimaryDisplay().workArea;
  const fallbackX = workArea.x + workArea.width - SIDECAR_WIDTH - 24;
  const fallbackY = workArea.y + Math.round((workArea.height - SIDECAR_HEIGHT) / 2);
  const x = sidecarAnchor?.x ?? fallbackX;
  const y = sidecarAnchor?.y ?? fallbackY;
  return { x, y, width: SIDECAR_WIDTH, height: SIDECAR_HEIGHT };
}

function applySidecarBounds() {
  if (!sidecarWindow) return;
  sidecarWindow.setBounds(sidecarBounds(), true);
  emitSidecarState();
}

async function setSidecarExpanded(expanded: boolean) {
  sidecarState = { expanded };
  emitSidecarState();
  sidecarWindow?.showInactive();
}

function startSidecarDrag(mouseX: number, mouseY: number) {
  if (!sidecarWindow) return;
  const bounds = sidecarWindow.getBounds();
  sidecarDragState = {
    startMouseX: mouseX,
    startMouseY: mouseY,
    startWindowX: bounds.x,
    startWindowY: bounds.y,
  };
}

function updateSidecarDrag(mouseX: number, mouseY: number) {
  if (!sidecarWindow || !sidecarDragState) return;
  const nextX = sidecarDragState.startWindowX + (mouseX - sidecarDragState.startMouseX);
  const nextY = sidecarDragState.startWindowY + (mouseY - sidecarDragState.startMouseY);
  sidecarAnchor = { x: nextX, y: nextY };
  sidecarWindow.setBounds({ ...sidecarWindow.getBounds(), x: nextX, y: nextY }, true);
}

function endSidecarDrag() {
  sidecarDragState = null;
}

async function loadConfig(): Promise<DesktopConfig> {
  const defaultApiBaseUrl = app.isPackaged ? DEFAULT_PROD_API_BASE_URL : DEFAULT_DEV_API_BASE_URL;
  try {
    const raw = await fs.readFile(configPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<DesktopConfig>;
    const apiBaseUrl = parsed.apiBaseUrl || defaultApiBaseUrl;
    // Migrate old packaged installs that were pinned to localhost.
    const normalizedApiBaseUrl =
      app.isPackaged && /localhost|127\.0\.0\.1/i.test(apiBaseUrl)
        ? DEFAULT_PROD_API_BASE_URL
        : apiBaseUrl;
    const nextConfig: DesktopConfig = {
      deviceId: parsed.deviceId || randomUUID(),
      apiBaseUrl: normalizedApiBaseUrl,
      linkedProjectId: parsed.linkedProjectId ?? null,
      linkedProjectTitle: parsed.linkedProjectTitle ?? null,
      watchedFolderPath: parsed.watchedFolderPath ?? null,
    };
    if (
      nextConfig.deviceId !== parsed.deviceId ||
      nextConfig.apiBaseUrl !== parsed.apiBaseUrl ||
      nextConfig.linkedProjectId !== parsed.linkedProjectId ||
      nextConfig.linkedProjectTitle !== parsed.linkedProjectTitle ||
      nextConfig.watchedFolderPath !== parsed.watchedFolderPath
    ) {
      await saveConfig(nextConfig);
    }
    return nextConfig;
  } catch {
    const config: DesktopConfig = {
      deviceId: randomUUID(),
      apiBaseUrl: defaultApiBaseUrl,
      linkedProjectId: null,
      linkedProjectTitle: null,
      watchedFolderPath: null,
    };
    await saveConfig(config);
    return config;
  }
}

async function saveConfig(config: DesktopConfig): Promise<void> {
  await fs.mkdir(app.getPath("userData"), { recursive: true });
  await fs.writeFile(configPath(), JSON.stringify(config, null, 2), "utf8");
}

async function loadDesktopToken(): Promise<string | null> {
  try {
    const encrypted = await fs.readFile(tokenPath());
    if (encrypted.length === 0) return null;
    if (!safeStorage.isEncryptionAvailable()) return encrypted.toString("utf8");
    return safeStorage.decryptString(encrypted);
  } catch {
    return null;
  }
}

async function saveDesktopToken(token: string): Promise<void> {
  await fs.mkdir(app.getPath("userData"), { recursive: true });
  const payload = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(token)
    : Buffer.from(token, "utf8");
  await fs.writeFile(tokenPath(), payload);
}

async function clearDesktopToken(): Promise<void> {
  try {
    await fs.unlink(tokenPath());
  } catch {
    // ignore if the token file does not exist
  }
}

async function collectFolderFiles(rootDir: string): Promise<FolderFilePayload[]> {
  const files: FolderFilePayload[] = [];

  async function walk(currentDir: string) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(currentDir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;
      const stat = await fs.stat(fullPath);
      const buffer = await fs.readFile(fullPath);
      const relativePath = relative(rootDir, fullPath).replace(/\\/g, "/");
      files.push({
        id: createHash("sha1").update(relativePath).digest("hex"),
        name: entry.name,
        relativePath,
        size: stat.size,
        type: mimeTypeForFile(fullPath),
        lastModified: stat.mtimeMs,
        base64: buffer.toString("base64"),
      });
    }
  }

  await walk(rootDir);
  files.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  return files;
}

async function loadFolderSnapshot(folderPath: string | null) {
  if (!folderPath) return null;
  try {
    const files = await collectFolderFiles(folderPath);
    return {
      folderPath,
      files,
    };
  } catch {
    return null;
  }
}

function stopWatchingFolder() {
  currentWatcher?.close();
  currentWatcher = null;
  watcherFolderPath = null;
  if (watcherFlushTimeout) {
    clearTimeout(watcherFlushTimeout);
    watcherFlushTimeout = null;
  }
  pendingChangedPaths.clear();
}

async function flushWatcherChanges(folderPath: string) {
  watcherFlushTimeout = null;
  const changedPaths = Array.from(pendingChangedPaths).sort();
  pendingChangedPaths.clear();
  const snapshot = await loadFolderSnapshot(folderPath);

  sendToRenderer("desktop:folder-updated", {
    folderPath,
    changedPaths,
    files: snapshot?.files ?? [],
    changedAt: new Date().toISOString(),
  });

  if (Notification.isSupported()) {
    new Notification({
      title: "Esi",
      body:
        changedPaths.length > 0
          ? `${changedPaths.length} file${changedPaths.length === 1 ? "" : "s"} changed. Review and commit your update.`
          : "Files changed in your linked folder. Review and commit your update.",
      silent: false,
    }).show();
  }
}

async function startWatchingFolder(folderPath: string | null) {
  stopWatchingFolder();
  if (!folderPath) {
    sendToRenderer("desktop:watch-status", { folderPath: null, active: false });
    return;
  }

  watcherFolderPath = folderPath;
  try {
    currentWatcher = watch(
      folderPath,
      { recursive: true },
      (_eventType, filename) => {
        const changedPath =
          typeof filename === "string" && filename.trim()
            ? filename.replace(/\\/g, "/")
            : "unknown-file";
        pendingChangedPaths.add(changedPath);
        if (watcherFlushTimeout) {
          clearTimeout(watcherFlushTimeout);
        }
        watcherFlushTimeout = setTimeout(() => {
          void flushWatcherChanges(folderPath);
        }, 1200);
      }
    );
    sendToRenderer("desktop:watch-status", { folderPath, active: true });
  } catch {
    sendToRenderer("desktop:watch-status", { folderPath, active: false });
  }
}

function createAppMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: "File",
      submenu: [
        { label: "New Commit", accelerator: "CmdOrCtrl+N", click: () => sendToRenderer("menu:new-commit", {}) },
        { label: "Link Folder...", accelerator: "CmdOrCtrl+O", click: () => sendToRenderer("menu:link-folder", {}) },
        { type: "separator" },
        { label: "Settings", accelerator: "CmdOrCtrl+,", click: () => sendToRenderer("menu:settings", {}) },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "Selection",
      submenu: [
        { label: "Select All Files", accelerator: "CmdOrCtrl+A", click: () => sendToRenderer("menu:select-all", {}) },
        { label: "Deselect", accelerator: "Escape", click: () => sendToRenderer("menu:deselect", {}) },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        { type: "separator" },
        { label: "Toggle Sidebar", accelerator: "CmdOrCtrl+B", click: () => sendToRenderer("menu:toggle-sidebar", {}) },
        { label: "Split View", accelerator: "CmdOrCtrl+\\", click: () => sendToRenderer("menu:split-view", {}) },
      ],
    },
    {
      label: "Go",
      submenu: [
        { label: "Home", accelerator: "CmdOrCtrl+Shift+H", click: () => sendToRenderer("menu:go-home", {}) },
        { label: "Projects", accelerator: "CmdOrCtrl+Shift+P", click: () => sendToRenderer("menu:go-projects", {}) },
        { label: "Timeline", accelerator: "CmdOrCtrl+Shift+T", click: () => sendToRenderer("menu:go-timeline", {}) },
      ],
    },
    {
      label: "Commit",
      submenu: [
        { label: "Quick Commit", accelerator: "CmdOrCtrl+Enter", click: () => sendToRenderer("menu:quick-commit", {}) },
        { label: "Commit with Message...", accelerator: "CmdOrCtrl+Shift+Enter", click: () => sendToRenderer("menu:commit-message", {}) },
        { type: "separator" },
        { label: "View History", click: () => sendToRenderer("menu:view-history", {}) },
        { label: "Restore Previous...", click: () => sendToRenderer("menu:restore-previous", {}) },
      ],
    },
    {
      label: "Help",
      submenu: [
        { label: "Documentation", click: () => shell.openExternal("https://esi.design/docs") },
        { label: "Report Issue", click: () => shell.openExternal("https://esi.design/support") },
        { type: "separator" },
        { label: "About Esi", click: () => sendToRenderer("menu:about", {}) },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    backgroundColor: "#212121",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: "Esi",
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#212121",
      symbolColor: "#cccccc",
      height: 40,
    },
    show: false,
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  createAppMenu();

  try {
    await loadPackagedOrDevRenderer(mainWindow, undefined);
  } catch (error) {
    console.error("[desktop] Failed to load renderer. Falling back to minimal shell.", error);
    // If Chromium closed the window during a failed load, recreate it first.
    if (!mainWindow || mainWindow.isDestroyed()) {
      mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 640,
        backgroundColor: "#212121",
        webPreferences: {
          preload: join(__dirname, "../preload/index.js"),
          contextIsolation: true,
          nodeIntegration: false,
        },
        title: "Esi",
        titleBarStyle: "hidden",
        titleBarOverlay: {
          color: "#212121",
          symbolColor: "#cccccc",
          height: 40,
        },
        show: true,
      });
      mainWindow.on("closed", () => {
        mainWindow = null;
      });
    }
    if (!mainWindow.isDestroyed()) {
      await mainWindow.loadURL(
        `data:text/html,${encodeURIComponent(
          "<!doctype html><html><body style='background:#1f1f1f;color:#e5e5e5;font-family:Segoe UI,Arial;padding:20px'><h2>Esi</h2><p>Renderer failed to start. Install the latest build from esi.design or check Updates after restarting.</p></body></html>"
        )}`
      );
      mainWindow.show();
    }
  }
}

async function createSidecarWindow() {
  const bounds = sidecarBounds();
  sidecarWindow = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    hasShadow: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: "Esi Sidecar",
  });

  sidecarWindow.on("closed", () => {
    sidecarWindow = null;
  });

  sidecarWindow.on("moved", () => {
    if (!sidecarWindow) return;
    const bounds = sidecarWindow.getBounds();
    sidecarAnchor = {
      x: bounds.x,
      y: bounds.y,
    };
  });

  sidecarWindow.on("blur", () => {
    if (sidecarState.expanded) {
      void setSidecarExpanded(false);
    }
  });

  try {
    await loadPackagedOrDevRenderer(sidecarWindow, { view: "sidecar" });
  } catch (error) {
    console.error("[desktop] Failed to load sidecar URL. Falling back to hidden shell.", error);
    if (!sidecarWindow.isDestroyed()) {
      await sidecarWindow.loadURL("data:text/html,<html><body></body></html>");
    }
  }

  sidecarWindow.setVisibleOnAllWorkspaces(true, {
    visibleOnFullScreen: true,
  });
}

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    focusOpenWindows();
  });
}

app.whenReady().then(async () => {
  app.setAppUserModelId("design.esi.desktop");
  registerAutoUpdaterListeners();

  ipcMain.handle("desktop:open-external", async (_event, url: string) => {
    await shell.openExternal(url);
  });

  ipcMain.handle(
    "desktop:notify",
    async (
      _event,
      payload: { title?: string; body?: string }
    ) => {
      showDesktopNotification(payload.title || "Esi", payload.body || "");
      return true;
    }
  );

  ipcMain.handle("desktop:get-config", async () => {
    return loadConfig();
  });

  ipcMain.handle("desktop:get-sidecar-state", async () => {
    return sidecarState;
  });

  ipcMain.handle("desktop:toggle-sidecar", async () => {
    await setSidecarExpanded(!sidecarState.expanded);
    return sidecarState;
  });

  ipcMain.handle("desktop:set-sidecar-expanded", async (_event, expanded: boolean) => {
    await setSidecarExpanded(Boolean(expanded));
    return sidecarState;
  });

  ipcMain.handle("desktop:show-main-window", async () => {
    if (!mainWindow) {
      await createWindow();
    }
    mainWindow?.show();
    mainWindow?.focus();
    return true;
  });

  ipcMain.handle("desktop:start-sidecar-drag", async (_event, payload: { mouseX: number; mouseY: number }) => {
    startSidecarDrag(payload.mouseX, payload.mouseY);
    return true;
  });

  ipcMain.handle("desktop:update-sidecar-drag", async (_event, payload: { mouseX: number; mouseY: number }) => {
    updateSidecarDrag(payload.mouseX, payload.mouseY);
    return true;
  });

  ipcMain.handle("desktop:end-sidecar-drag", async () => {
    endSidecarDrag();
    return true;
  });

  ipcMain.handle("desktop:get-app-version", async () => {
    return app.getVersion();
  });

  ipcMain.handle("desktop:update-config", async (_event, partial: Partial<DesktopConfig>) => {
    const current = await loadConfig();
    const next = { ...current, ...partial };
    await saveConfig(next);
    if (Object.prototype.hasOwnProperty.call(partial, "apiBaseUrl")) {
      scheduleAutomaticUpdateChecks(next.apiBaseUrl);
    }
    if (Object.prototype.hasOwnProperty.call(partial, "watchedFolderPath")) {
      await startWatchingFolder(next.watchedFolderPath ?? null);
    }
    return next;
  });

  ipcMain.handle("desktop:get-token", async () => {
    return loadDesktopToken();
  });

  ipcMain.handle("desktop:set-token", async (_event, token: string) => {
    await saveDesktopToken(token);
    return true;
  });

  ipcMain.handle("desktop:clear-token", async () => {
    await clearDesktopToken();
    return true;
  });

  ipcMain.handle("desktop:check-for-updates", async (_event, apiBaseUrl?: string) => {
    const config = await loadConfig();
    const base = apiBaseUrl?.trim() || config.apiBaseUrl;
    return checkForDesktopUpdates(base);
  });

  ipcMain.handle("desktop:quit-and-install-update", async () => {
    autoUpdater.quitAndInstall();
    return true;
  });

  ipcMain.handle("desktop:pick-folder", async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openDirectory"],
      title: "Choose a project folder",
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const folderPath = result.filePaths[0];
    const files = await collectFolderFiles(folderPath);
    return {
      folderPath,
      files,
    };
  });

  ipcMain.handle("desktop:load-folder", async (_event, folderPath?: string | null) => {
    if (folderPath) {
      return loadFolderSnapshot(folderPath);
    }
    const config = await loadConfig();
    return loadFolderSnapshot(config.watchedFolderPath ?? null);
  });

  ipcMain.handle("desktop:http", async (_event, payload: DesktopHttpRequestPayload) => {
    console.log(`[HTTP] ${payload.method || "GET"} ${payload.url}`);
    const headers = new Headers(payload.headers ?? {});
    const init: RequestInit = {
      method: payload.method ?? "GET",
      headers,
    };

    if (payload.files?.length || payload.formFields?.length) {
      const form = new FormData();
      for (const field of payload.formFields ?? []) {
        form.append(field.name, field.value);
      }
      for (const file of payload.files ?? []) {
        const bytes = Buffer.from(file.base64, "base64");
        const blob = new Blob([bytes], { type: file.mimeType || "application/octet-stream" });
        form.append(file.fieldName, blob, file.filename);
      }
      init.body = form;
    } else if (payload.json !== undefined) {
      headers.set("content-type", "application/json");
      init.body = JSON.stringify(payload.json);
    }

    try {
      // Node's global `fetch` (Undici) often fails on Windows packaged builds with a bare
      // `TypeError: fetch failed`. `net.fetch` uses Chromium's network stack like the browser.
      const response = await net.fetch(payload.url, init);
      const text = await response.text();
      let json: unknown = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }
      console.log(
        `[HTTP] Response ${response.status} ${response.ok ? "OK" : "FAIL"}, data:`,
        json ? JSON.stringify(json).slice(0, 200) : "(empty)"
      );
      return {
        ok: response.ok,
        status: response.status,
        text,
        json,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const cause =
        error instanceof Error && error.cause !== undefined
          ? error.cause instanceof Error
            ? error.cause.message
            : String(error.cause)
          : "";
      const detail = cause && cause !== message ? `${message} — ${cause}` : message;
      console.error(`[HTTP] ${payload.method || "GET"} ${payload.url} failed:`, detail);
      return {
        ok: false,
        status: 0,
        text: detail || "Network request failed",
        json: null,
      };
    }
  });

  await createWindow();
  await createSidecarWindow();
  emitSidecarState();
  const config = await loadConfig();
  scheduleAutomaticUpdateChecks(config.apiBaseUrl);
  if (config.watchedFolderPath) {
    await startWatchingFolder(config.watchedFolderPath);
  }

  app.on("activate", async () => {
    if (!mainWindow) {
      await createWindow();
    }
    if (!sidecarWindow) {
      await createSidecarWindow();
      emitSidecarState();
    }
  });
});

app.on("window-all-closed", () => {
  if (updateCheckTimer) {
    clearInterval(updateCheckTimer);
    updateCheckTimer = null;
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});
