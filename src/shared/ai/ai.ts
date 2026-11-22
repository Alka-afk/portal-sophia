/**
 * Capa de IA con proveedores GRATUITOS y failover automático.
 *
 * Orden por defecto: Groq (rápido, sin tarjeta)  →  Gemini (contextos grandes, PDFs, imágenes)  →  OpenRouter (:free).
 * Cada proveedor puede tener varias keys. Si uno responde 429/5xx/timeout, se pone en "enfriamiento" y se pasa al siguiente.
 * Se enruta por tamaño: lo pequeño va a Groq; PDFs / documentos grandes van directo a Gemini.
 */

export type AiPart = { text: string } | { inline: { mime: string; data: string } };
export interface AiMessage {
  role: "user" | "assistant";
  parts: AiPart[];
}
export interface AiRequest {
  system?: string; // prompt completo (Gemini / modelos grandes)
  systemCompact?: string; // versión corta para Groq (ahorra tokens del límite por minuto)
  messages: AiMessage[];
  json?: boolean;
  tier?: "fast" | "smart";
  temperature?: number;
  maxTokens?: number;
  thinking?: boolean;
  /** Esfuerzo de razonamiento de los modelos gpt-oss (más bajo = menos tokens gastados). */
  reasoning?: "low" | "medium" | "high";
  cacheKey?: string;
  cacheTtlMs?: number;
  /** Proveedor que se prueba primero (ej. "gemini" para leer capturas de pantalla, que lee mucho mejor). */
  prefer?: ProviderId;
  /** Tiempo máximo por modelo: si uno tarda más, se pasa al siguiente (el modo voz necesita rapidez). */
  timeoutMs?: number;
  /** Material de estudio completo (ej. toda la app abierta). En Claude se guarda en caché: preguntas seguidas cuestan ~10 %. */
  reference?: string;
  /** Proveedores que no se prueban (ej. ya se intentó Claude en modo "en vivo"). */
  exclude?: ProviderId[];
}
export interface AiResult {
  text: string;
  provider: string;
  model: string;
  cached?: boolean;
}

type ProviderId = "groq" | "gemini" | "anthropic" | "openrouter";
const PROVIDERS: ProviderId[] = ["groq", "gemini", "anthropic", "openrouter"];
interface Slot {
  id: string;
  provider: ProviderId;
  key: string;
  label: string;
}

export class AiHttpError extends Error {
  constructor(public status: number, public body: string, public retryAfterSec?: number) {
    super(`HTTP ${status}: ${body.slice(0, 300)}`);
  }
}
export class AiUnavailableError extends Error {
  constructor(message: string, public attempts: string[], public retryAfterSec: number) {
    super(message);
  }
}

/** De dónde se leen las keys: en el servidor es process.env; en el navegador, el almacenamiento local. */
let envGetter: (k: string) => string = (k) => (typeof process !== "undefined" ? process.env?.[k] : "") || "";
export function setEnvGetter(fn: (k: string) => string) {
  envGetter = fn;
}
const env = (k: string) => (envGetter(k) || "").trim();
/** Leer una variable de entorno (para tareas que usan otros servicios, ej. YouTube). */
export const getEnv = (k: string) => env(k);
const list = (k: string) =>
  env(k)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/* ------------------------------ configuración ------------------------------ */
const modelList = (envName: string, defaults: string[]) => {
  const custom = list(envName);
  return custom.length ? custom : defaults;
};
export const config = () => ({
  // Claude (de pago, barato) va después de las gratis: responde cuando Groq y Gemini fallan.
  order: (env("AI_PROVIDER_ORDER") || "groq,gemini,anthropic,openrouter")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ProviderId => (PROVIDERS as string[]).includes(s)),
  timeoutMs: Number(env("AI_TIMEOUT_MS")) || 45000,
  groqMaxInputTokens: Number(env("GROQ_MAX_INPUT_TOKENS")) || 5000,
  // Listas de candidatos por orden de preferencia: si uno fue retirado (404), se prueba el siguiente.
  // Con una variable de entorno puedes poner uno o varios separados por coma.
  models: {
    groq: {
      fast: modelList("GROQ_MODEL_FAST", ["openai/gpt-oss-20b", "qwen/qwen3.8-27b", "openai/gpt-oss-120b", "llama-3.1-8b-instant"]),
      smart: modelList("GROQ_MODEL_SMART", ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b", "qwen/qwen3.6-27b"]),
      vision: modelList("GROQ_MODEL_VISION", []), // se descubren (Groq retiró Llama 4 Scout)
    },
    gemini: {
      fast: modelList("GEMINI_MODEL_FAST", ["gemini-flash-lite-latest", "gemini-flash-latest"]),
      smart: modelList("GEMINI_MODEL_SMART", ["gemini-flash-latest", "gemini-flash-lite-latest"]),
    },
    anthropic: {
      fast: modelList("ANTHROPIC_MODEL", ["claude-haiku-5-5"]),
      smart: modelList("ANTHROPIC_MODEL", ["claude-haiku-5-5"]),
    },
    openrouter: {
      fast: modelList("OPENROUTER_MODEL", ["openrouter/free"]),
      smart: modelList("OPENROUTER_MODEL", ["openrouter/free"]),
    },
  },
  urls: {
    groq: env("GROQ_BASE_URL") || "https://api.groq.com/openai/v1",
    gemini: env("GEMINI_BASE_URL") || "https://generativelanguage.googleapis.com",
    anthropic: env("ANTHROPIC_BASE_URL") || "https://api.anthropic.com",
    openrouter: env("OPENROUTER_BASE_URL") || "https://openrouter.ai/api/v1",
  },
});

/** ¿Hay alguna clave configurada para ese proveedor? */
export const tieneProveedor = (p: ProviderId) => getSlots(p).length > 0;

function getSlots(provider: ProviderId): Slot[] {
  const keys: { key: string; label: string }[] = [];
  const push = (key: string, label: string) => {
    if (key && !keys.some((k) => k.key === key)) keys.push({ key, label });
  };
  if (provider === "groq") {
    push(env("GROQ_API_KEY"), "Groq principal");
    list("GROQ_API_KEYS").forEach((k, i) => push(k, `Groq extra ${i + 1}`));
  } else if (provider === "gemini") {
    push(env("GEMINI_API_KEY"), "Gemini principal");
    push(env("GEMINI_API_KEY_SECONDARY"), "Gemini secundaria");
    push(env("GEMINI_API_KEY_BACKUP"), "Gemini respaldo");
    list("GEMINI_API_KEYS").forEach((k, i) => push(k, `Gemini extra ${i + 1}`));
  } else if (provider === "anthropic") {
    push(env("ANTHROPIC_API_KEY"), "Claude principal");
    push(env("CLAUDE_API_KEY"), "Claude");
  } else {
    push(env("OPENROUTER_API_KEY"), "OpenRouter principal");
    list("OPENROUTER_API_KEYS").forEach((k, i) => push(k, `OpenRouter extra ${i + 1}`));
  }
  return keys.map((k, i) => ({ id: `${provider}#${i}`, provider, key: k.key, label: k.label }));
}

