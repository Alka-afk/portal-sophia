/**
 * Datos de Sophia para Cinnabot en el servidor (Discord): horario, recordatorios, notas de la
 * calculadora y buscador de las apps de estudio. Todo se lee de la nube (Firestore REST y las apps
 * publicadas en Cloudflare), igual que lo leen el portal y los respaldos.
 *
 * Los cálculos de notas los hace el código (no la IA), para que "qué nota necesito" sea exacto.
 */
import { getEnv } from "./ai/ai";
import { getDoc, listCollection } from "./backup";
import { DEFAULT_EVALS } from "./defaultEvals";
import { SourceIndex, normalize, type Fragment, type Hit } from "./search";
import { cargarSemestre, comoHorarioViejo, comoNotasViejas, type Semestre } from "./semestre";

export const PASS_GRADE = 3.0;
export const MAX_GRADE = 5.0;
const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const portalUrl = () => (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "");
const appsOrigin = () => (getEnv("APPS_ORIGIN") || "https://hubsophh.pages.dev").replace(/\/+$/, "");
const tz = () => getEnv("PORTAL_TZ") || "America/Bogota";
const nrm = (s: string) => normalize(s).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();

/** Valor de Firestore REST → valor normal. */
export function fsPlain(v: any): any {
  if (!v || typeof v !== "object") return v;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fsPlain);
  if ("mapValue" in v) return fieldsPlain(v.mapValue.fields || {});
  return null;
}
export const fieldsPlain = (f: Record<string, any>) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, fsPlain(v)]));

/* ============================== fecha y hora ============================== */
export interface LocalNow {
  day: number; // 0 = domingo
  minutes: number; // minutos desde medianoche
  date: string; // YYYY-MM-DD
  label: string; // "lunes 9 de noviembre, 12:15"
}
export function localNow(now = new Date(), zone = tz()): LocalNow {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  const hh = Number(p.hour) % 24,
    mm = Number(p.minute);
  const date = `${p.year}-${p.month}-${p.day}`;
  const month = new Intl.DateTimeFormat("es-CL", { timeZone: zone, month: "long" }).format(now);
  return { day, minutes: hh * 60 + mm, date, label: `${DAYS[day]} ${Number(p.day)} de ${month}, ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}` };
}
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const toMin = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
};

/* ============================== horario ============================== */
export interface ClassItem {
  title: string;
  day: number;
  start: string;
  end: string;
  location: string;
}
export interface Reminder {
  date: string;
  time: string;
  text: string;
  done: boolean;
  repeat: string;
}
export interface SpaceData {
  schedule: ClassItem[];
  reminders: Reminder[];
  notes: { title: string; subject: string; content: string }[];
}

export function parseSpace(fields: Record<string, any>): SpaceData {
  const js = (k: string, d: any) => {
    try {
      return JSON.parse(fields?.[k]?.stringValue || "") ?? d;
    } catch {
      return d;
    }
  };
  const schedule: ClassItem[] = (js("schedule-v1", []) as any[])
    .map((b) => ({ title: String(b.subject || b.title || "Clase"), day: Number(b.day ?? 1) % 7, start: String(b.start || b.startTime || ""), end: String(b.end || b.endTime || ""), location: String(b.location || "") }))
    .sort((a, b) => toMin(a.start) - toMin(b.start));
  const reminders: Reminder[] = [];
  Object.entries(js("notes-v1", {}) as Record<string, any[]>).forEach(([date, list]) =>
    (Array.isArray(list) ? list : []).forEach((it) => reminders.push({ date, time: String(it?.time || ""), text: String(it?.text || ""), done: !!it?.isCompleted, repeat: String(it?.repeat || "none") })),
  );
  const notes = (js("medical-notes-v1", []) as any[]).filter((n) => n && (n.title || n.content)).map((n) => ({ title: String(n.title || "Apunte"), subject: String(n.subject || ""), content: String(n.content || "") }));
  return { schedule, reminders, notes };
}

