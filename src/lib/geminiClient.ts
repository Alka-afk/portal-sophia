// @ts-nocheck
/**
 * Cliente de IA del portal.
 *
 * Orden de uso (todo gratuito):
 *   1) El servidor del portal (/api/...) si existe: Express en tu PC o Netlify Function. Ahí viven tus keys, no se exponen.
 *   2) Si no hay servidor (hosting estático), el navegador usa tus propias keys gratuitas guardadas en este equipo:
 *      Groq → Gemini → OpenRouter, con failover automático (misma lógica que el servidor).
 */
import { libraryTask, summarizeLibraryTask, type LibSearchParams, type LibSearchResult, type LibItem, type LibSummary } from "../shared/library";
import { AiUnavailableError, generate, setEnvGetter } from "../shared/ai/ai";
import {
  TaskError,
  chatTask,
  voiceChatTask,
  voiceSpeakTask,
  voiceTranscribeTask,
  comprehensiveTestTask,
  enhanceNoteTask,
  flashcardsTask,
  fullNoteTask,
  generateImageTask,
  pubmedTask,
  transcribeTask,
} from "../shared/ai/tasks";
import { CINNABOT_SYSTEM_PROMPT } from "../shared/ai/prompts";

export { CINNABOT_SYSTEM_PROMPT };

/* ------------------------------ keys guardadas en este navegador ------------------------------ */
const KEY_STORE = {
  GROQ_API_KEY: "sophia_groq_api_key",
  GEMINI_API_KEY: "sophia_gemini_api_key",
  GEMINI_API_KEY_SECONDARY: "sophia_gemini_api_key_secondary",
  OPENROUTER_API_KEY: "sophia_openrouter_api_key",
  // Solo para pruebas automáticas: permite apuntar a un proveedor simulado
  GROQ_BASE_URL: "sophia_dev_groq_base_url",
  GEMINI_BASE_URL: "sophia_dev_gemini_base_url",
  OPENROUTER_BASE_URL: "sophia_dev_openrouter_base_url",
} as const;

// Claves "de fábrica" incluidas al compilar (VITE_GROQ_API_KEY en .env). Sirven cuando el sitio se publica sin servidor.
// Ojo: quedan dentro del JavaScript publicado; úsalo solo si el sitio es privado. Lo que se guarde en Mi Perfil tiene prioridad.
const env = ((import.meta as any).env || {}) as Record<string, string | undefined>;
// Dirección del servidor de IA/biblioteca cuando la app corre empaquetada (APK): p. ej. https://tu-sitio.netlify.app. En la web normal se deja vacío.
const API_BASE = (env.VITE_API_BASE || "").trim().replace(/\/+$/, "");
const BUILD_DEFAULTS: Record<string, string> = {
  [KEY_STORE.GROQ_API_KEY]: (env.VITE_GROQ_API_KEY || "").trim(),
  [KEY_STORE.GEMINI_API_KEY]: (env.VITE_GEMINI_API_KEY || "").trim(),
  [KEY_STORE.OPENROUTER_API_KEY]: (env.VITE_OPENROUTER_API_KEY || "").trim(),
};

const readKey = (storageKey: string) => {
  try {
    return (localStorage.getItem(storageKey) || "").trim() || BUILD_DEFAULTS[storageKey] || "";
  } catch {
    return BUILD_DEFAULTS[storageKey] || "";
  }
};
const writeKey = (storageKey: string, value: string) => {
  try {
    const v = value.trim();
    if (v) localStorage.setItem(storageKey, v);
    else localStorage.removeItem(storageKey);
  } catch {}
};

// En el navegador, la capa de IA lee las keys del almacenamiento local
setEnvGetter((name) => {
  const storageKey = (KEY_STORE as Record<string, string>)[name];
  return storageKey ? readKey(storageKey) : "";
});

