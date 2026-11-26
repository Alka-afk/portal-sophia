/**
 * Cuadernos: apuntes tipo «GoodNotes» (texto, lápiz, figuras, imágenes y recortes de PDF).
 *
 * Se guardan en la misma nube que el horario (Firestore, colección spaces), así los ven Ale y Sophia
 * y entran en los respaldos:
 *   - spaces/sophia-cuadernos-indice-v1   → materias y lista de apuntes
 *   - spaces/sophia-cuaderno-p-<id>       → una página (trazos, textos, figuras, imágenes colocadas)
 * Las imágenes en sí (fotos, recortes de PDF) van al almacén de archivos (/api/biblioteca/imagen).
 */
import { BACKUP_SOURCES } from "./backup";

export const PAGE_W = 1000;
export const PAGE_H = 1414;
export const CUADERNOS_INDEX = "sophia-cuadernos-indice-v1";
export const pageDocId = (id: string) => `sophia-cuaderno-p-${id}`;

export interface Materia {
  id: string;
  nombre: string;
  icono: string; // emoji
  foto?: string; // data URL pequeña (icono subido)
  color: string;
}
export interface Adjunto {
  id: string; // id en la Biblioteca de documentos
  nombre: string;
}
export type Fondo = "liso" | "lineas" | "cuadros" | "puntos";
export interface Apunte {
  id: string;
  materiaId: string;
  titulo: string;
  creado: string;
  actualizado: string;
  paginas: string[];
  fondo: Fondo;
  adjuntos: Adjunto[];
  vista?: string; // primeras palabras (para la lista)
  portada?: string; // foto propia para la tarjeta (si no, se ve la primera hoja)
}
export interface Indice {
  materias: Materia[];
  apuntes: Apunte[];
}

/** Trazo de lápiz o resaltador. p = x0,y0,x1,y1… */
export interface Trazo { id: string; t: "s"; c: string; w: number; hl?: 1; p: number[] }
/** Figura: rectángulo, elipse, línea o flecha (w y h pueden ser negativos en línea/flecha). */
export interface Figura { id: string; t: "r" | "e" | "l" | "a"; x: number; y: number; w: number; h: number; c: string; sw: number; f?: string }
export interface Texto { id: string; t: "t"; x: number; y: number; w: number; html: string; fs: number }
/** r = giro en grados (hacia la derecha), alrededor del centro de la imagen */
export interface Imagen { id: string; t: "i"; x: number; y: number; w: number; h: number; src: string; clip?: "e"; pie?: string; r?: number }
export type Item = Trazo | Figura | Texto | Imagen;
export interface Pagina {
  items: Item[];
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const fechaCorta = (d = new Date()) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

/* ------------------------------ nube ------------------------------ */
let BASE = "https://firestore.googleapis.com/v1";
export const _setCuadernosBase = (b: string) => (BASE = b);
const src = BACKUP_SOURCES.horario;
const url = (id: string, q = "") => `${BASE}/projects/${src.project}/databases/(default)/documents/spaces/${encodeURIComponent(id)}?key=${src.key}${q}`;

/** Cambia cuando alguien guarda la página o cuando se restaura un respaldo. */
const version = (f: any): string => (f?.updatedAt?.stringValue || "") + (f?.restauradoEn?.stringValue ? "|" + f.restauradoEn.stringValue : "");
export async function readDoc(id: string, mask = ""): Promise<{ data: any; updatedAt: string } | null> {
  const r = await fetch(url(id, mask), { cache: "no-store" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`La nube respondió ${r.status}`);
  const f = ((await r.json()) as any).fields || {};
  let data: any = null;
  try {
    data = f.data?.stringValue ? JSON.parse(f.data.stringValue) : null;
  } catch {}
  return { data, updatedAt: version(f) };
}
export async function writeDoc(id: string, data: unknown): Promise<string> {
  const text = JSON.stringify(data);
  if (text.length > 950_000) throw new Error(id.startsWith("sophia-cuaderno") ? "Esta página está muy llena. Agrega una página nueva para seguir." : "Es demasiado grande para guardarlo en la nube (máx. ~950 KB).");
  const updatedAt = new Date().toISOString() + "-" + uid().slice(0, 4);
  const r = await fetch(url(id), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { data: { stringValue: text }, updatedAt: { stringValue: updatedAt } } }) });
  if (!r.ok) throw new Error(`La nube respondió ${r.status}`);
  return updatedAt;
}
export async function removeDoc(id: string) {
  await fetch(url(id), { method: "DELETE" }).catch(() => {});
}

const cleanIndex = (d: any): Indice => ({
  materias: Array.isArray(d?.materias) ? d.materias.filter((m: any) => m?.id && m?.nombre) : [],
  apuntes: Array.isArray(d?.apuntes) ? d.apuntes.filter((a: any) => a?.id && Array.isArray(a?.paginas)).map((a: any) => ({ fondo: "lineas", adjuntos: [], ...a })) : [],
});

export async function loadIndice(): Promise<Indice> {
  return cleanIndex((await readDoc(CUADERNOS_INDEX))?.data);
}
/** Cambia el índice partiendo SIEMPRE de lo último que hay en la nube (para no pisar lo que hizo la otra persona). */
export async function mutateIndice(fn: (ix: Indice) => void): Promise<Indice> {
  const ix = await loadIndice();
  fn(ix);
  await writeDoc(CUADERNOS_INDEX, ix);
  return ix;
}

export async function loadPagina(id: string): Promise<{ pagina: Pagina; updatedAt: string }> {
  const d = await readDoc(pageDocId(id));
  return { pagina: { items: Array.isArray(d?.data?.items) ? d!.data.items : [] }, updatedAt: d?.updatedAt || "" };
}
export async function paginaVersion(id: string): Promise<string> {
  const r = await fetch(url(pageDocId(id), "&mask.fieldPaths=updatedAt&mask.fieldPaths=restauradoEn"), { cache: "no-store" });
  if (!r.ok) return "";
  return version(((await r.json()) as any).fields);
}
export const savePagina = (id: string, p: Pagina) => writeDoc(pageDocId(id), { items: p.items });
export const deletePagina = (id: string) => removeDoc(pageDocId(id));

/** Alto aproximado de una caja de texto (cuando no hay pantalla para medirla: portada, servidor). */
export function altoTexto(t: Texto): number {
  const plain = t.html.replace(/<(br|div|p|li|h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "");
  const perLine = Math.max(8, t.w / (t.fs * 0.52));
  return plain.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / perLine)), 0) * t.fs * 1.5;
}

/** Texto plano de una página (para la vista previa y para buscar). */
export function textoDePagina(p: Pagina): string {
  return p.items
    .filter((i): i is Texto => i.t === "t")
    .sort((a, b) => a.y - b.y)
    .map((i) => i.html.replace(/<(br|div|p|li|h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"))
    .join("\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}
