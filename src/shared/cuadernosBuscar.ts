/**
 * Encontrar un apunte de los Cuadernos a partir de una frase («el apunte de fisiología del 12/11»,
 * «mis apuntes de ayer», «el apunte de potencial de acción») y armar su texto para Cinnabot (Discord).
 */
import { getEnv } from "./ai/ai";
import { getDoc } from "./backup";
import { CUADERNOS_INDEX, pageDocId, textoDePagina, type Apunte, type Imagen, type Indice, type Item, type Materia } from "./cuadernos";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ/ ]+/g, " ").replace(/\s+/g, " ").trim();
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const tz = () => getEnv("PORTAL_TZ") || "America/Bogota";

/** Fecha local (YYYY-MM-DD) de un instante. */
export function localDate(d: Date, zone = tz()): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** La fecha que pide la frase. `anyYear` = no dijo el año (se compara solo día y mes). */
export function fechaPedida(q: string, now = new Date()): { date: string; anyYear: boolean } | null {
  const t = norm(q);
  const today = localDate(now);
  if (/\banteayer\b/.test(t)) return { date: addDays(today, -2), anyYear: false };
  if (/\bayer\b/.test(t)) return { date: addDays(today, -1), anyYear: false };
  if (/\bhoy\b/.test(t)) return { date: today, anyYear: false };
  let m = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/.exec(t);
  if (m) {
    const y = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : today.slice(0, 4);
    return { date: `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`, anyYear: !m[3] };
  }
  m = new RegExp(`\\b(\\d{1,2}) de (${MESES.join("|")})(?: (?:de |del )?(\\d{4}))?`).exec(t);
  if (m) return { date: `${m[3] || today.slice(0, 4)}-${String(MESES.indexOf(m[2]) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`, anyYear: !m[3] };
  m = new RegExp(`\\b(${DIAS.join("|")})\\b`).exec(t);
  if (m) {
    // el último de ese día de la semana (hoy incluido)
    const todayDow = new Date(today + "T12:00:00Z").getUTCDay();
    const back = (todayDow - DIAS.indexOf(m[1]) + 7) % 7;
    return { date: addDays(today, -back), anyYear: false };
  }
  return null;
}