export const getGroqKey = () => readKey(KEY_STORE.GROQ_API_KEY);
export const setGroqKey = (v: string) => writeKey(KEY_STORE.GROQ_API_KEY, v);
export const getGeminiKey = () => readKey(KEY_STORE.GEMINI_API_KEY);
export const setGeminiKey = (v: string) => writeKey(KEY_STORE.GEMINI_API_KEY, v);
export const getGeminiSecondaryKey = () => readKey(KEY_STORE.GEMINI_API_KEY_SECONDARY);
export const setGeminiSecondaryKey = (v: string) => writeKey(KEY_STORE.GEMINI_API_KEY_SECONDARY, v);
export const getOpenRouterKey = () => readKey(KEY_STORE.OPENROUTER_API_KEY);
export const setOpenRouterKey = (v: string) => writeKey(KEY_STORE.OPENROUTER_API_KEY, v);
export const hasAnyBrowserKey = () => Boolean(getGroqKey() || getGeminiKey() || getGeminiSecondaryKey() || getOpenRouterKey());

export function getGeminiKeys() {
  const keys: { key: string; name: string }[] = [];
  const a = getGeminiKey();
  const b = getGeminiSecondaryKey();
  if (a) keys.push({ key: a, name: "Principal" });
  if (b && b !== a) keys.push({ key: b, name: "Secundaria" });
  return keys;
}

export function isLocalhost() {
  if (typeof window === "undefined") return true;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" || h === "0.0.0.0";
}

/* ------------------------------ ¿hay servidor? ------------------------------ */
let serverProbe: Promise<boolean> | null = null;
/** Comprueba una sola vez si existe /api (Express o Netlify Function). */
export function serverAvailable(): Promise<boolean> {
  if (!serverProbe) {
    serverProbe = (async () => {
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 3000);
        const res = await fetch(`${API_BASE}/api/health`, { signal: ctl.signal, cache: "no-store" });
        clearTimeout(t);
        return res.ok && (res.headers.get("content-type") || "").includes("application/json");
      } catch {
        return false;
      }
    })();
  }
  return serverProbe;
}
/** Vuelve a comprobar (por ejemplo, después de guardar una key). */
export const resetServerProbe = () => {
  serverProbe = null;
};

const friendly = (err: any): Error => {
  if (err instanceof AiUnavailableError) {
    const wait = err.retryAfterSec ? ` Intenta de nuevo en ~${err.retryAfterSec}s.` : "";
    return new Error(err.retryAfterSec === 0 ? err.message : `${err.message}${wait}`);
  }
  if (err instanceof TaskError) return new Error(err.message);
  return err instanceof Error ? err : new Error(String(err));
};

/**
 * Ejecuta una tarea: primero en el servidor; si no existe o falla por red, localmente con las keys del navegador.
 * Si el servidor responde con un error de cuota (429/503) y hay keys propias, también se intenta localmente.
 */
async function run<T>(path: string, init: RequestInit | undefined, local: () => Promise<T>): Promise<T> {
  if (await serverAvailable()) {
    try {
      const res = await fetch(API_BASE + path, init);
      const isJson = (res.headers.get("content-type") || "").includes("application/json");
      if (res.ok && isJson) return (await res.json()) as T;
      const detail = isJson ? await res.json().catch(() => null) : null;
      if (!hasAnyBrowserKey()) {
        const msg = detail?.details ? `${detail.error || "Error de IA"}: ${detail.details}` : detail?.error || `El servidor respondió ${res.status}`;
        throw new Error(msg);
      }
    } catch (err: any) {
      if (!hasAnyBrowserKey()) throw friendly(err);
    }
  }
  if (!hasAnyBrowserKey())
    throw new Error("No hay ninguna IA configurada. Pega una key gratuita de Groq o de Gemini en Mi Perfil → Ajustes de IA (toma 1 minuto).");
  try {
    return await local();
  } catch (err) {
    throw friendly(err);
  }
}

const jsonPost = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/* ------------------------------ API pública (mismos nombres y formatos que antes) ------------------------------ */
export async function chatWithCinnabot({ messages, highThinking = false, topic = "Medicina General", reference = undefined as string | undefined }) {
  const body = { messages, highThinking, topic, reference };
  const r: any = await run("/api/gemini/chat", jsonPost(body), () => chatTask(body));
  return r.text;
}

/**
 * Chat "en vivo": onText recibe el texto acumulado mientras Cinnabot escribe (como máximo ~16 veces por segundo).
 * Si el servidor en vivo no está disponible, responde de la forma normal (todo de una vez).
 */
