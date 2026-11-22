/**
 * Pasarle documentos a Cinnabot (uno o varios): arrastrándolos o eligiéndolos. Se abren en el lector, cada uno en su pestaña.
 * «intencion»: "leer" (te los explica / le preguntas) o "clase" (los analiza y prepara una clase con ellos).
 */

const ACEPTA = /\.(pdf|pptx|docx|png|jpe?g|webp|gif|bmp|txt|md|ppt|doc)$/i;
export type Intencion = "leer" | "clase";
export interface DocPendiente {
  nombre: string;
  bytes: ArrayBuffer;
  intencion: Intencion;
}
export const ACEPTA_INPUT = ".pdf,.pptx,.docx,.png,.jpg,.jpeg,.webp,.txt,.md,.ppt,.doc";

export async function abrirArchivos(fs: File[] | FileList, aviso?: (m: string) => void, intencion: Intencion = "leer", enEsteLector = false, mini = false) {
  const lista = [...fs].slice(0, 6);
  const malos = lista.filter((f) => !ACEPTA.test(f.name));
  const buenos = lista.filter((f) => ACEPTA.test(f.name) && f.size <= 120 * 1024 * 1024);
  if (malos.length) aviso?.(`No sé abrir ${malos.map((f) => `«${f.name}»`).join(", ")}. Pásame PDF, PPTX, DOCX, imágenes o texto.`);
  if (!buenos.length) return;
  aviso?.(buenos.length === 1 ? `Abriendo «${buenos[0].name}»…` : `Abriendo ${buenos.length} documentos…`);
  const esc = (window as any).escritorio;
  for (const f of buenos) {
    const bytes = await f.arrayBuffer();
    if (esc?.abrirDocumento) await esc.abrirDocumento(f.name, bytes, intencion);
    else await guardarLocal({ nombre: f.name, bytes, intencion });
  }
  if (esc?.mostrarLector) return esc.mostrarLector(mini);
  // en el navegador: el lector lee los pendientes (si ya estás en él, solo los agrega)
  if (enEsteLector) window.dispatchEvent(new Event("docs-nuevos"));
  else location.href = `${location.pathname}?modo=lector`;
}
/** Compatibilidad: un solo archivo. */
export const abrirArchivo = (f: File, aviso?: (m: string) => void, intencion: Intencion = "leer") => abrirArchivos([f], aviso, intencion);

/** Muestra el aviso «suelta aquí» al arrastrar archivos sobre la ventana, y los recibe al soltarlos. */
export function prepararSoltar(aviso: HTMLElement | null, onArchivos: (fs: File[]) => void) {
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
    const fs = [...(e.dataTransfer?.files || [])];
    if (fs.length) onArchivos(fs);
  });
}

/** Los documentos que hay que abrir en el lector (y los saca de la cola). */
export async function documentosPendientes(): Promise<DocPendiente[]> {
  const esc = (window as any).escritorio;
  if (esc?.documentosPendientes) return (await esc.documentosPendientes()) || [];
  return sacarLocales();
}

/* --- cola local (solo para el navegador / la página) --- */
function bd(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const r = indexedDB.open("cinnabot3d", 2);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains("pendientes")) r.result.createObjectStore("pendientes", { autoIncrement: true });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}
async function guardarLocal(v: DocPendiente) {
  const d = await bd();
  await new Promise((ok) => {
    const t = d.transaction("pendientes", "readwrite");
    t.objectStore("pendientes").add(v);
    t.oncomplete = ok;
  });
}
async function sacarLocales(): Promise<DocPendiente[]> {
  try {
    const d = await bd();
    return await new Promise((ok) => {
      const t = d.transaction("pendientes", "readwrite");
      const st = t.objectStore("pendientes");
      const r = st.getAll();
      r.onsuccess = () => {
        st.clear();
        ok(r.result || []);
      };
      r.onerror = () => ok([]);
    });
  } catch {
    return [];
  }
}
