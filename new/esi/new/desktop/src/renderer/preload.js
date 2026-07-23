const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("esiDesktopApi", {
  getWebBaseUrl: () => ipcRenderer.invoke("esiDesktop.getWebBaseUrl"),
  getInfo: () => ipcRenderer.invoke("esiDesktop.getInfo"),
  startAuth: (payload) => ipcRenderer.invoke("esiDesktop.startAuth", payload),
  exchangeAuth: (payload) => ipcRenderer.invoke("esiDesktop.exchangeAuth", payload),
  refreshAuth: (payload) => ipcRenderer.invoke("esiDesktop.refreshAuth", payload),
  saveAuthSecrets: (payload) => ipcRenderer.invoke("esiDesktop.saveAuthSecrets", payload),
  loadAuthSecrets: () => ipcRenderer.invoke("esiDesktop.loadAuthSecrets"),
  claimPairing: (payload) => ipcRenderer.invoke("esiDesktop.claimPairing", payload),
  fetchWebProfile: (payload) => ipcRenderer.invoke("esiDesktop.fetchWebProfile", payload),
  readHostModelPref: () => ipcRenderer.invoke("esiDesktop.readHostModelPref"),
  writeHostModelPref: (payload) => ipcRenderer.invoke("esiDesktop.writeHostModelPref", payload),
  openExternal: (url) => ipcRenderer.invoke("esiDesktop.openExternal", url),
  /** Optional in-app window; Cursor-style login uses openExternal (system browser). */
  openAuthWindow: (url) => ipcRenderer.invoke("esiDesktop.openAuthWindow", url),
  closeAuthWindow: () => ipcRenderer.invoke("esiDesktop.closeAuthWindow"),
  onAuthDeepLink: (fn) => {
    const channel = "esi-desktop:auth-deep-link";
    const handler = (_event, payload) => {
      if (typeof fn === "function") fn(payload || {});
    };
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
  /** Open Esi web app at a path on the configured API host (e.g. /dashboard, /projects/x). */
  openWebPath: (payload) => ipcRenderer.invoke("esiDesktop.openWebPath", payload),
  /** Native folder picker; returns { canceled, folderPath, folderName }. */
  pickProjectFolder: () => ipcRenderer.invoke("esiDesktop.pickProjectFolder"),
  /** Recursively scan a folder and return relative file list for import mapping. */
  scanProjectFolder: (payload) => ipcRenderer.invoke("esiDesktop.scanProjectFolder", payload),
  getOooAutoPickCandidates: (payload) => ipcRenderer.invoke("esiDesktop.getOooAutoPickCandidates", payload),
  autoSubmitNativePreviewForState: (payload) =>
    ipcRenderer.invoke("esiDesktop.autoSubmitNativePreviewForState", payload),
  watchProjectFolder: (payload) => ipcRenderer.invoke("esiDesktop.watchProjectFolder", payload),
  unwatchProjectFolder: () => ipcRenderer.invoke("esiDesktop.unwatchProjectFolder"),
  /** Resolve a Chronicle/sheet path to a real file under (or beside) the linked folder. */
  resolveSheetInFolder: (payload) => ipcRenderer.invoke("esiDesktop.resolveSheetInFolder", payload),
  /** Read a binary file under folderPath and return base64 payload for renderer File construction. */
  readBinaryFileInFolder: (payload) => ipcRenderer.invoke("esiDesktop.readBinaryFileInFolder", payload),
  statFileInFolder: (payload) => ipcRenderer.invoke("esiDesktop.statFileInFolder", payload),
  /** Write README.md (or relativePath) under folderPath; set overwrite true to replace existing. */
  writeReadmeInFolder: (payload) => ipcRenderer.invoke("esiDesktop.writeReadmeInFolder", payload),
  /** Write binary file under folderPath from base64; set overwrite true to replace existing. */
  writeBinaryFileInFolder: (payload) =>
    ipcRenderer.invoke("esiDesktop.writeBinaryFileInFolder", payload),
  /** Write binary under Downloads/ESI Forks (fork tip CAD when vault folder is not linked). */
  writeBinaryFileToDownloads: (payload) =>
    ipcRenderer.invoke("esiDesktop.writeBinaryFileToDownloads", payload),
  /** Main-process tip CAD download + optional shell open (Chronicle Download / Open in CAD). */
  downloadStateCadAndOpen: (payload) =>
    ipcRenderer.invoke("esiDesktop.downloadStateCadAndOpen", payload),
  readTextFileInFolder: (payload) => ipcRenderer.invoke("esiDesktop.readTextFileInFolder", payload),
  openPathInShell: (payload) => ipcRenderer.invoke("esiDesktop.openPathInShell", payload),
  pickAndCopyFilesIntoFolder: (payload) => ipcRenderer.invoke("esiDesktop.pickAndCopyFilesIntoFolder", payload),
  /**
   * Bind a local folder to the currently selected vault for OOO tooling.
   * Writes/updates `${folderPath}/.ooo/config.json`.
   */
  bindOooFolder: (payload) => ipcRenderer.invoke("esiDesktop.bindOooFolder", payload),
  /* send() is more reliable than invoke() for title-bar clicks in some Electron + frameless builds */
  windowMinimize: () => {
    ipcRenderer.send("esi-desktop:window-command", "minimize");
  },
  windowToggleMaximize: () => {
    ipcRenderer.send("esi-desktop:window-command", "toggle-maximize");
    return Promise.resolve({ maximized: false });
  },
  windowClose: () => {
    ipcRenderer.send("esi-desktop:window-command", "close");
  },
  windowIsMaximized: () => ipcRenderer.invoke("esiDesktop.windowIsMaximized"),
  appQuit: () => ipcRenderer.invoke("esiDesktop.appQuit"),
  getAppVersion: () => ipcRenderer.invoke("esiDesktop.getAppVersion"),
  getUpdateStatus: () => ipcRenderer.invoke("esiDesktop.getUpdateStatus"),
  checkForUpdates: () => ipcRenderer.invoke("esiDesktop.checkForUpdates"),
  installUpdateAndRestart: () => ipcRenderer.invoke("esiDesktop.installUpdateAndRestart"),
  onUpdateStatus: (fn) => {
    const channel = "esi-desktop:update-status";
    const handler = (_event, payload) => {
      if (typeof fn === "function") fn(payload || {});
    };
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
  adjustZoom: (delta) => ipcRenderer.invoke("esiDesktop.adjustZoom", delta),
  resetZoom: () => ipcRenderer.invoke("esiDesktop.resetZoom"),
  terminalStart: (payload) => ipcRenderer.invoke("esiDesktop.terminal.start", payload),
  terminalInput: (payload) => ipcRenderer.invoke("esiDesktop.terminal.input", payload),
  terminalKill: () => ipcRenderer.invoke("esiDesktop.terminal.kill"),
  onTerminalReady: (fn) => {
    const channel = "esi-desktop:terminal-ready";
    const handler = (_event, payload) => {
      if (typeof fn === "function") fn(payload || {});
    };
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
  onTerminalData: (fn) => {
    const channel = "esi-desktop:terminal-data";
    const handler = (_event, payload) => {
      if (typeof fn === "function") fn(payload || {});
    };
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
  onTerminalExit: (fn) => {
    const channel = "esi-desktop:terminal-exit";
    const handler = (_event, payload) => {
      if (typeof fn === "function") fn(payload || {});
    };
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
  onFolderChanged: (fn) => {
    const channel = "esi-desktop:folder-changed";
    const handler = (_event, payload) => {
      if (typeof fn === "function") fn(payload || {});
    };
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
  onComposerDraft: (fn) => {
    ipcRenderer.on("esi-desktop:composer-draft", (_event, text) => fn(text));
  },
  /** Fires when the main window is maximized or restored (e.g. snap, double-click title bar). */
  onWindowMaximized: (fn) => {
    const channel = "esi-desktop:window-maximized";
    const handler = (_event, maximized) => {
      if (typeof fn === "function") fn(Boolean(maximized));
    };
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
});

