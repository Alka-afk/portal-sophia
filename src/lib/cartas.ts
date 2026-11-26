// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { collection } from "firebase/firestore";
import { deleteDoc } from "firebase/firestore";
import { doc } from "firebase/firestore";
import { onSnapshot } from "firebase/firestore";
import { setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { SPACE_FIREBASE_CONFIG } from "./firebaseSpaceSync";

export const LETTERS_SPACE_CODE = "sophia-cartas-space-2026";

export async function fetchSpaceField(t14) {
  var e;
  try {
    const n = `https://firestore.googleapis.com/v1/projects/${SPACE_FIREBASE_CONFIG.projectId}/databases/(default)/documents/spaces/${LETTERS_SPACE_CODE}?key=${SPACE_FIREBASE_CONFIG.apiKey}`,
      r = await fetch(n, { method: "GET", headers: { "Content-Type": "application/json" } });
    if (r.status === 404) return null; // el documento aún no existe
    if (!r.ok) return undefined; // error: no se sabe qué hay en la nube
    const a = (e = (await r.json()).fields) == null ? void 0 : e[t14];
    return a != null && a.stringValue ? JSON.parse(a.stringValue) : null;
  } catch (n) {
    return (console.warn(`Error fetching ${t14} from Cloud Space:`, n), undefined);
  }
}

export async function saveSpaceField(t14, e) {
  try {
    const n = JSON.stringify(e),
      r = `updateMask.fieldPaths=%60${encodeURIComponent(t14)}%60`,
      i = `https://firestore.googleapis.com/v1/projects/${SPACE_FIREBASE_CONFIG.projectId}/databases/(default)/documents/spaces/${LETTERS_SPACE_CODE}?key=${SPACE_FIREBASE_CONFIG.apiKey}&${r}`,
      a = { fields: { [t14]: { stringValue: n } } };
    return (await fetch(i, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(a) })).ok;
  } catch (n) {
    return (console.warn(`Error saving ${t14} to Cloud Space:`, n), false);
  }
}

export const LETTERS_COLLECTION = "mensajes_sorpresa";

export const LETTERS_STORAGE_KEY = "sophia_cartas_guardadas_v2";

export function todayKey() {
  const t14 = /* @__PURE__ */ new Date(),
    e = t14.getFullYear(),
    n = String(t14.getMonth() + 1).padStart(2, "0"),
    r = String(t14.getDate()).padStart(2, "0");
  return `${e}-${n}-${r}`;
}

export function isLetterActive(t14, e) {
  const n = t14.startDate || t14.targetDate || "";
  if (!n) return false;
  const r = t14.endDate && t14.endDate.trim() ? t14.endDate.trim() : n;
  return e >= n && e <= r;
}

