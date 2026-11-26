/** Preferencias del programa (quedan guardadas en este PC). */
export type Modo = "rapido" | "clase" | "quiz" | "caso" | "repaso";
/** Qué voz habla: Edge (solo el programa de escritorio), Deepgram y Gemini (del portal) o la del sistema. */
export type Motor = "edge" | "deepgram" | "gemini" | "sistema";
export interface Ajustes {
  motor: Motor;
  vozEdge: string;
  vozDg: string;
  vozGemini: string;
  /** (antiguo) "edge" | "portal" */
  voz?: string;
  velocidad: number;
  cerebro: "auto" | "portal" | "local";
  modeloLocal: string;
  modo: Modo;
  materia: string;
  tema: string;
}
const escritorio = typeof window !== "undefined" && !!(window as any).escritorio;
const DEF: Ajustes = { motor: escritorio ? "edge" : "deepgram", vozEdge: "es-MX-DaliaNeural", vozDg: "selena", vozGemini: "Leda", velocidad: 1, cerebro: "auto", modeloLocal: "qwen3:4b", modo: "clase", materia: "", tema: "" };
const KEY = "cinnabot3d_ajustes";

function leer(): Ajustes {
  try {
    const a = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    if (!a.motor || !["edge", "deepgram", "gemini", "sistema"].includes(a.motor)) a.motor = a.voz === "portal" ? "deepgram" : DEF.motor; // ajustes de versiones anteriores
    if (a.motor === "edge" && !escritorio) a.motor = "deepgram"; // en la página no hay Edge
    return a;
  } catch {
    return { ...DEF };
  }
}
export const ajustes: Ajustes = leer();
// si cambias algo en otra ventana (el programa, el lector, el compañero), se aplica aquí también
if (typeof window !== "undefined") window.addEventListener("storage", (e) => e.key === KEY && Object.assign(ajustes, leer()));
export function guardarAjustes(p: Partial<Ajustes>) {
  Object.assign(ajustes, p);
  try {
    localStorage.setItem(KEY, JSON.stringify(ajustes));
  } catch {}
}

export const VOCES_EDGE = [
  { id: "es-MX-DaliaNeural", nombre: "Dalia", desc: "mexicana" },
  { id: "es-CL-CatalinaNeural", nombre: "Catalina", desc: "chilena" },
  { id: "es-AR-ElenaNeural", nombre: "Elena", desc: "argentina" },
  { id: "es-CO-SalomeNeural", nombre: "Salomé", desc: "colombiana" },
  { id: "es-ES-ElviraNeural", nombre: "Elvira", desc: "española" },
  { id: "es-US-PalomaNeural", nombre: "Paloma", desc: "latina (EE. UU.)" },
  { id: "es-ES-XimenaNeural", nombre: "Ximena", desc: "española, joven" },
  { id: "es-MX-RenataNeural", nombre: "Renata", desc: "mexicana, juvenil" },
  { id: "es-PE-CamilaNeural", nombre: "Camila", desc: "peruana" },
  { id: "es-VE-PaolaNeural", nombre: "Paola", desc: "venezolana" },
];
/** Voces de Deepgram (del portal): las mismas de la página. */
export const VOCES_DG = [
  { id: "selena", nombre: "Selena", desc: "latina · cercana y tranquila" },
  { id: "olivia", nombre: "Olivia", desc: "mexicana · cálida" },
  { id: "estrella", nombre: "Estrella", desc: "mexicana · natural y serena" },
  { id: "celeste", nombre: "Celeste", desc: "colombiana · alegre" },
  { id: "gloria", nombre: "Gloria", desc: "colombiana · suave" },
  { id: "antonia", nombre: "Antonia", desc: "argentina · amigable" },
  { id: "diana", nombre: "Diana", desc: "española · expresiva" },
  { id: "silvia", nombre: "Silvia", desc: "española · cálida" },
];
/** Voces naturales de Gemini (del portal). */
export const VOCES_GEMINI = [
  { id: "Leda", nombre: "Leda", desc: "juvenil y dulce" },
  { id: "Achernar", nombre: "Achernar", desc: "suave" },
  { id: "Sulafat", nombre: "Sulafat", desc: "cálida" },
  { id: "Vindemiatrix", nombre: "Vindemiatrix", desc: "tierna" },
  { id: "Aoede", nombre: "Aoede", desc: "fresca y alegre" },
  { id: "Despina", nombre: "Despina", desc: "serena" },
  { id: "Callirrhoe", nombre: "Callirrhoe", desc: "relajada" },
  { id: "Kore", nombre: "Kore", desc: "segura" },
];

export const MODOS: { id: Modo; nombre: string; desc: string }[] = [
  { id: "rapido", nombre: "⚡ Rápido", desc: "Respuestas cortas" },
  { id: "clase", nombre: "🎓 Clase a fondo", desc: "Explica con ejemplos" },
  { id: "quiz", nombre: "🎯 Quiz", desc: "Te pregunta" },
  { id: "caso", nombre: "🩺 Caso clínico", desc: "Resuelven un caso" },
  { id: "repaso", nombre: "📚 Repaso", desc: "Lo esencial" },
];
