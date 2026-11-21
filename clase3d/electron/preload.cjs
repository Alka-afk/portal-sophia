const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("escritorio", {
  pantallaCompleta: () => ipcRenderer.send("pantalla-completa"),
});
