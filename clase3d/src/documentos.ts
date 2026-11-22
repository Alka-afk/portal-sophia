/**
 * Abre un documento y lo muestra en pantalla dividido en BLOQUES (títulos, párrafos, listas, tablas, imágenes),
 * cada uno con su lugar en la página, para que Cinnabot sepa qué hay y dónde está.
 *  - PDF: pdf.js (texto con posiciones → párrafos; imágenes por su ubicación real en la página; si es escaneado, la página entera).
 *  - PPTX: se lee el XML de cada diapositiva (cajas de texto e imágenes con su posición).
 *  - DOCX: mammoth → HTML.
 *  - Imágenes y texto plano.
 */
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import JSZip from "jszip";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

export type TipoBloque = "titulo" | "parrafo" | "lista" | "tabla" | "imagen";
export interface Bloque {
  id: string; // único entre todos los documentos abiertos: "d2b14" = documento 2, bloque 14
  doc?: string; // a qué documento pertenece ("d2")
  tipo: TipoBloque;
  texto: string;
  pagina: number;
  el: HTMLElement; // el recuadro del bloque en pantalla
  imagen?: () => Promise<string | null>; // la imagen (dataURL) para que la IA la vea
}
export interface Documento {
  id: string; // "d1", "d2"…
  nombre: string;
  tipo: "pdf" | "pptx" | "docx" | "imagen" | "texto";
  paginas: HTMLElement[];
  bloques: Bloque[];
}

const ANCHO = 920; // ancho de página en pantalla
const esc = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
let nId = 0;
let prefijo = "d1";
const nuevoId = () => `${prefijo}b${++nId}`;

export async function abrirDocumento(nombre: string, bytes: ArrayBuffer, cont: HTMLElement, progreso?: (t: string) => void, id = "d1"): Promise<Documento> {
  nId = 0;
  prefijo = id;
  cont.innerHTML = "";
  const ext = (/\.([a-z0-9]+)$/i.exec(nombre)?.[1] || "").toLowerCase();
  let d: Omit<Documento, "id"> | null = null;
  if (ext === "pdf") d = await abrirPdf(nombre, bytes, cont, progreso);
  else if (ext === "pptx") d = await abrirPptx(nombre, bytes, cont);
  else if (ext === "docx") d = await abrirDocx(nombre, bytes, cont);
  else if (["png", "jpg", "jpeg", "webp", "gif", "bmp"].includes(ext)) d = await abrirImagen(nombre, bytes, cont, ext);
  else if (["txt", "md"].includes(ext)) d = await abrirTexto(nombre, bytes, cont);
  if (d) {
    for (const b of d.bloques) b.doc = id;
    return { ...d, id } as Documento;
  }
  if (["ppt", "doc"].includes(ext)) throw new Error(`Los archivos .${ext} antiguos no los puedo abrir: en PowerPoint o Word usa «Guardar como» → ${ext === "ppt" ? "PPTX" : "DOCX"} o PDF, y me lo pasas de nuevo.`);
  throw new Error(`No sé abrir archivos .${ext || "?"}. Pásame un PDF, PPTX, DOCX, una imagen o un texto.`);
}

