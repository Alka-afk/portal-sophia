/**
 * Conversión de archivos en el navegador (chat de Cinnabot).
 * Todo pasa en el dispositivo de Sophia; nada se sube salvo Word → PDF, que usa la biblioteca y Cloudflare
 * (y si eso no está, se abre la ventana de imprimir para guardarlo como PDF).
 *
 *   imagen → pdf | png | jpg | webp
 *   pdf    → png | jpg (una por página; si son varias, en .zip) | txt
 *   word   → pdf | txt
 *   texto  → pdf
 */
import { pdfDeWord, wordAHtml, esWord } from "./docxPdf";

export type Formato = "pdf" | "png" | "jpg" | "webp" | "txt";
export interface Convertido {
  nombre: string;
  blob: Blob;
  /** la conversión quedó también en la biblioteca (Word → PDF) */
  docId?: string;
}

export const tipoDe = (f: { name: string; type: string }) =>
  /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp|heic)$/i.test(f.name)
    ? "imagen"
    : f.type === "application/pdf" || /\.pdf$/i.test(f.name)
      ? "pdf"
      : esWord({ nombre: f.name, tipo: f.type })
        ? "word"
        : /^text\//.test(f.type) || /\.(txt|md|csv)$/i.test(f.name)
          ? "texto"
          : "otro";

/** Formatos a los que se puede pasar cada tipo (para los botones). */
export const SALIDAS: Record<string, Formato[]> = { imagen: ["pdf", "png", "jpg", "webp"], pdf: ["png", "jpg", "txt"], word: ["pdf", "txt"], texto: ["pdf"], otro: [] };

const base = (nombre: string) => nombre.replace(/\.[^.]+$/, "") || "archivo";
const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/* ---------------- imágenes ---------------- */
function cargarImagen(file: Blob): Promise<HTMLImageElement> {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => (URL.revokeObjectURL(url), mal(new Error("No pude abrir la imagen (¿formato raro, como HEIC en Chrome?).")));
    img.src = url;
  });
}
function lienzo(src: CanvasImageSource, w: number, h: number, fondoBlanco: boolean) {
  const max = 4000;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext("2d")!;
  if (fondoBlanco) (g.fillStyle = "#fff"), g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const aBlob = (c: HTMLCanvasElement, tipo: string, q = 0.92) => new Promise<Blob>((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("El navegador no pudo crear la imagen."))), tipo, q));

