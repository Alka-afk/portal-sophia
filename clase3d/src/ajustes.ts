/** Preferencias del programa (quedan guardadas en este PC). */
export type Modo = "rapido" | "clase" | "quiz" | "caso" | "repaso";
export interface Ajustes {
  voz: "edge" | "portal";
  vozEdge: string;
  velocidad: number;
  cerebro: "auto" | "portal" | "local";
  modeloLocal: string;
  modo: Modo;
  materia: string;
  tema: string;
}
const DEF: Ajustes = { voz: "edge", vozEdge: "es-MX-DaliaNeural", velocidad: 1, cerebro: "auto", modeloLocal: "qwen3:4b", modo: "clase", materia: "", tema: "" };
const KEY = "cinnabot3d_ajustes";

export const ajustes: Ajustes = (() => {
  try {
    return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return { ...DEF };
  }
})();
export function guardarAjustes(p: Partial<Ajustes>) {
  Object.assign(ajustes, p);
  try {
    localStorage.setItem(KEY, JSON.stringify(ajustes));
  } catch {}
}

export const VOCES_EDGE = [
  { id: "es-MX-DaliaNeural", nombre: "Dalia (México)" },
  { id: "es-CL-CatalinaNeural", nombre: "Catalina (Chile)" },
  { id: "es-AR-ElenaNeural", nombre: "Elena (Argentina)" },
  { id: "es-CO-SalomeNeural", nombre: "Salomé (Colombia)" },
  { id: "es-ES-ElviraNeural", nombre: "Elvira (España)" },
  { id: "es-US-PalomaNeural", nombre: "Paloma (EE. UU.)" },
  { id: "es-ES-XimenaNeural", nombre: "Ximena (España)" },
];
export const MODOS: { id: Modo; nombre: string; desc: string }[] = [
  { id: "rapido", nombre: "⚡ Rápido", desc: "Respuestas cortas" },
  { id: "clase", nombre: "🎓 Clase a fondo", desc: "Explica con ejemplos" },
  { id: "quiz", nombre: "🎯 Quiz", desc: "Te pregunta" },
  { id: "caso", nombre: "🩺 Caso clínico", desc: "Resuelven un caso" },
  { id: "repaso", nombre: "📚 Repaso", desc: "Lo esencial" },
];