/* ------------------------------ estado (memoria) ------------------------------ */
const cooldown = new Map<string, { until: number; reason: string }>();
const usage = new Map<string, { ok: number; fail: number; last?: string }>();
const cache = new Map<string, { exp: number; val: AiResult }>();
const CACHE_MAX = 300;

function isCooling(id: string) {
  const c = cooldown.get(id);
  if (!c) return false;
  if (c.until <= Date.now()) {
    cooldown.delete(id);
    return false;
  }
  return true;
}
const cool = (id: string, ms: number, reason: string) => cooldown.set(id, { until: Date.now() + ms, reason });
const bump = (provider: string, ok: boolean, note?: string) => {
  const u = usage.get(provider) || { ok: 0, fail: 0 };
  if (ok) u.ok++;
  else u.fail++;
  if (note) u.last = note;
  usage.set(provider, u);
};

export function aiStatus() {
  const cfg = config();
  return {
    order: cfg.order,
    providers: PROVIDERS.map((p) => {
      const slots = getSlots(p);
      return {
        provider: p,
        keys: slots.length,
        configured: slots.length > 0,
        models: cfg.models[p],
        cooling: slots
          .filter((s) => isCooling(s.id))
          .map((s) => ({ key: s.label, seconds: Math.ceil((cooldown.get(s.id)!.until - Date.now()) / 1000), reason: cooldown.get(s.id)!.reason })),
        usage: usage.get(p) || { ok: 0, fail: 0 },
      };
    }),
    // voz: Google Cloud (Chirp 3 HD, 1 M de caracteres gratis al mes) primero; si no, Gemini
    voz: {
      deepgram: { configured: !!env("DEEPGRAM_API_KEY"), cooling: isCooling("deepgram-tts") ? cooldown.get("deepgram-tts")!.reason : null, usage: usage.get("deepgram-tts") || { ok: 0, fail: 0 } },
      google: { configured: !!env("GOOGLE_TTS_API_KEY"), cooling: isCooling("google-tts") ? cooldown.get("google-tts")!.reason : null, usage: usage.get("google-tts") || { ok: 0, fail: 0 } },
      gemini: { keys: getSlots("gemini").length },
    },
  };
}
/** Solo para pruebas. */
export function _resetAiState() {
  cooldown.clear();
  usage.clear();
  cache.clear();
  discovered.gemini = undefined;
  discovered.groqVision = undefined;
}

/* ------------------------------ utilidades ------------------------------ */
export function estimateTokens(req: AiRequest): number {
  let chars = (req.system || "").length + (req.reference || "").length;
  for (const m of req.messages)
    for (const p of m.parts) {
      if ("text" in p) chars += p.text.length;
      else chars += 1500; // imagen ≈ costo fijo aproximado
    }
  return Math.ceil(chars / 3.6);
}
/**
 * Achica un pedido para que quepa en el plan gratis de Groq (≈5000 tokens de entrada):
 * 1) quita los mensajes más antiguos de la conversación (deja siempre la última pregunta),
 * 2) acorta las respuestas antiguas que queden,
 * 3) si aún no cabe, recorta el medio del último mensaje (las fuentes), dejando la pregunta completa al final.
 */
export function fitRequest(req: AiRequest, maxTokens: number): AiRequest {
  const sys = req.systemCompact || req.system || "";
  const fits = (msgs: AiMessage[]) => estimateTokens({ ...req, system: sys, messages: msgs }) <= maxTokens;
  let msgs = req.messages.map((m) => ({ ...m, parts: [...m.parts] }));
  if (fits(msgs)) return req;
  while (msgs.length > 1 && !fits(msgs)) msgs = msgs.slice(1);
  if (msgs[0]?.role === "assistant" && msgs.length > 1) msgs = msgs.slice(1);
  if (!fits(msgs))
    msgs = msgs.map((m, i) =>
      i === msgs.length - 1 ? m : { ...m, parts: m.parts.map((p) => ("text" in p && p.text.length > 600 ? { text: p.text.slice(0, 600) + " […]" } : p)) },
    );
  if (!fits(msgs)) {
    const last = msgs[msgs.length - 1];
    const others = estimateTokens({ ...req, system: sys, messages: msgs.slice(0, -1) });
    let budget = Math.max(800, Math.floor((maxTokens - others) * 3.6) - 200);
    last.parts = last.parts.map((p) => {
      if (!("text" in p) || p.text.length <= budget) return p;
      const tail = Math.min(1500, Math.floor(budget / 3)); // la pregunta va al final: se conserva entera
      const t = p.text.slice(0, budget - tail - 20) + "\n[…]\n" + p.text.slice(-tail);
      budget = 0;
      return { text: t };
    });
  }
  return { ...req, messages: msgs };
}
const hasPdf = (r: AiRequest) => r.messages.some((m) => m.parts.some((p) => "inline" in p && p.inline.mime === "application/pdf"));
const images = (r: AiRequest) => r.messages.flatMap((m) => m.parts.filter((p): p is { inline: { mime: string; data: string } } => "inline" in p && p.inline.mime.startsWith("image/")));

