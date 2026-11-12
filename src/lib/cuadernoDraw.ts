/** Geometría del tablero de los Cuadernos: trazos suaves, cajas, toques y borrador. */
import type { Figura, Imagen, Item, Texto, Trazo } from "../shared/cuadernos";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Quita puntos que no aportan (el trazo pesa menos y se ve igual). */
export function simplify(p: number[], tol = 0.9): number[] {
  const n = p.length / 2;
  if (n <= 2) return p.map(r1);
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = p[a * 2], ay = p[a * 2 + 1], bx = p[b * 2], by = p[b * 2 + 1];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let max = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (p[i * 2] - ax) - dx * (p[i * 2 + 1] - ay)) / len;
      if (d > max) (max = d), (idx = i);
    }
    if (max > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(r1(p[i * 2]), r1(p[i * 2 + 1]));
  return out;
}

/** Puntos → curva suave (SVG path). */
export function strokePath(p: number[]): string {
  const n = p.length / 2;
  if (!n) return "";
  if (n === 1) return `M${p[0]} ${p[1]}l0.01 0`;
  if (n === 2) return `M${p[0]} ${p[1]}L${p[2]} ${p[3]}`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 1; i < n - 1; i++) {
    const mx = (p[i * 2] + p[i * 2 + 2]) / 2, my = (p[i * 2 + 1] + p[i * 2 + 3]) / 2;
    d += `Q${p[i * 2]} ${p[i * 2 + 1]} ${r1(mx)} ${r1(my)}`;
  }
  return d + `L${p[n * 2 - 2]} ${p[n * 2 - 1]}`;
}

/** Punta de flecha para una figura "a". */
export function arrowHead(f: Figura): string {
  const x2 = f.x + f.w, y2 = f.y + f.h;
  const ang = Math.atan2(f.h, f.w), s = 10 + f.sw * 2.5;
  const a = ang + Math.PI * 0.86, b = ang - Math.PI * 0.86;
  return `M${r1(x2 + Math.cos(a) * s)} ${r1(y2 + Math.sin(a) * s)}L${r1(x2)} ${r1(y2)}L${r1(x2 + Math.cos(b) * s)} ${r1(y2 + Math.sin(b) * s)}`;
}

/** Caja que ocupa un elemento. La altura de un texto la da la pantalla (textH). */
/** Gira el punto (x, y) `deg` grados alrededor de (cx, cy). */
export function rotPt(x: number, y: number, cx: number, cy: number, deg: number) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: cx + (x - cx) * c - (y - cy) * s, y: cy + (x - cx) * s + (y - cy) * c };
}
export const centerOf = (i: Imagen) => ({ x: i.x + i.w / 2, y: i.y + i.h / 2 });

export function boxOf(it: Item, textH: (id: string) => number = () => 40): Box {
  if (it.t === "s") {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (let i = 0; i < it.p.length; i += 2) {
      x1 = Math.min(x1, it.p[i]); x2 = Math.max(x2, it.p[i]);
      y1 = Math.min(y1, it.p[i + 1]); y2 = Math.max(y2, it.p[i + 1]);
    }
    const m = it.w / 2;
    return { x: x1 - m, y: y1 - m, w: x2 - x1 + it.w, h: y2 - y1 + it.w };
  }
  if (it.t === "t") return { x: it.x, y: it.y, w: it.w, h: textH(it.id) };
  if (it.t === "i") {
    if (!it.r) return { x: it.x, y: it.y, w: it.w, h: it.h };
    const c = centerOf(it);
    const pts = [[it.x, it.y], [it.x + it.w, it.y], [it.x, it.y + it.h], [it.x + it.w, it.y + it.h]].map(([x, y]) => rotPt(x, y, c.x, c.y, it.r!));
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  return { x: Math.min(it.x, it.x + it.w), y: Math.min(it.y, it.y + it.h), w: Math.abs(it.w), h: Math.abs(it.h) };
}
export const unionBox = (bs: Box[]): Box | null => {
  if (!bs.length) return null;
  const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
};
export const intersects = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};

