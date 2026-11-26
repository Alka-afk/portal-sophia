/**
 * Sección Preguntas: bancos de preguntas de alternativas que se arman con IA a partir de PDF, Word o fotos,
 * se revisan y se juegan con la plantilla del banco de Fisiopatología (public/preguntas/jugar.html).
 *
 * Nube (Firestore, colección spaces, igual que los cuadernos; entra en los respaldos):
 *   sophia-preguntas-indice-v1      → lista de bancos (título, materia, cuántas preguntas, dudosas…)
 *   sophia-banco-<id>               → las preguntas de un banco
 *   sophia-preguntas-resultados-v1  → cómo le va a Sophia: por pregunta y un historial reciente (para Cinnabot)
 *
 * Formato de cada pregunta (el mismo de las apps de bancos):
 *   n número · t tema · q enunciado · o alternativas · c índices correctos · p pista · b dato si responde bien
 *   m explicación si responde mal · flag aviso · img imagen (figura) · gen alternativas creadas por la IA
 */
import { readDoc, removeDoc, uid, writeDoc } from "./cuadernos";

export type Flag = "sin" | "revisar" | "anulada" | "clase" | "disc" | "ia" | "gen";
export interface Pregunta {
  n: number;
  t: string;
  q: string;
  o: string[];
  c: number[];
  p: string;
  b: string;
  m: string;
  flag?: Flag;
  img?: string;
  fig?: string;
  table?: { h: string[]; r: string[][] };
  pag?: number; // página del documento de donde salió (para revisar)
  nota?: string; // por qué está marcada (lo que vio la IA)
}
export interface BancoMeta {
  id: string;
  titulo: string;
  materia: string;
  icono: string;
  n: number;
  temas: string[];
  dudosas: number;
  estado: "borrador" | "publicado";
  origen: "ia" | "importado" | "manual";
  archivos?: string[];
  creado: string;
  actualizado: string;
}
export interface Banco extends Omit<BancoMeta, "n" | "temas" | "dudosas"> {
  preguntas: Pregunta[];
  emojis?: Record<string, string>;
  figs?: Record<string, string>;
  /** Solo en el repaso inteligente: número en el repaso → banco y número originales. */
  repaso?: Record<string, { b: string; n: number }>;
}
export interface IndicePreguntas {
  bancos: BancoMeta[];
}
/** Una respuesta de Sophia. */
export interface Respuesta {
  b: string; // banco
  n: number;
  t: string; // tema
  ok: boolean;
  pista?: boolean;
  f?: string; // fecha ISO
}
export interface ResultadoPregunta {
  i: number; // intentos
  a: number; // aciertos
  ok: boolean; // la última fue correcta
  u: string; // última vez
  t: string; // tema
  pi?: number; // veces que pidió pista
}
export interface Resultados {
  porBanco: Record<string, Record<string, ResultadoPregunta>>;
  historial: Respuesta[]; // las últimas, la más nueva al final
}

export const INDICE = "sophia-preguntas-indice-v1";
export const RESULTADOS = "sophia-preguntas-resultados-v1";
export const bancoDoc = (id: string) => `sophia-banco-${id}`;
export const HISTORIAL_MAX = 400;

export const FLAGS: Record<Flag, string> = {
  sin: "⚠️ Sin clave confirmada en el banco",
  revisar: "🔎 El banco la marcó para revisar",
  anulada: "🚫 Anulada en el examen",
  clase: "📒 Caso de clase · confírmala con tus apuntes",
  disc: "🤔 Clave del banco discutible · lee la explicación",
  ia: "🤖 Respuesta deducida por la IA · revísala",
  gen: "🧩 Alternativas creadas por la IA",
};
/** Las marcadas así van primero en la revisión. */
export const esDudosa = (q: Pregunta) => !q.c.length || q.flag === "sin" || q.flag === "ia" || q.flag === "revisar" || q.flag === "gen";

/* ------------------------------ limpiar lo que entrega la IA ------------------------------ */
const L = "ABCDEFGH";
const txt = (v: unknown, max = 4000) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);
/** «B», «b)», 1 (índice), «2» (posición desde 1) → índice. */
export function indiceDe(v: unknown, nOpciones: number): number | null {
  if (typeof v === "number" && Number.isInteger(v)) return v >= 0 && v < nOpciones ? v : null;
  const s = String(v ?? "").trim().toUpperCase().replace(/[).:\s]/g, "");
  if (/^[A-H]$/.test(s)) {
    const i = L.indexOf(s);
    return i < nOpciones ? i : null;
  }
  if (/^\d+$/.test(s)) {
    const i = Number(s);
    return i >= 0 && i < nOpciones ? i : null;
  }
  return null;
}
/** Quita «A) », «a. », «(c)» del comienzo de una alternativa. */
export const sinLetra = (s: string) => s.replace(/^\s*\(?[A-Ha-h]\s*[).:-]\s+/, "").trim();
const FLAGS_OK = new Set(Object.keys(FLAGS));

