const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("escritorio", {
  pantallaCompleta: () => ipcRenderer.send("pantalla-completa"),
  // Cinnabot compañero (miniventana flotante)
  abrirCompanero: () => ipcRenderer.send("companero-abrir"),
  cerrarCompanero: () => ipcRenderer.send("companero-cerrar"),
  salir: () => ipcRenderer.send("salir"),
  moverVentana: (dx, dy) => ipcRenderer.send("companero-mover", dx, dy),
  tamVentana: (w, h) => ipcRenderer.send("companero-tam", w, h),
  // documentos: se los pasas y se abren en el lector
  abrirDocumento: (nombre, bytes) => ipcRenderer.invoke("doc-abrir", nombre, bytes),
  documentoActual: () => ipcRenderer.invoke("doc-actual"),
  onDocumentoNuevo: (cb) => ipcRenderer.on("doc-nuevo", () => cb()),
  lectorACompanero: () => ipcRenderer.send("lector-a-companero"),
});