export async function chatWithCinnabotStream(
  params: { messages: any[]; highThinking?: boolean; topic?: string; reference?: string },
  onText: (full: string) => void,
  onMeta?: (meta: { provider?: string; model?: string }) => void,
): Promise<string> {
  const body = { highThinking: false, topic: "Medicina General", ...params };
  let res: Response | null = null;
  if (await serverAvailable()) {
    try {
      res = await fetch(API_BASE + "/api/gemini/chat/stream", jsonPost(body));
    } catch {
      res = null;
    }
  }
  if (!res || !res.ok || !res.body || !(res.headers.get("content-type") || "").includes("ndjson")) {
    if (res && res.status === 429) {
      const d: any = await res.json().catch(() => null);
      throw new Error(d?.error || "Demasiadas consultas seguidas. Espera un momento 🌸");
    }
    const text = await chatWithCinnabot(body as any);
    onText(text);
    return text;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "",
    full = "",
    timer: any = null,
    error = "";
  const flush = () => {
    timer = null;
    onText(full);
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let ev: any;
      try {
        ev = JSON.parse(line);
      } catch {
        continue;
      }
      if (typeof ev.d === "string") {
        full += ev.d;
        if (!timer) timer = setTimeout(flush, 60);
      } else if (ev.error) error = ev.error;
      else if (ev.done) onMeta?.({ provider: ev.provider, model: ev.model });
    }
  }
  if (timer) clearTimeout(timer);
  onText(full);
  if (!full.trim()) throw new Error(error || "Cinnabot no pudo responder ahora.");
  if (error) return `${full}\n\n⚠️ La respuesta se cortó: ${error}`;
  return full;
}

export async function generateFlashcards({ topic = "Farmacología y Fisiología", count = 4 }) {
  try {
    const body = { topic, count };
    const r: any = await run("/api/gemini/flashcards", jsonPost(body), () => flashcardsTask(body));
    return r.flashcards || [];
  } catch (err) {
    console.error("Error generando flashcards:", err);
    throw err;
  }
}

export async function generateComprehensiveTest({ topic, count = 10, sessionContext = "", previousQuestions = [] }) {
  const body = { topic, count, sessionContext, previousQuestions };
  try {
    const r: any = await run("/api/gemini/comprehensive-test", jsonPost(body), () => comprehensiveTestTask(body));
    if (r && r.questions && r.questions.length > 0) return r;
    return { title: `Test: ${topic}`, topic, totalQuestions: 0, questions: [] };
  } catch (err) {
    console.error("Error generando el examen:", err);
    throw err;
  }
}

export async function transcribeNoteImages({ images = [], documentsText = [], subject = "Fisiología", title = "" }) {
  const body = { images, documentsText, subject, title };
  return run("/api/gemini/transcribe-note-images", jsonPost(body), () => transcribeTask(body));
}