export function normalizarPregunta(x: any, n: number): Pregunta | null {
  const q = txt(x?.q ?? x?.enunciado ?? x?.pregunta);
  const o: string[] = (Array.isArray(x?.o ?? x?.alternativas ?? x?.opciones) ? x.o ?? x.alternativas ?? x.opciones : []).map((s: any) => sinLetra(txt(s, 800))).filter(Boolean).slice(0, 8);
  if (!q || o.length < 2) return null;
  const rawC = Array.isArray(x?.c) ? x.c : x?.c != null ? [x.c] : x?.correcta != null ? [x.correcta] : [];
  const c: number[] = [...new Set<number>(rawC.map((v: any) => indiceDe(v, o.length)).filter((v: number | null): v is number => v != null))].sort((a, b) => a - b);
  let flag: Flag | undefined = FLAGS_OK.has(x?.flag) ? x.flag : undefined;
  if (!c.length) flag = "sin";
  const out: Pregunta = {
    n,
    t: txt(x?.t ?? x?.tema, 60) || "General",
    q,
    o,
    c,
    p: txt(x?.p ?? x?.pista, 600),
    b: txt(x?.b ?? x?.bien, 1200),
    m: txt(x?.m ?? x?.mal, 1600),
  };
  if (flag) out.flag = flag;
  if (x?.gen === true && !out.flag) out.flag = "gen";
  if (x?.img) out.img = txt(x.img, 300);
  if (x?.fig) out.fig = txt(x.fig, 40);
  if (x?.table?.h && x?.table?.r) out.table = x.table;
  if (Number.isFinite(x?.pag)) out.pag = Number(x.pag);
  if (x?.nota) out.nota = txt(x.nota, 300);
  return out;
}

/** Para no repetir una pregunta que aparece en dos lotes (las páginas se traslapan). */
export const claveTexto = (q: string) =>
  q
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .slice(0, 140);

/**
 * Junta las preguntas de varios lotes: quita repetidas (se queda con la más completa),
 * aplica la clave de respuestas si el documento traía una («1-B, 2-D…») y renumera.
 */
export function juntarLotes(lotes: { preguntas: any[]; clave?: Record<string, unknown> }[]): { preguntas: Pregunta[]; claveAplicada: number } {
  const vistas = new Map<string, { p: Pregunta; num: number | null }>();
  const orden: string[] = [];
  const clave: Record<string, unknown> = {};
  for (const l of lotes) {
    Object.assign(clave, l.clave || {});
    for (const x of l.preguntas || []) {
      const p = normalizarPregunta(x, 0);
      if (!p) continue;
      const k = claveTexto(p.q);
      const num = Number.isFinite(Number(x?.num ?? x?.numero)) ? Number(x.num ?? x.numero) : null;
      const prev = vistas.get(k);
      const peso = (q: Pregunta) => (q.c.length ? 4 : 0) + (q.m ? 1 : 0) + (q.b ? 1 : 0) + (q.p ? 1 : 0) + q.o.length / 10;
      if (!prev) {
        vistas.set(k, { p, num });
        orden.push(k);
      } else if (peso(p) > peso(prev.p)) vistas.set(k, { p: { ...p, img: p.img || prev.p.img }, num: num ?? prev.num });
    }
  }
  let claveAplicada = 0;
  const preguntas = orden.map((k, i) => {
    const { p, num } = vistas.get(k)!;
    const enClave = num != null ? clave[String(num)] : undefined;
    if (enClave != null) {
      const idx = (Array.isArray(enClave) ? enClave : [enClave]).map((v) => indiceDe(v, p.o.length)).filter((v): v is number => v != null);
      if (idx.length) {
        const cambia = p.c.join() !== idx.join();
        p.c = idx;
        if (p.flag === "sin" || p.flag === "ia") delete p.flag;
        if (cambia) claveAplicada++;
      }
    }
    return { ...p, n: i + 1 };
  });
  return { preguntas, claveAplicada };
}

