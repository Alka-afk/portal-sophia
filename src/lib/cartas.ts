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
    if (!r.ok) return null;
    const a = (e = (await r.json()).fields) == null ? void 0 : e[t14];
    return a != null && a.stringValue ? JSON.parse(a.stringValue) : null;
  } catch (n) {
    return (console.warn(`Error fetching ${t14} from Cloud Space:`, n), null);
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

export function getLocalLetters() {
  try {
    const t14 = localStorage.getItem(LETTERS_STORAGE_KEY);
    if (!t14) return [];
    const e = JSON.parse(t14);
    return Array.isArray(e) ? e : [];
  } catch {
    return [];
  }
}

export function saveLocalLetters(t14) {
  try {
    localStorage.setItem(LETTERS_STORAGE_KEY, JSON.stringify(t14));
  } catch (e) {
    console.warn("Error guardando en localStorage:", e);
  }
}

export function mergeLetters(t14, e) {
  const n = /* @__PURE__ */ new Map();
  (t14.forEach((i) => n.set(i.id, i)),
    e.forEach((i) => {
      const a = n.get(i.id);
      if (!a) n.set(i.id, i);
      else {
        const s = a.read || i.read,
          o = a.readAt || i.readAt;
        n.set(i.id, { ...a, ...i, read: s, readAt: o });
      }
    }));
  const r = Array.from(n.values());
  return (r.sort((i, a) => (i.startDate || i.targetDate || "").localeCompare(a.startDate || a.targetDate || "")), r);
}

export function subscribeToLetters(t14) {
  let e = getLocalLetters();
  e.length > 0 && t14(e);
  const n = async () => {
    const a = await fetchSpaceField("cartas-sorpresa-v1");
    a && Array.isArray(a)
      ? ((e = mergeLetters(e, a)), saveLocalLetters(e), t14(e))
      : e.length > 0 && saveSpaceField("cartas-sorpresa-v1", e);
  };
  n();
  const r = setInterval(n, 6e3);
  let i = () => {};
  try {
    const a = collection(db, LETTERS_COLLECTION);
    i = onSnapshot(
      a,
      (s) => {
        const o = s.docs.map((l) => {
          const c = l.data(),
            h = c.startDate || c.targetDate || "",
            d = c.endDate || h;
          return {
            id: l.id,
            startDate: h,
            endDate: d,
            targetDate: h,
            title: c.title || "",
            message: c.message || "",
            author: c.author || "Ale \u2764\uFE0F",
            emoji: c.emoji || "\u{1F48C}",
            celebrationType: c.celebrationType || "hearts",
            createdAt: c.createdAt || Date.now(),
            read: !!c.read,
            readAt: c.readAt,
          };
        });
        o.length > 0 && ((e = mergeLetters(e, o)), saveLocalLetters(e), saveSpaceField("cartas-sorpresa-v1", e), t14(e));
      },
      (s) => {
        console.warn("Firestore onSnapshot offline/permission warning, using Cloud Space REST:", s);
      },
    );
  } catch (a) {
    console.warn("Error setting up Firestore listener:", a);
  }
  return () => {
    (clearInterval(r), i());
  };
}

export async function saveLetter(t14) {
  const e = t14.id || `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    n = t14.startDate || t14.targetDate || todayKey(),
    r = t14.endDate && t14.endDate.trim() ? t14.endDate.trim() : n,
    i = {
      id: e,
      startDate: n,
      endDate: r,
      targetDate: n,
      title: t14.title,
      message: t14.message,
      author: t14.author || "Ale \u2764\uFE0F",
      emoji: t14.emoji || "\u{1F48C}",
      celebrationType: t14.celebrationType || "hearts",
      createdAt: t14.createdAt || Date.now(),
      read: t14.read ?? false,
    },
    a = getLocalLetters(),
    s = mergeLetters(a, [i]);
  (saveLocalLetters(s), saveSpaceField("cartas-sorpresa-v1", s));
  try {
    const o = doc(db, LETTERS_COLLECTION, e);
    await setDoc(o, i, { merge: true });
  } catch (o) {
    console.warn("Firestore doc save fallback to Cloud Space:", o);
  }
  return e;
}

export async function deleteLetter(t14) {
  const n = getLocalLetters().filter((r) => r.id !== t14);
  (saveLocalLetters(n), saveSpaceField("cartas-sorpresa-v1", n));
  try {
    const r = doc(db, LETTERS_COLLECTION, t14);
    await deleteDoc(r);
  } catch (r) {
    console.warn("Firestore delete fallback to Cloud Space:", r);
  }
}

export async function markLetterRead(t14) {
  const n = getLocalLetters().map((r) => (r.id === t14 ? { ...r, read: true, readAt: Date.now() } : r));
  (saveLocalLetters(n), saveSpaceField("cartas-sorpresa-v1", n));
  try {
    const r = doc(db, LETTERS_COLLECTION, t14);
    await setDoc(r, { read: true, readAt: Date.now() }, { merge: true });
  } catch (r) {
    console.warn("Firestore mark read fallback to Cloud Space:", r);
  }
}