/** «Mi semestre», si Sophia lo marcó como oficial (entonces reemplaza al horario y la calculadora viejos). */
let semCache: { at: number; sem: Semestre | null } | null = null;
export async function semestreOficial(force = false): Promise<Semestre | null> {
  if (/^(off|0|no)$/i.test(getEnv("PORTAL_SEMESTRE") || "")) return null;
  if (!force && semCache && Date.now() - semCache.at < 60_000) return semCache.sem;
  const sem = await cargarSemestre()
    .then((r) => (r.existe && r.sem.oficial ? r.sem : null))
    .catch(() => null);
  semCache = { at: Date.now(), sem };
  return sem;
}

let spaceCache: { at: number; data: SpaceData } | null = null;
export async function loadSpace(force = false): Promise<SpaceData> {
  if (!force && spaceCache && Date.now() - spaceCache.at < 60_000) return spaceCache.data;
  const [f, sem] = await Promise.all([getDoc("horario", "spaces", getEnv("SOPHIA_HORARIO_SPACE") || "soph-horario-2026-02"), semestreOficial(force)]);
  const data = parseSpace(f || {});
  if (sem) Object.assign(data, comoHorarioViejo(sem, localNow().date));
  spaceCache = { at: Date.now(), data };
  return data;
}

const classLine = (c: ClassItem) => `${c.start}–${c.end} ${c.title}${c.location ? ` (${c.location})` : ""}`;

/** Resumen del horario respecto de "ahora": en curso, siguiente, hoy, mañana, semana y recordatorios. */
export function scheduleSummary(d: SpaceData, now = localNow()): { text: string; hoy: string; manana: string; ahora: string; semana: string; recordatorios: string } {
  const byDay = (day: number) => d.schedule.filter((c) => c.day === day);
  const fmt = (day: number) => (byDay(day).length ? byDay(day).map(classLine).join("\n") : "sin clases");
  const today = byDay(now.day);
  const current = today.find((c) => toMin(c.start) <= now.minutes && now.minutes < toMin(c.end));
  const next = today.find((c) => toMin(c.start) > now.minutes);
  let nextDay = "";
  if (!next) {
    for (let i = 1; i <= 7; i++) {
      const dd = (now.day + i) % 7;
      if (byDay(dd).length) {
        nextDay = `${i === 1 ? "mañana" : `el ${DAYS[dd]}`}: ${classLine(byDay(dd)[0])}`;
        break;
      }
    }
  }
  const ahora =
    (current ? `En curso: ${classLine(current)} (termina en ${toMin(current.end) - now.minutes} min).` : "Ahora no hay clase.") +
    (next ? ` Siguiente hoy: ${classLine(next)} (en ${toMin(next.start) - now.minutes} min).` : nextDay ? ` Hoy ya no quedan clases; la próxima es ${nextDay}.` : "");
  const tomorrow = (now.day + 1) % 7;
  const semana = [1, 2, 3, 4, 5, 6, 0]
    .filter((x) => byDay(x).length)
    .map((x) => `${DAYS[x]}: ${byDay(x).map(classLine).join("; ")}`)
    .join("\n");
  const until = addDays(now.date, 14);
  const rec = d.reminders
    .filter((r) => !r.done && ((r.date >= now.date && r.date <= until) || (r.repeat !== "none" && r.date <= until)))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, 15)
    .map((r) => `${r.date}${r.time ? " " + r.time : ""}: ${r.text}${r.repeat !== "none" ? ` (se repite ${r.repeat})` : ""}`)
    .join("\n");
  const text =
    `Fecha y hora actual de Sophia: ${now.label}.\n${ahora}\n` +
    `Hoy (${DAYS[now.day]}):\n${fmt(now.day)}\nMañana (${DAYS[tomorrow]}):\n${fmt(tomorrow)}\n` +
    `Semana completa:\n${semana || "sin clases cargadas"}\n` +
    `Recordatorios pendientes (próximas 2 semanas):\n${rec || "ninguno"}`;
  return { text, hoy: fmt(now.day), manana: fmt(tomorrow), ahora, semana, recordatorios: rec };
}

/* ============================== notas ============================== */
export interface EvalRow {
  titulo: string;
  peso: number;
  nota: number | null;
}
export interface SubjectGrades {
  materia: string;
  evals: EvalRow[];
  acumulado: number; // puntos ya ganados sobre la nota final
  pesoEvaluado: number;
  pesoTotal: number;
  promedio: number | null; // promedio de lo evaluado
  necesita: number | null; // promedio que necesita en lo que falta para llegar a 3.0
  estado: "aprobada" | "posible" | "dificil" | "imposible" | "reprobada" | "sin-notas";
}
export interface GradeData {
  perfiles: any[];
  evaluaciones: any[];
  customEvals: any[];
  hiddenEvals: any[];
  customRamos: any[];
  hiddenRamos: any[];
}