/** Extrae JSON aunque venga con ```json … ``` o texto alrededor. */
export function parseJsonLoose<T = any>(text: string, fallback: T): T {
  if (!text) return fallback;
  const clean = text.replace(/^﻿/, "").trim();
  try {
    return JSON.parse(clean);
  } catch {}
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {}
  }
  const first = clean.search(/[\[{]/);
  const last = Math.max(clean.lastIndexOf("}"), clean.lastIndexOf("]"));
  if (first >= 0 && last > first) {
    try {
      return JSON.parse(clean.slice(first, last + 1));
    } catch {}
  }
  return fallback;
}

async function timedFetch(url: string, init: RequestInit, ms: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function ensureOk(res: Response) {
  if (res.ok) return;
  const body = await res.text().catch(() => "");
  const ra = Number(res.headers.get("retry-after"));
  throw new AiHttpError(res.status, body, Number.isFinite(ra) && ra > 0 ? ra : undefined);
}

/* ------------------------------ llamadas por proveedor ------------------------------ */
function openaiBody(model: string, req: AiRequest, system: string | undefined) {
  const msgs: any[] = [];
  if (system) msgs.push({ role: "system", content: system });
  for (const m of req.messages) {
    const imgs = m.parts.filter((p): p is { inline: { mime: string; data: string } } => "inline" in p && p.inline.mime.startsWith("image/"));
    const text = m.parts.filter((p): p is { text: string } => "text" in p).map((p) => p.text).join("\n");
    if (imgs.length && m.role === "user") {
      msgs.push({
        role: "user",
        content: [{ type: "text", text: text || "Analiza la imagen." }, ...imgs.map((i) => ({ type: "image_url", image_url: { url: `data:${i.inline.mime};base64,${i.inline.data}` } }))],
      });
    } else {
      msgs.push({ role: m.role, content: text });
    }
  }
  const reasoning = /gpt-oss/i.test(model);
  // Los modelos de razonamiento gastan tokens "pensando": se limita el esfuerzo y se deja margen para la respuesta
  const body: any = { model, messages: msgs, temperature: req.temperature ?? 0.4, max_tokens: (req.maxTokens ?? 2048) + (reasoning ? 1200 : 0) };
  if (reasoning) body.reasoning_effort = req.reasoning ?? (req.thinking ? "high" : req.tier === "fast" ? "low" : "medium");
  if (req.json) body.response_format = { type: "json_object" };
  return body;
}

async function callOpenAICompat(base: string, key: string, model: string, req: AiRequest, system: string | undefined, extraHeaders: Record<string, string> = {}) {
  const body = openaiBody(model, req, system);
  const send = (b: any) =>
    timedFetch(
      `${base}/chat/completions`,
      { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...extraHeaders }, body: JSON.stringify(b) },
      req.timeoutMs || config().timeoutMs
    );
  let res = await send(body);
  if (res.status === 400 && body.response_format) {
    // Algunos modelos no aceptan el modo JSON: se reintenta sin él (el parser tolera el texto)
    const txt = await res.clone().text().catch(() => "");
    if (/response_format|json/i.test(txt)) {
      delete body.response_format;
      res = await send(body);
    }
  }
  await ensureOk(res);
  const data: any = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new AiHttpError(502, "Respuesta vacía del modelo");
  // Algunos modelos de razonamiento devuelven <think>…</think>
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

/** Lee un flujo SSE ("data: …" por línea) y entrega cada evento JSON. */
async function readSse(res: Response, onEvent: (ev: any) => void, ctl: AbortController, arm: (ms: number) => void) {
  if (!res.body) throw new AiHttpError(502, "Sin respuesta en vivo");
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    arm(30000); // si se queda 30 s sin enviar nada, se corta
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      let ev: any;
      try {
        ev = JSON.parse(data);
      } catch {
        continue;
      }
      onEvent(ev);
    }
  }
  void ctl;
}

function idleTimer() {
  const ctl = new AbortController();
  let t: any;
  return { ctl, arm: (ms: number) => (clearTimeout(t), (t = setTimeout(() => ctl.abort(), ms))), stop: () => clearTimeout(t) };
}

/** Groq/OpenRouter "en vivo". Oculta los bloques <think>…</think> de algunos modelos. */
async function streamOpenAICompat(base: string, key: string, model: string, req: AiRequest, system: string | undefined, onText: (t: string) => void, extraHeaders: Record<string, string> = {}) {
  const body = { ...openaiBody(model, req, system), stream: true };
  delete body.response_format;
  const { ctl, arm, stop } = idleTimer();
  arm(req.timeoutMs || 20000);
  try {
    const res = await fetch(`${base}/chat/completions`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...extraHeaders }, body: JSON.stringify(body), signal: ctl.signal });
    await ensureOk(res);
    let raw = "",
      shown = "",
      sent = 0;
    await readSse(
      res,
      (ev) => {
        if (ev.error) throw new AiHttpError(500, JSON.stringify(ev.error));
        const d = ev.choices?.[0]?.delta?.content;
        if (typeof d !== "string" || !d) return;
        raw += d;
        // lo visible = sin bloques <think>; si hay uno abierto, se espera a que cierre
        let vis = raw.replace(/<think>[\s\S]*?<\/think>/g, "");
        const open = vis.indexOf("<think>");
        if (open >= 0) vis = vis.slice(0, open);
        else if ("<think>".startsWith(vis.trimStart().slice(0, 7)) && vis.trim().length < 7) return; // podría empezar un <think>
        const lead = sent === 0 ? vis.replace(/^\s+/, "") : vis;
        const offset = vis.length - lead.length;
        if (offset + sent < vis.length) {
          const piece = vis.slice(offset + sent);
          shown += piece;
          onText(piece);
          sent = vis.length - offset;
        }
      },
      ctl,
      arm,
    );
    const out = raw.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    if (!out) throw new AiHttpError(502, "Respuesta vacía del modelo");
    if (out.startsWith(shown.trim()) && out.length > shown.trim().length) onText(out.slice(shown.trim().length)); // lo que quedó retenido
    return out;
  } finally {
    stop();
  }
}

function anthropicBody(model: string, req: AiRequest, system: string | undefined) {
  const messages = req.messages
    .map((m) => ({
      role: m.role,
      content: m.parts
        .filter((p) => !("text" in p) || p.text.trim())
        .map((p) =>
          "text" in p
            ? { type: "text", text: p.text }
            : p.inline.mime === "application/pdf"
              ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: p.inline.data } }
              : { type: "image", source: { type: "base64", media_type: p.inline.mime, data: p.inline.data } },
        ),
    }))
    .filter((m) => m.content.length);
  const sys: any[] = [];
  const sysText = (system || "") + (req.json ? "\n\nResponde SOLO con JSON válido, sin texto antes ni después." : "");
  if (sysText.trim()) sys.push({ type: "text", text: sysText });
  // El material largo va aparte y en caché: si siguen preguntando sobre la misma app, se cobra ~10 %
  if (req.reference) sys.push({ type: "text", text: req.reference, cache_control: { type: "ephemeral" } });
  const think = !!req.thinking;
  const body: any = {
    model,
    max_tokens: (req.maxTokens ?? 2048) + (think ? 4096 : 0),
    messages,
    thinking: think ? { type: "adaptive" } : { type: "disabled" }, // sin "pensar" = responde rápido
    output_config: { effort: think ? "high" : "low" }, // "low" = responde más rápido; el modo "pensar a fondo" usa "high"
  };
  if (sys.length) body.system = sys;
  if (!think) body.temperature = req.temperature ?? 0.4;
  return body;
}
const anthropicHeaders = (key: string) => ({ "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" });
const stripAnthropicExtras = (body: any) => {
  delete body.thinking;
  delete body.output_config;
  delete body.temperature;
};