function pagina(cont: HTMLElement, n: number, alto: number) {
  const p = document.createElement("section");
  p.className = "doc-pagina";
  p.dataset.pagina = String(n);
  p.style.width = `${ANCHO}px`;
  p.style.height = `${alto}px`;
  cont.appendChild(p);
  return p;
}
function recuadro(p: HTMLElement, x: number, y: number, w: number, h: number, id: string, tipo: TipoBloque) {
  const d = document.createElement("div");
  d.className = `doc-bloque t-${tipo}`;
  d.dataset.id = id;
  Object.assign(d.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  p.appendChild(d);
  return d;
}
/** Recorta una zona de un canvas como JPEG chico (para mandarla a la IA). */
function recorte(c: HTMLCanvasElement, x: number, y: number, w: number, h: number, max = 640) {
  const k = Math.min(1, max / Math.max(w, h));
  const o = document.createElement("canvas");
  o.width = Math.max(1, Math.round(w * k));
  o.height = Math.max(1, Math.round(h * k));
  o.getContext("2d")!.drawImage(c, x, y, w, h, 0, 0, o.width, o.height);
  return o.toDataURL("image/jpeg", 0.82);
}
async function imgADataUrl(src: string, max = 640): Promise<string | null> {
  try {
    const im = new Image();
    im.src = src;
    await im.decode();
    const c = document.createElement("canvas");
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    c.getContext("2d")!.drawImage(im, 0, 0);
    return recorte(c, 0, 0, c.width, c.height, max);
  } catch {
    return null;
  }
}

/* --------------------------------- PDF --------------------------------- */
async function abrirPdf(nombre: string, bytes: ArrayBuffer, cont: HTMLElement, progreso?: (t: string) => void): Promise<Documento> {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
  const doc: Documento = { id: prefijo, nombre, tipo: "pdf", paginas: [], bloques: [] };
  const n = Math.min(pdf.numPages, 80);
  for (let i = 1; i <= n; i++) {
    progreso?.(`Abriendo página ${i} de ${n}…`);
    const page = await pdf.getPage(i);
    const v0 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: ANCHO / v0.width });
    const p = pagina(cont, i, Math.round(vp.height));
    doc.paginas.push(p);
    const canvas = document.createElement("canvas");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(vp.width * dpr);
    canvas.height = Math.round(vp.height * dpr);
    canvas.className = "doc-lienzo";
    p.appendChild(canvas);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // intent "print": dibuja sin depender del refresco de pantalla (si la ventana está tapada o minimizada, igual avanza)
    await page.render({ canvasContext: ctx, viewport: vp, canvas, intent: "print" } as any).promise;

    // texto → líneas → párrafos
    const tc = await page.getTextContent();
    type L = { x: number; y: number; x2: number; h: number; t: string };
    const items: L[] = [];
    for (const it of tc.items as any[]) {
      if (!it.str?.trim()) continue;
      const m = pdfjs.Util.transform(vp.transform, it.transform);
      const h = Math.hypot(m[2], m[3]);
      items.push({ x: m[4], y: m[5], x2: m[4] + it.width * vp.scale, h, t: it.str });
    }
    items.sort((a, b) => a.y - b.y || a.x - b.x);
    const lineas: L[] = [];
    for (const it of items) {
      const l = lineas.find((x) => Math.abs(x.y - it.y) < Math.max(2, it.h * 0.45) && it.x < x.x2 + it.h * 3 && it.x2 > x.x - it.h * 3);
      if (l) {
        l.t += (it.x - l.x2 > it.h * 0.15 ? " " : "") + it.t;
        l.x = Math.min(l.x, it.x);
        l.x2 = Math.max(l.x2, it.x2);
        l.h = Math.max(l.h, it.h);
      } else lineas.push({ ...it });
    }
    lineas.sort((a, b) => a.y - b.y || a.x - b.x);
    const alturas = lineas.map((l) => l.h).sort((a, b) => a - b);
    const mediana = alturas[Math.floor(alturas.length / 2)] || 10;
    type P = { x: number; y: number; x2: number; y2: number; h: number; t: string[]; titulo: boolean };
    const parrafos: P[] = [];
    for (const l of lineas) {
      const titulo = l.h > mediana * 1.25;
      const prev = parrafos.find((q) => !q.titulo && !titulo && Math.abs(q.h - l.h) < mediana * 0.3 && l.y - q.y2 < l.h * 1.9 && l.y > q.y2 - 2 && l.x < q.x2 && l.x2 > q.x);
      if (prev) {
        prev.t.push(l.t);
        prev.y2 = l.y;
        prev.x = Math.min(prev.x, l.x);
        prev.x2 = Math.max(prev.x2, l.x2);
      } else parrafos.push({ x: l.x, y: l.y, x2: l.x2, y2: l.y, h: l.h, t: [l.t], titulo });
    }

    // imágenes: dónde las dibuja la página (siguiendo las transformaciones)
    const ops = await page.getOperatorList();
    const O = pdfjs.OPS as any;
    let ctm = [1, 0, 0, 1, 0, 0];
    const pila: number[][] = [];
    const imgs: { x: number; y: number; w: number; h: number }[] = [];
    for (let k = 0; k < ops.fnArray.length; k++) {
      const f = ops.fnArray[k];
      const a = ops.argsArray[k];
      if (f === O.save) pila.push(ctm);
      else if (f === O.restore) ctm = pila.pop() || [1, 0, 0, 1, 0, 0];
      else if (f === O.transform) ctm = pdfjs.Util.transform(ctm, a);
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject || f === O.paintImageXObjectRepeat) {
        const m = pdfjs.Util.transform(vp.transform, ctm);
        const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]];
        const ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]];
        const x = Math.max(0, Math.min(...xs));
        const y = Math.max(0, Math.min(...ys));
        const w = Math.min(vp.width, Math.max(...xs)) - x;
        const h = Math.min(vp.height, Math.max(...ys)) - y;
        // las muy chicas (íconos, logos) y las de fondo de página entera no cuentan
        if (w > 70 && h > 50 && !(w > vp.width * 0.95 && h > vp.height * 0.9)) imgs.push({ x, y, w, h });
      }
    }

    const bloquesPag: (Bloque & { y: number })[] = [];
    for (const q of parrafos) {
      const texto = q.t.join(" ").replace(/\s+/g, " ").trim();
      if (texto.length < 2 || /^\d{1,3}$/.test(texto)) continue; // números de página
      const id = nuevoId();
      const tipo: TipoBloque = q.titulo ? "titulo" : /^\s*([•·▪\-–]|\d+[.)])\s/.test(q.t[0]) ? "lista" : "parrafo";
      const el = recuadro(p, q.x - 6, q.y - q.h - 4, q.x2 - q.x + 12, q.y2 - q.y + q.h + 10, id, tipo);
      bloquesPag.push({ id, tipo, texto, pagina: i, el, y: q.y - q.h });
    }
    for (const im of imgs) {
      const id = nuevoId();
      const el = recuadro(p, im.x - 4, im.y - 4, im.w + 8, im.h + 8, id, "imagen");
      // pie de figura cercano (texto justo debajo)
      const pie = bloquesPag.find((b) => b.tipo !== "imagen" && b.y > im.y + im.h - 4 && b.y < im.y + im.h + 40 && /fig|imagen|gráfico|tabla|esquema/i.test(b.texto));
      bloquesPag.push({ id, tipo: "imagen", texto: pie ? pie.texto.slice(0, 200) : "", pagina: i, el, y: im.y, imagen: async () => recorte(canvas, im.x * dpr, im.y * dpr, im.w * dpr, im.h * dpr) });
    }
    // página escaneada (sin texto): la página entera es una imagen para la IA
    if (!bloquesPag.some((b) => b.tipo !== "imagen") && !imgs.length) {
      const id = nuevoId();
      const el = recuadro(p, 8, 8, vp.width - 16, vp.height - 16, id, "imagen");
      bloquesPag.push({ id, tipo: "imagen", texto: "página escaneada", pagina: i, el, y: 0, imagen: async () => recorte(canvas, 0, 0, canvas.width, canvas.height, 1100) });
    }
    bloquesPag.sort((a, b) => a.y - b.y);
    doc.bloques.push(...bloquesPag.map(({ y, ...b }) => b));
  }
  if (pdf.numPages > n) progreso?.(`Abrí las primeras ${n} páginas de ${pdf.numPages}.`);
  return doc;
}