/** Fechas que representa un apunte: el día que se creó y la fecha del título (si el título es una fecha). */
function fechasDe(a: Apunte): string[] {
  const out = [localDate(new Date(a.creado))];
  const m = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/.exec(a.titulo);
  if (m) out.push(`${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  return out;
}

const STOP = new Set("apunte apuntes cuaderno cuadernos de del la el los las mi mis sobre que me hablame habla explicame explica resume resumeme dime cuentame muestrame tengo hay en un una por favor con y o a al lo le es tema dia fecha materia".split(" "));

export function materiaPedida(q: string, materias: Materia[]): Materia | null {
  const t = norm(q);
  let best: Materia | null = null,
    score = 0;
  for (const m of materias) {
    const name = norm(m.nombre);
    let s = 0;
    if (t.includes(name)) s = 100 + name.length;
    else
      for (const w of name.split(" ").filter((w) => w.length > 3))
        if (t.split(" ").some((qw) => qw.length > 3 && (w.startsWith(qw) || qw.startsWith(w.slice(0, 5))))) s += 20 + w.length;
    if (s > score) (best = m), (score = s);
  }
  return best;
}

export interface Encontrado {
  apunte: Apunte | null;
  materia: Materia | null;
  fecha: string | null;
  otros: Apunte[]; // otros apuntes que también calzan (o los de esa materia)
  motivo: "exacto" | "reciente" | "sin-fecha" | "nada";
}

export function buscarApunte(q: string, ix: Indice, now = new Date()): Encontrado {
  const materia = materiaPedida(q, ix.materias);
  const f = fechaPedida(q, now);
  const byDate = (a: Apunte) => !f || fechasDe(a).some((d) => (f.anyYear ? d.slice(5) === f.date.slice(5) : d === f.date));
  let pool = ix.apuntes.filter((a) => !materia || a.materiaId === materia.id);
  const recent = (l: Apunte[]) => [...l].sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  // palabras del tema («el apunte de potencial de acción»)
  const words = norm(q)
    .split(" ")
    .filter((w) => w.length > 3 && !STOP.has(w) && !(materia && norm(materia.nombre).includes(w)) && !MESES.includes(w) && !DIAS.includes(w) && !/^\d/.test(w));
  const topicScore = (a: Apunte) => words.filter((w) => norm(`${a.titulo} ${a.vista || ""}`).includes(w)).length;
  if (f) {
    const hit = recent(pool.filter(byDate)).sort((a, b) => topicScore(b) - topicScore(a));
    if (hit.length) return { apunte: hit[0], materia, fecha: f.date, otros: hit.slice(1, 6), motivo: "exacto" };
    return { apunte: null, materia, fecha: f.date, otros: recent(pool).slice(0, 6), motivo: "sin-fecha" };
  }
  if (words.length) {
    const scored = recent(pool).map((a) => [a, topicScore(a)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
    if (scored.length) return { apunte: scored[0][0], materia, fecha: null, otros: scored.slice(1, 6).map(([a]) => a), motivo: "exacto" };
  }
  if (!pool.length) pool = materia ? [] : ix.apuntes;
  const r = recent(pool);
  return { apunte: r[0] || null, materia, fecha: null, otros: r.slice(1, 6), motivo: r.length ? "reciente" : "nada" };
}

/* ---------------- leer de la nube ---------------- */
const fieldData = (f: any) => {
  try {
    return JSON.parse(f?.data?.stringValue || "null");
  } catch {
    return null;
  }
};
export async function leerIndice(): Promise<Indice> {
  const d = fieldData(await getDoc("horario", "spaces", CUADERNOS_INDEX));
  return { materias: Array.isArray(d?.materias) ? d.materias : [], apuntes: Array.isArray(d?.apuntes) ? d.apuntes : [] };
}
async function leerPaginas(a: Apunte): Promise<Item[][]> {
  return Promise.all(a.paginas.slice(0, 30).map(async (id) => (fieldData(await getDoc("horario", "spaces", pageDocId(id)).catch(() => null))?.items as Item[]) || []));
}

const portalUrl = () => (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "");
export const apunteUrl = (a: Apunte) => `${portalUrl()}/?cuaderno=${encodeURIComponent(a.id)}`;
const fechaBonita = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
};

/** Bloque de contexto para Cinnabot + enlaces. */
export async function cuadernoContexto(q: string, now = new Date()): Promise<{ text: string; links: { label: string; url: string }[] }> {
  const ix = await leerIndice();
  if (!ix.apuntes.length) return { text: "[CUADERNOS] Sophia todavía no tiene apuntes en Cuadernos.", links: [] };
  const r = buscarApunte(q, ix, now);
  const matName = (id: string) => ix.materias.find((m) => m.id === id)?.nombre || "sin materia";
  const lista = (l: Apunte[]) => l.map((a) => `- «${a.titulo}» (${matName(a.materiaId)}, ${localDate(new Date(a.creado))})`).join("\n");
  if (!r.apunte) {
    const quePidio = [r.materia ? `de ${r.materia.nombre}` : "", r.fecha ? `del ${fechaBonita(r.fecha)}` : ""].filter(Boolean).join(" ");
    return {
      text: `[CUADERNOS] No hay ningún apunte ${quePidio || "que calce"}.${r.otros.length ? ` Apuntes que sí existen${r.materia ? ` de ${r.materia.nombre}` : ""}:\n${lista(r.otros)}` : ""}\nDíselo con cariño y ofrécele los que sí existen.`,
      links: [],
    };
  }
  const a = r.apunte;
  const pages = await leerPaginas(a);
  let ink = 0;
  const body = pages
    .map((items, n) => {
      ink += items.filter((i) => i.t === "s" && !(i as any).hl).length;
      const pies = items.filter((i): i is Imagen => i.t === "i").map((i) => `[imagen${i.pie ? `: ${i.pie}` : ""}]`);
      const t = [textoDePagina({ items }), ...pies].filter(Boolean).join("\n");
      return t ? `--- Página ${n + 1} ---\n${t}` : "";
    })
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 14000);
  const head = `[APUNTE DE SOPHIA (Cuadernos) — «${a.titulo}», materia ${matName(a.materiaId)}, creado el ${fechaBonita(localDate(new Date(a.creado)))}, ${a.paginas.length} página(s)${a.adjuntos?.length ? `, con PDF adjunto: ${a.adjuntos.map((x) => x.nombre).join(", ")}` : ""}]`;
  const nota =
    (r.motivo === "reciente" ? "\n(No dijo una fecha o tema exacto: es su apunte más reciente" + (r.materia ? ` de ${r.materia.nombre}` : "") + ". Menciónalo.)" : "") +
    (ink ? `\n(Además tiene ${ink} trazo(s) escritos a mano que desde Discord no se pueden leer; si parece que falta contenido, sugiérele usar «Leer letra» en el portal.)` : "") +
    (r.otros.length ? `\nOtros apuntes que también calzan:\n${lista(r.otros)}` : "");
  return {
    text: `${head}\n${body || "(No tiene texto escrito; solo dibujos o escritura a mano.)"}${nota}\nExplícale o respóndele usando este apunte: es lo que ella escribió. Puedes complementar con conocimiento médico, diciendo qué es complemento.`,
    links: [{ label: `📓 ${a.titulo} · ${matName(a.materiaId)}`, url: apunteUrl(a) }],
  };
}