export async function generateMedicalImage(prompt: string, topic = "Medicina") {
  const body = { prompt, topic };
  try {
    const r: any = await run("/api/gemini/generate-image", jsonPost(body), () => generateImageTask(body));
    if (r?.url) return r.url;
  } catch (err) {
    console.warn("No se pudo refinar el prompt de imagen, se usa el original:", err);
  }
  const seed = Math.floor(Math.random() * 999999);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&model=flux&nologo=true&enhance=true&seed=${seed}`;
}

export async function generateFullNote({ subject, topic, focusArea }) {
  const body = { subject, topic, focusArea };
  const r: any = await run("/api/gemini/generate-full-note", jsonPost(body), () => fullNoteTask(body));
  const note = r.note || r;
  if (typeof note.content === "string") note.content = cleanNoteContent(note.content, topic);
  return note;
}

export async function enhanceNote({ title, content, action = "summary" }) {
  const body = { title, content, action };
  const r: any = await run("/api/gemini/enhance-note", jsonPost(body), () => enhanceNoteTask(body));
  return r.result;
}

export async function searchPubMed({ query = "pediatric semiology", limit = 8, translate = true }) {
  try {
    const params = new URLSearchParams({ query, limit: String(limit), translate: String(translate) });
    const r: any = await run(`/api/medical/pubmed-search?${params}`, undefined, () => pubmedTask({ query, limit, translate }));
    return r.articles || [];
  } catch (err) {
    console.error("Error buscando en PubMed:", err);
    return [];
  }
}

export type { LibSearchParams, LibSearchResult, LibItem, LibSummary };

/**
 * Biblioteca médica pública. Con servidor (o Netlify) la consulta pasa por /api (evita bloqueos CORS, p. ej. MedlinePlus);
 * sin servidor se consulta directo desde el navegador (Europe PMC admite CORS).
 */
export async function searchLibrary(params: LibSearchParams): Promise<LibSearchResult> {
  if (await serverAvailable()) {
    try {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => v !== undefined && v !== null && qs.set(k, String(v)));
      const res = await fetch(`${API_BASE}/api/library/search?${qs}`);
      if (res.ok) return (await res.json()) as LibSearchResult;
      if (res.status === 400 || res.status === 429) throw new Error((await res.json().catch(() => null))?.error || `Error ${res.status}`);
    } catch (err: any) {
      if (!/Failed to fetch|NetworkError|Load failed/i.test(String(err?.message))) throw err;
    }
  }
  try {
    return await libraryTask(params);
  } catch (err: any) {
    if (params.source === "medlineplus" && /conectar|Failed to fetch|NetworkError/i.test(String(err?.message)))
      throw new Error("MedlinePlus no permite consultas directas desde el navegador: inicia el servidor (npm run dev) o usa la versión publicada en Netlify.");
    throw friendly(err);
  }
}

export async function summarizeLibraryItem(body: { title: string; abstract?: string; language?: string; pmid?: string }): Promise<{ summary: LibSummary; translated: boolean }> {
  return run("/api/library/summarize", jsonPost(body), () => summarizeLibraryTask(body));
}

/**
 * Compatibilidad: llamada directa con el formato de Gemini (usada para verificar la key en Mi Perfil).
 * Ahora pasa por la capa multi-proveedor, así que sirve para cualquier key gratuita configurada.
 */
export async function callGemini({ contents, systemInstruction, responseMimeType, thinkingBudget }: any): Promise<string> {
  if (!hasAnyBrowserKey()) throw new Error("No hay ninguna key de IA configurada.");
  try {
    const messages = (contents || []).map((c: any) => ({
      role: c.role === "model" ? "assistant" : "user",
      parts: (c.parts || []).map((p: any) => (p.inlineData ? { inline: { mime: p.inlineData.mimeType, data: p.inlineData.data } } : { text: p.text || "" })),
    }));
    const r = await generate({ system: systemInstruction, messages, json: responseMimeType === "application/json", thinking: !!thinkingBudget, tier: "fast", maxTokens: 1024 });
    return r.text;
  } catch (err) {
    throw friendly(err);
  }
}

/** Comprueba cada key por separado (para mostrar "✓ funciona" en Mi Perfil). */
export async function verifyBrowserKeys(): Promise<{ provider: string; ok: boolean; message: string }[]> {
  const checks: { provider: string; key: string; test: () => Promise<Response> }[] = [
    { provider: "Groq", key: getGroqKey(), test: () => fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${getGroqKey()}` } }) },
    { provider: "Gemini", key: getGeminiKey(), test: () => fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": getGeminiKey() } }) },
    { provider: "OpenRouter", key: getOpenRouterKey(), test: () => fetch("https://openrouter.ai/api/v1/auth/key", { headers: { Authorization: `Bearer ${getOpenRouterKey()}` } }) },
  ];
  const out = [];
  for (const c of checks) {
    if (!c.key) continue;
    try {
      const res = await c.test();
      out.push({ provider: c.provider, ok: res.ok, message: res.ok ? "Funciona ✓" : res.status === 401 || res.status === 403 ? "Key inválida o sin permiso" : `Respondió ${res.status}` });
    } catch {
      out.push({ provider: c.provider, ok: false, message: "No se pudo conectar" });
    }
  }
  return out;
}