/** ¿El punto toca el dibujo del elemento? (para seleccionar y borrar) */
export function hits(it: Item, x: number, y: number, tol: number, textH?: (id: string) => number): boolean {
  if (it.t === "s") {
    const r = tol + it.w / 2;
    if (it.p.length === 2) return Math.hypot(x - it.p[0], y - it.p[1]) <= r;
    for (let i = 0; i + 3 < it.p.length; i += 2) if (segDist(x, y, it.p[i], it.p[i + 1], it.p[i + 2], it.p[i + 3]) <= r) return true;
    return false;
  }
  if (it.t === "l" || it.t === "a") return segDist(x, y, it.x, it.y, it.x + it.w, it.y + it.h) <= tol + it.sw;
  if (it.t === "i" && it.r) {
    const c = centerOf(it);
    const p = rotPt(x, y, c.x, c.y, -it.r); // el punto, visto desde la imagen sin girar
    return p.x >= it.x - tol && p.x <= it.x + it.w + tol && p.y >= it.y - tol && p.y <= it.y + it.h + tol;
  }
  const b = boxOf(it, textH);
  if (x < b.x - tol || x > b.x + b.w + tol || y < b.y - tol || y > b.y + b.h + tol) return false;
  if ((it.t === "r" || it.t === "e") && !it.f) {
    // figura sin relleno: solo el borde (así se puede tocar lo que hay dentro)
    if (it.t === "r") return x < b.x + tol * 1.6 || x > b.x + b.w - tol * 1.6 || y < b.y + tol * 1.6 || y > b.y + b.h - tol * 1.6;
    const nx = (x - (b.x + b.w / 2)) / (b.w / 2 || 1), ny = (y - (b.y + b.h / 2)) / (b.h / 2 || 1);
    const d = Math.hypot(nx, ny);
    return Math.abs(d - 1) * Math.min(b.w, b.h) / 2 <= tol * 1.8;
  }
  return true;
}

export function moved<T extends Item>(it: T, dx: number, dy: number): T {
  if (it.t === "s") return { ...it, p: it.p.map((v, i) => r1(v + (i % 2 ? dy : dx))) };
  return { ...it, x: r1((it as Figura).x + dx), y: r1((it as Figura).y + dy) };
}

/** Cambia el tamaño de un elemento de la caja `from` a la caja `to`. */
export function resized(it: Item, from: Box, to: Box): Item {
  const sx = to.w / (from.w || 1), sy = to.h / (from.h || 1);
  const fx = (x: number) => r1(to.x + (x - from.x) * sx), fy = (y: number) => r1(to.y + (y - from.y) * sy);
  if (it.t === "s") return { ...it, p: it.p.map((v, i) => (i % 2 ? fy(v) : fx(v))) } as Trazo;
  if (it.t === "t") return { ...it, x: fx(it.x), y: fy(it.y), w: Math.max(80, r1(it.w * sx)) } as Texto;
  if (it.t === "i") return { ...it, x: fx(it.x), y: fy(it.y), w: Math.max(20, r1(it.w * sx)), h: Math.max(20, r1(it.h * sy)) } as Imagen;
  return { ...it, x: fx(it.x), y: fy(it.y), w: r1(it.w * sx), h: r1(it.h * sy) } as Figura;
}

/** Dibuja trazos en un lienzo (para que la IA lea la letra). Devuelve PNG en data URL, o "" si no hay trazos. */
export function strokesToPng(items: Item[], maxSide = 1500): string {
  const st = items.filter((i): i is Trazo => i.t === "s" && !i.hl);
  const b = unionBox(st.map((s) => boxOf(s)));
  if (!b) return "";
  const pad = 24;
  const k = Math.min(2, maxSide / Math.max(b.w + pad * 2, b.h + pad * 2));
  const c = document.createElement("canvas");
  c.width = Math.max(40, Math.round((b.w + pad * 2) * k));
  c.height = Math.max(40, Math.round((b.h + pad * 2) * k));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.lineCap = g.lineJoin = "round";
  g.setTransform(k, 0, 0, k, (pad - b.x) * k, (pad - b.y) * k);
  for (const s of st) {
    g.strokeStyle = "#111827"; // siempre oscuro: se lee mejor
    g.lineWidth = Math.max(2.2, s.w);
    g.stroke(new Path2D(strokePath(s.p)));
  }
  return c.toDataURL("image/png");
}

