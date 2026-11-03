/**
 * Biblioteca médica pública del portal.
 *
 *  - Europe PMC  (https://europepmc.org): artículos de PubMed/MEDLINE + PubMed Central, gratis y sin key.
 *                Tiene filtro de idioma (LANG:spa), de acceso abierto y devuelve el resumen (abstract).
 *  - MedlinePlus (NIH/NLM): temas de salud para pacientes y estudiantes, con versión en español.
 *
 * Es código "puro": corre igual en el servidor (Express / Netlify Function) y en el navegador.
 * Cada resultado trae `language` ("es" | "en" | "other") para poder avisar cuando está en inglés,
 * y `summarizeLibraryTask` genera un resumen en español con las IAs gratuitas del portal.
 */
import { generate, parseJsonLoose, type AiMessage } from "./ai/ai";
import { TaskError, hashText } from "./ai/tasks";

export type LibSource = "epmc" | "medlineplus";
export type LibLang = "es" | "en" | "all";
export type LibSort = "relevance" | "date" | "cited";

export interface LibItem {
  id: string;
  source: LibSource;
  title: string;
  authors: string;
  journal: string;
  year: string;
  abstract: string;
  language: "es" | "en" | "other";
  isOpenAccess: boolean;
  url: string;
  fullTextUrl?: string;
  pdfUrl?: string;
  doi?: string;
  pmid?: string;
  citedBy?: number;
  types: string[];
  organization?: string;
}

export interface LibSearchParams {
  source?: LibSource | string;
  query?: string;
  lang?: LibLang | string;
  openAccess?: unknown;
  sort?: LibSort | string;
  page?: unknown;
  limit?: unknown;
  /** Si es true y la consulta está en inglés mientras se pide español, intenta traducirla con IA (si hay). */
  translateQuery?: unknown;
}

export interface LibSearchResult {
  items: LibItem[];
  total: number;
  source: LibSource;
  query: string;
  usedQuery: string;
  translatedQuery?: string;
  lang: LibLang;
  page: number;
  englishCount: number;
  fromCache?: boolean;
}

/* ------------------------------ utilidades ------------------------------ */
const EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest";
const MPLUS = "https://wsearch.nlm.nih.gov/ws/query";

const num = (v: unknown, def: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : def;
};
const bool = (v: unknown, def = false) => (v === undefined || v === null || v === "" ? def : v === true || v === "true" || v === "1" || v === 1);

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…" };
export const decodeEntities = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);

/** Quita etiquetas HTML/XML (también las que llegan escapadas, como en MedlinePlus) y colapsa espacios. */
export const stripTags = (s: string) => {
  const once = (x: string) =>
    decodeEntities(x.replace(/<\/(p|li|h\d|div|br)>/gi, " ").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "));
  let out = once(String(s || ""));
  if (/<\/?[a-z][^>]*>/i.test(out)) out = once(out);
  return out.replace(/\s+/g, " ").trim();
};

const ES_WORDS = /\b(de|del|la|el|los|las|en|con|para|por|una?|que|se|su|sus|al|como|más|entre|sobre|fue|han|pacientes?|estudio|enfermedad|tratamiento|diagn[oó]stico|resultados|conclusiones|objetivo|ni[ñn]os?)\b/gi;
const EN_WORDS = /\b(the|of|and|in|to|with|for|was|were|is|are|that|this|from|by|on|an|patients?|study|disease|treatment|results|conclusions?|background|objective|methods?|children)\b/gi;

/** Detección sencilla de idioma (suficiente para decidir si avisar "está en inglés"). */
export function guessLang(text: string): "es" | "en" | "other" {
  const t = (text || "").slice(0, 1200);
  if (t.length < 20) return "other";
  const es = (t.match(ES_WORDS) || []).length + (/[áéíóúñ¿¡]/i.test(t) ? 3 : 0);
  const en = (t.match(EN_WORDS) || []).length;
  if (es === 0 && en === 0) return "other";
  return es >= en ? "es" : "en";
}
const ES_MARKER = /[áéíóúñ¿¡]|\b(de|del|la|el|los|las|en|con|para|por|y|una?|que|pediatr[ií]a|ni[ñn]os?|enfermedad|tratamiento|diagn[oó]stico|s[ií]ndrome|insuficiencia|infecci[oó]n|cardiopat[ií]a)\b/i;
/** ¿La consulta ya está escrita en español? (acentos, ñ o palabras típicas) */
export const looksSpanishQuery = (t: string) => ES_MARKER.test(t);
const userMsg = (text: string): AiMessage[] => [{ role: "user", parts: [{ text }] }];

async function fetchWithTimeout(url: string, ms = 12000): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json, application/xml, text/xml, */*" } });
  } catch (e: any) {
    if (e?.name === "AbortError") throw new TaskError(504, "La biblioteca tardó demasiado en responder. Intenta de nuevo.");
    throw new TaskError(502, "No se pudo conectar con la biblioteca pública. Revisa tu internet.");
  } finally {
    clearTimeout(timer);
  }
}

/* caché en memoria (30 min) para no repetir consultas y ahorrar tiempo */
const cache = new Map<string, { at: number; v: any }>();
const CACHE_MS = 30 * 60_000;
function cached<T>(key: string): T | null {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.v as T;
  if (hit) cache.delete(key);
  return null;
}
function remember(key: string, v: any) {
  if (cache.size > 200) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), v });
}