/** Elige el perfil de Sophia: SOPHIA_PERFIL (id o nombre), si no el que se llame "Soph…", si no el primero. */
export function pickProfile(perfiles: any[], wanted = getEnv("SOPHIA_PERFIL")): any | null {
  const list = [...perfiles].sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
  if (wanted) {
    const w = nrm(wanted);
    const hit = list.find((p) => p.id === wanted || nrm(p.nombre || "") === w) || list.find((p) => nrm(p.nombre || "").includes(w));
    if (hit) return hit;
  }
  return list.find((p) => /soph|sofi/.test(nrm(p.nombre || ""))) || list[0] || null;
}

export function computeGrades(data: GradeData, profileId: string): SubjectGrades[] {
  const mine = (arr: any[]) => (arr || []).filter((x) => x.profileId === profileId);
  const hiddenR = new Set(mine(data.hiddenRamos).map((h) => h.materia));
  const materias = [...new Set([...Object.keys(DEFAULT_EVALS).filter((m) => !hiddenR.has(m)), ...mine(data.customRamos).map((r) => r.nombre)])].filter(Boolean);
  const hiddenE = new Set(mine(data.hiddenEvals).map((h) => `${h.materia}|${h.titulo}`));
  const grades = mine(data.evaluaciones);
  return materias.map((materia) => {
    const base = (DEFAULT_EVALS[materia] || []).filter((e) => !hiddenE.has(`${materia}|${e.titulo}`));
    const extra = mine(data.customEvals).filter((e) => e.materia === materia);
    let acc = 0,
      wDone = 0,
      wTot = 0;
    const evals: EvalRow[] = [...base, ...extra].map((e: any) => {
      const g = grades.find((x) => x.materia === materia && x.titulo === e.titulo);
      const peso = g && Number(g.peso) ? Number(g.peso) : Number(e.pesoPorDefecto || 0);
      const raw = g?.calificacion;
      const nota = raw === null || raw === undefined || raw === "" || Number.isNaN(Number(raw)) ? null : Number(raw);
      wTot += peso;
      if (nota !== null) {
        acc += nota * (peso / 100);
        wDone += peso;
      }
      return { titulo: String(e.titulo), peso, nota };
    });
    const missing = 100 - wDone;
    const promedio = wDone ? acc / (wDone / 100) : null;
    const necesita = missing > 0 ? (PASS_GRADE - acc) / (missing / 100) : null;
    let estado: SubjectGrades["estado"];
    if (!wDone) estado = "sin-notas";
    else if (acc >= PASS_GRADE - 1e-9) estado = "aprobada";
    else if (necesita === null) estado = "reprobada";
    else if (necesita > MAX_GRADE + 1e-9) estado = "imposible";
    else if (necesita > 4.0) estado = "dificil";
    else estado = "posible";
    return { materia, evals, acumulado: acc, pesoEvaluado: wDone, pesoTotal: wTot, promedio, necesita, estado };
  });
}

const n2 = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",");
const nota = (x: number) => x.toFixed(2).replace(".", ",");

