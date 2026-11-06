/**
 * Fuentes de Cinnabot: todo lo que Sophia estudia, en un solo buscador.
 *
 *  - Portal: apuntes, horario (con "hoy" y "mañana"), notas de la calculadora, calendario y tareas, biblioteca.
 *  - Páginas de estudio (importadas a /public/fuentes): clase, preguntas, atlas 3D, parcial y resúmenes del lector.
 *  - Lector comparado: subrayados, notas y tablero de ideas, que la app publica en Firebase
 *    (o que se pegan a mano desde la versión web de Claude).
 *
 * La búsqueda es local (BM25, sin gastar IA). Solo los mejores fragmentos viajan a Cinnabot.
 */
import { SPACE_FIREBASE_CONFIG } from "./firebaseSpaceSync";
import { fetchAllPromedioData, DEFAULT_EVALS } from "./promedioFirebase";
import { fetchFuentesIndex } from "./apps";

/* ------------------------------ tipos ------------------------------ */
export type SourceGroup = "portal" | "paginas" | "visor";
export type SourceLink = { kind: "tab"; tab: string } | { kind: "url"; url: string } | { kind: "app"; slug: string };

export interface SourceInfo {
  id: string;
  name: string;
  icon: string;
  group: SourceGroup;
  aliases: string[]; // para @menciones
  description: string;
  link: SourceLink;
  count?: number;
  updatedAt?: number;
  status?: "ok" | "empty" | "error" | "loading";
  note?: string;
}

export interface Fragment {
  id: string;
  sourceId: string;
  section: string;
  title: string;
  text: string;
  link: SourceLink;
}

export interface Hit extends Fragment {
  score: number;
  n: number; // número de cita [n]
}

/** Lo que se guarda en el mensaje para mostrar las citas (sin el texto completo). */
export interface Citation {
  n: number;
  sourceId: string;
  sourceName: string;
  icon: string;
  title: string;
  section: string;
  link: SourceLink;
  snippet: string;
}

export interface PortalData {
  notes?: any[];
  schedule?: any[];
  calendarNotes?: Record<string, any[]>;
  googleTasks?: any[];
  library?: any[];
}

/* ------------------------------ catálogo ------------------------------ */

export const PORTAL_SOURCES: SourceInfo[] = [
  { id: "apuntes", name: "Apuntes Médicos", icon: "📝", group: "portal", aliases: ["apuntes", "apunte", "cuaderno"], description: "Tus apuntes del Cuaderno Clínico.", link: { kind: "tab", tab: "apuntes" } },
  { id: "horario", name: "Horario", icon: "📅", group: "portal", aliases: ["horario", "clases", "clase-hoy"], description: "Tus clases de la semana, con hoy y mañana.", link: { kind: "tab", tab: "horario" } },
  { id: "notas", name: "Notas y promedios", icon: "🧮", group: "portal", aliases: ["notas", "promedio", "calculadora"], description: "Notas, pesos y promedio de cada ramo.", link: { kind: "tab", tab: "calculadora" } },
  { id: "calendario", name: "Calendario y tareas", icon: "🗓️", group: "portal", aliases: ["calendario", "tareas", "recordatorios"], description: "Recordatorios del calendario y tareas pendientes.", link: { kind: "tab", tab: "horario" } },
  { id: "biblioteca", name: "Biblioteca", icon: "📚", group: "portal", aliases: ["biblioteca", "documentos"], description: "Tus documentos y artículos guardados.", link: { kind: "tab", tab: "biblioteca" } },
];

export const LECTOR_SOURCE: SourceInfo = {
  id: "lector-notas",
  name: "Lector · tus subrayados e ideas",
  icon: "🖍️",
  group: "visor",
  aliases: ["lector", "visor", "subrayados", "tablero"],
  description: "Subrayados, notas y tablero de ideas del Lector comparado (se sincroniza desde la app).",
  link: { kind: "app", slug: "lector" },
};

/** Alias cortos para las páginas importadas (además del id). */
const PAGE_ALIASES: Record<string, string[]> = {
  "clase-inmuno": ["clase", "inmuno", "inmunologia"],
  "preguntas-inmuno": ["preguntas", "banco"],
  "atlas-inmuno": ["atlas", "3d"],
  "parcial-cardiopulmonar": ["parcial", "pulmonar", "cardiopulmonar"],
  "lector-resumenes": ["resumenes", "resumen"],
};

