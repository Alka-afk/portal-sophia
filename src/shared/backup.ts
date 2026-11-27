/**
 * Respaldos de todo lo que el Portal Sophia guarda en la nube (Firestore):
 *  - proyecto "horario": colección spaces (horario, notas del calendario, apuntes, sesiones, cartas, lector…)
 *  - proyecto "promedio": calculadora de notas (perfiles, evaluaciones, ramos…)
 * Funciona igual en el navegador (panel de admin) y en el servidor (respaldo automático cada 3 días).
 *
 * Los respaldos se guardan comprimidos dentro de la misma nube, en documentos spaces/zz-respaldo-<fecha>-p<n>,
 * con un índice en spaces/sophia-respaldos-indice-v1. Se conservan los últimos KEEP.
 */

export const BACKUP_SOURCES = {
  horario: { project: "horario-dc8c8", key: "AIzaSyArspGM7-LaHsXi1QtWDMw2UksANsLm_g4", collections: ["spaces"] },
  promedio: {
    project: "promedio-c6830",
    key: "AIzaSyBPM4LgAAbSrVVBgebGOKyaKxwP40XbYcY",
    collections: ["perfiles", "evaluaciones", "custom_evals", "hidden_evals", "custom_ramos", "hidden_ramos", "orden_evaluaciones"],
  },
} as const;
type SourceId = keyof typeof BACKUP_SOURCES;

/** Documentos de spaces que se conocen aunque la nube no deje listarlos. */
export const KNOWN_SPACES = [
  "soph-horario-2026-02",
  "sophia-cartas-space-2026",
  "sophia-lector-anotaciones-v1",
  "sophia-lector-tablero-v1",
  "sophia-fuentes-v1",
];
const INDEX_DOC = "sophia-respaldos-indice-v1";
const CUADERNOS_DOC = "sophia-cuadernos-indice-v1";
const CUADERNO_PAGE = "sophia-cuaderno-p-";
const PART_PREFIX = "zz-respaldo-";
const PART_SIZE = 700_000; // caracteres por documento (Firestore admite ~1 MB)
export const KEEP = 10;

export interface BackupMeta {
  id: string;
  createdAt: string;
  reason: string; // "automático" | "manual" | "antes de restaurar"
  parts: number;
  bytes: number; // tamaño comprimido
  counts: Record<string, number>;
  docs: number;
}
export interface Snapshot {
  createdAt: string;
  /** "horario/spaces/<id>" o "promedio/<colección>/<id>" → campos de Firestore tal cual */
  docs: Record<string, Record<string, any>>;
  /** colecciones que se pudieron leer completas (para saber qué sobra al restaurar) */
  listed: string[];
}

let BASE = "https://firestore.googleapis.com/v1";
/** Solo para pruebas: apuntar a una nube de mentira. */
export const _setFirestoreBase = (b: string) => (BASE = b);

const docsUrl = (src: SourceId) => `${BASE}/projects/${BACKUP_SOURCES[src].project}/databases/(default)/documents`;
const keyQ = (src: SourceId) => `key=${BACKUP_SOURCES[src].key}`;
const enc = (id: string) => encodeURIComponent(id);

async function fsFetch(url: string, init?: RequestInit) {
  const r = await fetch(url, { cache: "no-store", ...init } as RequestInit);
  if (!r.ok && r.status !== 404) {
    const t = await r.text().catch(() => "");
    throw Object.assign(new Error(`La nube respondió ${r.status}${t ? ": " + t.slice(0, 160) : ""}`), { status: r.status });
  }
  return r;
}

export async function listCollection(src: SourceId, coll: string): Promise<Record<string, any> | null> {
  const out: Record<string, any> = {};
  let token = "";
  for (let page = 0; page < 50; page++) {
    const r = await fetch(`${docsUrl(src)}/${coll}?pageSize=300&${keyQ(src)}${token ? `&pageToken=${enc(token)}` : ""}`, { cache: "no-store" } as RequestInit);
    if (r.status === 403 || r.status === 401) return null; // la nube no deja listar: se usan los conocidos
    if (!r.ok) throw new Error(`No pude leer ${coll} (${r.status})`);
    const d: any = await r.json();
    for (const doc of d.documents || []) out[String(doc.name).split("/").pop()!] = doc.fields || {};
    token = d.nextPageToken || "";
    if (!token) break;
  }
  return out;
}

