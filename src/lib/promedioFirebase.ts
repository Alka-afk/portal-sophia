// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { collection } from "firebase/firestore";
import { deleteDoc } from "firebase/firestore";
import { doc } from "firebase/firestore";
import { getApps } from "firebase/app";
import { getDocs } from "firebase/firestore";
import { getFirestore } from "firebase/firestore";
import { initializeApp } from "firebase/app";
import { setDoc } from "firebase/firestore";

export const PROMEDIO_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBPM4LgAAbSrVVBgebGOKyaKxwP40XbYcY",
  authDomain: "promedio-c6830.firebaseapp.com",
  projectId: "promedio-c6830",
  storageBucket: "promedio-c6830.firebasestorage.app",
  messagingSenderId: "118988658277",
  appId: "1:118988658277:web:b9fee9d02558673543d88c",
  measurementId: "G-RDPMGV84KQ",
};

export const PROMEDIO_APP_NAME = "promedioSemestre";

export const promedioApp =
  getApps().find((t14) => t14.name === PROMEDIO_APP_NAME) || initializeApp(PROMEDIO_FIREBASE_CONFIG, PROMEDIO_APP_NAME);

export const promedioDb = getFirestore(promedioApp);

export const PROFILE_EMOJIS = [
  "\u{1F338}",
  "\u2B50",
  "\u{1F319}",
  "\u{1F98B}",
  "\u{1F431}",
  "\u{1F430}",
  "\u{1F33A}",
  "\u{1F4AB}",
  "\u{1F380}",
  "\u{1F308}",
  "\u{1F340}",
  "\u{1F984}",
  "\u{1F433}",
  "\u{1F33B}",
  "\u{1F353}",
  "\u{1F3B5}",
  "\u{1F366}",
  "\u{1F337}",
  "\u{1F438}",
  "\u{1F30A}",
];

export const DEFAULT_EVALS = {
  Bioquímica: [
    { titulo: "parcial 1", pesoPorDefecto: 20 },
    { titulo: "parcial 2", pesoPorDefecto: 20 },
    { titulo: "parcial 3", pesoPorDefecto: 20 },
    { titulo: "parcial 4", pesoPorDefecto: 20 },
    { titulo: "quiz 1", pesoPorDefecto: 3 },
    { titulo: "quiz 2", pesoPorDefecto: 3 },
    { titulo: "quiz 3", pesoPorDefecto: 3 },
    { titulo: "quiz 4", pesoPorDefecto: 3 },
    { titulo: "quiz 5", pesoPorDefecto: 6 },
    { titulo: "seminario", pesoPorDefecto: 8 },
  ],
  Anatomía: [
    { titulo: "parcial 1", pesoPorDefecto: 20 },
    { titulo: "parcial 2", pesoPorDefecto: 20 },
    { titulo: "parcial 3", pesoPorDefecto: 20 },
    { titulo: "parcial 4", pesoPorDefecto: 20 },
    { titulo: "final", pesoPorDefecto: 10 },
    { titulo: "quices", pesoPorDefecto: 5 },
    { titulo: "casos", pesoPorDefecto: 5 },
  ],
  Histoembriología: [
    { titulo: "parcial 1", pesoPorDefecto: 15 },
    { titulo: "parcial 2", pesoPorDefecto: 20 },
    { titulo: "parcial 3", pesoPorDefecto: 20 },
    { titulo: "final histolog\xEDa", pesoPorDefecto: 20 },
    { titulo: "seguimiento histolog\xEDa", pesoPorDefecto: 5 },
    { titulo: "parcial 1 embriolog\xEDa", pesoPorDefecto: 5 },
    { titulo: "parcial 2 embriolog\xEDa", pesoPorDefecto: 5 },
    { titulo: "final embriolog\xEDa", pesoPorDefecto: 5 },
    { titulo: "seguimiento embriolog\xEDa", pesoPorDefecto: 5 },
  ],
  "Lengua y cultura": [
    { titulo: "comentario textual", pesoPorDefecto: 20 },
    { titulo: "prueba", pesoPorDefecto: 10 },
    { titulo: "p\xE1rrafos", pesoPorDefecto: 20 },
    { titulo: "preescritura trabajo final", pesoPorDefecto: 10 },
    { titulo: "ensayo final", pesoPorDefecto: 30 },
    { titulo: "prueba lectura", pesoPorDefecto: 10 },
  ],
};