/* ------------------------------ texto y buscador ------------------------------ */
const STOP = new Set(
  "a al algo algun alguna algunas alguno algunos ante antes asi aun cada como con contra cual cuales cuando de del desde donde dos e el ella ellas ellos en entre era eran es esa esas ese eso esos esta estaba estan estar este esto estos fue fueron ha hace han hasta hay la las le les lo los mas me mi mis mucho muy no nos o otra otro para pero poco por porque que quien se sea segun ser si sin sobre su sus tambien tan te tiene tienen todo todos tu tus un una uno unos y ya yo the of and in to is are what que cual cuales explica explicame dime sobre acerca tema puedes podrias quiero saber".split(
    " ",
  ),
);
export const normalize = (s: string) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
const stem = (w: string) => (w.length > 4 ? w.replace(/(es|s)$/, "") : w);
export function tokenize(s: string): string[] {
  return normalize(s)
    .split(/[^a-z0-9₂₃⁺⁻αβγκ]+/i)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

/** Sinónimos y siglas frecuentes: amplían la pregunta para no perder fragmentos que usan la otra forma. */
const SYN: Record<string, string[]> = {
  toll: ["tlr"], tlr: ["toll"], mhc: ["hla", "histocompatibilidad"], hla: ["mhc"], histocompatibilidad: ["mhc", "hla"],
  nk: ["natural", "killer"], anticuerpo: ["inmunoglobulina", "ig"], inmunoglobulina: ["anticuerpo"],
  macrofago: ["fagocito"], neutrofilo: ["polimorfonuclear", "pmn"], citocina: ["interleucina", "il"],
  hemoglobina: ["hb"], hb: ["hemoglobina"], ventilacion: ["vq"], perfusion: ["vq"], espirometria: ["vef1", "cvf"],
  furosemida: ["diuretico"], diuretico: ["furosemida", "tiazida"], parcial: ["examen", "prueba"], examen: ["parcial", "prueba"],
};
const expand = (toks: string[]) => [...new Set(toks.flatMap((t) => [t, ...(SYN[t] || []).map(stem)]))];
/** Lo propio de Sophia (sus notas, subrayados y datos) pesa un poco más que el material general. */
const PERSONAL_BOOST: Record<string, number> = { apuntes: 1.35, "lector-notas": 1.5, notas: 1.3, horario: 1.2, calendario: 1.2 };

interface Indexed {
  frag: Fragment;
  tf: Map<string, number>;
  len: number;
}

export class SourceIndex {
  private docs: Indexed[] = [];
  private df = new Map<string, number>();
  private avg = 1;

  constructor(frags: Fragment[]) {
    for (const frag of frags) {
      // el título pesa el doble
      const toks = [...tokenize(frag.title), ...tokenize(frag.title), ...tokenize(frag.section), ...tokenize(frag.text)];
      const tf = new Map<string, number>();
      toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
      tf.forEach((_, t) => this.df.set(t, (this.df.get(t) || 0) + 1));
      this.docs.push({ frag, tf, len: toks.length || 1 });
    }
    this.avg = this.docs.reduce((a, d) => a + d.len, 0) / (this.docs.length || 1);
  }

  get size() {
    return this.docs.length;
  }

  search(query: string, opts: { sources?: Set<string>; k?: number; perSource?: number } = {}): Hit[] {
    const base = [...new Set(tokenize(query))];
    if (!base.length) return [];
    const q = expand(base);
    const N = this.docs.length;
    const k1 = 1.4,
      b = 0.72;
    const scored: { d: Indexed; s: number }[] = [];
    for (const d of this.docs) {
      if (opts.sources && !opts.sources.has(d.frag.sourceId)) continue;
      let s = 0,
        matched = 0;
      for (const t of q) {
        const f = d.tf.get(t);
        if (!f) continue;
        matched++;
        const df = this.df.get(t) || 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / this.avg)));
      }
      if (!s) continue;
      s *= (0.6 + 0.4 * Math.min(1, matched / base.length)) * (PERSONAL_BOOST[d.frag.sourceId] || 1); // premia cubrir la pregunta y lo propio
      scored.push({ d, s });
    }
    scored.sort((a, b2) => b2.s - a.s);
    const top = scored[0]?.s || 0;
    const k = opts.k ?? 6,
      perSource = opts.perSource ?? 3;
    const used = new Map<string, number>();
    const out: Hit[] = [];
    for (const { d, s } of scored) {
      if (out.length >= k) break;
      if (s < top * 0.28) break; // descarta lo poco relacionado
      const c = used.get(d.frag.sourceId) || 0;
      if (c >= perSource) continue;
      used.set(d.frag.sourceId, c + 1);
      out.push({ ...d.frag, score: s, n: out.length + 1 });
    }
    // Si una nota o subrayado propio de Sophia tiene relación (aunque use otras palabras), entra siempre uno.
    const mineIds = ["lector-notas", "apuntes"];
    if (!out.some((h) => mineIds.includes(h.sourceId))) {
      const mine = scored.find((x) => mineIds.includes(x.d.frag.sourceId) && x.s >= top * 0.1);
      if (mine) {
        if (out.length >= k) out.pop();
        out.push({ ...mine.d.frag, score: mine.s, n: 0 });
      }
    }
    return out.map((h, i) => ({ ...h, n: i + 1 }));
  }
}