/* ---------------- PDF mínimo con fotos JPEG (una por página, A4) ---------------- */
export function pdfDeJpegs(fotos: { bytes: Uint8Array; w: number; h: number }[]): Blob {
  const enc = new TextEncoder();
  const partes: Uint8Array[] = [];
  const offsets: number[] = [];
  let largo = 0;
  const poner = (x: string | Uint8Array) => {
    const b = typeof x === "string" ? enc.encode(x) : x;
    partes.push(b);
    largo += b.length;
  };
  const obj = (n: number, cuerpo: (string | Uint8Array)[]) => {
    offsets[n] = largo;
    poner(`${n} 0 obj\n`);
    cuerpo.forEach(poner);
    poner("\nendobj\n");
  };
  poner("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const n = fotos.length;
  // 1 catálogo, 2 páginas, y por foto: página, imagen, contenido
  const kids = fotos.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  obj(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
  obj(2, [`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`]);
  fotos.forEach((f, i) => {
    const horizontal = f.w > f.h;
    const [W, H] = horizontal ? [842, 595] : [595, 842];
    const m = 18;
    const k = Math.min((W - 2 * m) / f.w, (H - 2 * m) / f.h);
    const w = f.w * k,
      h = f.h * k;
    const x = (W - w) / 2,
      y = (H - h) / 2;
    const p = 3 + i * 3;
    obj(p, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${p + 1} 0 R >> >> /Contents ${p + 2} 0 R >>`]);
    obj(p + 1, [`<< /Type /XObject /Subtype /Image /Width ${f.w} /Height ${f.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${f.bytes.length} >>\nstream\n`, f.bytes, "\nendstream"]);
    const dib = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${i} Do Q`;
    obj(p + 2, [`<< /Length ${dib.length} >>\nstream\n${dib}\nendstream`]);
  });
  const total = 3 + n * 3;
  const xref = largo;
  poner(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) poner(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  poner(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(partes as BlobPart[], { type: "application/pdf" });
}

async function imagenesAPdf(files: Blob[]): Promise<Blob> {
  const fotos = [];
  for (const f of files) {
    const img = await cargarImagen(f);
    const c = lienzo(img, img.naturalWidth, img.naturalHeight, true);
    const jpg = await aBlob(c, "image/jpeg", 0.9);
    fotos.push({ bytes: new Uint8Array(await jpg.arrayBuffer()), w: c.width, h: c.height });
  }
  return pdfDeJpegs(fotos);
}

/* ---------------- PDF → imágenes / texto (pdf.js) ---------------- */
async function abrirPdf(file: Blob) {
  const lib: any = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  return lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
}
async function pdfAImagenes(file: File, formato: "png" | "jpg", alAvanzar?: (p: number) => void): Promise<Convertido> {
  const doc = await abrirPdf(file);
  const paginas = Math.min(doc.numPages, 40);
  const salida: { nombre: string; blob: Blob }[] = [];
  for (let i = 1; i <= paginas; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 2 });
    const c = document.createElement("canvas");
    c.width = Math.round(vp.width);
    c.height = Math.round(vp.height);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: g, viewport: vp }).promise;
    salida.push({ nombre: `${base(file.name)}-pag${String(i).padStart(2, "0")}.${formato}`, blob: await aBlob(c, MIME[formato], 0.9) });
    alAvanzar?.(i / paginas);
  }
  if (salida.length === 1) return salida[0];
  const JSZip: any = (await import("jszip")).default;
  const zip = new JSZip();
  for (const s of salida) zip.file(s.nombre, s.blob);
  return { nombre: `${base(file.name)}-imagenes.zip`, blob: await zip.generateAsync({ type: "blob" }) };
}
export async function textoDePdf(file: Blob, max = 200_000): Promise<string> {
  const doc = await abrirPdf(file);
  let out = "";
  for (let i = 1; i <= doc.numPages && out.length < max; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    out += `\n\n— Página ${i} —\n` + tc.items.map((x: any) => x.str + (x.hasEOL ? "\n" : " ")).join("");
  }
  return out.trim();
}

/* ---------------- imprimir HTML como PDF (respaldo, y para guardar respuestas) ---------------- */
export function imprimirComoPdf(html: string, titulo: string) {
  const w = window.open("", "_blank");
  if (!w) throw new Error("El navegador bloqueó la ventana. Permite ventanas emergentes para este sitio.");
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo.replace(/</g, "")}</title>
<style>
  body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1e293b;max-width:760px;margin:32px auto;padding:0 20px;line-height:1.55;font-size:12pt}
  h1,h2,h3{color:#2563a8} h1{border-bottom:2px solid #93c5fd;padding-bottom:6px}
  table{border-collapse:collapse;width:100%} td,th{border:1px solid #cbd5e1;padding:6px 8px} th{background:#e0f2fe}
  img{max-width:100%} blockquote{border-left:4px solid #6a9fe3;background:#f0f9ff;margin:0;padding:8px 14px}
  .pie{margin-top:40px;color:#94a3b8;font-size:9pt;border-top:1px solid #e2e8f0;padding-top:8px}
  @page{margin:18mm}
</style></head><body>${html}<div class="pie">☁️ Cinnabot · Portal Sophia</div>
<script>window.onload=()=>setTimeout(()=>window.print(),350)<\/script></body></html>`);
  w.document.close();
}

/* ---------------- biblioteca ---------------- */
const nuevoIdDoc = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => (x % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);

/** Sube un archivo a la Biblioteca (en partes, igual que la sección Biblioteca). */
export async function subirABiblioteca(file: File, materia = "General", alAvanzar?: (p: number) => void): Promise<{ id: string; nombre: string; tipo: string; size: number; materia: string }> {
  const info = await fetch("/api/biblioteca").then((r) => r.json());
  const parte = Number(info?.parte) || 3_500_000;
  if (info?.maxArchivo && file.size > info.maxArchivo) throw new Error(`El archivo pesa más de ${Math.round(info.maxArchivo / 1e6)} MB.`);
  const id = nuevoIdDoc();
  const total = Math.max(1, Math.ceil(file.size / parte));
  let doc: any = null;
  for (let i = 0; i < total; i++) {
    const r = await fetch("/api/biblioteca/subir", {
      method: "POST",
      headers: {
        "content-type": "application/octet-stream",
        "x-id": id,
        "x-parte": String(i),
        "x-total": String(total),
        "x-size": String(file.size),
        "x-nombre": encodeURIComponent(file.name),
        "x-tipo": file.type || "",
        "x-materia": encodeURIComponent(materia),
      },
      body: file.slice(i * parte, (i + 1) * parte),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `No pude subirlo (${r.status})`);
    if (j.doc) doc = j.doc;
    alAvanzar?.((i + 1) / total);
  }
  if (!doc) throw new Error("La biblioteca no confirmó el archivo.");
  return doc;
}
export const urlArchivo = (d: { id: string; nombre: string }, descargar = false) => `/api/biblioteca/archivo/${d.id}/${encodeURIComponent(d.nombre)}${descargar ? "?descargar=1" : ""}`;

/* ---------------- conversión ---------------- */
export async function convertirArchivo(file: File, formato: Formato, alAvanzar?: (p: number) => void): Promise<Convertido> {
  const t = tipoDe(file);
  if (!SALIDAS[t]?.includes(formato)) throw new Error(`No sé pasar ${t === "otro" ? "este tipo de archivo" : `un ${t}`} a ${formato.toUpperCase()}.`);
  if (t === "imagen" && formato === "pdf") return { nombre: `${base(file.name)}.pdf`, blob: await imagenesAPdf([file]) };
  if (t === "imagen") {
    const img = await cargarImagen(file);
    const c = lienzo(img, img.naturalWidth, img.naturalHeight, formato === "jpg");
    return { nombre: `${base(file.name)}.${formato}`, blob: await aBlob(c, MIME[formato]) };
  }
  if (t === "pdf" && formato === "txt") return { nombre: `${base(file.name)}.txt`, blob: new Blob([await textoDePdf(file)], { type: "text/plain;charset=utf-8" }) };
  if (t === "pdf") return pdfAImagenes(file, formato as "png" | "jpg", alAvanzar);
  if (t === "word" && formato === "txt") {
    const mod: any = await import("mammoth/mammoth.browser.js");
    const r = await (mod.default || mod).extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return { nombre: `${base(file.name)}.txt`, blob: new Blob([String(r.value || "")], { type: "text/plain;charset=utf-8" }) };
  }
  if (t === "word") {
    // Word → PDF: se guarda en la biblioteca y Cloudflare lo imprime; si no se puede, ventana de imprimir
    try {
      const subido = await subirABiblioteca(file, "General", (p) => alAvanzar?.(p * 0.4));
      const pdf = await pdfDeWord(subido);
      const blob = await (await fetch(urlArchivo(pdf))).blob();
      return { nombre: `${base(file.name)}.pdf`, blob, docId: pdf.id };
    } catch (e) {
      imprimirComoPdf(await wordAHtml(await file.arrayBuffer()), base(file.name));
      throw Object.assign(new Error("Abrí la ventana de imprimir: elige «Guardar como PDF»."), { impreso: true });
    }
  }
  // texto → pdf
  const txt = await file.text();
  const esc = txt.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  imprimirComoPdf(`<h1>${base(file.name)}</h1><pre style="white-space:pre-wrap;font-family:inherit">${esc}</pre>`, base(file.name));
  throw Object.assign(new Error("Abrí la ventana de imprimir: elige «Guardar como PDF»."), { impreso: true });
}

export function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export const pesoLegible = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(1)} MB`);