export const DELETED_STORAGE_KEY = "sophia_cartas_borradas_v1";
const CLOUD_LETTERS = "cartas-sorpresa-v1";
const CLOUD_DELETED = "cartas-borradas-v1";
const RESTORE_SEEN = "sophia_cartas_restore_seen";
/** Fecha de la última restauración desde un respaldo ("" si nunca). */
async function fetchRestoredAt() {
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${SPACE_FIREBASE_CONFIG.projectId}/databases/(default)/documents/spaces/${LETTERS_SPACE_CODE}?key=${SPACE_FIREBASE_CONFIG.apiKey}&mask.fieldPaths=restauradoEn`);
    if (!r.ok) return "";
    return ((await r.json()).fields?.restauradoEn?.stringValue as string) || "";
  } catch {
    return "";
  }
}

/* ------------------------------------------------------------------
 * Las cartas viven en 3 lugares (este navegador, la nube "space" y Firestore).
 * Antes se juntaban sumando todo, así que una carta borrada volvía desde otro lugar.
 * Ahora se guarda también la lista de cartas BORRADAS (en el navegador y en la nube),
 * y al juntar siempre se quitan. Cada cambio lleva "updatedAt" y gana el más reciente
 * (así también se puede volver a marcar una carta como no leída).
 * ------------------------------------------------------------------ */

function readJson(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

export function getLocalLetters() {
  const v = readJson(LETTERS_STORAGE_KEY, []);
  return Array.isArray(v) ? v : [];
}
export function saveLocalLetters(list) {
  try {
    localStorage.setItem(LETTERS_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn("Error guardando en localStorage:", e);
  }
}
function getLocalDeleted() {
  const v = readJson(DELETED_STORAGE_KEY, []);
  return new Set(Array.isArray(v) ? v : []);
}
function saveLocalDeleted(set) {
  try {
    localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify([...set]));
  } catch {}
}

const stamp = (l) => l.updatedAt || l.readAt || l.createdAt || 0;
const sortLetters = (arr) => arr.sort((a, b) => (a.startDate || a.targetDate || "").localeCompare(b.startDate || b.targetDate || ""));

/** Junta listas de cartas: quita las borradas y, si una carta está en ambas, gana la versión más reciente. */
export function mergeLetters(a, b, deleted = getLocalDeleted()) {
  const m = new Map();
  for (const l of [...(a || []), ...(b || [])]) {
    if (!l || !l.id || deleted.has(l.id)) continue;
    const prev = m.get(l.id);
    if (!prev) m.set(l.id, l);
    else if (stamp(l) > stamp(prev)) m.set(l.id, { ...prev, ...l });
    else if (stamp(l) === stamp(prev)) m.set(l.id, { ...l, ...prev, read: !!(prev.read || l.read), readAt: prev.readAt || l.readAt });
  }
  return sortLetters([...m.values()]);
}

/* ------------------------------ estado compartido ------------------------------ */
const listeners = new Set();
let current = [];
const emit = () => listeners.forEach((fn) => fn([...current]));
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

function setLocal(list, deleted) {
  saveLocalDeleted(deleted);
  current = mergeLetters(list, [], deleted);
  saveLocalLetters(current);
  emit();
}
async function pushCloud(deleted) {
  await saveSpaceField(CLOUD_DELETED, [...deleted]);
  return saveSpaceField(CLOUD_LETTERS, current);
}

/** Trae la nube, junta con lo local y, si hay diferencias, sube el resultado. */
async function syncCloud() {
  const [cloudLetters, cloudDeleted, restoredAt] = await Promise.all([fetchSpaceField(CLOUD_LETTERS), fetchSpaceField(CLOUD_DELETED), fetchRestoredAt()]);
  // Sin conexión con la nube: no se sube nada (podría borrar cartas que este dispositivo aún no tiene)
  if (cloudLetters === undefined || cloudDeleted === undefined) return getLocalDeleted();
  // Se restauró un respaldo: lo de la nube reemplaza lo de este dispositivo (incluidas las cartas marcadas como borradas)
  if (restoredAt && restoredAt > (localStorage.getItem(RESTORE_SEEN) || "")) {
    saveLocalDeleted(new Set(Array.isArray(cloudDeleted) ? cloudDeleted : []));
    saveLocalLetters(Array.isArray(cloudLetters) ? cloudLetters : []);
    current = [];
    localStorage.setItem(RESTORE_SEEN, restoredAt);
  }
  const deleted = getLocalDeleted();
  (Array.isArray(cloudDeleted) ? cloudDeleted : []).forEach((id) => deleted.add(id));
  const local = getLocalLetters();
  const merged = mergeLetters(local, Array.isArray(cloudLetters) ? cloudLetters : [], deleted);
  const changedLocal = !same(merged, current) || !same([...deleted].sort(), [...getLocalDeleted()].sort());
  current = merged;
  saveLocalLetters(current);
  saveLocalDeleted(deleted);
  if (changedLocal) emit();
  const cloudNeedsUpdate =
    !Array.isArray(cloudLetters) || !same(mergeLetters(cloudLetters, [], deleted), merged) || cloudLetters.length !== merged.length || !same([...(cloudDeleted || [])].sort(), [...deleted].sort());
  if (cloudNeedsUpdate) await pushCloud(deleted);
  // Si una carta borrada sigue en Firestore, se intenta borrar otra vez
  return deleted;
}

export function subscribeToLetters(cb) {
  listeners.add(cb);
  current = mergeLetters(getLocalLetters(), []);
  if (current.length) cb([...current]);
  syncCloud().catch(() => {});
  // La nube avisa sola (onSnapshot); esto es solo un respaldo: cada 60 s y solo con la pestaña a la vista
  const iv = setInterval(() => !document.hidden && syncCloud().catch(() => {}), 60e3);
  const alVolver = () => !document.hidden && syncCloud().catch(() => {});
  document.addEventListener("visibilitychange", alVolver);
  let unsubFs = () => {};
  try {
    unsubFs = onSnapshot(
      collection(db, LETTERS_COLLECTION),
      (snap) => {
        const deleted = getLocalDeleted();
        const fromFs = [];
        snap.docs.forEach((d) => {
          if (deleted.has(d.id)) {
            deleteDoc(doc(db, LETTERS_COLLECTION, d.id)).catch(() => {});
            return;
          }
          const c = d.data(),
            start = c.startDate || c.targetDate || "";
          fromFs.push({
            id: d.id,
            startDate: start,
            endDate: c.endDate || start,
            targetDate: start,
            title: c.title || "",
            message: c.message || "",
            author: c.author || "Ale \u2764\uFE0F",
            emoji: c.emoji || "\u{1F48C}",
            celebrationType: c.celebrationType || "hearts",
            createdAt: c.createdAt || Date.now(),
            updatedAt: c.updatedAt || 0,
            read: !!c.read,
            readAt: c.readAt || undefined,
          });
        });
        const merged = mergeLetters(current, fromFs, deleted);
        if (!same(merged, current)) {
          current = merged;
          saveLocalLetters(current);
          emit();
          saveSpaceField(CLOUD_LETTERS, current);
        }
      },
      (e) => console.warn("Firestore sin permiso o sin conexión; se usa la nube REST:", e),
    );
  } catch (e) {
    console.warn("Error escuchando Firestore:", e);
  }
  return () => {
    listeners.delete(cb);
    clearInterval(iv);
    document.removeEventListener("visibilitychange", alVolver);
    unsubFs();
  };
}

export async function saveLetter(t) {
  const id = t.id || `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    start = t.startDate || t.targetDate || todayKey(),
    end = t.endDate && t.endDate.trim() ? t.endDate.trim() : start,
    letter = {
      id,
      startDate: start,
      endDate: end,
      targetDate: start,
      title: t.title,
      message: t.message,
      author: t.author || "Ale \u2764\uFE0F",
      emoji: t.emoji || "\u{1F48C}",
      celebrationType: t.celebrationType || "hearts",
      createdAt: t.createdAt || Date.now(),
      updatedAt: Date.now(),
      read: t.read ?? false,
      ...(t.readAt ? { readAt: t.readAt } : {}),
    };
  const deleted = getLocalDeleted();
  deleted.delete(id);
  setLocal([...getLocalLetters().filter((l) => l.id !== id), letter], deleted);
  await pushCloud(deleted);
  try {
    await setDoc(doc(db, LETTERS_COLLECTION, id), letter, { merge: true });
  } catch (e) {
    console.warn("Firestore no guardó (se usa la nube REST):", e);
  }
  return id;
}

export async function deleteLetter(id) {
  const deleted = getLocalDeleted();
  deleted.add(id);
  setLocal(getLocalLetters().filter((l) => l.id !== id), deleted);
  const ok = await pushCloud(deleted);
  try {
    await deleteDoc(doc(db, LETTERS_COLLECTION, id));
  } catch (e) {
    console.warn("Firestore no borró (queda marcada como borrada en la nube):", e);
  }
  return ok;
}

export async function setLetterRead(id, read) {
  const now = Date.now();
  const list = getLocalLetters().map((l) => (l.id === id ? { ...l, read, readAt: read ? now : undefined, updatedAt: now } : l));
  setLocal(list, getLocalDeleted());
  await pushCloud(getLocalDeleted());
  try {
    await setDoc(doc(db, LETTERS_COLLECTION, id), { read, readAt: read ? now : null, updatedAt: now }, { merge: true });
  } catch {}
}

export const markLetterRead = (id) => setLetterRead(id, true);