export function subjectLine(s: SubjectGrades): string {
  const done = s.evals.filter((e) => e.nota !== null);
  const pend = s.evals.filter((e) => e.nota === null);
  const head = `**${s.materia}**`;
  if (s.estado === "sin-notas") return `${head}: aún sin notas (${pend.length} evaluaciones por rendir).`;
  const lines = [
    `${head}: promedio de lo evaluado **${nota(s.promedio!)}** (${n2(s.pesoEvaluado)}% evaluado, lleva ${nota(s.acumulado)} puntos de la nota final).`,
    `Notas: ${done.map((e) => `${e.titulo} ${nota(e.nota!)} (${n2(e.peso)}%)`).join(", ")}.`,
  ];
  const pendTxt = pend.length ? pend.map((e) => `${e.titulo} (${n2(e.peso)}%)`).join(", ") : "";
  if (s.estado === "aprobada") lines.push(`✅ Ya tiene el ${PASS_GRADE.toFixed(1).replace(".", ",")} asegurado aunque saque la mínima en lo que falta${pendTxt ? ` (${pendTxt})` : ""}.`);
  else if (s.estado === "reprobada") lines.push(`❌ Ya no quedan evaluaciones y la nota final es ${nota(s.acumulado)}.`);
  else if (s.estado === "imposible") lines.push(`⚠️ Necesitaría ${nota(s.necesita!)} de promedio en lo que falta (${pendTxt}): más que el ${MAX_GRADE.toFixed(1).replace(".", ",")}, así que con estas evaluaciones no alcanza el ${PASS_GRADE.toFixed(1).replace(".", ",")}.`);
  else lines.push(`${s.estado === "dificil" ? "⚠️" : "🎯"} Para pasar con ${PASS_GRADE.toFixed(1).replace(".", ",")} necesita promediar **${nota(Math.max(0, s.necesita!))}** en lo que falta: ${pendTxt}.`);
  return lines.join("\n");
}

let gradeCache: { at: number; data: GradeData } | null = null;
export async function loadGrades(force = false): Promise<{ perfil: any | null; materias: SubjectGrades[] }> {
  const sem = await semestreOficial(force);
  if (sem) return { perfil: { id: "semestre", nombre: "Sophia" }, materias: comoNotasViejas(sem) };
  if (force || !gradeCache || Date.now() - gradeCache.at > 60_000) {
    const cols = ["perfiles", "evaluaciones", "custom_evals", "hidden_evals", "custom_ramos", "hidden_ramos"] as const;
    const got = await Promise.all(cols.map((c) => listCollection("promedio", c)));
    const arr = (i: number) => Object.entries(got[i] || {}).map(([id, f]) => ({ id, ...fieldsPlain(f as any) }));
    gradeCache = { at: Date.now(), data: { perfiles: arr(0), evaluaciones: arr(1), customEvals: arr(2), hiddenEvals: arr(3), customRamos: arr(4), hiddenRamos: arr(5) } };
  }
  const perfil = pickProfile(gradeCache.data.perfiles);
  return { perfil, materias: perfil ? computeGrades(gradeCache.data, perfil.id) : [] };
}

/** La materia que más se parece a lo pedido ("bioquimica", "anato", "lengua"). */
export function findSubject(text: string, materias: SubjectGrades[]): SubjectGrades | null {
  const q = nrm(text);
  if (!q) return null;
  let best: SubjectGrades | null = null,
    bestScore = 0;
  for (const m of materias) {
    const name = nrm(m.materia);
    let s = 0;
    if (q.includes(name)) s = 100 + name.length;
    else
      for (const w of name.split(" ").filter((w) => w.length > 3)) {
        if (q.split(" ").some((qw) => qw.length > 3 && (w.startsWith(qw) || qw.startsWith(w.slice(0, 5))))) s += 20 + w.length;
      }
    if (s > bestScore) {
      best = m;
      bestScore = s;
    }
  }
  return best;
}

/* ============================== apps de estudio ============================== */
export interface StudyHit extends Hit {
  url: string;
  app: string; // nombre de la app o fuente
}
export interface CatalogApp {
  slug: string;
  nombre: string;
  icono?: string;
  color?: string;
  descripcion?: string;
  materia?: string;
  fuente?: string;
  fuentesExtra?: string[];
}
let studyCache: { at: number; index: SourceIndex; names: Map<string, { nombre: string; slug?: string; url?: string }>; apps: CatalogApp[]; frags: Fragment[] } | null = null;

