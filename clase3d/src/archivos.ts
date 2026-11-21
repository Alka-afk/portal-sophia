/** Pasarle un documento a Cinnabot: arrastrándolo o eligiéndolo. Se abre en el lector. */

const ACEPTA = /\.(pdf|pptx|docx|png|jpe?g|webp|gif|bmp|txt|md|ppt|doc)$/i;

export async function abrirArchivo(f: File, aviso?: (m: string) => void) {
  if (!ACEPTA.test(f.name)) return aviso?.("Ese tipo de archivo no lo sé abrir. Pásame un PDF, PPTX, DOCX, una imagen o un texto.");
  if (f.size > 120 * 1024 * 1024) return aviso?.("Ese archivo es demasiado grande (más de 120 MB).");
  aviso?.(`Abriendo «${f.name}»…`);
  const bytes = await f.arrayBuffer();
  const esc = (window as any).escritorio;
  if (esc?.abrirDocumento) return esc.abrirDocumento(f.name, bytes);
  // en el navegador (pruebas): se guarda aquí y se abre el lector en la misma pestaña
  await guardarLocal({ nombre: f.name, bytes });
  location.href = `${location.pathname}?modo=lector`;
}

/** Muestra el aviso «suelta aquí» al arrastrar un archivo sobre la ventana, y lo recibe al soltarlo. */
export function prepararSoltar(aviso: HTMLElement | null, onArchivo: (f: File) => void) {
  let n = 0;
  const tieneArchivo = (e: DragEvent) => [...(e.dataTransfer?.types || [])].includes("Files");
  window.addEventListener("dragenter", (e) => {
    if (!tieneArchivo(e)) return;
    n++;
    if (aviso) aviso.hidden = false;
  });
  window.addEventListener("dragleave", () => {
    n = Math.max(0, n - 1);
    if (!n && aviso) aviso.hidden = true;
  });
  window.addEventListener("dragover", (e) => {
    if (!tieneArchivo(e)) return;
    e.preventDefault();
    e.dataTransfer!.dropEffect = "copy";
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    n = 0;
    if (aviso) aviso.hidden = true;
    const f = e.dataTransfer?.files?.[0];
    if (f) onArchivo(f);
  });
}

/** El documento que hay que mostrar en el lector. */
export async function documentoPendiente(): Promise<{ nombre: string; bytes: ArrayBuffer } | null> {
  const esc = (window as any).escritorio;
  if (esc?.documentoActual) return esc.documentoActual();
  return leerLocal();
}

/* --- guardado local (solo para el navegador) --- */
function bd(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const r = indexedDB.open("cinnabot3d", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("doc");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}
async function guardarLocal(v: { nombre: string; bytes: ArrayBuffer }) {
  const d = await bd();
  await new Promise((ok) => {
    const t = d.transaction("doc", "readwrite");
    t.objectStore("doc").put(v, "actual");
    t.oncomplete = ok;
  });
}
async function leerLocal(): Promise<{ nombre: string; bytes: ArrayBuffer } | null> {
  try {
    const d = await bd();
    return await new Promise((ok) => {
      const r = d.transaction("doc").objectStore("doc").get("actual");
      r.onsuccess = () => ok(r.result || null);
      r.onerror = () => ok(null);
    });
  } catch {
    return null;
  }
}