export function cleanNoteContent(t14) {
  if (!t14) return "";
  let e = t14;
  if (e.trim().startsWith("{") && (e.includes('"content"') || e.includes('"title"')))
    try {
      const n = JSON.parse(e);
      n.content && (e = n.content);
    } catch {
      const n = e.match(/"content"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"[a-zA-Z]+|\s*"})/);
      n && n[1] && (e = n[1]);
    }
  return (
    (e = e.replace(/(?:\$\s*)?\\?r?ightarrow(?:\s*\$)?/gi, " \u2192 ")),
    (e = e.replace(/(?:\$\s*)?\\?l?ongrightarrow(?:\s*\$)?/gi, " \u2192 ")),
    (e = e.replace(/(?:\$\s*)?\\?R?ightarrow(?:\s*\$)?/gi, " \u21D2 ")),
    (e = e.replace(/(?:\$\s*)?\\?l?eftarrow(?:\s*\$)?/gi, " \u2190 ")),
    (e = e.replace(/(?:\$\s*)?\\?l?ongleftarrow(?:\s*\$)?/gi, " \u2190 ")),
    (e = e.replace(/(?:\$\s*)?\\?L?eftarrow(?:\s*\$)?/gi, " \u21D0 ")),
    (e = e.replace(/(?:\$\s*)?\\?u?parrow(?:\s*\$)?/gi, " \u2191 ")),
    (e = e.replace(/(?:\$\s*)?\\?d?ownarrow(?:\s*\$)?/gi, " \u2193 ")),
    (e = e.replace(/(?:\$\s*)?\\?T?ightleftharpoons(?:\s*\$)?/gi, " \u21CC ")),
    (e = e.replace(/(?:\$\s*)?\\?r?ightleftharpoons(?:\s*\$)?/gi, " \u21CC ")),
    (e = e.replace(/(?:\$\s*)?\\?l?eftrightharpoons(?:\s*\$)?/gi, " \u21CC ")),
    (e = e.replace(/(?:\$\s*)?\\?l?ongleftrightarrow(?:\s*\$)?/gi, " \u2194 ")),
    (e = e.replace(/(?:\$\s*)?\\?leftrightarrow(?:\s*\$)?/gi, " \u2194 ")),
    (e = e.replace(
      /\\n/g,
      `
`,
    )),
    (e = e.replace(/\\r/g, "")),
    (e = e.replace(/\\"/g, '"')),
    (e = e.replace(/\\xr\s*(?:\$\s*|\\?R|\\?Rightarrow|\s)*\{([^}]+)\}/gi, " \u2014[$1]\u2192 ")),
    (e = e.replace(/\\xr\s*(?:\$\s*|\\?R|\\?Rightarrow|\s)*/gi, " \u2192 ")),
    (e = e.replace(/\\mathbb\{R\}\s*\\mathbb\{R\}\s*\\?Rightarrow/gi, " \u2192 ")),
    (e = e.replace(/\\mathbb\{R\}\s*\\?Rightarrow/gi, " \u2192 ")),
    (e = e.replace(/\\mathbb\{R\}/gi, "")),
    (e = e.replace(/\\mathbb\b/gi, "")),
    (e = e.replace(/\\xrightarrow\s*\[([^\]]*)\]\s*\{([^}]*)\}/gi, " \u2014[$2 / $1]\u2192 ")),
    (e = e.replace(/\\xrightarrow\s*\{([^}]*)\}/gi, " \u2014[$1]\u2192 ")),
    (e = e.replace(/\\xleftarrow\s*\[([^\]]*)\]\s*\{([^}]*)\}/gi, " \u2190[$2 / $1]\u2014 ")),
    (e = e.replace(/\\xleftarrow\s*\{([^}]*)\}/gi, " \u2190[$1]\u2014 ")),
    (e = e.replace(/\$\s*(→|←|⇒|⇐|↑|↓|⇌|↔)\s*\$/g, " $1 ")),
    (e = e.replace(/\\?sim\s*(\d+(?:\.\d+)?)/gi, "~$1")),
    (e = e.replace(/\\?approx\s*(\d+(?:\.\d+)?)/gi, "\u2248$1")),
    (e = e.replace(/(?:\$\s*)?\\?alpha(?:\s*\$)?/gi, "\u03B1")),
    (e = e.replace(/\(alpha\)/gi, "(\u03B1)")),
    (e = e.replace(/(?:\$\s*)?\\?beta(?:\s*\$)?/gi, "\u03B2")),
    (e = e.replace(/\(beta\)/gi, "(\u03B2)")),
    (e = e.replace(/(?:\$\s*)?\\?gamma(?:\s*\$)?/gi, "\u03B3")),
    (e = e.replace(/\(gamma\)/gi, "(\u03B3)")),
    (e = e.replace(/(?:\$\s*)?\\?delta(?:\s*\$)?/gi, "\u03B4")),
    (e = e.replace(/\(delta\)/gi, "(\u03B4)")),
    (e = e.replace(/\\text\{([^}]+)\}/g, "$1")),
    (e = e.replace(/\bI\^\-\b/g, "I\u207B")),
    (e = e.replace(/\bI_2\b/g, "I\u2082")),
    (e = e.replace(/\bT_3\b/g, "T\u2083")),
    (e = e.replace(/\bT_4\b/g, "T\u2084")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)K\\^?\\+(?!\\$)", "g"), "K\u207A")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)Ca\\^?2\\+(?!\\$)", "g"), "Ca\xB2\u207A")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)Na\\^?\\+(?!\\$)", "g"), "Na\u207A")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)Cl\\^?\\-(?!\\$)", "g"), "Cl\u207B")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)H\\^?\\+(?!\\$)", "g"), "H\u207A")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)Mg\\^?2\\+(?!\\$)", "g"), "Mg\xB2\u207A")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)O_2(?!\\$)", "g"), "O\u2082")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)CO_2(?!\\$)", "g"), "CO\u2082")),
    (e = e.replace(new RegExp("(?<!\\$|\\w)H_2O(?!\\$)", "g"), "H\u2082O")),
    (e = e.replace(/\bPO2\b/g, "PO\u2082")),
    (e = e.replace(/\bPaO2\b/g, "PaO\u2082")),
    (e = e.replace(/\bPAO2\b/g, "PAO\u2082")),
    (e = e.replace(/\bPaCO2\b/g, "PaCO\u2082")),
    (e = e.replace(/\bPACO2\b/g, "PACO\u2082")),
    (e = e.replace(/\bSaO2\b/g, "SaO\u2082")),
    (e = e.replace(/\bSvO2\b/g, "SvO\u2082")),
    (e = e.replace(/\bPvO2\b/g, "PvO\u2082")),
    (e = e.replace(/\$\s*\$/g, "")),
    (e = e.replace(/\${3,}/g, "$$")),
    (e = e.replace(/\b\\times\b/g, "\xD7")),
    (e = e.replace(
      /\n\s*(\*|\-)\s+/g,
      `
* `,
    )),
    (e = e.replace(
      /\n\s*(#+)\s*/g,
      `

$1 `,
    )),
    e
  );
}