async function callAnthropic(base: string, key: string, model: string, req: AiRequest, system: string | undefined) {
  const body = anthropicBody(model, req, system);
  const post = () =>
    timedFetch(
      `${base}/v1/messages`,
      { method: "POST", headers: anthropicHeaders(key), body: JSON.stringify(body) },
      req.timeoutMs || config().timeoutMs,
    );
  let res = await post();
  if (res.status === 400) {
    // Si el modelo no acepta alguno de los ajustes, se reintenta con lo básico
    const txt = await res.clone().text().catch(() => "");
    if (/thinking|effort|output_config|temperature/i.test(txt)) {
      stripAnthropicExtras(body);
      res = await post();
    }
  }
  await ensureOk(res);
  const data: any = await res.json();
  const text = (data?.content || []).filter((b: any) => b?.type === "text").map((b: any) => b.text).join("");
  if (!text.trim()) throw new AiHttpError(502, `Respuesta ${data?.stop_reason || "vacía"}`);
  return text.trim();
}

/**
 * Claude "en vivo": va entregando el texto a medida que lo escribe (onText recibe cada trozo nuevo).
 * Si se corta antes de escribir nada, lanza el error para que se pruebe otra IA.
 */
async function streamAnthropic(base: string, key: string, model: string, req: AiRequest, system: string | undefined, onText: (t: string) => void) {
  const body = { ...anthropicBody(model, req, system), stream: true };
  const { ctl, arm, stop } = idleTimer();
  const post = () => fetch(`${base}/v1/messages`, { method: "POST", headers: anthropicHeaders(key), body: JSON.stringify(body), signal: ctl.signal });
  arm(req.timeoutMs || 20000); // hasta que empiece a responder
  try {
    let res = await post();
    if (res.status === 400) {
      const txt = await res.clone().text().catch(() => "");
      if (/thinking|effort|output_config|temperature/i.test(txt)) {
        stripAnthropicExtras(body);
        res = await post();
      }
    }
    await ensureOk(res);
    let out = "";
    await readSse(
      res,
      (ev) => {
        if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta" && ev.delta.text) {
          out += ev.delta.text;
          onText(ev.delta.text);
        } else if (ev.type === "error") throw new AiHttpError(ev.error?.type === "overloaded_error" ? 529 : 500, JSON.stringify(ev.error || ev));
      },
      ctl,
      arm,
    );
    if (!out.trim()) throw new AiHttpError(502, "Respuesta vacía");
    return out.trim();
  } finally {
    stop();
  }
}

/**
 * Como generate(), pero "en vivo": Claude y Groq entregan el texto a medida que lo escriben (Gemini, de una vez).
 * Si una IA falla antes de escribir, se prueba la siguiente; si ya escribió parte, no se mezcla con otra.
 */
export function generateStream(req: AiRequest, onText: (t: string) => void): Promise<AiResult> {
  return generate(req, onText);
}

async function callGemini(base: string, key: string, model: string, req: AiRequest, system: string | undefined) {
  const contents = req.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: m.parts.map((p) => ("text" in p ? { text: p.text } : { inlineData: { mimeType: p.inline.mime, data: p.inline.data } })),
  }));
  const g3 = !/2\.5/.test(model) && /gemini-(\d|flash-latest|flash-lite-latest)/.test(model) && !/gemini-[12]\./.test(model);
  // Gemini 3+ cuenta lo que "piensa" dentro del límite de la respuesta: se deja margen para que no se corte
  const generationConfig: any = { temperature: req.temperature ?? 0.4, maxOutputTokens: (req.maxTokens ?? 4096) + (g3 ? (req.thinking ? 4096 : 1024) : 0) };
  if (req.json) generationConfig.responseMimeType = "application/json";
  if (/2\.5/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: req.thinking ? 2048 : 0 };
  else if (g3) generationConfig.thinkingConfig = { thinkingLevel: req.thinking ? "high" : "minimal" }; // Gemini 3+: pensar lo mínimo = respuesta rápida
  const body: any = { contents, generationConfig };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const post = () =>
    timedFetch(
      `${base}/v1beta/models/${model}:generateContent`,
      { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body) },
      req.timeoutMs || (req.thinking ? config().timeoutMs : Math.min(config().timeoutMs, 20000)),
    );
  let res = await post();
  // Si el modelo no acepta ese nivel de razonamiento: se prueba "low" y, si tampoco, sin indicarlo
  for (const next of ["low", null] as const) {
    if (res.status !== 400 || !generationConfig.thinkingConfig) break;
    const txt = await res.clone().text().catch(() => "");
    if (!/think/i.test(txt)) break;
    if (next && generationConfig.thinkingConfig.thinkingLevel && generationConfig.thinkingConfig.thinkingLevel !== next) generationConfig.thinkingConfig = { thinkingLevel: next };
    else delete generationConfig.thinkingConfig;
    res = await post();
  }
  await ensureOk(res);
  const data: any = await res.json();
  const parts: any[] = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
  if (!text.trim()) {
    const why = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "vacía";
    throw new AiHttpError(502, `Respuesta ${why}`);
  }
  return text.trim();
}

/* ------------------------------ elegibilidad (enrutado por tamaño) ------------------------------ */
/* ------------------------------ modelos disponibles (se preguntan a Google y Groq) ------------------------------
 * Google y Groq retiran modelos cada pocos meses. En vez de depender de nombres fijos, se pide la lista
 * de modelos que existen hoy y se eligen los más nuevos. Se guarda 6 horas. Las variables de entorno mandan. */
const discovered: { gemini?: { smart: string[]; fast: string[]; at: number }; groqVision?: { list: string[]; at: number } } = {};
const verOf = (id: string) => (id.match(/(\d+(?:\.\d+)?)/)?.[1] ? parseFloat(id.match(/(\d+(?:\.\d+)?)/)![1]) : 0);

