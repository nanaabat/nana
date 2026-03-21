const path = require("path");
const crypto = require("crypto");
const { app, BrowserWindow, ipcMain, net, shell } = require("electron");
const { autoUpdater } = require("electron-updater");

const WEB_BASE_URL =
  process.env.ESI_WEB_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    title: "esi",
    backgroundColor: "#0a0a0b",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "../renderer/preload.js"),
    },
  });

  mainWindow.loadFile(path.join(__dirname, "../renderer/dist/index.html"));

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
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

async function getJson(url) {
  const res = await net.fetch(url, { method: "GET" });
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
  // Feed should serve `latest.yml` and referenced artifacts.
  // Our web implementation serves those from:
  //   /api/desktop/updates/windows/latest.yml
  const feedBaseUrl = `${WEB_BASE_URL.replace(/\/+$/, "")}/api/desktop/updates/windows/`;

  autoUpdater.logger = console;
  autoUpdater.autoDownload = true;
  // electron-updater requires explicit provider (plain { url } is not enough in v6+).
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

  // Start checking after window is ready.
  try {
    await autoUpdater.checkForUpdates();
  } catch (e) {
    // Non-fatal during dev.
    console.warn("[autoUpdater] checkForUpdates failed:", e?.message ?? e);
  }
}

// Desktop security: enforce one instance.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

app.on("second-instance", () => {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  createWindow();
  try {
    await setupAutoUpdates();
  } catch (e) {
    console.warn("[autoUpdater] setup failed:", e?.message ?? e);
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("esiDesktop.getWebBaseUrl", async () => WEB_BASE_URL.replace(/\/+$/, ""));

ipcMain.handle("esiDesktop.getInfo", async () => {
  const url = `${WEB_BASE_URL.replace(/\/+$/, "")}/api/desktop/info`;
  return getJson(url);
});

ipcMain.handle("esiDesktop.openExternal", async (_event, targetUrl) => {
  if (typeof targetUrl === "string" && /^https?:\/\//i.test(targetUrl)) {
    await shell.openExternal(targetUrl);
  }
});

ipcMain.handle("esiDesktop.startAuth", async (_event, { device_id, exchange_key_hash }) => {
  const url = `${WEB_BASE_URL.replace(/\/+$/, "")}/api/desktop/auth/start`;
  return postJson(url, { device_id, exchange_key_hash });
});

ipcMain.handle(
  "esiDesktop.exchangeAuth",
  async (_event, { exchange_key }) => {
    const url = `${WEB_BASE_URL.replace(/\/+$/, "")}/api/desktop/auth/exchange`;
    return postJson(url, { exchange_key });
  }
);

ipcMain.handle(
  "esiDesktop.claimPairing",
  async (_event, { token, pairing_code, device_name, device_id }) => {
    const url = `${WEB_BASE_URL.replace(/\/+$/, "")}/api/desktop/pairing/claim`;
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