/* ------------------------------ modo voz ------------------------------ */
export async function transcribeVoice(audioDataUrl: string, prompt?: string): Promise<string> {
  const body = { audio: audioDataUrl, prompt };
  const r: any = await run("/api/voice/transcribe", jsonPost(body), () => voiceTranscribeTask(body));
  return r.text || "";
}
export async function voiceChat({ messages, topic }: { messages: any[]; topic: string }): Promise<{ text: string; image?: { query: string; caption: string } }> {
  const body = { messages, topic };
  const r: any = await run("/api/voice/chat", jsonPost(body), () => voiceChatTask(body));
  return { text: r.text || "", image: r.image?.query ? r.image : undefined };
}
/** Modo voz v2: la respuesta llega en vivo ({d}), y al final puede traer un esquema o una imagen. */
export type ModoVoz = "rapido" | "clase" | "quiz" | "caso" | "repaso";
export interface EsquemaVoz {
  titulo?: string;
  flujo?: string[];
  bloques?: { titulo?: string; puntos?: string[] }[];
  nota?: string;
}
export async function voiceClase(
  body: { messages: any[]; topic: string; modo: ModoVoz },
  on: { texto?: (d: string) => void; esquema?: (e: EsquemaVoz) => void; imagen?: (i: { query: string; caption: string }) => void; gesto?: (g: string) => void; preparando?: (tema: string) => void },
  signal?: AbortSignal,
): Promise<{ text: string; image?: { query: string; caption: string }; esquema?: EsquemaVoz }> {
  let res: Response | null = null;
  try {
    res = await fetch("/api/voice/clase", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  } catch (e: any) {
    if (e?.name === "AbortError") throw e;
  }
  // sin la ruta nueva (versión vieja del portal) o sin red: la respuesta de siempre
  if (!res || res.status === 404 || !/ndjson/.test(res.headers.get("content-type") || "")) {
    if (res && !res.ok && res.status !== 404) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error || `Error ${res.status}`);
    }
    const r = await voiceChat({ messages: body.messages, topic: body.topic });
    on.texto?.(r.text);
    if (r.image) on.imagen?.(r.image);
    return r;
  }
  const dec = new TextDecoder();
  const reader = res.body!.getReader();
  let buf = "";
  let fin: any = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      const o = JSON.parse(line);
      if (o.error) throw new Error(o.error);
      if (o.d) on.texto?.(o.d);
      if (o.gesto) on.gesto?.(o.gesto);
      if (o.preparando) on.preparando?.(o.preparando);
      if (o.esquema) on.esquema?.(o.esquema);
      if (o.imagen) on.imagen?.(o.imagen);
      if (o.done) fin = o;
    }
  }
  if (!fin) throw new Error("Se cortó la respuesta. ¿Me lo repites?");
  return { text: fin.text || "", image: fin.image?.query ? fin.image : undefined, esquema: fin.esquema };
}