async function discoverGemini(): Promise<void> {
  const d = discovered.gemini;
  if (d && Date.now() - d.at < 6 * 3600_000) return;
  const slot = getSlots("gemini")[0];
  if (!slot) return;
  try {
    const res = await timedFetch(`${config().urls.gemini}/v1beta/models?pageSize=200`, { headers: { "x-goog-api-key": slot.key } }, 6000);
    if (!res.ok) throw new Error(String(res.status));
    const j: any = await res.json();
    const ids: string[] = (j.models || [])
      .filter((m: any) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m: any) => String(m.name).replace(/^models\//, ""))
      .filter((id: string) => /^gemini-[\d.]+-flash/.test(id) && !/tts|image|live|audio|embedding|robotics|computer|thinking-exp|exp-\d/i.test(id));
    const rank = (a: string, b: string) => verOf(b) - verOf(a) || Number(/preview/.test(a)) - Number(/preview/.test(b)) || a.length - b.length;
    const lite = ids.filter((id) => /lite/.test(id)).sort(rank);
    const full = ids.filter((id) => !/lite/.test(id)).sort(rank);
    discovered.gemini = { smart: [...full.slice(0, 2), "gemini-flash-latest", ...lite.slice(0, 1), "gemini-flash-lite-latest"], fast: [...lite.slice(0, 2), "gemini-flash-lite-latest", ...full.slice(0, 1)], at: Date.now() };
  } catch {
    discovered.gemini = { smart: ["gemini-flash-latest", "gemini-flash-lite-latest"], fast: ["gemini-flash-lite-latest", "gemini-flash-latest"], at: Date.now() - 5 * 3600_000 };
  }
}

async function discoverGroqVision(): Promise<void> {
  const d = discovered.groqVision;
  if (d && Date.now() - d.at < 6 * 3600_000) return;
  const slot = getSlots("groq")[0];
  if (!slot) return;
  try {
    const res = await timedFetch(`${config().urls.groq}/models`, { headers: { Authorization: `Bearer ${slot.key}` } }, 6000);
    if (!res.ok) throw new Error(String(res.status));
    const j: any = await res.json();
    const ids: string[] = (j.data || []).filter((m: any) => m.active !== false).map((m: any) => String(m.id));
    const vision = ids.filter((id) => /vision|scout|maverick|llama-4|-vl\b|vl-|gemma-?3|llava|pixtral/i.test(id) && !/guard|whisper|tts|orpheus/i.test(id)).sort((a, b) => verOf(b) - verOf(a));
    discovered.groqVision = { list: vision, at: Date.now() };
  } catch {
    discovered.groqVision = { list: [], at: Date.now() - 5 * 3600_000 };
  }
}

/** Modelos de Gemini a usar: los de la variable de entorno, o los más nuevos que Google ofrece hoy. */
function geminiModels(tier: "fast" | "smart"): string[] {
  const custom = list(tier === "fast" ? "GEMINI_MODEL_FAST" : "GEMINI_MODEL_SMART");
  if (custom.length) return custom;
  return discovered.gemini?.[tier]?.length ? Array.from(new Set(discovered.gemini[tier])) : config().models.gemini[tier];
}
function groqVisionModels(): string[] {
  const custom = list("GROQ_MODEL_VISION");
  if (custom.length) return custom;
  return discovered.groqVision ? discovered.groqVision.list : config().models.groq.vision;
}

function pickModels(provider: ProviderId, req: AiRequest): string[] | null {
  const cfg = config();
  const tier = req.tier || "smart";
  const imgs = images(req);
  if (provider === "groq") {
    if (hasPdf(req)) return null;
    if (imgs.length) {
      const bytes = imgs.reduce((n, i) => n + i.inline.data.length * 0.75, 0);
      if (imgs.length > 5 || bytes > 3_500_000) return null;
      const vm = groqVisionModels();
      return vm.length ? vm : null;
    }
    if (estimateTokens({ ...req, system: req.systemCompact || req.system }) > cfg.groqMaxInputTokens) return null;
    return cfg.models.groq[tier];
  }
  if (provider === "anthropic") return cfg.models.anthropic[tier]; // lee texto, imágenes y PDFs; 1 M de tokens
  if (provider === "openrouter") {
    if (hasPdf(req) || imgs.length) return null;
    if (estimateTokens(req) > 20000) return null;
    return cfg.models.openrouter[tier];
  }
  return geminiModels(tier);
}

/* ------------------------------ generación con failover ------------------------------ */
export async function generate(req: AiRequest, onText?: (t: string) => void): Promise<AiResult> {
  if (req.cacheKey) {
    const hit = cache.get(req.cacheKey);
    if (hit && hit.exp > Date.now()) return { ...hit.val, cached: true };
  }
  const cfg = config();
  const attempts: string[] = [];
  let anyConfigured = false;
  let soonest = 60;
  await Promise.all([getSlots("gemini").length ? discoverGemini() : null, getSlots("groq").length && images(req).length ? discoverGroqVision() : null]);

  const base = cfg.order.filter((p) => !req.exclude?.includes(p));
  const order = req.prefer && base.includes(req.prefer) ? [req.prefer, ...base.filter((p) => p !== req.prefer)] : base;
  for (const provider of order) {
    const slots = getSlots(provider);
    if (!slots.length) continue;
    anyConfigured = true;
    const candidates = pickModels(provider, req);
    if (!candidates) {
      attempts.push(`${provider}: omitido (el pedido no cabe en el plan gratis)`);
      continue;
    }
    for (const slot of slots) {
      if (isCooling(slot.id)) {
        const c = cooldown.get(slot.id)!;
        soonest = Math.min(soonest, Math.max(1, Math.ceil((c.until - Date.now()) / 1000)));
        attempts.push(`${slot.label}: en pausa (${c.reason})`);
        continue;
      }
      for (const model of candidates) {
        const mid = `${provider}:${model}`; // un modelo retirado lo está para todas las keys
        if (isCooling(mid)) {
          attempts.push(`${model}: no disponible (se omite)`);
          continue;
        }
        const quotaId = `${slot.id}:${model}`;
        if (isCooling(quotaId)) {
          const c = cooldown.get(quotaId)!;
          soonest = Math.min(soonest, Math.max(1, Math.ceil((c.until - Date.now()) / 1000)));
          attempts.push(`${model}: en pausa (${c.reason})`);
          continue;
        }
        let wrote = false;
        const emit = onText
          ? (t: string) => {
              wrote = true;
              onText(t);
            }
          : undefined;
        try {
          let text: string;
          const withRef = (sys?: string) => (req.reference ? `${sys || ""}\n\n${req.reference}`.trim() : sys);
          if (provider === "gemini") text = await callGemini(cfg.urls.gemini, slot.key, model, req, withRef(req.system));
          else if (provider === "anthropic")
            text = emit ? await streamAnthropic(cfg.urls.anthropic, slot.key, model, req, req.system, emit) : await callAnthropic(cfg.urls.anthropic, slot.key, model, req, req.system);
          else if (provider === "groq")
            text = emit
              ? await streamOpenAICompat(cfg.urls.groq, slot.key, model, req, req.systemCompact || req.system, emit)
              : await callOpenAICompat(cfg.urls.groq, slot.key, model, req, req.systemCompact || req.system);
          else text = await callOpenAICompat(cfg.urls.openrouter, slot.key, model, req, req.systemCompact || req.system, { "X-Title": "Portal Medico Sophia" });
          if (onText && !wrote) onText(text);
          bump(provider, true);
          const result: AiResult = { text, provider, model };
          if (req.cacheKey) {
            if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
            cache.set(req.cacheKey, { exp: Date.now() + (req.cacheTtlMs ?? 6 * 3600_000), val: result });
          }
          return result;
        } catch (err: any) {
          const status = err instanceof AiHttpError ? err.status : 0;
          const body = err instanceof AiHttpError ? err.body.toLowerCase() : String(err?.message || err).toLowerCase();
          bump(provider, false, `${status || "red"}`);
          attempts.push(`${slot.label} (${model}): ${status || "sin respuesta"}`);
          if (wrote) throw new AiUnavailableError("La respuesta se cortó a la mitad. Intenta de nuevo.", attempts, 5);
          if (status === 404 || /model_not_found|does not exist|decommissioned|no longer supported/.test(body)) {
            cool(mid, 6 * 3600_000, "modelo no disponible");
            console.warn(`⚠️ ${provider}: el modelo "${model}" ya no está disponible; se prueba el siguiente.`);
            continue; // siguiente modelo candidato
          }
          if (status === 429) {
            const daily = /per day|daily|rpd|tpd|quota|exceeded your current/.test(body);
            const ms = daily ? 30 * 60_000 : Math.max(5, err.retryAfterSec ?? 60) * 1000;
            // La cuota es de ESE modelo: se pausa solo él y se prueba el siguiente (cada uno tiene su propia cuota)
            cool(`${slot.id}:${model}`, ms, daily ? "cuota diaria" : "límite por minuto");
            soonest = Math.min(soonest, Math.ceil(ms / 1000));
            continue;
          } else if (provider === "anthropic" && /credit balance|billing|insufficient/.test(body)) {
            cool(slot.id, 3600_000, "sin créditos");
            console.error(`⚠️ ${slot.label}: se acabaron los créditos. Recarga en platform.claude.com.`);
          } else if (status === 401 || status === 403) {
            cool(slot.id, 3600_000, "key inválida o sin permiso");
            console.error(`⚠️ ${slot.label}: key rechazada (${status}). Revísala en el panel del proveedor.`);
          } else if (status === 413 || status === 400 || /too large|reduce your message|context length|maximum context/.test(body)) {
            // no cabe / pedido no válido para este modelo: probar el siguiente modelo o proveedor sin penalizar
            continue;
          } else {
            // Modelo saturado (503), caído o lento: se pausa SOLO ese modelo y se prueba el siguiente de la misma key
            const slow = err?.name === "AbortError" || status === 0;
            cool(mid, slow ? 20 * 60_000 : status === 503 ? 2 * 60_000 : 60_000, slow ? "lento" : status >= 500 ? "saturado" : "sin respuesta");
            continue;
          }
          break; // la key quedó en pausa o falló: pasar a la siguiente key/proveedor
        }
      }
    }
  }
  // Último recurso: el pedido era muy largo para Groq y ninguna otra IA respondió → se achica y se intenta en Groq
  const groqSlots = getSlots("groq").filter((s) => !isCooling(s.id));
  if (groqSlots.length && !hasPdf(req) && !images(req).length && estimateTokens({ ...req, system: req.systemCompact || req.system }) > cfg.groqMaxInputTokens) {
    const fitted = fitRequest({ ...req, reference: undefined }, cfg.groqMaxInputTokens);
    for (const slot of groqSlots)
      for (const model of cfg.models.groq[req.tier || "smart"]) {
        if (isCooling(`groq:${model}`) || isCooling(`${slot.id}:${model}`)) continue;
        try {
          const text = await callOpenAICompat(cfg.urls.groq, slot.key, model, fitted, fitted.systemCompact || fitted.system);
          onText?.(text);
          bump("groq", true);
          return { text, provider: "groq", model };
        } catch (err: any) {
          const status = err instanceof AiHttpError ? err.status : 0;
          bump("groq", false, `${status || "red"}`);
          attempts.push(`${slot.label} (${model}, achicado): ${status || "sin respuesta"}`);
          if (status === 429) cool(`${slot.id}:${model}`, Math.max(5, err.retryAfterSec ?? 60) * 1000, "límite por minuto");
          if (status === 401 || status === 403) break;
        }
      }
  }
  if (!anyConfigured)
    throw new AiUnavailableError("No hay ninguna IA configurada. Agrega GROQ_API_KEY y/o GEMINI_API_KEY (ambas tienen plan gratis).", attempts, 0);
  throw new AiUnavailableError("Las IAs gratuitas están ocupadas o sin cuota por ahora. Intenta de nuevo en un momento.", attempts, soonest);
}


/* ============================================================================
 * VOZ: transcripción con Whisper de Groq (gratis y muy rápido)
 * ========================================================================== */
export async function transcribeAudio(bytes: Uint8Array, mime = "audio/wav", opts: { language?: string; prompt?: string } = {}): Promise<{ text: string; model: string }> {
  const cfg = config();
  const slots = getSlots("groq").filter((s) => !isCooling(s.id));
  const dkey = env("DEEPGRAM_API_KEY");
  if (!slots.length && !dkey) throw new AiUnavailableError("Para hablar con Cinnabot hace falta la clave de Groq (GROQ_API_KEY).", ["groq: sin clave"], 0);
  const models = modelList("GROQ_MODEL_STT", ["whisper-large-v3-turbo", "whisper-large-v3"]);
  const attempts: string[] = [];
  // respaldo: Deepgram Nova-3 (si Groq llegó a su límite gratis o no responde)
  const deepgram = async () => {
    if (!dkey || isCooling("deepgram-stt")) return null;
    try {
      const base = env("DEEPGRAM_BASE_URL") || "https://api.deepgram.com";
      const res = await timedFetch(`${base}/v1/listen?model=nova-3&language=${encodeURIComponent(opts.language || "es")}&smart_format=true&punctuate=true`, { method: "POST", headers: { Authorization: `Token ${dkey}`, "Content-Type": mime }, body: bytes }, 20000);
      if (!res.ok) {
        attempts.push(`deepgram (nova-3): ${res.status}`);
        cool("deepgram-stt", res.status === 402 || res.status === 401 || res.status === 403 ? 3600_000 : 60_000, `deepgram ${res.status}`);
        return null;
      }
      const j: any = await res.json();
      bump("deepgram-stt", true);
      return { text: String(j?.results?.channels?.[0]?.alternatives?.[0]?.transcript || "").trim(), model: "deepgram-nova-3" };
    } catch (e: any) {
      attempts.push(`deepgram: ${e?.name === "AbortError" ? "tardó demasiado" : "sin respuesta"}`);
      return null;
    }
  };
  for (const slot of slots)
    for (const model of models) {
      if (isCooling(`${slot.id}:${model}`)) continue;
      try {
        const fd = new FormData();
        const ext = mime.includes("webm") ? "webm" : mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "m4a" : "wav";
        fd.append("file", new Blob([bytes], { type: mime }), `voz.${ext}`);
        fd.append("model", model);
        fd.append("language", opts.language || "es");
        fd.append("temperature", "0");
        fd.append("response_format", "json");
        if (opts.prompt) fd.append("prompt", opts.prompt.slice(0, 600));
        const res = await timedFetch(`${cfg.urls.groq}/audio/transcriptions`, { method: "POST", headers: { Authorization: `Bearer ${slot.key}` }, body: fd }, 30000);
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          attempts.push(`${slot.label} (${model}): ${res.status}`);
          if (res.status === 429) cool(`${slot.id}:${model}`, 30000, "límite de voz");
          if (res.status === 401 || res.status === 403) break;
          if (res.status === 400 && /audio|file|short/i.test(txt)) return { text: "", model };
          continue;
        }
        const j: any = await res.json();
        bump("groq", true);
        return { text: String(j.text || "").trim(), model };
      } catch (e: any) {
        attempts.push(`${slot.label} (${model}): ${e?.name === "AbortError" ? "tardó demasiado" : "sin respuesta"}`);
      }
    }
  const dg = await deepgram();
  if (dg) return dg;
  throw new AiUnavailableError("No pude escuchar el audio ahora. Intenta de nuevo en un momento.", attempts, 5);
}