/* ------------------------------ helpers ------------------------------ */
const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const stripMd = (s: string) =>
  String(s || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\$\$?([^$]+)\$\$?/g, "$1")
    .replace(/[#>*_`|]+/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();

function chunk(text: string, max = 1200): string[] {
  const paras = String(text || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const p of paras) {
    if (cur && cur.length + p.length + 2 > max) {
      out.push(cur);
      cur = "";
    }
    if (p.length > max) {
      for (let i = 0; i < p.length; i += max) out.push(p.slice(i, i + max));
      continue;
    }
    cur = cur ? cur + "\n\n" + p : p;
  }
  if (cur) out.push(cur);
  return out;
}

/* ------------------------------ fuentes del portal ------------------------------ */
export function portalFragments(data: PortalData, now = new Date()): Fragment[] {
  const out: Fragment[] = [];
  // Apuntes
  (data.notes || []).forEach((n: any, i: number) => {
    const body = stripMd(n.content || "");
    const parts = chunk(body);
    parts.forEach((p, j) =>
      out.push({
        id: `apuntes-${n.id || i}-${j}`,
        sourceId: "apuntes",
        section: [n.subject, n.folder].filter(Boolean).join(" · ") || "Apunte",
        title: parts.length > 1 ? `${n.title} (${j + 1}/${parts.length})` : n.title || "Apunte",
        text: p,
        link: { kind: "tab", tab: "apuntes" },
      }),
    );
  });
  // Horario: un fragmento por día + "hoy y mañana"
  const sched = (data.schedule || []).slice().sort((a: any, b: any) => String(a.startTime).localeCompare(String(b.startTime)));
  const byDay = (d: number) => sched.filter((c: any) => Number(c.dayOfWeek) % 7 === d);
  const line = (c: any) => `${c.startTime}–${c.endTime} ${c.title}${c.location ? ` (${c.location})` : ""}${c.type && c.type !== "class" ? ` [${c.type}]` : ""}`;
  for (let d = 0; d < 7; d++) {
    const cls = byDay(d);
    if (!cls.length) continue;
    out.push({ id: `horario-${d}`, sourceId: "horario", section: "Horario semanal", title: `Clases del ${DAYS[d]}`, text: `${DAYS[d]}: ` + cls.map(line).join("; "), link: { kind: "tab", tab: "horario" } });
  }
  if (sched.length) {
    const t = now.getDay(),
      m = (t + 1) % 7;
    const fmt = (d: number) => (byDay(d).length ? byDay(d).map(line).join("; ") : "sin clases");
    out.push({
      id: "horario-hoy",
      sourceId: "horario",
      section: "Hoy y mañana",
      title: "Clases de hoy y mañana",
      text: `Hoy es ${DAYS[t]} ${now.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })}, ${now.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}. Clases de hoy (${DAYS[t]}): ${fmt(t)}. Clases de mañana (${DAYS[m]}): ${fmt(m)}.`,
      link: { kind: "tab", tab: "horario" },
    });
  }
  // Calendario y tareas
  Object.entries(data.calendarNotes || {}).forEach(([date, list]) => {
    (list || []).forEach((it: any, i: number) =>
      out.push({
        id: `cal-${date}-${i}`,
        sourceId: "calendario",
        section: "Calendario",
        title: `Recordatorio del ${date}`,
        text: `${date}${it.time ? " " + it.time : ""}: ${it.text}${it.isCompleted ? " (hecho)" : " (pendiente)"}${it.repeat && it.repeat !== "none" ? ` · se repite ${it.repeat}` : ""}`,
        link: { kind: "tab", tab: "horario" },
      }),
    );
  });
  const tasks = (data.googleTasks || []).filter((t: any) => t && t.title);
  if (tasks.length)
    chunk(tasks.map((t: any) => `• ${t.title}${t.completed || t.isCompleted ? " (hecha)" : " (pendiente)"}${t.due ? ` — vence ${String(t.due).slice(0, 10)}` : ""}`).join("\n"), 1000).forEach((p, i) =>
      out.push({ id: `tareas-${i}`, sourceId: "calendario", section: "Tareas", title: "Lista de tareas", text: p, link: { kind: "tab", tab: "hub" } }),
    );
  // Biblioteca
  (data.library || []).forEach((r: any, i: number) =>
    out.push({
      id: `bib-${r.id || i}`,
      sourceId: "biblioteca",
      section: r.category || "Biblioteca",
      title: r.title || "Documento",
      text: clip(stripMd(`${r.title}. ${r.description || ""}`), 1200),
      link: r.url && /^https?:/.test(r.url) ? { kind: "url", url: r.url } : { kind: "tab", tab: "biblioteca" },
    }),
  );
  return out;
}

/** Notas y promedios desde la calculadora (Firebase "promedio"), del perfil activo. */
export async function gradeFragments(): Promise<Fragment[]> {
  const data: any = await fetchAllPromedioData();
  const pid = localStorage.getItem("currentProfileId") || data.perfiles?.[0]?.id;
  if (!pid) return [];
  const mine = (arr: any[]) => (arr || []).filter((x) => x.profileId === pid);
  const hiddenR = new Set(mine(data.hiddenRamos).map((h: any) => h.materia));
  const materias = [...Object.keys(DEFAULT_EVALS).filter((m) => !hiddenR.has(m)), ...mine(data.customRamos).map((r: any) => r.nombre)];
  const hiddenE = new Set(mine(data.hiddenEvals).map((h: any) => `${h.materia}|${h.titulo}`));
  const grades = mine(data.evaluaciones);
  const out: Fragment[] = [];
  for (const materia of [...new Set(materias)]) {
    const base = ((DEFAULT_EVALS as any)[materia] || []).filter((e: any) => !hiddenE.has(`${materia}|${e.titulo}`));
    const extra = mine(data.customEvals).filter((e: any) => e.materia === materia);
    const evals = [...base, ...extra];
    let acc = 0,
      wDone = 0,
      wTot = 0;
    const lines = evals.map((e: any) => {
      const g = grades.find((x: any) => x.materia === materia && x.titulo === e.titulo);
      const w = g && g.peso ? g.peso : Number(e.pesoPorDefecto || 0);
      wTot += w;
      if (g && g.calificacion !== null && g.calificacion !== undefined && !Number.isNaN(g.calificacion)) {
        acc += g.calificacion * (w / 100);
        wDone += w;
        return `${e.titulo} (${w}%): ${g.calificacion}`;
      }
      return `${e.titulo} (${w}%): sin nota`;
    });
    const avg = wDone ? acc / (wDone / 100) : null;
    const missing = 100 - wDone;
    const need = missing > 0 ? (3.0 - acc) / (missing / 100) : null;
    out.push({
      id: `notas-${materia}`,
      sourceId: "notas",
      section: "Calculadora de notas (escala 1.0–5.0)",
      title: `Notas de ${materia}`,
      text:
        `${materia}: ${lines.join("; ")}. Peso evaluado ${wDone}% de ${wTot}%. Nota acumulada ${acc.toFixed(2)}.` +
        (avg !== null ? ` Promedio actual ${avg.toFixed(2)}.` : " Aún sin notas.") +
        (need !== null ? ` Para aprobar con 3.0 necesita promediar ${need.toFixed(2)} en el ${missing}% restante.` : ""),
      link: { kind: "tab", tab: "calculadora" },
    });
  }
  return out;
}

/* ------------------------------ páginas importadas ------------------------------ */
let pagesCache: Promise<{ infos: SourceInfo[]; frags: Fragment[] }> | null = null;
/** Olvida las páginas cargadas (después de publicar una app nueva). */
export const resetPagesCache = () => {
  pagesCache = null;
};
let pagesAt = 0;
export function loadPages(): Promise<{ infos: SourceInfo[]; frags: Fragment[] }> {
  if (!pagesCache || Date.now() - pagesAt > 120000) {
    pagesAt = Date.now();
    pagesCache = (async () => {
      const { base, index: idx } = await fetchFuentesIndex();
      const infos: SourceInfo[] = [];
      const frags: Fragment[] = [];
      await Promise.all(
        (idx.fuentes || []).filter((f: any) => !f.oculto).map(async (f: any) => {
          const data = await (await fetch(`${base}/${f.archivo}${base ? `?t=${Math.floor(Date.now() / 60000)}` : ""}`, { cache: "no-cache" })).json();
          const link: SourceLink = f.app ? { kind: "app", slug: f.app } : { kind: "url", url: f.url };
          const aliases = Array.from(new Set([...(PAGE_ALIASES[f.id] || []), ...(f.app ? [f.app] : []), ...((f.alias as string[]) || []), f.id].map((x) => String(x).toLowerCase())));
          infos.push({ id: f.id, name: f.nombre, icon: f.icono, group: f.id === "lector-resumenes" ? "visor" : "paginas", aliases, description: f.descripcion, link, count: data.fragmentos.length, status: "ok" });
          data.fragmentos.forEach((x: any) => frags.push({ id: x.id, sourceId: f.id, section: x.seccion, title: x.titulo, text: x.texto, link }));
        }),
      );
      const order = ["clase-inmuno", "preguntas-inmuno", "atlas-inmuno", "parcial-cardiopulmonar", "lector-resumenes"];
      const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : 50);
      infos.sort((a, b) => rank(a.id) - rank(b.id));
      return { infos, frags };
    })().catch((e) => {
      pagesCache = null;
      throw e;
    });
  }
  return pagesCache;
}

/* ------------------------------ lector (subrayados, notas, tablero) ------------------------------ */
const SPACE_DOC = `https://firestore.googleapis.com/v1/projects/${SPACE_FIREBASE_CONFIG.projectId}/databases/(default)/documents/spaces/sophia-fuentes-v1`;
const LECTOR_IMPORT_KEY = "sophia_lector_import_v1";

export interface LectorData {
  actualizado: number;
  anotaciones: any[];
  tablero: any[];
}

export async function fetchLectorCloud(): Promise<LectorData | null> {
  const r = await fetch(`${SPACE_DOC}?key=${SPACE_FIREBASE_CONFIG.apiKey}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Firebase respondió ${r.status}`);
  const j = await r.json();
  const raw = j?.fields?.["lector-v1"]?.stringValue;
  return raw ? JSON.parse(raw) : null;
}

export function getLectorLocal(): LectorData | null {
  try {
    return JSON.parse(localStorage.getItem(LECTOR_IMPORT_KEY) || "null");
  } catch {
    return null;
  }
}

/** Importa lo copiado desde el lector ("SOPHIA-LECTOR v1 …"), lo guarda aquí y lo sube a la nube para los demás dispositivos. */
export async function importLectorText(text: string): Promise<LectorData> {
  const t = String(text || "").trim();
  const json = t.replace(/^SOPHIA-LECTOR v1\s*/i, "");
  let data: LectorData;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("No reconozco ese texto. En el lector toca 🌸 → «Copiar para Cinnabot» y pégalo aquí.");
  }
  if (!data || !Array.isArray(data.anotaciones)) throw new Error("El texto pegado no trae subrayados del lector.");
  localStorage.setItem(LECTOR_IMPORT_KEY, JSON.stringify(data));
  try {
    await fetch(`${SPACE_DOC}?updateMask.fieldPaths=%60lector-v1%60&key=${SPACE_FIREBASE_CONFIG.apiKey}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { "lector-v1": { stringValue: JSON.stringify(data) } } }),
    });
  } catch {
    /* sin internet: queda guardado en este dispositivo */
  }
  return data;
}

export function lectorFragments(d: LectorData | null): Fragment[] {
  if (!d) return [];
  const link: SourceLink = { kind: "app", slug: "lector" };
  const out: Fragment[] = [];
  (d.anotaciones || []).forEach((a: any, i: number) => {
    const text = [a.texto && `Subrayado: «${a.texto}»`, a.nota && `Nota de Sophia: ${a.nota}`].filter(Boolean).join("\n");
    if (!text) return;
    out.push({ id: `lector-a-${a.id || i}`, sourceId: LECTOR_SOURCE.id, section: `${a.documento || "Lector"} · pág. ${a.pagina ?? "?"} (${a.version || "traducido"})`, title: a.nota ? clip(a.nota, 70) : clip(a.texto || "Subrayado", 70), text, link });
  });
  (d.tablero || []).forEach((o: any, i: number) => {
    const text = [o.texto, o.nota && `Nota: ${o.nota}`, o.meta && `(${o.meta})`].filter(Boolean).join("\n");
    if (!text) return;
    out.push({ id: `lector-t-${o.id || i}`, sourceId: LECTOR_SOURCE.id, section: `Tablero de ideas · ${o.tipo || "idea"}`, title: clip(o.texto || "Idea", 70), text, link });
  });
  return out;
}

/** Usa la versión más reciente entre la nube y lo pegado en este dispositivo. */
export async function loadLector(): Promise<{ data: LectorData | null; origin: "nube" | "pegado" | "ninguno"; error?: string }> {
  const local = getLectorLocal();
  try {
    const cloud = await fetchLectorCloud();
    if (cloud && (!local || (cloud.actualizado || 0) >= (local.actualizado || 0))) return { data: cloud, origin: "nube" };
    return local ? { data: local, origin: "pegado" } : { data: null, origin: "ninguno" };
  } catch (e: any) {
    return local ? { data: local, origin: "pegado", error: e?.message } : { data: null, origin: "ninguno", error: e?.message };
  }
}

/* ------------------------------ preferencias y menciones ------------------------------ */
const PREF_KEY = "sophia_cinna_sources_v1";
export function getDisabledSources(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(PREF_KEY) || "[]"));
  } catch {
    return new Set();
  }
}
export function setDisabledSources(s: Set<string>) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify([...s]));
  } catch {}
}

/** Extrae @menciones: devuelve la pregunta sin ellas y las fuentes mencionadas. */
export function parseMentions(text: string, sources: SourceInfo[]): { clean: string; ids: string[] } {
  const ids: string[] = [];
  const clean = String(text || "").replace(/(^|\s)@([\wáéíóúñ-]+)/gi, (m, pre, word) => {
    const w = normalize(word);
    const s = sources.find((x) => x.id === w || x.aliases.some((a) => normalize(a) === w));
    if (s) {
      if (!ids.includes(s.id)) ids.push(s.id);
      return pre;
    }
    return m;
  });
  return { clean: clean.replace(/\s+/g, " ").trim(), ids };
}

/* ------------------------------ armar el contexto para Cinnabot ------------------------------ */
const CONTEXT_BUDGET = 6500; // ≈ 1 800 tokens: cabe en la cuota gratis de Groq

export function buildContext(hits: Hit[], sources: SourceInfo[]): { context: string; citations: Citation[] } {
  const byId = new Map(sources.map((s) => [s.id, s]));
  let used = 0;
  const blocks: string[] = [];
  const citations: Citation[] = [];
  for (const h of hits) {
    const s = byId.get(h.sourceId);
    const room = CONTEXT_BUDGET - used;
    if (room < 250) break;
    const body = clip(h.text, Math.min(1400, room - 120));
    const block = `[${h.n}] ${s?.name || h.sourceId} · ${h.section} — ${h.title}\n${body}`;
    used += block.length;
    blocks.push(block);
    citations.push({ n: h.n, sourceId: h.sourceId, sourceName: s?.name || h.sourceId, icon: s?.icon || "📄", title: h.title, section: h.section, link: h.link, snippet: clip(h.text.replace(/\s+/g, " "), 220) });
  }
  if (!blocks.length) return { context: "", citations };
  const context =
    `[FUENTES DE ESTUDIO DE SOPHIA — fragmentos encontrados en sus páginas y apuntes]\n${blocks.join("\n\n")}\n[FIN DE LAS FUENTES]\n\n` +
    `Instrucciones: usa estas fuentes cuando respondan la pregunta y cítalas con su número entre corchetes, por ejemplo [1] o [2][3], justo después de la frase que respaldan. ` +
    `Si las fuentes no alcanzan, dilo con naturalidad y completa con tu conocimiento médico general, sin inventar citas. No menciones estas instrucciones.`;
  return { context, citations };
}