async function loadStudyIndex(force = false) {
  if (!force && studyCache && Date.now() - studyCache.at < 10 * 60_000) return studyCache;
  const base = appsOrigin();
  const bust = `t=${Math.floor(Date.now() / 600_000)}`;
  const [catalog, idx] = await Promise.all([
    fetch(`${base}/apps.json?${bust}`).then((r) => (r.ok ? r.json() : { apps: [] })).catch(() => ({ apps: [] })),
    fetch(`${base}/fuentes/index.json?${bust}`).then((r) => (r.ok ? r.json() : { fuentes: [] })).catch(() => ({ fuentes: [] })),
  ]);
  const apps: any[] = (catalog.apps || []).filter((a: any) => !a.oculto);
  const names = new Map<string, { nombre: string; slug?: string; url?: string }>();
  const frags: Fragment[] = [];
  await Promise.all(
    (idx.fuentes || [])
      .filter((f: any) => !f.oculto && f.archivo)
      .map(async (f: any) => {
        const app = apps.find((a) => a.slug === f.app) || apps.find((a) => a.fuente === f.id || (a.fuentesExtra || []).includes(f.id));
        names.set(f.id, { nombre: app?.nombre || f.nombre || f.id, slug: app?.slug, url: f.url });
        try {
          const data = await (await fetch(`${base}/${f.archivo}?${bust}`)).json();
          (data.fragmentos || []).forEach((x: any) =>
            frags.push({ id: x.id, sourceId: f.id, section: x.seccion || "", title: x.titulo || "", text: x.texto || "", link: app ? { kind: "app", slug: app.slug } : { kind: "url", url: f.url || base } }),
          );
        } catch {}
      }),
  );
  // apuntes de Sophia (Cuaderno Clínico)
  try {
    const sp = await loadSpace();
    names.set("apuntes", { nombre: "Apuntes Médicos" });
    sp.notes.forEach((n, i) => frags.push({ id: `apunte-${i}`, sourceId: "apuntes", section: n.subject || "Apunte", title: n.title, text: n.content.slice(0, 3000), link: { kind: "tab", tab: "apuntes" } }));
  } catch {}
  studyCache = { at: Date.now(), index: new SourceIndex(frags), names, apps, frags };
  return studyCache;
}

/** Catálogo de apps, fragmentos y buscador (para encontrar una sección exacta). */
export async function studyCatalog() {
  const c = await loadStudyIndex();
  return { apps: c.apps, frags: c.frags, index: c.index };
}
export const appDirectUrl = (slug: string) => `${appsOrigin()}/${encodeURIComponent(slug)}/`;
export const portalAppUrl = (slug: string, partes: string[] = [], resumen = false) =>
  `${portalUrl()}/apps/${encodeURIComponent(slug)}${partes.length ? `?ir=${encodeURIComponent(partes.join("|"))}${resumen ? "&resumen=1" : ""}` : ""}`;

/** Enlace al portal que abre la app justo en esa parte (el portal le pide a la app que vaya ahí). */
export function sectionUrl(slug: string, title: string): string {
  const bits = title
    .split(/\s*[→›]\s*/)
    .map((x) => x.replace(/\(\d+\/\d+\)/g, "").trim())
    .filter(Boolean);
  const partes = [...new Set([bits[bits.length - 1], bits[0]].filter(Boolean))].join("|");
  return `${portalUrl()}/apps/${encodeURIComponent(slug)}${partes ? `?ir=${encodeURIComponent(partes)}` : ""}`;
}

export async function searchStudy(query: string, k = 5): Promise<StudyHit[]> {
  const { index, names } = await loadStudyIndex();
  return index.search(query, { k, perSource: 3 }).map((h) => {
    const info = names.get(h.sourceId);
    const url = h.link.kind === "app" ? sectionUrl(h.link.slug, h.title) : h.link.kind === "url" ? h.link.url : portalUrl();
    return { ...h, url, app: info?.nombre || h.sourceId };
  });
}

/** Busca una app por nombre ("muéstrame el atlas 3d"). */
export async function findAppByName(text: string): Promise<{ nombre: string; url: string } | null> {
  const { names } = await loadStudyIndex();
  const q = nrm(text);
  let best: { nombre: string; url: string } | null = null,
    bestN = 0;
  for (const info of names.values()) {
    if (!info.slug) continue;
    const words = nrm(info.nombre).split(" ").filter((w) => w.length > 2 && !["de", "del", "la", "las", "los", "con"].includes(w));
    const n = words.filter((w) => q.includes(w)).length + (q.includes(info.slug.replace(/-/g, " ")) ? 2 : 0);
    if (n > bestN && n >= Math.min(2, words.length)) {
      bestN = n;
      best = { nombre: info.nombre, url: `${portalUrl()}/apps/${encodeURIComponent(info.slug)}` };
    }
  }
  return best;
}

/** Solo para pruebas. */
export const _resetSophiaCaches = () => {
  spaceCache = null;
  gradeCache = null;
  studyCache = null;
};
