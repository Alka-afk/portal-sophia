/**
 * Búsqueda de imágenes REALES para explicar (anatomía, histología, radiografías, ECG, signos clínicos…).
 * Usa Wikimedia Commons: gratis, sin clave, y sus imágenes tienen licencia libre (se muestra autor y licencia).
 */
export interface FoundImage {
  thumb: string;
  full: string;
  page: string;
  title: string;
  author: string;
  license: string;
}

const API = "https://commons.wikimedia.org/w/api.php";
const OK_MIME = /^image\/(jpeg|png|gif|webp|svg\+xml)$/;
const cache = new Map<string, Promise<FoundImage[]>>();

const stripHtml = (s: string) =>
  String(s || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

async function query(q: string, limit: number): Promise<FoundImage[]> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "search",
    gsrnamespace: "6", // archivos
    gsrsearch: q,
    gsrlimit: String(limit),
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "900",
  });
  const res = await fetch(`${API}?${params}`);
  if (!res.ok) return [];
  const data: any = await res.json();
  const pages: any[] = Object.values(data?.query?.pages || {}).sort((a: any, b: any) => (a.index ?? 0) - (b.index ?? 0));
  return pages
    .map((p) => {
      const ii = p.imageinfo?.[0];
      if (!ii || !OK_MIME.test(ii.mime || "")) return null;
      const md = ii.extmetadata || {};
      return {
        thumb: ii.thumburl || ii.url,
        full: ii.url,
        page: ii.descriptionurl,
        title: stripHtml(md.ObjectName?.value || String(p.title || "").replace(/^File:|\.\w+$/g, "")),
        author: stripHtml(md.Artist?.value || "").slice(0, 80),
        license: stripHtml(md.LicenseShortName?.value || ""),
      } as FoundImage;
    })
    .filter(Boolean) as FoundImage[];
}

/** Busca hasta `n` imágenes. Prefiere diagramas y fotos; si no hay, busca sin filtro. */
export function searchImages(q: string, n = 6): Promise<FoundImage[]> {
  const key = q.trim().toLowerCase();
  if (!key) return Promise.resolve([]);
  if (!cache.has(key)) {
    const p = (async () => {
      try {
        let r = await query(`${q} filetype:bitmap|drawing`, 12);
        if (!r.length) r = await query(q, 12);
        return r.slice(0, n);
      } catch {
        return [];
      }
    })();
    cache.set(key, p);
    p.then((r) => !r.length && setTimeout(() => cache.delete(key), 30_000)); // reintentar más tarde si falló
  }
  return cache.get(key)!;
}

/** Lee un bloque ```imagen: 1.ª línea = búsqueda (inglés), 2.ª línea = pie de foto (español). */
export function parseImageBlock(src: string): { query: string; caption: string } {
  const [first = "", ...rest] = String(src || "").split("\n").map((s) => s.trim()).filter(Boolean);
  const [q, cap] = first.includes("|") ? first.split("|").map((s) => s.trim()) : [first, rest.join(" ")];
  return { query: q.replace(/^(busca|buscar|query|search)\s*:\s*/i, ""), caption: (cap || "").replace(/^(pie|caption)\s*:\s*/i, "") };
}
