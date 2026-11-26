/**
 * Biblioteca de documentos de Sophia (PDF, imágenes, resúmenes…).
 *
 * Los archivos viven en Netlify Blobs (almacén "biblioteca"), partidos en trozos de ≤ 3,5 MB
 * (así se pueden subir desde el portal sin chocar con el límite de tamaño de cada petición).
 * Un índice (index.json) guarda la lista con nombre, materia, tamaño y un resumen corto.
 * Se usa desde el portal (página Biblioteca en Apps) y desde Discord (/guardar, /archivo, /biblioteca).
 */
import { getEnv } from "./ai/ai";
import { SourceIndex, normalize } from "./search";

export interface DocMeta {
  id: string;
  nombre: string; // nombre del archivo, con extensión
  tipo: string; // mime
  size: number;
  materia: string;
  creado: string;
  origen: "discord" | "portal";
  autor?: string;
  partes: number;
  resumen?: string; // de qué trata (para buscar y para Cinnabot)
  par?: string; // id del otro PDF de la pareja (traducción ⇄ original)
  rol?: "traduccion" | "original";
  pdf?: string; // Word (.docx): id de su versión en PDF (para el visor y los apuntes)
  desde?: string; // la versión en PDF: id del Word del que salió (no se muestra aparte en la lista)
  // ficha de Cinnabot (procesamiento automático, ver bibliotecaFicha.ts)
  estado?: "listo" | "error" | "omitido"; // sin estado = pendiente
  procesado?: string; // fecha
  temas?: string[];
  claves?: string[]; // conceptos clave (para buscar)
  esBanco?: boolean; // parece un banco de preguntas
  nota?: string; // por qué se omitió o falló
}

