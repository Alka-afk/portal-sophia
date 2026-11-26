/**
 * Sección Preguntas (navegador): convierte los archivos de un banco en páginas (imagen + texto), los manda
 * por lotes a /api/preguntas/extraer y junta lo que devuelve Cinnabot.
 *
 *  - PDF: cada página se dibuja como imagen (pdf.js) y se le saca el texto que tenga.
 *  - Word (.docx): texto e imágenes en orden (mammoth); cada captura pegada en el Word es su propia «página».
 *  - Fotos (jpg, png, webp…): una página por foto.
 *  - Texto (.txt, .md): por trozos.
 */
import { juntarLotes, type Pregunta } from "../shared/preguntas";

const API_BASE = ((import.meta as any).env?.VITE_API_BASE || "").trim().replace(/\/+$/, "");
export interface Pagina {
  pag: number;
  archivo: string;
  imagen?: string; // JPEG en base64, sin «data:…»
  texto?: string;
}
const MAX_LADO = 1600;

async function aJpeg(fuente: CanvasImageSource, w: number, h: number, calidad = 0.72): Promise<string> {
  const k = Math.min(1, MAX_LADO / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(fuente, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", calidad).split(",")[1];
}
async function imagenDeBlob(b: Blob): Promise<string> {
  const bmp = await createImageBitmap(b);
  try {
    return await aJpeg(bmp, bmp.width, bmp.height);
  } finally {
    bmp.close?.();
  }
}

async function pdfAPaginas(file: File, desde: number, onPag?: (n: number, total: number) => void): Promise<Pagina[]> {
  const lib: any = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const out: Pagina[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    onPag?.(i, doc.numPages);
    const page = await doc.getPage(i);
    const vp0 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(2.2, MAX_LADO / Math.max(vp0.width, vp0.height)) });
    const c = document.createElement("canvas");
    c.width = Math.ceil(vp.width);
    c.height = Math.ceil(vp.height);
    await page.render({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c }).promise;
    const imagen = c.toDataURL("image/jpeg", 0.72).split(",")[1];
    // texto por renglones (y); si la página es una captura, viene vacío y manda la imagen
    const tc = await page.getTextContent();
    let texto = "";
    let y: number | null = null;
    for (const it of tc.items as any[]) {
      if (!("str" in it)) continue;
      const yy = Math.round(it.transform[5]);
      texto += y != null && Math.abs(yy - y) > 3 ? "\n" : texto && !texto.endsWith(" ") ? " " : "";
      texto += it.str;
      y = yy;
    }
    out.push({ pag: desde + i - 1, archivo: file.name, imagen, texto: texto.trim().slice(0, 12000) || undefined });
    page.cleanup();
  }
  await (task.destroy?.() ?? doc.destroy?.());
  return out;
}

async function docxAPaginas(file: File, desde: number): Promise<Pagina[]> {
  const mammoth: any = (await import("mammoth/mammoth.browser")).default;
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  const dom = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const out: Pagina[] = [];
  let texto = "";
  const cerrar = (imagen?: string) => {
    if (texto.trim() || imagen) out.push({ pag: desde + out.length, archivo: file.name, texto: texto.trim() || undefined, imagen });
    texto = "";
  };
  for (const el of Array.from(dom.body.firstElementChild!.children)) {
    const imgs = Array.from(el.querySelectorAll("img"));
    const t = (el.textContent || "").trim();
    if (t) texto += t + "\n";
    for (const im of imgs) {
      const src = im.getAttribute("src") || "";
      if (!src.startsWith("data:")) continue;
      const blob = await (await fetch(src)).blob();
      cerrar(await imagenDeBlob(blob).catch(() => undefined)); // la captura va con el texto que la precede
    }
    if (texto.length > 3500) cerrar();
  }
  cerrar();
  return out;
}

async function textoAPaginas(file: File, desde: number): Promise<Pagina[]> {
  const t = await file.text();
  const out: Pagina[] = [];
  for (let i = 0; i < t.length; i += 3500) out.push({ pag: desde + out.length, archivo: file.name, texto: t.slice(i, i + 3500) });
  return out;
}

export const ACEPTA = ".pdf,.docx,.png,.jpg,.jpeg,.webp,.gif,.bmp,.txt,.md";
/** Convierte todos los archivos en una sola lista de páginas, numeradas seguidas. */
export async function archivosAPaginas(files: File[], onAvance?: (msg: string) => void): Promise<Pagina[]> {
  const paginas: Pagina[] = [];
  for (const f of files) {
    const n = f.name.toLowerCase();
    const desde = paginas.length + 1;
    onAvance?.(`Abriendo ${f.name}…`);
    if (n.endsWith(".pdf") || f.type === "application/pdf") paginas.push(...(await pdfAPaginas(f, desde, (i, t) => onAvance?.(`Preparando ${f.name}: página ${i} de ${t}…`))));
    else if (n.endsWith(".docx")) paginas.push(...(await docxAPaginas(f, desde)));
    else if (f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp)$/.test(n)) paginas.push({ pag: desde, archivo: f.name, imagen: await imagenDeBlob(f) });
    else if (/\.(txt|md)$/.test(n) || f.type.startsWith("text/")) paginas.push(...(await textoAPaginas(f, desde)));
    else if (/\.(pptx?|doc|xlsx?)$/.test(n)) throw new Error(`«${f.name}»: pásalo primero a PDF (por ejemplo con el Cinnabot Convertidor) y súbelo de nuevo.`);
    else throw new Error(`No sé leer «${f.name}». Usa PDF, Word (.docx), fotos o texto.`);
  }
  return paginas;
}