/** Traduce una consulta al idioma pedido con la IA rápida; si no hay IA disponible devuelve la original. */
async function translateQuery(q: string, to: "es" | "en"): Promise<string> {
  try {
    const r = await generate({
      messages: userMsg(
        to === "es"
          ? `Traduce este término de búsqueda médica al español usando terminología médica habitual: "${q}". Devuelve ÚNICAMENTE los términos en español, sin comillas ni explicación.`
          : `Traduce este término de búsqueda médica al inglés óptimo para PubMed: "${q}". Devuelve ÚNICAMENTE los términos en inglés, sin comillas ni explicación.`,
      ),
      tier: "fast",
      maxTokens: 40,
      temperature: 0,
      cacheKey: `libq:${to}:${hashText(q.toLowerCase())}`,
      cacheTtlMs: 7 * 24 * 3600_000,
    });
    const out = r.text.trim().replace(/^["'“]|["'”.]$/g, "");
    return out.length > 1 && out.length < 100 ? out : q;
  } catch {
    return q;
  }
}

/* ------------------------------ Europe PMC ------------------------------ */
function epmcQuery(q: string, lang: LibLang, openAccess: boolean) {
  const clean = q.replace(/[()"]/g, " ").replace(/\s+/g, " ").trim();
  const parts = [`(${clean})`, "(SRC:MED OR SRC:PMC)"];
  if (lang === "es") parts.push("LANG:spa");
  if (lang === "en") parts.push("LANG:eng");
  if (openAccess) parts.push("OPEN_ACCESS:y");
  return parts.join(" AND ");
}

function mapEpmc(r: any): LibItem | null {
  const title = stripTags(r.title || "");
  if (!title) return null;
  const abstract = stripTags(r.abstractText || "");
  const rawLang = String(r.language || "").toLowerCase();
  const byField: "es" | "en" | "other" = rawLang === "spa" || rawLang === "es" ? "es" : rawLang === "eng" || rawLang === "en" ? "en" : "other";
  // Muchos artículos en español traen el resumen en inglés: lo que cuenta es el idioma en que se va a LEER.
  const byText = abstract ? guessLang(abstract) : "other";
  const language = byText !== "other" ? byText : byField !== "other" ? byField : guessLang(title);
  const ft: any[] = r.fullTextUrlList?.fullTextUrl || [];
  const pick = (style: string) => ft.find((u) => u.documentStyle === style && /free|open/i.test(u.availability || "free") )?.url || ft.find((u) => u.documentStyle === style)?.url;
  const source = String(r.source || "MED");
  const id = String(r.id || r.pmid || r.pmcid || "");
  const isOA = r.isOpenAccess === "Y" || r.inEPMC === "Y";
  return {
    id: `epmc-${source}-${id}`,
    source: "epmc",
    title,
    authors: stripTags(r.authorString || "").replace(/\.$/, ""),
    journal: stripTags(r.journalTitle || r.journalInfo?.journal?.title || ""),
    year: String(r.pubYear || r.journalInfo?.yearOfPublication || ""),
    abstract,
    language,
    isOpenAccess: !!isOA,
    url: `https://europepmc.org/article/${source}/${id}`,
    fullTextUrl: pick("html") || pick("doi") || (r.pmcid ? `https://europepmc.org/article/PMC/${r.pmcid}` : undefined),
    pdfUrl: pick("pdf") || (r.pmcid && isOA ? `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${r.pmcid}&blobtype=pdf` : undefined),
    doi: r.doi || undefined,
    pmid: r.pmid || (source === "MED" ? id : undefined),
    citedBy: typeof r.citedByCount === "number" ? r.citedByCount : undefined,
    types: (r.pubTypeList?.pubType || []).slice(0, 3).map((t: string) => String(t)),
  };
}

async function searchEpmc(p: { query: string; lang: LibLang; openAccess: boolean; sort: LibSort; page: number; limit: number }) {
  const sortParam = p.sort === "date" ? "&sort=" + encodeURIComponent("P_PDATE_D desc") : p.sort === "cited" ? "&sort=" + encodeURIComponent("CITED desc") : "";
  const url = `${EPMC}/search?query=${encodeURIComponent(epmcQuery(p.query, p.lang, p.openAccess))}&format=json&resultType=core&pageSize=${p.limit}&page=${p.page}${sortParam}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new TaskError(502, `Europe PMC respondió ${res.status}`);
  const data: any = await res.json();
  const items = ((data?.resultList?.result as any[]) || []).map(mapEpmc).filter(Boolean) as LibItem[];
  return { items, total: Number(data?.hitCount) || items.length };
}

/** Trae el resumen de un artículo por su PMID (sirve para resumir resultados que no lo traen). */
export async function fetchAbstractByPmid(pmid: string): Promise<LibItem | null> {
  if (!/^\d{1,9}$/.test(pmid)) return null;
  const url = `${EPMC}/search?query=${encodeURIComponent(`EXT_ID:${pmid} AND SRC:MED`)}&format=json&resultType=core&pageSize=1`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) return null;
  const data: any = await res.json();
  const r = data?.resultList?.result?.[0];
  return r ? mapEpmc(r) : null;
}

/* ------------------------------ MedlinePlus ------------------------------ */
function parseMedlinePlus(xml: string, language: "es" | "en"): { items: LibItem[]; total: number } {
  const total = Number(/<count>(\d+)<\/count>/.exec(xml)?.[1]) || 0;
  const items: LibItem[] = [];
  const docRe = /<document\b([^>]*)>([\s\S]*?)<\/document>/g;
  let m: RegExpExecArray | null;
  while ((m = docRe.exec(xml))) {
    const attrs = m[1];
    const body = m[2];
    const url = /url="([^"]+)"/.exec(attrs)?.[1];
    const content = (name: string) => {
      const c = new RegExp(`<content\\s+name="${name}"[^>]*>([\\s\\S]*?)</content>`, "i").exec(body);
      return c ? stripTags(c[1]) : "";
    };
    const title = content("title");
    if (!url || !title) continue;
    const full = content("FullSummary") || content("snippet");
    items.push({
      id: `mplus-${hashText(url)}`,
      source: "medlineplus",
      title,
      authors: content("organizationName") || "MedlinePlus (NIH / Biblioteca Nacional de Medicina de EE. UU.)",
      journal: "MedlinePlus",
      year: "",
      abstract: full,
      language,
      isOpenAccess: true,
      url: decodeEntities(url),
      types: ["Tema de salud"],
      organization: content("organizationName") || undefined,
    });
  }
  return { items, total: total || items.length };
}

async function searchMedlinePlus(p: { query: string; lang: LibLang; limit: number; page: number }) {
  const language = p.lang === "en" ? "en" : "es";
  const db = language === "es" ? "healthTopicsSpanish" : "healthTopics";
  const url = `${MPLUS}?db=${db}&term=${encodeURIComponent(p.query)}&retmax=${p.limit}&retstart=${(p.page - 1) * p.limit}&rettype=brief&tool=portal-sophia`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new TaskError(502, `MedlinePlus respondió ${res.status}`);
  return parseMedlinePlus(await res.text(), language);
}

/* ------------------------------ búsqueda pública ------------------------------ */
export async function libraryTask(params: LibSearchParams): Promise<LibSearchResult> {
  const source: LibSource = params.source === "medlineplus" ? "medlineplus" : "epmc";
  const query = String(params.query ?? "").trim().slice(0, 160);
  if (!query) throw new TaskError(400, "Escribe qué quieres buscar.");
  const lang: LibLang = params.lang === "en" || params.lang === "all" ? params.lang : "es";
  const openAccess = bool(params.openAccess);
  const sort: LibSort = params.sort === "date" || params.sort === "cited" ? params.sort : "relevance";
  const page = num(params.page, 1, 1, 50);
  const limit = num(params.limit, 10, 1, 25);
  const doTranslate = bool(params.translateQuery, true);

  const key = ["lib", source, query.toLowerCase(), lang, openAccess, sort, page, limit].join("|");
  const hit = cached<LibSearchResult>(key);
  if (hit) return { ...hit, fromCache: true };

  // Si pide español pero escribió en inglés (o al revés), traducimos la consulta cuando hay IA disponible.
  let usedQuery = query;
  let translatedQuery: string | undefined;
  if (doTranslate) {
    const qIsEs = looksSpanishQuery(query);
    const wants = source === "medlineplus" ? (lang === "en" ? "en" : "es") : lang === "es" ? "es" : lang === "en" ? "en" : null;
    if (wants === "es" && !qIsEs) usedQuery = await translateQuery(query, "es");
    else if (wants === "en" && qIsEs) usedQuery = await translateQuery(query, "en");
    if (usedQuery !== query) translatedQuery = usedQuery;
  }

  const r =
    source === "medlineplus"
      ? await searchMedlinePlus({ query: usedQuery, lang, limit, page })
      : await searchEpmc({ query: usedQuery, lang, openAccess, sort, page, limit });

  const out: LibSearchResult = {
    items: r.items,
    total: r.total,
    source,
    query,
    usedQuery,
    translatedQuery,
    lang,
    page,
    englishCount: r.items.filter((i) => i.language === "en").length,
  };
  remember(key, out);
  return out;
}

/* ------------------------------ resumen en español con IA ------------------------------ */
export interface LibSummary {
  titleEs: string;
  summary: string;
  keyPoints: string[];
  clinicalRelevance: string;
  evidence: string;
}

export async function summarizeLibraryTask(body: any) {
  const title = String(body?.title ?? "").slice(0, 400);
  let text = String(body?.abstract ?? "").trim().slice(0, 7000);
  let language: string = String(body?.language ?? "");
  if (!text && body?.pmid) {
    const fetched = await fetchAbstractByPmid(String(body.pmid));
    if (fetched?.abstract) {
      text = fetched.abstract.slice(0, 7000);
      language = fetched.language;
    }
  }
  if (text.length < 60)
    throw new TaskError(422, "Este resultado no trae resumen público para resumir. Ábrelo en su sitio original para leerlo completo.");
  const isEnglish = (language || guessLang(text)) === "en";

  const prompt = `Eres tutor de medicina. A partir ÚNICAMENTE del texto dado (no inventes datos, cifras ni conclusiones que no estén), prepara un resumen en español claro para una estudiante de medicina.
${isEnglish ? "El texto está en inglés: tradúcelo con terminología médica formal en español.\n" : ""}Título: ${title}
Texto:
"""
${text}
"""
Responde estrictamente en JSON con esta forma:
{"titleEs":"título en español","summary":"resumen de 2 a 4 frases","keyPoints":["3 a 5 puntos clave breves"],"clinicalRelevance":"1-2 frases de por qué importa en la práctica clínica o el estudio","evidence":"tipo de estudio y nivel de evidencia si se deduce del texto; si no, 'No especificado en el resumen'"}`;

  const r = await generate({
    messages: userMsg(prompt),
    json: true,
    tier: "fast",
    reasoning: "low",
    maxTokens: 1100,
    temperature: 0.2,
    cacheKey: "libsum:" + hashText(title + text),
    cacheTtlMs: 14 * 24 * 3600_000,
  });
  const parsed: any = parseJsonLoose<any>(r.text, null);
  if (!parsed || typeof parsed !== "object" || !parsed.summary) throw new TaskError(502, "La IA no devolvió un resumen válido. Intenta de nuevo.");
  const summary: LibSummary = {
    titleEs: String(parsed.titleEs || title).slice(0, 300),
    summary: String(parsed.summary).slice(0, 1500),
    keyPoints: (Array.isArray(parsed.keyPoints) ? parsed.keyPoints : []).map((k: any) => String(k).slice(0, 300)).slice(0, 6),
    clinicalRelevance: String(parsed.clinicalRelevance || "").slice(0, 600),
    evidence: String(parsed.evidence || "No especificado en el resumen").slice(0, 300),
  };
  return { summary, translated: isEnglish, provider: r.provider, cached: !!r.cached };
}
