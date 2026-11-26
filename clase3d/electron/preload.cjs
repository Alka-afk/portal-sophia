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
  abrirDocumento: (nombre, bytes, intencion) => ipcRenderer.invoke("doc-abrir", nombre, bytes, intencion),
  mostrarLector: (mini) => ipcRenderer.send("doc-mostrar", !!mini),
  // lector: miniventana flotante y botones de ventana (no tiene el marco de Windows)
  lectorMini: (si) => ipcRenderer.send("lector-mini", !!si),
  onMini: (cb) => ipcRenderer.on("lector-mini", (_e, si) => cb(si)),
  ventana: (que) => ipcRenderer.send("ventana", que),
  documentosPendientes: () => ipcRenderer.invoke("docs-pendientes"),
  onVisible: (cb) => ipcRenderer.on("companero-visible", (_e, v) => cb(v)),
  onDocumentoNuevo: (cb) => ipcRenderer.on("doc-nuevo", () => cb()),
  lectorACompanero: () => ipcRenderer.send("lector-a-companero"),
});
