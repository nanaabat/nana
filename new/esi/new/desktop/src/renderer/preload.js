const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("esiDesktopApi", {
  getWebBaseUrl: () => ipcRenderer.invoke("esiDesktop.getWebBaseUrl"),
  getInfo: () => ipcRenderer.invoke("esiDesktop.getInfo"),
  startAuth: (payload) => ipcRenderer.invoke("esiDesktop.startAuth", payload),
  exchangeAuth: (payload) => ipcRenderer.invoke("esiDesktop.exchangeAuth", payload),
  claimPairing: (payload) => ipcRenderer.invoke("esiDesktop.claimPairing", payload),
  fetchWebProfile: (payload) => ipcRenderer.invoke("esiDesktop.fetchWebProfile", payload),
  openExternal: (url) => ipcRenderer.invoke("esiDesktop.openExternal", url),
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
  adjustZoom: (delta) => ipcRenderer.invoke("esiDesktop.adjustZoom", delta),
  resetZoom: () => ipcRenderer.invoke("esiDesktop.resetZoom"),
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