/* ---------------- almacén ---------------- */
export interface BlobStore {
  /** fast = puede venir del caché de Netlify (para trozos de archivo, que nunca cambian) */
  getBytes(key: string, fast?: boolean): Promise<Uint8Array | null>;
  getJSON<T>(key: string): Promise<T | null>;
  setBytes(key: string, data: Uint8Array): Promise<void>;
  setJSON(key: string, data: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

export function memoryStore(): BlobStore {
  const m = new Map<string, Uint8Array>();
  return {
    async getBytes(k) {
      return m.get(k) ?? null;
    },
    async getJSON(k) {
      const b = m.get(k);
      return b ? JSON.parse(new TextDecoder().decode(b)) : null;
    },
    async setBytes(k, d) {
      m.set(k, d);
    },
    async setJSON(k, d) {
      m.set(k, new TextEncoder().encode(JSON.stringify(d)));
    },
    async delete(k) {
      m.delete(k);
    },
  };
}

let store: BlobStore | null = null;
/** Para pruebas o para el servidor de la PC (guarda en una carpeta). */
export const setLibraryStore = (s: BlobStore | null) => (store = s);

async function lib(): Promise<BlobStore> {
  if (store) return store;
  // En Netlify (Edge Function) existe el objeto global Netlify: ahí se usa Netlify Blobs
  if (typeof (globalThis as any).Netlify === "undefined" && !getEnv("NETLIFY_BLOBS_CONTEXT")) {
    store = memoryStore(); // fuera de Netlify y sin carpeta: en memoria (se pierde al reiniciar)
    return store;
  }
  const { getStore } = await import("@netlify/blobs");
  // OJO: el permiso de Netlify Blobs vence. Se pide un almacén nuevo en CADA operación
  // (lee el permiso vigente de esta petición); guardarlo entre peticiones da «Token expired».
  const fresh = () => getStore({ name: "biblioteca", consistency: "strong" });
  const retry = async <T>(fn: (s: ReturnType<typeof fresh>) => Promise<T>): Promise<T> => {
    try {
      return await fn(fresh());
    } catch (e: any) {
      if (!/token|expired|401|403/i.test(String(e?.message || e))) throw e;
      return fn(fresh());
    }
  };
  return {
    async getBytes(k, fast) {
      const b = await retry((s) => s.get(k, fast ? { type: "arrayBuffer", consistency: "eventual" } : { type: "arrayBuffer" }));
      return b ? new Uint8Array(b) : null;
    },
    async getJSON(k) {
      return ((await retry((s) => s.get(k, { type: "json" }))) as any) ?? null;
    },
    async setBytes(k, d) {
      await retry((s) => s.set(k, d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer));
    },
    async setJSON(k, d) {
      await retry((s) => s.setJSON(k, d));
    },
    async delete(k) {
      await retry((s) => s.delete(k));
    },
  };
}

/* ---------------- límites ---------------- */
export const PART_BYTES = 3_500_000;
export const MAX_FILE = 60_000_000;
export const MAX_TOTAL = 3_000_000_000;

export class LibraryError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/* ---------------- índice ---------------- */
const INDEX = "index.json";
export async function listDocs(): Promise<DocMeta[]> {
  const ix = await (await lib()).getJSON<{ docs: DocMeta[] }>(INDEX);
  return (ix?.docs || []).slice().sort((a, b) => b.creado.localeCompare(a.creado));
}
async function saveIndex(docs: DocMeta[]) {
  await (await lib()).setJSON(INDEX, { docs, actualizado: new Date().toISOString() });
}
export async function getDocMeta(id: string): Promise<DocMeta | null> {
  return (await listDocs()).find((d) => d.id === id) || null;
}

/* ---------------- nombres y tipos ---------------- */
const EXT_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  md: "text/markdown; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  html: "text/html; charset=utf-8",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export const extOf = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] || "").toLowerCase();
export function mimeOf(name: string, given = ""): string {
  const g = given.split(";")[0].trim();
  if (g && g !== "application/octet-stream") return given;
  return EXT_MIME[extOf(name)] || "application/octet-stream";
}
export function cleanName(name: string, fallback = "documento"): string {
  const n = String(name || "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return n || fallback;
}
export const newId = () => {
  const b = new Uint8Array(9);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(36).padStart(2, "0")).join("").slice(0, 14);
};

/* ---------------- guardar ---------------- */
/** Guarda un archivo completo (desde Discord o un resumen). */
export async function addDocument(bytes: Uint8Array, info: { nombre: string; tipo?: string; materia?: string; origen: DocMeta["origen"]; autor?: string; resumen?: string }): Promise<DocMeta> {
  if (!bytes.length) throw new LibraryError("El archivo está vacío.");
  if (bytes.length > MAX_FILE) throw new LibraryError(`El archivo pesa ${(bytes.length / 1e6).toFixed(1)} MB; el máximo es ${MAX_FILE / 1e6} MB.`);
  const docs = await listDocs();
  if (docs.reduce((a, d) => a + d.size, 0) + bytes.length > MAX_TOTAL) throw new LibraryError("La biblioteca está llena (3 GB). Borra algo antes de guardar más.", 507);
  const s = await lib();
  const id = newId();
  const partes = Math.ceil(bytes.length / PART_BYTES);
  for (let i = 0; i < partes; i++) await s.setBytes(`f/${id}/${i}`, bytes.subarray(i * PART_BYTES, (i + 1) * PART_BYTES));
  const nombre = cleanName(info.nombre);
  const meta: DocMeta = {
    id,
    nombre,
    tipo: mimeOf(nombre, info.tipo),
    size: bytes.length,
    materia: cleanName(info.materia || "", "").slice(0, 60),
    creado: new Date().toISOString(),
    origen: info.origen,
    autor: info.autor?.slice(0, 60),
    partes,
    resumen: info.resumen?.slice(0, 600),
  };
  await saveIndex([meta, ...(await listDocs())]);
  return meta;
}

/**
 * Subida por partes desde el portal: cada parte es ≤ PART_BYTES. La última parte deja el
 * documento en el índice. `id` lo inventa el navegador (solo letras y números).
 */
export async function uploadPart(p: { id: string; parte: number; total: number; size: number; nombre: string; tipo?: string; materia?: string; bytes: Uint8Array }): Promise<DocMeta | null> {
  if (!/^[a-z0-9]{8,32}$/.test(p.id)) throw new LibraryError("Identificador de subida inválido.");
  if (!(p.total >= 1 && p.parte >= 0 && p.parte < p.total && p.total <= Math.ceil(MAX_FILE / PART_BYTES))) throw new LibraryError("Parte inválida.");
  if (p.size > MAX_FILE) throw new LibraryError(`El máximo es ${MAX_FILE / 1e6} MB por archivo.`);
  if (!p.bytes.length || p.bytes.length > PART_BYTES) throw new LibraryError("Parte vacía o demasiado grande.");
  const s = await lib();
  if (p.parte === 0) {
    const docs = await listDocs();
    if (docs.some((d) => d.id === p.id)) throw new LibraryError("Ese archivo ya existe.");
    if (docs.reduce((a, d) => a + d.size, 0) + p.size > MAX_TOTAL) throw new LibraryError("La biblioteca está llena (3 GB). Borra algo antes de subir más.", 507);
  }
  await s.setBytes(`f/${p.id}/${p.parte}`, p.bytes);
  if (p.parte < p.total - 1) return null;
  const nombre = cleanName(p.nombre);
  const meta: DocMeta = { id: p.id, nombre, tipo: mimeOf(nombre, p.tipo), size: p.size, materia: cleanName(p.materia || "", "").slice(0, 60), creado: new Date().toISOString(), origen: "portal", partes: p.total };
  await saveIndex([meta, ...(await listDocs()).filter((d) => d.id !== p.id)]);
  return meta;
}

/* ---------------- leer ---------------- */
export async function readDocument(id: string): Promise<{ meta: DocMeta; bytes: Uint8Array } | null> {
  const meta = await getDocMeta(id);
  if (!meta) return null;
  const s = await lib();
  const out = new Uint8Array(meta.size);
  let off = 0;
  for (let i = 0; i < meta.partes; i++) {
    const b = await s.getBytes(`f/${id}/${i}`);
    if (!b) throw new LibraryError("Falta una parte del archivo.", 500);
    out.set(b.subarray(0, Math.max(0, meta.size - off)), off);
    off += b.length;
  }
  return { meta, bytes: out };
}

/**
 * Para ver o descargar sin juntar todo en memoria. Con `range` entrega solo esos bytes
 * (el visor de PDF pide primero el final del archivo y luego cada página: así abre mucho antes).
 * Mientras manda un trozo ya va pidiendo el siguiente.
 */
export async function streamDocument(id: string, range?: { start: number; end: number }): Promise<{ meta: DocMeta; stream: ReadableStream<Uint8Array> } | null> {
  const meta = await getDocMeta(id);
  if (!meta) return null;
  const s = await lib();
  const start = range ? Math.max(0, range.start) : 0;
  const end = range ? Math.min(meta.size - 1, range.end) : meta.size - 1;
  // tamaño de cada trozo: todos iguales salvo el último
  const partSize = PART_BYTES;
  let i = Math.floor(start / partSize);
  const last = Math.min(meta.partes - 1, Math.floor(end / partSize));
  const fetchPart = (n: number) => s.getBytes(`f/${id}/${n}`, true);
  let next: Promise<Uint8Array | null> | null = i <= last ? fetchPart(i) : null;
  const stream = new ReadableStream<Uint8Array>({
    async pull(ctrl) {
      if (!next || i > last) return ctrl.close();
      const b = await next;
      const n = i++;
      next = i <= last ? fetchPart(i) : null;
      if (!b) return ctrl.error(new Error("Falta una parte del archivo."));
      const off = n * partSize;
      const from = Math.max(0, start - off);
      const to = Math.min(b.length, end - off + 1);
      ctrl.enqueue(from === 0 && to === b.length ? b : b.subarray(from, to));
    },
  });
  return { meta, stream };
}

/** "bytes=0-99", "bytes=500-", "bytes=-200" → rango válido, o null si no aplica. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | null | "invalid" {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header || "").trim());
  if (!m || (!m[1] && !m[2])) return null;
  let start: number, end: number;
  if (!m[1]) {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  }
  if (start >= size || start > end) return "invalid";
  return { start, end };
}

/* ---------------- cambiar y borrar ---------------- */
export async function updateDoc(id: string, ch: { nombre?: string; materia?: string; resumen?: string }): Promise<DocMeta> {
  const docs = await listDocs();
  const d = docs.find((x) => x.id === id);
  if (!d) throw new LibraryError("No encontré ese archivo.", 404);
  if (ch.nombre !== undefined) {
    let n = cleanName(ch.nombre, d.nombre);
    if (extOf(d.nombre) && !extOf(n)) n += "." + extOf(d.nombre);
    d.nombre = n;
  }
  if (ch.materia !== undefined) d.materia = cleanName(ch.materia, "").slice(0, 60);
  if (ch.resumen !== undefined) d.resumen = String(ch.resumen).slice(0, 600);
  // la versión en PDF de un Word sigue a su Word
  const v = d.pdf ? docs.find((x) => x.id === d.pdf) : null;
  if (v) {
    if (ch.materia !== undefined) v.materia = d.materia;
    if (ch.nombre !== undefined) v.nombre = d.nombre.replace(/\.[a-z0-9]{1,5}$/i, "") + ".pdf";
  }
  await saveIndex(docs);
  return d;
}

/* ---------------- Word → PDF ---------------- */
export const esWord = (d: Pick<DocMeta, "nombre" | "tipo">) => /wordprocessingml/.test(d.tipo) || extOf(d.nombre) === "docx";

/** Guarda el PDF hecho a partir de un Word y los deja unidos (si ya tenía uno, lo reemplaza). */
export async function guardarVersionPdf(wordId: string, pdf: Uint8Array): Promise<DocMeta> {
  const w = await getDocMeta(wordId);
  if (!w) throw new LibraryError("No encontré ese Word.", 404);
  if (!esWord(w)) throw new LibraryError("Solo se convierten archivos Word (.docx).");
  const viejo = w.pdf;
  const meta = await addDocument(pdf, { nombre: w.nombre.replace(/\.[a-z0-9]{1,5}$/i, "") + ".pdf", tipo: "application/pdf", materia: w.materia, origen: w.origen, autor: w.autor, resumen: w.resumen });
  const docs = await listDocs();
  const a = docs.find((x) => x.id === wordId);
  const b = docs.find((x) => x.id === meta.id);
  if (a && b) {
    a.pdf = b.id;
    b.desde = a.id;
    await saveIndex(docs);
  }
  if (viejo && viejo !== meta.id) await deleteDoc(viejo).catch(() => {});
  return b || meta;
}

/** HTML de un Word (convertido con mammoth) → página lista para imprimir como PDF. */
export function plantillaWord(cuerpo: string, titulo: string): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
@page{size:A4;margin:20mm 18mm}
body{font-family:Calibri,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;font-size:11.5pt;line-height:1.45}
h1{font-size:19pt;color:#0c4a6e;margin:0 0 10px}h2{font-size:15pt;color:#0369a1;margin:16px 0 6px}h3{font-size:13pt;color:#be185d;margin:12px 0 4px}h4,h5,h6{font-size:12pt;margin:10px 0 4px}
p{margin:0 0 7px}ul,ol{margin:4px 0 8px 22px;padding:0}li{margin:2px 0}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:10.5pt}td,th{border:1px solid #cbd5e1;padding:4px 6px;vertical-align:top}th{background:#f1f5f9}
img{max-width:100%;height:auto}a{color:#0369a1}
</style></head><body>${cuerpo}</body></html>`;
}

/**
 * Junta dos PDF como traducción + original (el visor muestra la traducción y deja ver el
 * original encima, como el Lector comparado). `otro = null` los separa.
 */
export async function setPair(id: string, otro: string | null, rolDeEste: "traduccion" | "original" = "traduccion"): Promise<DocMeta[]> {
  const docs = await listDocs();
  const a = docs.find((x) => x.id === id);
  if (!a) throw new LibraryError("No encontré ese archivo.", 404);
  const unpair = (d: DocMeta) => {
    const p = d.par ? docs.find((x) => x.id === d.par) : null;
    if (p && p.par === d.id) {
      delete p.par;
      delete p.rol;
    }
    delete d.par;
    delete d.rol;
  };
  if (!otro) {
    unpair(a);
    await saveIndex(docs);
    return docs;
  }
  const b = docs.find((x) => x.id === otro);
  if (!b) throw new LibraryError("No encontré el otro archivo.", 404);
  if (a.id === b.id) throw new LibraryError("Elige otro archivo para juntar.");
  if (![a, b].every((d) => d.tipo.startsWith("application/pdf"))) throw new LibraryError("Solo se pueden juntar dos PDF.");
  unpair(a);
  unpair(b);
  a.par = b.id;
  b.par = a.id;
  a.rol = rolDeEste;
  b.rol = rolDeEste === "traduccion" ? "original" : "traduccion";
  await saveIndex(docs);
  return docs;
}

export async function deleteDoc(id: string): Promise<boolean> {
  const docs = await listDocs();
  const d = docs.find((x) => x.id === id);
  if (!d) return false;
  const p = d.par ? docs.find((x) => x.id === d.par) : null;
  if (p) {
    delete p.par;
    delete p.rol;
  }
  // borrar un Word también borra su versión en PDF (y al revés, el Word queda sin versión)
  const v = d.pdf ? docs.find((x) => x.id === d.pdf) : null;
  const w = d.desde ? docs.find((x) => x.id === d.desde) : null;
  if (w) delete w.pdf;
  await saveIndex(docs.filter((x) => x.id !== id && x.id !== v?.id));
  const s = await lib();
  for (const x of [d, v].filter(Boolean) as DocMeta[]) {
    for (let i = 0; i < x.partes; i++) await s.delete(`f/${x.id}/${i}`).catch(() => {});
    await s.delete(`ficha/${x.id}`).catch(() => {});
  }
  return true;
}

/* ---------------- ficha de Cinnabot ---------------- */
export async function leerFichaBlob<T>(id: string): Promise<T | null> {
  return (await lib()).getJSON<T>(`ficha/${id}`);
}
export async function guardarFichaBlob(id: string, ficha: unknown) {
  await (await lib()).setJSON(`ficha/${id}`, ficha);
}
/** Cambia los datos de la ficha en el índice (estado, temas, claves…) partiendo del índice más nuevo. */
export async function marcarDoc(id: string, ch: Partial<Pick<DocMeta, "estado" | "procesado" | "temas" | "claves" | "esBanco" | "nota" | "materia" | "resumen">>): Promise<DocMeta | null> {
  const docs = await listDocs();
  const d = docs.find((x) => x.id === id);
  if (!d) return null;
  for (const [k, v] of Object.entries(ch)) {
    if (v === undefined) delete (d as any)[k];
    else (d as any)[k] = v;
  }
  await saveIndex(docs);
  return d;
}

/* ---------------- buscar ---------------- */
export async function searchDocs(query: string, k = 8): Promise<DocMeta[]> {
  const docs = await listDocs();
  const q = normalize(query).trim();
  if (!q) return docs.slice(0, k);
  const idx = new SourceIndex(docs.map((d) => ({ id: d.id, sourceId: "doc", section: d.materia, title: d.nombre.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " "), text: [d.resumen, (d.temas || []).join(", "), (d.claves || []).join(", ")].filter(Boolean).join(". "), link: { kind: "tab", tab: "apps" } })));
  const hits = idx.search(query, { k, perSource: k });
  const byId = new Map(docs.map((d) => [d.id, d]));
  const found = hits.map((h) => byId.get(h.id)!).filter(Boolean);
  // también por pedazo del nombre ("bioq", "parcial 2")
  for (const d of docs) if (found.length < k && !found.includes(d) && normalize(`${d.nombre} ${d.materia}`).includes(q)) found.push(d);
  return found;
}

/* ---------------- enlaces ---------------- */
export const docUrl = (d: DocMeta, base = (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "")) => `${base}/api/biblioteca/archivo/${d.id}/${encodeURIComponent(d.nombre)}`;
export const libraryPageUrl = (base = (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "")) => `${base}/apps/documentos`;
export const sizeLabel = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

/* ---------------- imágenes de los cuadernos ---------------- */
/** Fotos y recortes que se pegan en los apuntes. Cada una tiene su id y nunca cambia. */
export const MAX_IMAGE = 3_400_000;
export function imageMime(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  return null;
}
export async function saveImage(bytes: Uint8Array): Promise<string> {
  if (!bytes.length) throw new LibraryError("La imagen está vacía.");
  if (bytes.length > MAX_IMAGE) throw new LibraryError("La imagen es muy grande (máx. 3 MB).");
  if (!imageMime(bytes)) throw new LibraryError("Solo se aceptan imágenes JPG, PNG, WebP o GIF.");
  const id = newId();
  await (await lib()).setBytes(`img/${id}`, bytes);
  return id;
}
export async function readImage(id: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const b = await (await lib()).getBytes(`img/${id}`, true);
  return b ? { bytes: b, mime: imageMime(b) || "application/octet-stream" } : null;
}