/* ============================================================================
 * VOZ: Cinnabot habla con una voz humana (Gemini TTS). Devuelve PCM 16 bits mono.
 * Si no hay clave de Gemini o se acabó la cuota, el navegador usa su voz de sistema.
 * ========================================================================== */
export const TTS_VOICES = ["Leda", "Aoede", "Achernar", "Sulafat", "Despina", "Callirrhoe", "Kore", "Vindemiatrix"];
/**
 * Voz de Google Cloud Text-to-Speech (Chirp 3 HD): las mismas voces que Gemini (Leda, Aoede, Kore…),
 * con 1 millón de caracteres gratis al mes. Necesita GOOGLE_TTS_API_KEY (proyecto con facturación activada).
 */
async function googleCloudTts(text: string, voice: string, key: string) {
  const res = await timedFetch(
    `${env("GOOGLE_TTS_BASE_URL") || "https://texttospeech.googleapis.com"}/v1/text:synthesize?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: { text: text.slice(0, 4500) },
        voice: { languageCode: "es-US", name: `es-US-Chirp3-HD-${voice}` },
        audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000 },
      }),
    },
    20000,
  );
  if (!res.ok) throw new AiHttpError(res.status, await res.text().catch(() => ""));
  const data: any = await res.json();
  if (!data?.audioContent) throw new AiHttpError(502, "sin audio");
  // viene como WAV: se quita la cabecera para entregar PCM igual que Gemini
  const bin = atob(data.audioContent);
  const at = bin.slice(0, 200).indexOf("data");
  const pcm = bin.startsWith("RIFF") && at >= 0 ? bin.slice(at + 8) : bin;
  return btoa(pcm);
}

/** Voces femeninas en español de Deepgram Aura-2 (la elegida por defecto: Selena, latinoamericana). */
export const DG_VOICES = ["selena", "olivia", "estrella", "celeste", "gloria", "antonia", "diana", "carina", "agustina", "silvia"];

/** Bytes → base64 sin reventar la memoria con audios largos. */
function bytesToB64(buf: Uint8Array) {
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Voz de Deepgram (Aura-2 en español): natural y sin límite diario; se paga con los créditos de regalo (200 USD).
 * Necesita DEEPGRAM_API_KEY.
 */
async function deepgramTts(text: string, voice: string, key: string) {
  const v = DG_VOICES.includes(voice) ? voice : "selena";
  const base = env("DEEPGRAM_BASE_URL") || "https://api.deepgram.com";
  const res = await timedFetch(
    `${base}/v1/speak?model=aura-2-${v}-es&encoding=linear16&sample_rate=24000&container=none`,
    { method: "POST", headers: { Authorization: `Token ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 1990) }) },
    20000,
  );
  if (!res.ok) throw new AiHttpError(res.status, await res.text().catch(() => ""));
  let buf = new Uint8Array(await res.arrayBuffer());
  // por si viene como WAV: se quita la cabecera
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) {
    for (let i = 12; i < Math.min(buf.length - 8, 512); i++)
      if (buf[i] === 0x64 && buf[i + 1] === 0x61 && buf[i + 2] === 0x74 && buf[i + 3] === 0x61) {
        buf = buf.subarray(i + 8);
        break;
      }
  }
  if (buf.length < 100) throw new AiHttpError(502, "sin audio");
  return { audio: bytesToB64(buf), voice: v };
}

