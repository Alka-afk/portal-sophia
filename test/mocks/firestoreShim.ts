/** Firestore simulado SOLO para capturas de pantalla/pruebas visuales (sin internet). */
const now = Date.now();
const SAMPLE: Record<string, any[]> = {
  perfiles: [{ id: "p1", nombre: "Sophia", emoji: "🌸", createdAt: 1 }, { id: "p2", nombre: "Prueba", emoji: "⭐", createdAt: 2 }],
  evaluaciones: [
    { id: "e1", profileId: "p1", materia: "Bioquímica", titulo: "parcial 1", calificacion: 4.5, peso: 20 },
    { id: "e2", profileId: "p1", materia: "Bioquímica", titulo: "parcial 2", calificacion: 3.8, peso: 20 },
    { id: "e3", profileId: "p1", materia: "Fisiología", titulo: "parcial 1", calificacion: 4.2, peso: 25 },
    { id: "e4", profileId: "p1", materia: "Fisiología", titulo: "parcial 2", calificacion: 2.9, peso: 25 },
    { id: "e5", profileId: "p1", materia: "Anatomía", titulo: "parcial 1", calificacion: 3.2, peso: 30 },
  ],
  custom_evals: [{ id: "c1", profileId: "p1", materia: "Anatomía", titulo: "laboratorio", pesoPorDefecto: 15, createdAt: now }],
  hidden_evals: [],
  custom_ramos: [{ id: "r1", profileId: "p1", nombre: "Farmacología", createdAt: now }],
  hidden_ramos: [],
  orden_evaluaciones: [],
  dispositivos_activos: [
    { id: "dev-1", deviceName: "💻 Windows (Google Chrome)", deviceType: "desktop", lastSeen: now - 20_000, currentTab: "biblioteca", visitsCount: 42, screenSize: "1366x768", timezone: "America/Santiago" },
    { id: "dev-2", deviceName: "📱 iOS (Apple Safari)", deviceType: "mobile", lastSeen: now - 3 * 3600_000, currentTab: "horario", visitsCount: 17, screenSize: "390x844", timezone: "America/Santiago" },
  ],
};
export const getFirestore = (..._a: any[]) => ({ __db: true });
export const collection = (_db: any, name: string) => ({ __col: name });
export const doc = (_db: any, name: string, id?: string) => ({ __doc: name, id });
const snap = (name: string) => {
  const docs = (SAMPLE[name] || []).map((d) => ({ id: d.id, data: () => ({ ...d }) }));
  return { docs, empty: !docs.length, size: docs.length, forEach: (fn: any) => docs.forEach(fn) };
};
export const getDocs = async (ref: any) => snap(ref.__col);
export const getDoc = async (_ref: any) => ({ exists: () => false, data: () => ({}) });
export const setDoc = async () => {};
export const deleteDoc = async () => {};
export const onSnapshot = (ref: any, cb: any) => {
  if (ref?.__col) setTimeout(() => cb(snap(ref.__col)), 30);
  return () => {};
};
