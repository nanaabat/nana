const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("esiCommitHud", {
  close: () => ipcRenderer.invoke("esiDesktop.commitHudClose"),
  openMainWithDraft: (draft) => ipcRenderer.invoke("esiDesktop.commitHudOpenMain", { draft }),
});
