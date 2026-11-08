/**
 * Clases con Cinnabot: cuando Sophia nombra una de sus apps («revisa lector comparado, el resumen del capítulo 1»),
 * se descubre qué app es, qué parte pide y el texto exacto de esa parte (para que Cinnabot la explique).
 */
import type { StudyApp } from "./apps";

const nrm = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim();
const STOP = new Set(["de", "del", "la", "el", "las", "los", "y", "en", "con", "desde", "para", "una", "un", "app"]);
const GENERIC_SLUGS = new Set(["clase", "preguntas", "quiz", "parcial"]);
const OPEN_VERB = /\b(abre|abrir|abreme|revisa|revisemos|revisar|muestra|muestrame|mira|miremos|veamos|ve a|vamos a|lee|leeme|leamos|explicame|explica|repasa|repasemos|en el|en la|del|de la)\b/;

/** ¿Nombró una app? Devuelve la app y qué tan seguro es. */
export function findApp(text: string, apps: StudyApp[]) {
  const t = ` ${nrm(text)} `;
  let best: { app: StudyApp; score: number } | null = null;
  for (const a of apps) {
    const name = nrm(a.nombre);
    if (!name) continue;
    let score = t.includes(` ${name} `) ? 1 : 0;
    if (!score) {
      const words = name.split(" ").filter((w) => w.length >= 3 && !STOP.has(w));
      if (!words.length) continue;
      score = words.filter((w) => t.includes(` ${w} `)).length / words.length;
    }
    // por su nombre corto (la carpeta: "atlas", "renal", "lector"…), si se nota que quiere abrirla
    const slug = nrm(a.slug || "");
    if (slug.length >= 4 && !GENERIC_SLUGS.has(slug) && t.includes(` ${slug} `) && OPEN_VERB.test(nrm(text))) score = Math.max(score, 0.8);
    if (score > (best?.score || 0) || (best && score === best.score && name.length > nrm(best.app.nombre).length)) best = { app: a, score };
  }
  if (!best) return null;
  return best.score >= 0.99 || best.score >= 0.66 || (best.score >= 0.5 && OPEN_VERB.test(nrm(text))) ? best.app : null;
}

export type Frag = { sourceId: string; title: string; section: string; text: string };
/** Qué parte de la app pide y su texto (para que Cinnabot la explique). */
export function resolveSection(text: string, app: StudyApp, frags: Frag[], retrieve: (q: string, o: any) => any) {
  const ids = [app.fuente, ...(app.fuentesExtra || [])].filter(Boolean) as string[];
  const mine = frags.filter((f) => ids.includes(f.sourceId));
  const primary = mine.filter((f) => f.sourceId === app.fuente);
  const q = nrm(text);
  const wantsSummary = /\bresum/.test(q);
  const broad = wantsSummary || /\b(capitulo|cap|unidad|tema|documento|doc)\b/.test(q);
  // "capítulo 3", "documento 2"
  const cap = /\b(?:capitulo|cap)\s*(\d{1,2})\b/.exec(q)?.[1];
  const docN = /\b(?:documento|doc)\s*(\d{1,2})\b/.exec(q)?.[1];
  let pool = primary.length ? primary : mine;
  if (docN) {
    const byDoc = pool.filter((f) => new RegExp(`documento\\s*${docN}\\b`, "i").test(nrm(f.section) + " " + nrm(f.title)));
    if (byDoc.length) pool = byDoc;
  }
  let hit: Frag | undefined;
  if (cap) hit = pool.find((f) => new RegExp(`^cap[ií]tulo\\s*${cap}\\b`, "i").test(f.title.trim()) || new RegExp(`\\bcap[ií]tulo\\s*${cap}\\b`, "i").test(f.title));
  if (!hit) {
    const nameWords = new Set(nrm(app.nombre).split(" "));
    const clean = q
      .split(" ")
      .filter((w) => !nameWords.has(w) && !STOP.has(w))
      .join(" ");
    const rf = clean.trim() ? retrieve(clean, { only: ids }) : null;
    const c = rf?.citations?.[0];
    if (c) hit = mine.find((f) => f.title === c.title && f.section === (c.section || "")) || ({ sourceId: c.sourceId, title: c.title, section: c.section || "", text: "" } as Frag);
  }
  if (!hit) return { partes: [] as string[], context: pool.slice(0, 8).map((f) => `### ${f.title}\n${f.text}`).join("\n\n").slice(0, 9000), seccion: app.nombre, resumen: wantsSummary };
  const chapter = hit.title.split("→")[0].trim();
  const leaf = hit.title.split("→").pop()!.replace(/\(\d+\/\d+\)/, "").trim();
  if (broad || cap) {
    // la sección completa: todos los fragmentos del mismo capítulo, en orden
    const same = mine.filter((f) => f.title.split("→")[0].trim() === chapter && f.section === hit!.section);
    const context = (same.length ? same : [hit]).map((f) => `### ${f.title}\n${f.text}`).join("\n\n").slice(0, 9000);
    return { partes: [chapter, leaf], context, seccion: chapter, resumen: wantsSummary || /resumen/i.test(hit.section) };
  }
  const rf = retrieve(text, { only: ids });
  return { partes: [leaf, chapter], context: (hit.text ? `### ${hit.title}\n${hit.text}\n\n` : "") + (rf?.context || ""), seccion: hit.title.replace("→", "›"), resumen: wantsSummary || /resumen/i.test(hit.section) };
}