export async function synthesizeSpeech(text: string, voice = "Leda", style = "", startSlot = 0, dgVoice = "", useDeepgram = true): Promise<{ audio: string; mime: string; model: string; voice: string }> {
  const cfg = config();
  const dkey = env("DEEPGRAM_API_KEY");
  if (dkey && useDeepgram && !isCooling("deepgram-tts")) {
    try {
      const r = await deepgramTts(text, dgVoice || "selena", dkey);
      bump("deepgram-tts", true);
      return { audio: r.audio, mime: "audio/L16;rate=24000", model: "aura-2", voice: r.voice };
    } catch (e: any) {
      const st = e instanceof AiHttpError ? e.status : 0;
      const body = e instanceof AiHttpError ? e.body.toLowerCase() : "";
      bump("deepgram-tts", false, `${st || "red"}`);
      // sin créditos / clave mala: se pausa harto; saturado: un minuto. Mientras, sigue la voz de Gemini.
      const why = st === 402 || /credit|balance|insufficient/.test(body) ? "sin créditos" : st === 401 || st === 403 ? "clave inválida" : st === 429 ? "límite por minuto" : `error ${st || "de red"}`;
      cool("deepgram-tts", why === "sin créditos" || why === "clave inválida" ? 3600_000 : 60_000, why);
      console.warn("Voz de Deepgram no disponible:", st, body.slice(0, 200));
    }
  }
  const gkey = env("GOOGLE_TTS_API_KEY");
  if (gkey && !isCooling("google-tts")) {
    const v = TTS_VOICES.includes(voice) ? voice : "Leda";
    try {
      const audio = await googleCloudTts(text, v, gkey);
      bump("google-tts", true);
      return { audio, mime: "audio/L16;rate=24000", model: "chirp3-hd", voice: v };
    } catch (e: any) {
      const st = e instanceof AiHttpError ? e.status : 0;
      // sin permiso / sin facturación / cuota: se pausa un rato y se usa la voz de Gemini
      cool("google-tts", st === 403 || st === 401 || st === 429 ? 30 * 60_000 : 60_000, `voz Google ${st || "sin respuesta"}`);
      console.warn("Voz de Google Cloud no disponible:", st, e instanceof AiHttpError ? e.body.slice(0, 200) : e?.message);
    }
  }
  const all = getSlots("gemini").filter((s) => !isCooling(s.id));
  // cada trozo empieza por una clave distinta: así dos trozos se generan a la vez sin pelear por el mismo límite
  const k = all.length ? ((startSlot % all.length) + all.length) % all.length : 0;
  const slots = [...all.slice(k), ...all.slice(0, k)];
  if (!slots.length) throw new AiUnavailableError("Sin clave de Gemini para la voz.", ["gemini: sin clave"], 0);
  const v = TTS_VOICES.includes(voice) ? voice : "Leda";
  const models = modelList("GEMINI_MODEL_TTS", ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"]);
  const attempts: string[] = [];
  const prompt = `${style || "Habla en español latinoamericano, con voz femenina cálida, dulce y cercana, a ritmo natural y alegre, como una amiga que explica con cariño"}:\n${text.slice(0, 1800)}`;
  for (const slot of slots)
    for (const model of models) {
      if (isCooling(`${slot.id}:${model}`)) continue;
      try {
        const res = await timedFetch(
          `${cfg.urls.gemini}/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": slot.key },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: v } } } },
            }),
          },
          30000,
        );
        if (!res.ok) {
          attempts.push(`${slot.label} (${model}): ${res.status}`);
          if (res.status === 429) {
            const txt = await res.text().catch(() => "");
            // cuota diaria agotada en esta clave → se pausa 30 min y se usa la otra clave
            cool(`${slot.id}:${model}`, /per day|daily|quota/i.test(txt) ? 30 * 60_000 : 60_000, "límite de voz");
          }
          if (res.status === 404) cool(`${slot.id}:${model}`, 6 * 3600_000, "modelo no disponible");
          if (res.status === 401 || res.status === 403) break;
          continue;
        }
        const data: any = await res.json();
        const part = (data?.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data);
        if (!part) {
          attempts.push(`${slot.label} (${model}): sin audio`);
          continue;
        }
        bump("gemini", true);
        return { audio: part.inlineData.data, mime: part.inlineData.mimeType || "audio/L16;rate=24000", model, voice: v };
      } catch (e: any) {
        attempts.push(`${slot.label} (${model}): ${e?.name === "AbortError" ? "tardó demasiado" : "sin respuesta"}`);
      }
    }
  throw new AiUnavailableError("La voz natural no está disponible ahora.", attempts, 30);
}


/* ============================================================================
 * DIAGNÓSTICO: prueba cada modelo con un pedido mínimo (texto o una imagen de 8×8) y dice qué responde.
 * ========================================================================== */
const TINY_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC";
export async function diagnoseAi(opts: { tts?: boolean } = {}) {
  const cfg = config();
  const out: { provider: string; model: string; kind: string; status: string; ms: number }[] = [];
  const textReq: AiRequest = { messages: [{ role: "user", parts: [{ text: "Responde solo: ok" }] }], maxTokens: 200, temperature: 0, timeoutMs: 11000 };
  const imgReq: AiRequest = { messages: [{ role: "user", parts: [{ text: "¿De qué color es la imagen? Una palabra." }, { inline: { mime: "image/png", data: TINY_PNG } }] }], maxTokens: 200, temperature: 0, timeoutMs: 11000 };
  const run = async (provider: string, model: string, kind: string, fn: () => Promise<unknown>) => {
    const t0 = Date.now();
    try {
      await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("tardó más de 12 s"), { name: "Timeout" })), 12000))]);
      out.push({ provider, model, kind, status: "ok", ms: Date.now() - t0 });
    } catch (e: any) {
      const st = e instanceof AiHttpError ? `${e.status}: ${e.body.replace(/\s+/g, " ").slice(0, 160)}` : e?.name === "AbortError" ? "tardó demasiado" : String(e?.message || e).slice(0, 160);
      out.push({ provider, model, kind, status: st, ms: Date.now() - t0 });
    }
  };
  discovered.gemini = undefined;
  discovered.groqVision = undefined;
  await Promise.all([discoverGemini(), discoverGroqVision()]);
  const jobs: Promise<void>[] = [];
  const g = getSlots("groq")[0];
  if (g) {
    jobs.push(run("groq", cfg.models.groq.smart[0], "texto", () => callOpenAICompat(cfg.urls.groq, g.key, cfg.models.groq.smart[0], textReq, undefined)));
    for (const m of groqVisionModels()) jobs.push(run("groq", m, "imagen", () => callOpenAICompat(cfg.urls.groq, g.key, m, imgReq, undefined)));
  }
  const an = getSlots("anthropic")[0];
  if (an) for (const m of cfg.models.anthropic.smart) {
    jobs.push(run("anthropic", m, "texto", () => callAnthropic(cfg.urls.anthropic, an.key, m, textReq, undefined)));
    jobs.push(run("anthropic", m, "imagen", () => callAnthropic(cfg.urls.anthropic, an.key, m, imgReq, undefined)));
  }
  const ge = getSlots("gemini")[0];
  if (ge) {
    for (const m of Array.from(new Set([...geminiModels("smart"), ...geminiModels("fast")]))) jobs.push(run("gemini", m, "imagen", () => callGemini(cfg.urls.gemini, ge.key, m, imgReq, undefined)));
    if (opts.tts) jobs.push(run("gemini", "tts", "voz", () => synthesizeSpeech("Hola.")));
  }
  await Promise.all(jobs);
  return { results: out, keys: { groq: getSlots("groq").length, gemini: getSlots("gemini").length, anthropic: getSlots("anthropic").length }, discovered: { gemini: discovered.gemini, groqVision: discovered.groqVision?.list } };
}