/** Lo escrito a mano de varias páginas, una debajo de otra, en una sola imagen (para que Cinnabot lo lea). */
export function notePng(pages: Item[][], maxPages = 4): string {
  const withInk = pages.map((p, n) => ({ n, st: p.filter((i): i is Trazo => i.t === "s" && !i.hl) })).filter((x) => x.st.length).slice(0, maxPages);
  if (!withInk.length) return "";
  const all: Trazo[] = withInk.flatMap(({ n, st }) => st.map((s) => moved(s, 0, n * 1500)));
  return strokesToPng(all, 2000);
}

/* ------------------------------ imágenes ------------------------------ */
const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("No se pudo abrir la imagen"));
    i.src = src;
  });

/** Lienzo → archivo JPEG (o PNG si hace falta transparencia), bajando calidad hasta que pese poco. */
export async function canvasToBlob(c: HTMLCanvasElement, max = 900_000): Promise<Blob> {
  let q = 0.86;
  for (;;) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    if (b && (b.size <= max || q < 0.5)) return b;
    q -= 0.12;
  }
}

/** Archivo de imagen → lienzo de máx. `side` px con fondo blanco. */
export async function fileToCanvas(file: Blob, side = 1600): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Sube una imagen al almacén y devuelve su dirección y tamaño. */
export async function uploadCanvas(c: HTMLCanvasElement): Promise<{ src: string; w: number; h: number }> {
  const blob = await canvasToBlob(c);
  const r = await fetch("/api/biblioteca/imagen", { method: "POST", headers: { "content-type": "application/octet-stream" }, body: blob });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `No se pudo guardar la imagen (${r.status})`);
  return { src: j.url, w: c.width, h: c.height };
}

/** Icono de materia: foto recortada al centro, 128 px. */
export async function iconFromFile(file: Blob): Promise<string> {
  const src = await fileToCanvas(file, 512);
  const s = Math.min(src.width, src.height);
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  c.getContext("2d")!.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 128, 128);
  return c.toDataURL("image/jpeg", 0.82);
}

/** Texto con formato guardado → solo lo permitido (negrita, color, resaltado, listas, títulos). */
const OK_TAGS = new Set(["B", "STRONG", "I", "EM", "U", "S", "SPAN", "FONT", "DIV", "P", "BR", "UL", "OL", "LI", "H2", "H3", "MARK", "SUB", "SUP"]);
export function cleanHtml(html: string): string {
  if (!/[<&]/.test(html)) return html;
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const walk = (el: Element) => {
    for (const ch of Array.from(el.children)) {
      if (!OK_TAGS.has(ch.tagName)) {
        if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|SVG|IMG|VIDEO|AUDIO|FORM|INPUT|BUTTON)$/.test(ch.tagName)) ch.remove();
        else {
          walk(ch);
          ch.replaceWith(...Array.from(ch.childNodes));
        }
        continue;
      }
      for (const a of Array.from(ch.attributes)) {
        if (a.name === "style") {
          const keep = a.value.split(";").map((x) => x.trim()).filter((x) => /^(color|background-color|background|font-weight|font-style|text-decoration[a-z-]*|text-align)\s*:/i.test(x) && !/url|expression|javascript/i.test(x));
          keep.length ? ch.setAttribute("style", keep.join(";")) : ch.removeAttribute("style");
        } else if (!(ch.tagName === "FONT" && a.name === "color")) ch.removeAttribute(a.name);
      }
      walk(ch);
    }
  };
  const root = doc.body.firstElementChild!;
  walk(root);
  return root.innerHTML;
}