export const EMOJI_TEMAS: [RegExp, string][] = [
  [/endocr|tiroid|diabet|hormon|suprarren/i, "🧪"],
  [/respir|pulm|neum|asma|ventil/i, "🫁"],
  [/cardi|coraz|hemodin|vascular|hiperten|ecg/i, "🫀"],
  [/renal|ri[ñn]on|nefr|glomer|urin|orina/i, "🫘"],
  [/gastr|digest|hep[aá]t|h[ií]gado|intest|p[aá]ncre/i, "🍽️"],
  [/hemat|sangre|anemia|coagul|leuc/i, "🩸"],
  [/crecim|pediatr|desarroll|neonat/i, "📏"],
  [/inmun|linfoc|anticuerp|alerg|infecc/i, "🛡️"],
  [/neuro|cerebr|nervio|sinap/i, "🧠"],
  [/farmac|f[aá]rmaco|dosis|antibi/i, "💊"],
  [/microb|bacter|virus|hongo|parasit/i, "🦠"],
  [/gen[eé]t|molecul|adn|bioqu/i, "🧬"],
  [/hueso|muscul|ortop|articul/i, "🦴"],
  [/piel|dermat/i, "🧴"],
];
export const emojiTema = (t: string) => EMOJI_TEMAS.find(([r]) => r.test(t))?.[1] || "📌";

export function metaDe(b: Banco): BancoMeta {
  const temas = [...new Set(b.preguntas.map((q) => q.t))];
  return { id: b.id, titulo: b.titulo, materia: b.materia, icono: b.icono, n: b.preguntas.length, temas, dudosas: b.preguntas.filter(esDudosa).length, estado: b.estado, origen: b.origen, archivos: b.archivos, creado: b.creado, actualizado: b.actualizado };
}

/* ------------------------------ nube ------------------------------ */
const indiceLimpio = (d: any): IndicePreguntas => ({ bancos: Array.isArray(d?.bancos) ? d.bancos.filter((b: any) => b?.id && b?.titulo) : [] });
export async function cargarIndice(): Promise<IndicePreguntas> {
  return indiceLimpio((await readDoc(INDICE))?.data);
}
export async function cargarBanco(id: string): Promise<Banco | null> {
  const d = (await readDoc(bancoDoc(id)))?.data;
  return d && Array.isArray(d.preguntas) ? (d as Banco) : null;
}
/** Guarda el banco y actualiza su fila en el índice (partiendo de lo último que hay en la nube). */
export async function guardarBanco(b: Banco): Promise<Banco> {
  b.preguntas = b.preguntas.map((q, i) => ({ ...q, n: i + 1 }));
  b.actualizado = new Date().toISOString();
  b.emojis = { ...Object.fromEntries([...new Set(b.preguntas.map((q) => q.t))].map((t) => [t, b.emojis?.[t] || emojiTema(t)])) };
  await writeDoc(bancoDoc(b.id), b);
  const ix = await cargarIndice();
  const m = metaDe(b);
  const i = ix.bancos.findIndex((x) => x.id === b.id);
  if (i >= 0) ix.bancos[i] = m;
  else ix.bancos.unshift(m);
  await writeDoc(INDICE, ix);
  return b;
}
export async function borrarBanco(id: string) {
  const ix = await cargarIndice();
  ix.bancos = ix.bancos.filter((b) => b.id !== id);
  await writeDoc(INDICE, ix);
  await removeDoc(bancoDoc(id));
}
export const nuevoBanco = (titulo: string, materia: string, icono = "❓", origen: Banco["origen"] = "ia"): Banco => {
  const ahora = new Date().toISOString();
  return { id: uid(), titulo: titulo.trim() || "Banco sin nombre", materia: materia.trim(), icono, preguntas: [], estado: "borrador", origen, creado: ahora, actualizado: ahora };
};