export const sanitizeId = (t14) => t14.replace(/[\s\/\\'"]/g, "_");

export async function createProfile(t14, e) {
  const n = doc(collection(promedioDb, "perfiles"));
  return (await setDoc(n, { nombre: t14.trim(), emoji: e, createdAt: Date.now() }), n.id);
}

export async function saveEvaluation(t14, e, n, r, i) {
  const a = sanitizeId(`${t14}_${e}_${n}`);
  await setDoc(
    doc(promedioDb, "evaluaciones", a),
    { profileId: t14, materia: e, titulo: n, calificacion: r, peso: i },
    { merge: true },
  );
}

export async function saveCustomEvaluation(t14, e, n, r) {
  const i = sanitizeId(`${t14}_${e}_${n}`);
  await setDoc(doc(promedioDb, "custom_evals", i), {
    profileId: t14,
    materia: e,
    titulo: n.trim(),
    pesoPorDefecto: r,
    createdAt: Date.now(),
  });
}

export async function deleteCustomEvaluation(t14, e, n, r) {
  if (r) {
    const i = sanitizeId(`${t14}_${e}_${n}`);
    (await deleteDoc(doc(promedioDb, "custom_evals", i)), await deleteDoc(doc(promedioDb, "evaluaciones", i)));
  } else {
    const i = sanitizeId(`hide_${t14}_${e}_${n}`);
    await setDoc(doc(promedioDb, "hidden_evals", i), { profileId: t14, materia: e, titulo: n });
  }
}

export async function saveCustomRamo(t14, e) {
  const n = sanitizeId(`${t14}_${e.trim()}`);
  await setDoc(doc(promedioDb, "custom_ramos", n), { profileId: t14, nombre: e.trim(), createdAt: Date.now() });
}

export async function deleteCustomRamo(t14, e, n) {
  if (n) {
    const r = sanitizeId(`${t14}_${e}`);
    await deleteDoc(doc(promedioDb, "custom_ramos", r));
  } else {
    const r = sanitizeId(`hide_ramo_${t14}_${e}`);
    await setDoc(doc(promedioDb, "hidden_ramos", r), { profileId: t14, materia: e });
  }
}

export async function saveEvaluationOrder(t14, e, n, r) {
  const i = sanitizeId(`${t14}_${e}_${n}`);
  await setDoc(doc(promedioDb, "orden_evaluaciones", i), { profileId: t14, materia: e, titulo: n, orden: r }, { merge: true });
}

export async function fetchAllPromedioData() {
  console.log("\u{1F504} [Firestore Sync] Fetching all collections directly from Firebase...");
  const [t14, e, n, r, i, a, s] = await Promise.all([
      getDocs(collection(promedioDb, "perfiles")),
      getDocs(collection(promedioDb, "evaluaciones")),
      getDocs(collection(promedioDb, "custom_evals")),
      getDocs(collection(promedioDb, "hidden_evals")),
      getDocs(collection(promedioDb, "custom_ramos")),
      getDocs(collection(promedioDb, "hidden_ramos")),
      getDocs(collection(promedioDb, "orden_evaluaciones")),
    ]),
    o = t14.docs.map((y) => ({
      id: y.id,
      nombre: y.data().nombre || "Sin nombre",
      emoji: y.data().emoji || "\u{1F338}",
      createdAt: y.data().createdAt || 0,
    }));
  o.sort((y, b) => (y.createdAt || 0) - (b.createdAt || 0));
  const l = e.docs.map((y) => ({
      id: y.id,
      profileId: y.data().profileId,
      materia: y.data().materia,
      titulo: y.data().titulo,
      calificacion: y.data().calificacion !== void 0 && y.data().calificacion !== null ? Number(y.data().calificacion) : null,
      peso: Number(y.data().peso ?? 0),
    })),
    c = n.docs.map((y) => ({
      id: y.id,
      profileId: y.data().profileId,
      materia: y.data().materia,
      titulo: y.data().titulo,
      pesoPorDefecto: Number(y.data().pesoPorDefecto ?? 0),
      createdAt: y.data().createdAt,
    })),
    h = r.docs.map((y) => ({ id: y.id, profileId: y.data().profileId, materia: y.data().materia, titulo: y.data().titulo })),
    d = i.docs.map((y) => ({ id: y.id, profileId: y.data().profileId, nombre: y.data().nombre, createdAt: y.data().createdAt })),
    p = a.docs.map((y) => ({ id: y.id, profileId: y.data().profileId, materia: y.data().materia })),
    g = s.docs.map((y) => ({
      id: y.id,
      profileId: y.data().profileId,
      materia: y.data().materia,
      titulo: y.data().titulo,
      orden: Number(y.data().orden ?? 0),
    }));
  return (
    console.log("\u2705 [Firestore Sync] Fetch completado exitosamente:", {
      perfilesCount: o.length,
      customRamosCount: d.length,
      customEvalsCount: c.length,
      evaluacionesCount: l.length,
    }),
    { perfiles: o, evaluaciones: l, customEvals: c, hiddenEvals: h, customRamos: d, hiddenRamos: p, ordenEvals: g }
  );
}