/** Guarda lo conversado en el modo voz como apunte de un cuaderno. */
export async function guardarClase(body: { turns: { role: string; content: string }[]; topic: string; cuaderno: string }): Promise<{ apunte: { id: string; titulo: string }; cuaderno: string; paginas: number }> {
  return run("/api/voice/guardar", jsonPost(body), () => import("../shared/vozClase").then((m) => m.guardarClaseTask(body))) as any;
}

export async function voiceSpeak(text: string, voice: string, slot = 0, deepgram = true): Promise<{ audio: string; mime: string }> {
  // `voice` es la de Gemini; con deepgram=true se usa primero la voz de Deepgram elegida
  let dgVoice = "";
  try {
    dgVoice = localStorage.getItem("sophia_voice_dg") || "";
  } catch {}
  const body = { text, voice, slot, dgVoice, deepgram };
  return (await run("/api/voice/speak", jsonPost(body), () => voiceSpeakTask(body))) as any;
}


/* ------------------------- Cuadernos ------------------------- */
export async function leerLetra(image: string, materia = ""): Promise<{ text: string }> {
  const body = { image, materia };
  return run("/api/cuaderno/leer", jsonPost(body), () => import("../shared/ai/cuaderno").then((m) => m.leerLetraTask(body)));
}
export async function imagenEjemplo(texto: string, materia = ""): Promise<{ busqueda: string; alternativa: string; pie: string; dibujo: string }> {
  const body = { texto, materia };
  return run("/api/cuaderno/imagen", jsonPost(body), () => import("../shared/ai/cuaderno").then((m) => m.imagenEjemploTask(body)));
}

/* ------------------------- Clases con Cinnabot ------------------------- */
export async function claseTurn(body: any): Promise<any> {
  return run("/api/clase/turn", jsonPost(body), () => import("../shared/ai/clase").then((m) => m.claseTurnTask(body)));
}

export async function claseVideo(query: string): Promise<{ items: { id: string; title: string; channel: string; thumb: string }[]; reason?: string }> {
  const body = { query };
  return run("/api/clase/video", jsonPost(body), () => import("../shared/ai/clase").then((m) => m.claseVideoTask(body))) as any;
}

/** Animación hecha por la IA. onProgress recibe los caracteres que lleva escritos. */
export async function claseAnimation(body: { idea: string; tema: string }, onProgress?: (chars: number) => void): Promise<string> {
  if (!(await serverAvailable())) {
    const m = await import("../shared/ai/clase");
    return (await m.claseAnimationTask(body, onProgress)).html;
  }
  const res = await fetch(API_BASE + "/api/clase/animation", jsonPost(body));
  if (!res.ok || !res.body) {
    const d: any = await res.json().catch(() => null);
    throw new Error(d?.error || "No pude crear la animación.");
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let ev: any;
      try {
        ev = JSON.parse(line);
      } catch {
        continue;
      }
      if (typeof ev.p === "number") onProgress?.(ev.p);
      else if (ev.error) throw new Error(ev.error);
      else if (ev.done && ev.html) return ev.html;
    }
  }
  throw new Error("La animación se cortó. Prueba de nuevo.");
}