/* --------------------------------- PPTX --------------------------------- */
const EMU = 914400; // por pulgada
async function abrirPptx(nombre: string, bytes: ArrayBuffer, cont: HTMLElement): Promise<Documento> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = async (ruta: string) => {
    const f = zip.file(ruta);
    return f ? new DOMParser().parseFromString(await f.async("text"), "application/xml") : null;
  };
  const pres = await xml("ppt/presentation.xml");
  const relsP = await xml("ppt/_rels/presentation.xml.rels");
  if (!pres || !relsP) throw new Error("Ese PPTX parece dañado.");
  const tam = pres.getElementsByTagName("p:sldSz")[0];
  const cx = Number(tam?.getAttribute("cx")) || 12192000;
  const cy = Number(tam?.getAttribute("cy")) || 6858000;
  const k = ANCHO / cx; // EMU → px
  const rel = (doc: Document, id: string) => [...doc.getElementsByTagName("Relationship")].find((r) => r.getAttribute("Id") === id)?.getAttribute("Target") || "";
  const ids = [...pres.getElementsByTagName("p:sldId")].map((s) => s.getAttribute("r:id") || "");
  const docu: Documento = { id: prefijo, nombre, tipo: "pptx", paginas: [], bloques: [] };
  let n = 0;
  for (const rid of ids) {
    const destino = rel(relsP, rid);
    if (!destino) continue;
    n++;
    const ruta = `ppt/${destino.replace(/^\/?ppt\//, "")}`;
    const s = await xml(ruta);
    const relsS = await xml(ruta.replace(/slides\/(slide\d+\.xml)$/, "slides/_rels/$1.rels"));
    if (!s) continue;
    const p = pagina(cont, n, Math.round(cy * k));
    p.classList.add("diapo");
    docu.paginas.push(p);
    const piezas: { y: number; b: Bloque }[] = [];
    let flujoY = 0.24; // las cajas sin posición propia (heredan del diseño) se apilan
    const xfrm = (el: Element) => {
      const x = [...el.children].find((c) => c.localName === "spPr" || c.localName === "grpSpPr")?.getElementsByTagName("a:xfrm")[0] || el.getElementsByTagName("p:xfrm")[0];
      const off = x?.getElementsByTagName("a:off")[0];
      const ext = x?.getElementsByTagName("a:ext")[0];
      if (!off || !ext) return null;
      return { x: Number(off.getAttribute("x")) * k, y: Number(off.getAttribute("y")) * k, w: Number(ext.getAttribute("cx")) * k, h: Number(ext.getAttribute("cy")) * k };
    };
    for (const sp of [...s.getElementsByTagName("p:sp")]) {
      const parrafos = [...sp.getElementsByTagName("a:p")].map((ap) => [...ap.getElementsByTagName("a:t")].map((t) => t.textContent || "").join("")).filter((t) => t.trim());
      if (!parrafos.length) continue;
      const ph = sp.getElementsByTagName("p:ph")[0]?.getAttribute("type") || "";
      const esTitulo = /title|ctrTitle/i.test(ph);
      let r = xfrm(sp);
      if (!r) {
        r = esTitulo ? { x: ANCHO * 0.06, y: cy * k * 0.06, w: ANCHO * 0.88, h: cy * k * 0.16 } : { x: ANCHO * 0.06, y: cy * k * flujoY, w: ANCHO * 0.88, h: cy * k * Math.min(0.6, 0.07 * parrafos.length + 0.05) };
        if (!esTitulo) flujoY += 0.07 * parrafos.length + 0.07;
      }
      const sz = Number(sp.getElementsByTagName("a:rPr")[0]?.getAttribute("sz")) || (esTitulo ? 3600 : 1800);
      const id = nuevoId();
      const tipo: TipoBloque = esTitulo ? "titulo" : parrafos.length > 1 ? "lista" : "parrafo";
      const el = recuadro(p, r.x, r.y, r.w, r.h, id, tipo);
      el.classList.add("diapo-texto");
      el.style.fontSize = `${Math.max(10, (sz / 100) * (k * EMU) / 72)}px`;
      el.innerHTML = parrafos.map((t) => `<p>${esc(t)}</p>`).join("");
      piezas.push({ y: r.y, b: { id, tipo, texto: parrafos.join(" · "), pagina: n, el } });
    }
    for (const pic of [...s.getElementsByTagName("p:pic")]) {
      const r = xfrm(pic);
      const emb = pic.getElementsByTagName("a:blip")[0]?.getAttribute("r:embed");
      const destinoImg = emb && relsS ? rel(relsS, emb) : "";
      if (!r || !destinoImg) continue;
      const f = zip.file(`ppt/${destinoImg.replace(/^\.\.\//, "")}`);
      if (!f) continue;
      const ext = (/\.([a-z]+)$/i.exec(destinoImg)?.[1] || "png").toLowerCase();
      if (!["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext)) continue; // emf/wmf no se pueden mostrar
      const url = URL.createObjectURL(new Blob([await f.async("arraybuffer")], { type: `image/${ext === "jpg" ? "jpeg" : ext}` }));
      const id = nuevoId();
      const el = recuadro(p, r.x, r.y, r.w, r.h, id, "imagen");
      el.innerHTML = `<img src="${url}" alt="">`;
      const desc = pic.getElementsByTagName("p:cNvPr")[0]?.getAttribute("descr") || "";
      piezas.push({ y: r.y, b: { id, tipo: "imagen", texto: desc.slice(0, 200), pagina: n, el, imagen: () => imgADataUrl(url) } });
    }
    piezas.sort((a, b) => a.y - b.y);
    docu.bloques.push(...piezas.map((x) => x.b));
  }
  if (!docu.paginas.length) throw new Error("No encontré diapositivas en ese PPTX.");
  return docu;
}

/* --------------------------------- DOCX --------------------------------- */
async function abrirDocx(nombre: string, bytes: ArrayBuffer, cont: HTMLElement): Promise<Documento> {
  const mammoth: any = (await import("mammoth/mammoth.browser.js")).default ?? (await import("mammoth/mammoth.browser.js"));
  const r = await mammoth.convertToHtml({ arrayBuffer: bytes });
  const p = pagina(cont, 1, 0);
  p.classList.add("docx");
  p.style.height = "auto";
  p.innerHTML = r.value;
  const docu: Documento = { id: prefijo, nombre, tipo: "docx", paginas: [p], bloques: [] };
  // cada ~14 bloques es una "sección" (para ir explicando de a partes)
  let i = 0;
  for (const el of [...p.children] as HTMLElement[]) {
    const img = el.tagName === "IMG" ? (el as HTMLImageElement) : el.querySelector("img");
    const texto = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (!texto && !img) continue;
    const tipo: TipoBloque = /^H[1-6]$/.test(el.tagName) ? "titulo" : el.tagName === "TABLE" ? "tabla" : /^(UL|OL)$/.test(el.tagName) ? "lista" : img && texto.length < 20 ? "imagen" : "parrafo";
    const id = nuevoId();
    el.dataset.id = id;
    el.classList.add("doc-bloque-flujo", `t-${tipo}`);
    docu.bloques.push({ id, tipo, texto: texto.slice(0, 1500), pagina: Math.floor(i++ / 14) + 1, el, imagen: img ? () => imgADataUrl(img.src) : undefined });
  }
  return docu;
}

/* --------------------------------- imagen / texto --------------------------------- */
async function abrirImagen(nombre: string, bytes: ArrayBuffer, cont: HTMLElement, ext: string): Promise<Documento> {
  const url = URL.createObjectURL(new Blob([bytes], { type: `image/${ext === "jpg" ? "jpeg" : ext}` }));
  const im = new Image();
  im.src = url;
  await im.decode();
  const alto = Math.round((im.naturalHeight / im.naturalWidth) * ANCHO);
  const p = pagina(cont, 1, alto);
  p.appendChild(im);
  im.className = "doc-lienzo";
  const id = nuevoId();
  const el = recuadro(p, 0, 0, ANCHO, alto, id, "imagen");
  return { id: prefijo, nombre, tipo: "imagen", paginas: [p], bloques: [{ id, tipo: "imagen", texto: nombre, pagina: 1, el, imagen: () => imgADataUrl(url, 1100) }] };
}
async function abrirTexto(nombre: string, bytes: ArrayBuffer, cont: HTMLElement): Promise<Documento> {
  const t = new TextDecoder().decode(bytes);
  const p = pagina(cont, 1, 0);
  p.classList.add("docx");
  p.style.height = "auto";
  const docu: Documento = { id: prefijo, nombre, tipo: "texto", paginas: [p], bloques: [] };
  t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).slice(0, 400).forEach((par, i) => {
    const titulo = /^#{1,6}\s/.test(par) || (par.length < 70 && !/[.:;]$/.test(par) && !par.includes("\n"));
    const el = document.createElement(titulo ? "h2" : "p");
    el.textContent = par.replace(/^#+\s*/, "");
    p.appendChild(el);
    const id = nuevoId();
    el.dataset.id = id;
    el.classList.add("doc-bloque-flujo");
    docu.bloques.push({ id, tipo: titulo ? "titulo" : "parrafo", texto: el.textContent!.slice(0, 1500), pagina: Math.floor(i / 14) + 1, el });
  });
  return docu;
}

/** Las "partes" del documento para ir explicando: páginas (PDF/PPTX) o secciones de ~14 bloques. */
export function partes(doc: Documento): Bloque[][] {
  const m = new Map<number, Bloque[]>();
  for (const b of doc.bloques) m.set(b.pagina, [...(m.get(b.pagina) || []), b]);
  return [...m.keys()].sort((a, b) => a - b).map((k) => m.get(k)!);
}