/** Lotes de hasta 3 páginas con imagen (o ~5 de solo texto), traslapando 1 para no cortar preguntas entre lotes. */
export function armarLotes(p: Pagina[]): Pagina[][] {
  const lotes: Pagina[][] = [];
  let i = 0;
  while (i < p.length) {
    const tam = p.slice(i, i + 3).some((x) => x.imagen) ? 3 : 5;
    const lote = p.slice(i, i + tam);
    lotes.push(lote);
    if (i + tam >= p.length) break;
    i += Math.max(1, tam - 1);
  }
  return lotes;
}

async function pedirLote(lote: Pagina[], extra: { materia: string; temas: string[]; ultimo: boolean }, signal?: AbortSignal) {
  const res = await fetch(`${API_BASE}/api/preguntas/extraer`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ paginas: lote.map(({ pag, imagen, texto }) => ({ pag, imagen, texto })), ...extra }),
    signal,
  });
  if (!res.ok || !/ndjson/.test(res.headers.get("content-type") || "")) {
    const j = await res.json().catch(() => ({}));
    throw Object.assign(new Error(j.error || `El servidor respondió ${res.status}`), { retryAfterSec: j.retryAfterSec });
  }
  const rd = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let fin: any = null;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let k: number;
    while ((k = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, k).trim();
      buf = buf.slice(k + 1);
      if (!line) continue;
      const o = JSON.parse(line);
      if (o.error) throw Object.assign(new Error(o.error), { retryAfterSec: o.retryAfterSec });
      if (o.done) fin = o;
    }
  }
  if (!fin) throw new Error("La conexión se cortó antes de terminar.");
  return fin as { preguntas: any[]; clave: Record<string, unknown> };
}

export interface Avance {
  lote: number;
  lotes: number;
  encontradas: number;
  msg: string;
}
/**
 * Lee todo el banco con la IA. Devuelve las preguntas juntas (sin repetidas, con la clave aplicada)
 * y cuántas no tenían marca. Las preguntas con figura llevan la imagen de su página (se sube a la biblioteca).
 */
export async function extraerBanco(paginas: Pagina[], materia: string, onAvance: (a: Avance) => void, signal?: AbortSignal) {
  const lotes = armarLotes(paginas);
  const res: { preguntas: any[]; clave?: Record<string, unknown> }[] = [];
  const temas = new Set<string>();
  const fallidos: number[] = [];
  let encontradas = 0;
  for (let i = 0; i < lotes.length; i++) {
    if (signal?.aborted) throw new DOMException("Cancelado", "AbortError");
    const l = lotes[i];
    onAvance({ lote: i + 1, lotes: lotes.length, encontradas, msg: `Cinnabot está leyendo las páginas ${l[0].pag}–${l[l.length - 1].pag} de ${paginas.length}…` });
    let r: Awaited<ReturnType<typeof pedirLote>> | null = null;
    for (let intento = 0; intento < 3 && !r; intento++) {
      try {
        r = await pedirLote(l, { materia, temas: [...temas], ultimo: i === lotes.length - 1 }, signal);
      } catch (e: any) {
        if (e?.name === "AbortError") throw e;
        if (intento === 2) {
          fallidos.push(i + 1);
          break;
        }
        const espera = Math.min(60, e?.retryAfterSec || 5 * (intento + 1));
        onAvance({ lote: i + 1, lotes: lotes.length, encontradas, msg: `Las IAs están ocupadas; reintento en ${espera} s… (${e?.message || e})` });
        await new Promise((ok) => setTimeout(ok, espera * 1000));
      }
    }
    if (!r) continue;
    // las figuras: la imagen de la página donde está la pregunta
    for (const q of r.preguntas || []) {
      if (q?.figura && Number.isFinite(q?.pag)) {
        const pg = paginas.find((p) => p.pag === Number(q.pag));
        if (pg?.imagen) q._imagenPagina = pg.pag;
      }
      if (q?.t) temas.add(String(q.t).slice(0, 40));
    }
    res.push(r);
    encontradas = juntarLotes(res).preguntas.length;
  }
  const { preguntas, claveAplicada } = juntarLotes(res);
  // subir las páginas con figura (una vez por página)
  const subidas = new Map<number, string>();
  const crudas = res.flatMap((r) => r.preguntas || []);
  for (const p of preguntas) {
    const cruda = crudas.find((x) => x?._imagenPagina && String(x.q || "").trim().slice(0, 60) === p.q.slice(0, 60));
    const n = cruda?._imagenPagina;
    if (!n) continue;
    if (!subidas.has(n)) {
      const pg = paginas.find((x) => x.pag === n)!;
      const bytes = Uint8Array.from(atob(pg.imagen!), (ch) => ch.charCodeAt(0));
      const up = await fetch(`${API_BASE}/api/biblioteca/imagen`, { method: "POST", headers: { "content-type": "application/octet-stream" }, body: bytes })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (up?.url) subidas.set(n, up.url);
    }
    if (subidas.get(n)) p.img = subidas.get(n);
  }
  return { preguntas: preguntas as Pregunta[], claveAplicada, fallidos, lotes: lotes.length };
}
