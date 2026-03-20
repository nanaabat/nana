const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("esiDesktopApi", {
  getWebBaseUrl: () => ipcRenderer.invoke("esiDesktop.getWebBaseUrl"),
  getInfo: () => ipcRenderer.invoke("esiDesktop.getInfo"),
  startAuth: (payload) => ipcRenderer.invoke("esiDesktop.startAuth", payload),
  exchangeAuth: (payload) => ipcRenderer.invoke("esiDesktop.exchangeAuth", payload),
  claimPairing: (payload) => ipcRenderer.invoke("esiDesktop.claimPairing", payload),
  openExternal: (url) => ipcRenderer.invoke("esiDesktop.openExternal", url),
});

