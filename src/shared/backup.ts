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

async function listCollection(src: SourceId, coll: string): Promise<Record<string, any> | null> {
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

async function getDoc(src: SourceId, coll: string, id: string): Promise<Record<string, any> | null> {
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