/* ------------------------------ resultados ------------------------------ */
const resultadosLimpios = (d: any): Resultados => ({ porBanco: d?.porBanco && typeof d.porBanco === "object" ? d.porBanco : {}, historial: Array.isArray(d?.historial) ? d.historial : [] });
export async function cargarResultados(): Promise<Resultados> {
  return resultadosLimpios((await readDoc(RESULTADOS))?.data);
}
/** Suma respuestas a lo que ya hay en la nube (lo que respondió desde otro dispositivo no se pierde). */
export function sumarRespuestas(r: Resultados, nuevas: Respuesta[]): Resultados {
  for (const x of nuevas) {
    const f = x.f || new Date().toISOString();
    const b = (r.porBanco[x.b] ||= {});
    const k = String(x.n);
    const prev = b[k] || { i: 0, a: 0, ok: false, u: f, t: x.t };
    b[k] = { i: prev.i + 1, a: prev.a + (x.ok ? 1 : 0), ok: x.ok, u: f, t: x.t || prev.t, ...(x.pista || prev.pi ? { pi: (prev.pi || 0) + (x.pista ? 1 : 0) } : {}) };
    r.historial.push({ ...x, f });
  }
  r.historial = r.historial.slice(-HISTORIAL_MAX);
  return r;
}
export async function guardarRespuestas(nuevas: Respuesta[]): Promise<Resultados> {
  const r = sumarRespuestas(await cargarResultados(), nuevas);
  await writeDoc(RESULTADOS, r);
  return r;
}

/** Cómo va Sophia por tema (todos los bancos juntos). Lo usa la pantalla y, más adelante, Cinnabot. */
export interface EstadoTema {
  tema: string;
  respondidas: number; // preguntas distintas
  intentos: number;
  aciertos: number;
  dominio: number; // 0–1: aciertos de la ÚLTIMA vez que respondió cada pregunta
  ultima: string;
}
export function estadoPorTema(r: Resultados, bancos?: string[]): EstadoTema[] {
  const m = new Map<string, EstadoTema & { okUlt: number }>();
  for (const [b, preg] of Object.entries(r.porBanco)) {
    if (bancos && !bancos.includes(b)) continue;
    for (const x of Object.values(preg)) {
      const e = m.get(x.t) || { tema: x.t, respondidas: 0, intentos: 0, aciertos: 0, dominio: 0, ultima: "", okUlt: 0 };
      e.respondidas++;
      e.intentos += x.i;
      e.aciertos += x.a;
      e.okUlt += x.ok ? 1 : 0;
      if (x.u > e.ultima) e.ultima = x.u;
      m.set(x.t, e);
    }
  }
  return [...m.values()].map(({ okUlt, ...e }) => ({ ...e, dominio: e.respondidas ? okUlt / e.respondidas : 0 })).sort((a, b) => a.dominio - b.dominio || b.respondidas - a.respondidas);
}

/* ------------------------------ repaso inteligente ------------------------------ */
export const REPASO_ID = "repaso-inteligente";
/** Preguntas para repasar: las que falló la última vez y las que acierta menos de la mitad (las más recientes primero). */
export function porRepasar(r: Resultados): { b: string; n: number; u: string }[] {
  const out: { b: string; n: number; u: string; peso: number }[] = [];
  for (const [b, preg] of Object.entries(r.porBanco))
    for (const [n, x] of Object.entries(preg)) {
      const flojo = !x.ok || (x.i >= 2 && x.a / x.i < 0.5);
      if (flojo) out.push({ b, n: Number(n), u: x.u, peso: (x.ok ? 0 : 2) + (x.i - x.a) });
    }
  return out.sort((a, b) => b.peso - a.peso || b.u.localeCompare(a.u)).map(({ peso, ...x }) => x);
}
/** Arma un banco con las preguntas por repasar de todos los bancos (máx. `max`). */
export function armarRepaso(r: Resultados, bancos: Banco[], max = 30): Banco | null {
  const porId = new Map(bancos.map((b) => [b.id, b]));
  const preguntas: Pregunta[] = [];
  const repaso: Banco["repaso"] = {};
  const emojis: Record<string, string> = {};
  const figs: Record<string, string> = {};
  for (const x of porRepasar(r)) {
    const b = porId.get(x.b);
    const q = b?.preguntas.find((p) => p.n === x.n);
    if (!b || !q || q.flag === "anulada") continue;
    const n = preguntas.length + 1;
    preguntas.push({ ...q, n });
    repaso[String(n)] = { b: x.b, n: x.n };
    Object.assign(emojis, b.emojis || {});
    if (q.fig && b.figs?.[q.fig]) figs[q.fig] = b.figs[q.fig];
    if (preguntas.length >= max) break;
  }
  if (!preguntas.length) return null;
  const ahora = new Date().toISOString();
  return { id: REPASO_ID, titulo: "Repaso inteligente", materia: "Lo que más te cuesta", icono: "🧠", estado: "publicado", origen: "manual", creado: ahora, actualizado: ahora, preguntas, emojis, figs, repaso };
}