export async function getDoc(src: SourceId, coll: string, id: string): Promise<Record<string, any> | null> {
  const r = await fsFetch(`${docsUrl(src)}/${coll}/${enc(id)}?${keyQ(src)}`);
  if (r.status === 404) return null;
  return ((await r.json()) as any).fields || {};
}

async function putDoc(src: SourceId, coll: string, id: string, fields: Record<string, any>) {
  // sin updateMask: el documento queda EXACTAMENTE con estos campos
  await fsFetch(`${docsUrl(src)}/${coll}/${enc(id)}?${keyQ(src)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields }) });
}

async function deleteDoc(src: SourceId, coll: string, id: string) {
  const r = await fetch(`${docsUrl(src)}/${coll}/${enc(id)}?${keyQ(src)}`, { method: "DELETE" });
  if (!r.ok && r.status !== 404) {
    // si la nube no deja borrar, al menos se vacía
    await putDoc(src, coll, id, {});
  }
}

const isBackupDoc = (id: string) => id.startsWith(PART_PREFIX) || id === INDEX_DOC;

/* ------------------------------ índice ------------------------------ */
interface IndexData {
  items: BackupMeta[];
  knownSpaces: string[];
}
export async function readIndex(): Promise<IndexData> {
  const f = await getDoc("horario", "spaces", INDEX_DOC);
  const parse = (k: string, d: any) => {
    try {
      return JSON.parse(f?.[k]?.stringValue || "") ?? d;
    } catch {
      return d;
    }
  };
  return { items: parse("items", []), knownSpaces: parse("knownSpaces", []) };
}
async function writeIndex(ix: IndexData) {
  await putDoc("horario", "spaces", INDEX_DOC, {
    items: { stringValue: JSON.stringify(ix.items) },
    knownSpaces: { stringValue: JSON.stringify(ix.knownSpaces) },
    updatedAt: { stringValue: new Date().toISOString() },
  });
}

/* ------------------------------ foto de la nube ------------------------------ */
export async function takeSnapshot(extraSpaces: string[] = []): Promise<Snapshot> {
  const docs: Snapshot["docs"] = {};
  const listed: string[] = [];
  const ix = await readIndex().catch(() => ({ items: [], knownSpaces: [] as string[] }));
  // spaces
  const all = await listCollection("horario", "spaces");
  if (all) {
    listed.push("horario/spaces");
    for (const [id, f] of Object.entries(all)) if (!isBackupDoc(id)) docs[`horario/spaces/${id}`] = f;
  }
  const ids = new Set([...KNOWN_SPACES, ...ix.knownSpaces, ...extraSpaces].filter(Boolean));
  await Promise.all(
    [...ids]
      .filter((id) => !docs[`horario/spaces/${id}`] && !isBackupDoc(id))
      .map(async (id) => {
        const f = await getDoc("horario", "spaces", id);
        if (f) docs[`horario/spaces/${id}`] = f;
      }),
  );
  // cuadernos: el índice dice qué páginas existen (cada página es un documento aparte)
  const cix = docs[`horario/spaces/${CUADERNOS_DOC}`] || (await getDoc("horario", "spaces", CUADERNOS_DOC).catch(() => null));
  if (cix && Object.keys(cix).length) {
    docs[`horario/spaces/${CUADERNOS_DOC}`] = cix;
    const pages: string[] = (parseArr(cix, "data")?.apuntes || []).flatMap((a: any) => a?.paginas || []);
    for (let i = 0; i < pages.length; i += 8)
      await Promise.all(
        pages.slice(i, i + 8).map(async (pid) => {
          const id = CUADERNO_PAGE + pid;
          if (docs[`horario/spaces/${id}`]) return;
          const f = await getDoc("horario", "spaces", id).catch(() => null);
          if (f && Object.keys(f).length) docs[`horario/spaces/${id}`] = f;
        }),
      );
  }
  // preguntas (el índice dice qué bancos existen, si la nube no deja listar) y lo que Cinnabot aprendió de Sophia
  for (const id of ["sophia-preguntas-indice-v1", "sophia-preguntas-resultados-v1", "sophia-cinnabot-memoria-v1", "sophia-cinnabot-conversaciones-v1", "sophia-semestre-v1", "sophia-semestre-estudio-v1", "sophia-semestre-archivo-v1", "sophia-malla-v1", "sophia-portal-ajustes-v1"])
    if (!docs[`horario/spaces/${id}`]) {
      const f = await getDoc("horario", "spaces", id).catch(() => null);
      if (f && Object.keys(f).length) docs[`horario/spaces/${id}`] = f;
    }
  const bancos: string[] = (parseArr(docs["horario/spaces/sophia-preguntas-indice-v1"], "data")?.bancos || []).map((b: any) => b?.id).filter(Boolean);
  await Promise.all(
    bancos.map(async (bid) => {
      const id = `sophia-banco-${bid}`;
      if (docs[`horario/spaces/${id}`]) return;
      const f = await getDoc("horario", "spaces", id).catch(() => null);
      if (f && Object.keys(f).length) docs[`horario/spaces/${id}`] = f;
    }),
  );
  // calculadora de notas
  await Promise.all(
    BACKUP_SOURCES.promedio.collections.map(async (c) => {
      const all = await listCollection("promedio", c);
      if (!all) return;
      listed.push(`promedio/${c}`);
      for (const [id, f] of Object.entries(all)) docs[`promedio/${c}/${id}`] = f;
    }),
  );
  return { createdAt: new Date().toISOString(), docs, listed };
}

/* ------------------------------ qué contiene (para mostrarlo) ------------------------------ */
const parseArr = (f: any, k: string) => {
  try {
    const v = JSON.parse(f?.[k]?.stringValue || "null");
    return v;
  } catch {
    return null;
  }
};
/** Grupos que se pueden restaurar por separado, con un conteo legible. */
export function describe(s: Snapshot) {
  const groups: Record<string, { label: string; icon: string; keys: string[]; counts: Record<string, number> }> = {};
  const add = (gid: string, label: string, icon: string, key: string, counts: Record<string, number> = {}) => {
    const g = (groups[gid] ||= { label, icon, keys: [], counts: {} });
    g.keys.push(key);
    for (const [k, v] of Object.entries(counts)) g.counts[k] = (g.counts[k] || 0) + v;
  };
  for (const [key, f] of Object.entries(s.docs)) {
    const [src, coll, id] = key.split("/");
    if (src === "promedio") {
      add("notas", "Calculadora de notas", "🧮", key, { [coll === "evaluaciones" || coll === "custom_evals" ? "evaluaciones" : coll === "perfiles" ? "perfiles" : "ajustes"]: 1 });
      continue;
    }
    if (id === "sophia-cartas-space-2026") {
      const letters = parseArr(f, "cartas-sorpresa-v1");
      const gone = parseArr(f, "cartas-borradas-v1");
      const goneIds = new Set(Array.isArray(gone) ? gone.map((x: any) => (typeof x === "string" ? x : x?.id)) : Object.keys(gone || {}));
      const n = Array.isArray(letters) ? letters.filter((x: any) => x && !goneIds.has(x.id)).length : 0;
      add("cartas", "Cartas", "💌", key, { cartas: n });
    } else if (id === CUADERNOS_DOC) {
      const d = parseArr(f, "data") || {};
      add("cuadernos", "Cuadernos: materias, apuntes y dibujos", "📓", key, { materias: (d.materias || []).length, apuntes: (d.apuntes || []).length });
    } else if (id.startsWith(CUADERNO_PAGE)) {
      add("cuadernos", "Cuadernos: materias, apuntes y dibujos", "📓", key, { páginas: 1 });
    } else if (id === "sophia-preguntas-indice-v1") {
      add("preguntas", "Preguntas: bancos y resultados", "❓", key, { bancos: (parseArr(f, "data")?.bancos || []).length });
    } else if (id.startsWith("sophia-banco-")) {
      add("preguntas", "Preguntas: bancos y resultados", "❓", key, { preguntas: (parseArr(f, "data")?.preguntas || []).length });
    } else if (id === "sophia-preguntas-resultados-v1") {
      add("preguntas", "Preguntas: bancos y resultados", "❓", key, { respuestas: (parseArr(f, "data")?.historial || []).length });
    } else if (id === "sophia-semestre-v1") {
      const d = parseArr(f, "data") || {};
      add("semestre", "Mi semestre: horario, notas y calendario", "🗓️", key, { materias: (d.materias || []).length, clases: (d.clases || []).length, evaluaciones: (d.evaluaciones || []).length });
    } else if (id === "sophia-malla-v1") {
      const d = parseArr(f, "data") || {};
      add("semestre", "Mi semestre: horario, notas y calendario", "🗓️", key, { "malla: asignaturas marcadas": Object.keys(d.estados || {}).length });
    } else if (id === "sophia-semestre-archivo-v1") {
      add("semestre", "Mi semestre: horario, notas y calendario", "🗓️", key, { "semestres archivados": (parseArr(f, "data")?.semestres || []).length });
    } else if (id === "sophia-semestre-estudio-v1") {
      add("semestre", "Mi semestre: horario, notas y calendario", "🗓️", key, { "exámenes preparados": Object.keys(parseArr(f, "data") || {}).length });
    } else if (id === "sophia-cinnabot-memoria-v1") {
      const d = parseArr(f, "data") || {};
      add("memoria", "Lo que Cinnabot aprendió de Sophia", "🧠", key, { recuerdos: (d.hechos || []).length + (d.preferencias || []).length + (d.observaciones || []).length });
    } else if (id === "sophia-cinnabot-conversaciones-v1") {
      add("memoria", "Lo que Cinnabot aprendió de Sophia", "🧠", key, { preguntas: (parseArr(f, "data")?.lista || []).length });
    } else if (id.startsWith("sophia-lector-")) {
      add("lector", "Lector: subrayados, notas y tablero", "📖", key, { elementos: Object.keys(f).filter((k) => k.startsWith("i_")).length });
    } else if (f["schedule-v1"] || f["notes-v1"] || f["medical-notes-v1"] || f["sessions-v1"]) {
      const notesMap = parseArr(f, "notes-v1") || {};
      add(`space:${id}`, `Espacio «${id}»: horario, calendario, apuntes y sesiones`, "🗓️", key, {
        clases: (parseArr(f, "schedule-v1") || []).length,
        "notas del calendario": Object.values(notesMap).reduce((a: number, v: any) => a + (Array.isArray(v) ? v.length : 0), 0) as number,
        apuntes: (parseArr(f, "medical-notes-v1") || []).length,
        "sesiones de Cinnabot": (parseArr(f, "sessions-v1") || []).length,
      });
    } else add("otros", "Otros datos de la nube", "🗂️", key, { documentos: 1 });
  }
  return groups;
}

/* ------------------------------ comprimir ------------------------------ */
async function gzipB64(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function gunzipB64(b64: string): Promise<string> {
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
  return await new Response(stream).text();
}

/* ------------------------------ guardar / leer ------------------------------ */
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");

export async function createBackup(reason: string, extraSpaces: string[] = []): Promise<BackupMeta> {
  const snap = await takeSnapshot(extraSpaces);
  const data = await gzipB64(JSON.stringify(snap));
  const id = `${PART_PREFIX}${stamp(new Date())}-${Math.random().toString(36).slice(2, 6)}`;
  const parts = Math.max(1, Math.ceil(data.length / PART_SIZE));
  for (let i = 0; i < parts; i++)
    await putDoc("horario", "spaces", `${id}-p${i}`, { data: { stringValue: data.slice(i * PART_SIZE, (i + 1) * PART_SIZE) }, createdAt: { stringValue: snap.createdAt } });
  const groups = describe(snap);
  const counts: Record<string, number> = {};
  for (const g of Object.values(groups)) for (const [k, v] of Object.entries(g.counts)) counts[k] = (counts[k] || 0) + v;
  const meta: BackupMeta = { id, createdAt: snap.createdAt, reason, parts, bytes: data.length, counts, docs: Object.keys(snap.docs).length };
  // índice: se suma este y se borran los más viejos
  const ix = await readIndex().catch(() => ({ items: [] as BackupMeta[], knownSpaces: [] as string[] }));
  const known = new Set([...ix.knownSpaces, ...extraSpaces]);
  for (const k of Object.keys(snap.docs)) if (k.startsWith("horario/spaces/")) known.add(k.split("/")[2]);
  const items = [meta, ...ix.items.filter((m) => m.id !== id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const keep = items.slice(0, KEEP);
  await writeIndex({ items: keep, knownSpaces: [...known].slice(0, 50) });
  for (const old of items.slice(KEEP)) for (let i = 0; i < old.parts; i++) await deleteDoc("horario", "spaces", `${old.id}-p${i}`).catch(() => {});
  return meta;
}

export async function listBackups(): Promise<BackupMeta[]> {
  return (await readIndex()).items;
}

export async function loadBackup(meta: BackupMeta): Promise<Snapshot> {
  let data = "";
  for (let i = 0; i < meta.parts; i++) {
    const f = await getDoc("horario", "spaces", `${meta.id}-p${i}`);
    if (!f?.data?.stringValue) throw new Error("A este respaldo le falta una parte; no se puede abrir.");
    data += f.data.stringValue;
  }
  return JSON.parse(await gunzipB64(data));
}

/**
 * Restaura los grupos elegidos (ids de describe()). Antes hace un respaldo "antes de restaurar".
 * Los documentos se dejan exactamente como estaban en el respaldo; en la calculadora de notas,
 * además se borra lo que se agregó después (para que quede igual que ese día).
 */
export async function restoreBackup(snap: Snapshot, groupIds: string[], extraSpaces: string[] = [], onStep?: (msg: string) => void) {
  onStep?.("Guardando un respaldo de cómo está todo ahora (por si quieres deshacer)…");
  const safety = await createBackup("antes de restaurar", extraSpaces);
  const groups = describe(snap);
  const keys = groupIds.flatMap((g) => groups[g]?.keys || []);
  let n = 0;
  const at = new Date().toISOString();
  for (const key of keys) {
    const [src, coll, id] = key.split("/") as [SourceId, string, string];
    onStep?.(`Restaurando ${++n} de ${keys.length}…`);
    // la marca "restauradoEn" hace que cada dispositivo reemplace su copia local por la restaurada
    const fields = src === "horario" ? { ...snap.docs[key], restauradoEn: { stringValue: at } } : snap.docs[key];
    await putDoc(src, coll, id, fields);
  }
  let removed = 0;
  if (groupIds.includes("notas")) {
    const current = await takeSnapshot(extraSpaces);
    for (const key of Object.keys(current.docs)) {
      if (!key.startsWith("promedio/") || snap.docs[key]) continue;
      const [, coll, id] = key.split("/");
      if (!snap.listed.includes(`promedio/${coll}`)) continue;
      await deleteDoc("promedio", coll, id);
      removed++;
    }
  }
  return { restored: keys.length, removed, safety };
}

/** Para el reloj automático: respalda si el último tiene más de `minHours` horas. */
export async function autoBackup(minHours = 60) {
  const items = await listBackups().catch(() => [] as BackupMeta[]);
  const last = items.find((m) => m.reason !== "antes de restaurar");
  if (last && Date.now() - Date.parse(last.createdAt) < minHours * 3600_000) return { skipped: true, last: last.createdAt };
  return { skipped: false, meta: await createBackup("automático") };
}

/* ------------------------------ detalle (qué hay dentro, elemento por elemento) ------------------------------ */
export interface DetailRow {
  key: string;
  main: string;
  sub?: string;
  tag?: string;
  /** comparado con cómo está hoy */
  status?: "igual" | "falta" | "cambio" | "nuevo";
  now?: string; // valor de hoy cuando cambió
}
export interface DetailSection {
  title: string;
  icon: string;
  rows: DetailRow[];
}

/** Valor de Firestore → JS */
function fv(v: any): any {
  if (!v || typeof v !== "object") return v;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fv);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fv(x)]));
  return null;
}
const plain = (f: Record<string, any>) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, fv(v)]));
const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const cut = (t: any, n = 90) => {
  const s = String(t ?? "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};
const firstText = (o: any, keys: string[]) => {
  for (const k of keys) if (o && typeof o[k] === "string" && o[k].trim()) return o[k];
  return "";
};
const fmtNota = (x: any) => (x === null || x === undefined || x === "" ? "sin nota" : Number(x).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 2 }));

function sectionsFor(s: Snapshot, groupId: string): DetailSection[] {
  const g = describe(s)[groupId];
  if (!g) return [];
  const out: DetailSection[] = [];
  if (groupId === "cuadernos") {
    const d = parseArr(s.docs[`horario/spaces/${CUADERNOS_DOC}`], "data") || {};
    const mat = new Map<string, string>((d.materias || []).map((m: any) => [m.id, `${m.icono || "📓"} ${m.nombre}`]));
    out.push({ title: "Materias", icon: "📚", rows: (d.materias || []).map((m: any) => ({ key: m.id, main: `${m.icono || "📓"} ${m.nombre}` })) });
    out.push({
      title: "Apuntes",
      icon: "📓",
      rows: (d.apuntes || []).map((a: any) => ({
        key: a.id,
        main: a.titulo || "Apunte",
        sub: [mat.get(a.materiaId) || "", String(a.actualizado || "").slice(0, 10)].filter(Boolean).join(" · "),
        tag: `${(a.paginas || []).filter((pid: string) => s.docs[`horario/spaces/${CUADERNO_PAGE}${pid}`]).length} de ${(a.paginas || []).length} pág.`,
      })),
    });
    return out;
  }
  if (groupId.startsWith("space:")) {
    const f = s.docs[g.keys[0]];
    const sched = parseArr(f, "schedule-v1") || [];
    out.push({
      title: "Clases del horario",
      icon: "🗓️",
      rows: [...sched]
        .sort((a: any, b: any) => (Number(a.day) || 0) - (Number(b.day) || 0) || String(a.start).localeCompare(String(b.start)))
        .map((c: any) => ({ key: c.id || `${c.subject}-${c.day}-${c.start}`, main: c.subject || c.title || "Clase", sub: `${DAYS[Number(c.day) % 7] || "Día " + c.day} · ${c.start || "?"}–${c.end || "?"}` })),
    });
    const nm = parseArr(f, "notes-v1") || {};
    const cal: DetailRow[] = [];
    for (const [date, arr] of Object.entries(nm).sort(([a], [b]) => a.localeCompare(b)))
      for (const n of Array.isArray(arr) ? arr : []) cal.push({ key: n.id || `${date}-${n.text}`, main: cut(n.text || n.title || "Nota", 110), sub: `${date}${n.time ? ` · ${n.time}` : ""}`, tag: n.isCompleted ? "✓ hecha" : undefined });
    out.push({ title: "Notas del calendario", icon: "📅", rows: cal });
    const ap = parseArr(f, "medical-notes-v1") || [];
    out.push({
      title: "Apuntes",
      icon: "📝",
      rows: ap.map((n: any) => ({
        key: n.id || n.title,
        main: cut(firstText(n, ["title", "titulo", "name", "topic"]) || cut(firstText(n, ["content", "contenido", "text"]), 60) || "Apunte sin título"),
        sub: [firstText(n, ["subject", "materia", "category", "categoria"]), n.updatedAtISO ? String(n.updatedAtISO).slice(0, 10) : ""].filter(Boolean).join(" · "),
      })),
    });
    const ses = parseArr(f, "sessions-v1") || [];
    out.push({
      title: "Sesiones de Cinnabot",
      icon: "💬",
      rows: ses.map((x: any) => ({ key: x.id || x.topic, main: cut(firstText(x, ["title", "topic", "name"]) || "Sesión"), sub: `${(x.messages || []).length} mensajes` })),
    });
  } else if (groupId === "cartas") {
    const f = s.docs[g.keys[0]];
    const gone = new Set<string>((parseArr(f, "cartas-borradas-v1") || []).map((x: any) => (typeof x === "string" ? x : x?.id)));
    const letters = (parseArr(f, "cartas-sorpresa-v1") || []).filter((l: any) => l && !gone.has(l.id));
    out.push({
      title: "Cartas",
      icon: "💌",
      rows: letters
        .sort((a: any, b: any) => String(a.startDate || "").localeCompare(String(b.startDate || "")))
        .map((l: any) => ({
          key: l.id,
          main: `${l.emoji || "💌"} ${cut(l.title || l.message || "Carta", 80)}`,
          sub: `${l.startDate || "?"}${l.endDate && l.endDate !== l.startDate ? ` → ${l.endDate}` : ""}${l.author ? ` · de ${l.author}` : ""}`,
          tag: l.read ? "leída" : "sin leer",
        })),
    });
  } else if (groupId === "lector") {
    for (const key of g.keys) {
      const f = s.docs[key];
      const name = key.includes("tablero") ? "Tablero" : "Subrayados y notas";
      const rows: DetailRow[] = [];
      for (const [k, v] of Object.entries(f)) {
        if (!k.startsWith("i_")) continue;
        let o: any = {};
        try {
          o = JSON.parse((v as any).stringValue || "{}");
        } catch {}
        const txt = firstText(o, ["text", "texto", "note", "nota", "quote", "cita", "content", "label", "titulo", "title"]);
        const kind = { stroke: "trazo", rect: "rectángulo", ellipse: "círculo", arrow: "flecha", line: "línea", text: "texto", note: "nota", highlight: "subrayado" }[String(o.type)] || o.type || "";
        rows.push({ key: k, main: cut(txt || (kind ? `(${kind})` : "elemento"), 100), sub: [o.doc ? cut(o.doc, 40) : "", o.page ? `pág. ${o.page}` : "", txt && kind ? kind : ""].filter(Boolean).join(" · ") });
      }
      out.push({ title: name, icon: key.includes("tablero") ? "🧩" : "🖍️", rows });
    }
  } else if (groupId === "notas") {
    const by = (c: string) =>
      Object.entries(s.docs)
        .filter(([k]) => k.startsWith(`promedio/${c}/`))
        .map(([k, f]) => ({ id: k.split("/")[2], ...plain(f) }) as any);
    const perfiles = by("perfiles");
    const who = new Map(perfiles.map((p: any) => [p.id, `${p.emoji || ""} ${p.nombre || "?"}`.trim()]));
    out.push({ title: "Perfiles", icon: "👤", rows: perfiles.map((p: any) => ({ key: p.id, main: `${p.emoji || "🌸"} ${p.nombre || "Sin nombre"}` })) });
    out.push({
      title: "Notas",
      icon: "🧮",
      rows: by("evaluaciones")
        .sort((a: any, b: any) => String(a.materia).localeCompare(String(b.materia)) || String(a.titulo).localeCompare(String(b.titulo)))
        .map((e: any) => ({
          key: e.id,
          main: e.titulo || "Evaluación",
          sub: [e.materia, who.get(e.profileId)].filter(Boolean).join(" · "),
          tag: `${fmtNota(e.calificacion)}${e.peso ? ` · ${e.peso}%` : ""}`,
        })),
    });
    out.push({
      title: "Evaluaciones agregadas",
      icon: "➕",
      rows: by("custom_evals").map((e: any) => ({ key: e.id, main: e.titulo || "Evaluación", sub: [e.materia, who.get(e.profileId)].filter(Boolean).join(" · "), tag: e.pesoPorDefecto ? `${e.pesoPorDefecto}%` : undefined })),
    });
    out.push({ title: "Ramos agregados", icon: "📚", rows: by("custom_ramos").map((r: any) => ({ key: r.id, main: r.nombre || "Ramo", sub: who.get(r.profileId) })) });
    const hidden = [
      ...by("hidden_evals").map((h: any) => ({ key: h.id, main: `${h.titulo} (oculta)`, sub: [h.materia, who.get(h.profileId)].filter(Boolean).join(" · ") })),
      ...by("hidden_ramos").map((h: any) => ({ key: h.id, main: `${h.materia} (ramo oculto)`, sub: who.get(h.profileId) })),
    ];
    if (hidden.length) out.push({ title: "Ocultos", icon: "🙈", rows: hidden });
  } else {
    out.push({ title: "Documentos", icon: "🗂️", rows: g.keys.map((k) => ({ key: k, main: k.split("/").pop()!, sub: `${Object.keys(s.docs[k]).length} campos` })) });
  }
  return out.filter((x) => x.rows.length);
}

/**
 * Detalle de una parte del respaldo, elemento por elemento.
 * Si se da `now` (cómo está hoy), marca lo que ya no está («falta»), lo que cambió y lo agregado después («nuevo»).
 */
export function backupDetails(s: Snapshot, groupId: string, now?: Snapshot | null): DetailSection[] {
  const mine = sectionsFor(s, groupId);
  if (!now) return mine;
  const theirs = new Map(sectionsFor(now, groupId).map((x) => [x.title, x]));
  for (const sec of mine) {
    const cur = new Map((theirs.get(sec.title)?.rows || []).map((r) => [r.key, r]));
    for (const r of sec.rows) {
      const c = cur.get(r.key);
      if (!c) r.status = "falta";
      else if (c.main !== r.main || c.sub !== r.sub || c.tag !== r.tag) {
        r.status = "cambio";
        r.now = [c.main !== r.main ? c.main : "", c.tag !== r.tag ? c.tag : "", c.sub !== r.sub ? c.sub : ""].filter(Boolean).join(" · ");
      } else r.status = "igual";
      cur.delete(r.key);
    }
    for (const c of cur.values()) sec.rows.push({ ...c, status: "nuevo" });
  }
  for (const [title, sec] of theirs) if (!mine.some((m) => m.title === title)) mine.push({ ...sec, rows: sec.rows.map((r) => ({ ...r, status: "nuevo" as const })) });
  return mine;
}
