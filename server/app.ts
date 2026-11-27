import express, { type Request, type Response, type NextFunction } from "express";
import { aiStatus, AiUnavailableError, diagnoseAi } from "../src/shared/ai/ai";
import {
  TaskError,
  chatTask, chatStreamTask,
  comprehensiveTestTask,
  enhanceNoteTask,
  flashcardsTask,
  fullNoteTask,
  generateImageTask,
  pubmedTask,
  quizTask,
  transcribeTask,
  voiceChatTask,
  voiceTranscribeTask,
  voiceSpeakTask,
} from "../src/shared/ai/tasks";
import { claseAnimationTask, claseTurnTask, claseVideoTask } from "../src/shared/ai/clase";
import { libraryTask, summarizeLibraryTask } from "../src/shared/library";
import { imagenEjemploTask, leerLetraTask } from "../src/shared/ai/cuaderno";
import { bibliotecaRoute } from "../src/shared/bibliotecaHttp";
import { erroresRoute } from "../src/shared/errores";
import { discordStatus, handleInteraction, registerCommands, verifyDiscord } from "../src/shared/discord";
import { vozClaveOk, vozTask } from "../src/shared/voz";
import { aprender, ultimoTexto } from "../src/shared/memoriaSophia";
import { prepararExamenTask } from "../src/shared/semestreEstudio";
import { agenteTask } from "../src/shared/agente";
import { guardarClaseTask, vozClaseTask } from "../src/shared/vozClase";
import { documentoTask } from "../src/shared/vozDocumento";
import { docsTask } from "../src/shared/docsCerebro";
import { extraerPreguntasTask } from "../src/shared/ai/preguntasIA";

export { buildChatMessages } from "../src/shared/ai/tasks";

/* ------------------------------ límite por IP (protege tu cuota gratis) ------------------------------ */
const hits = new Map<string, { n: number; reset: number }>();
function rateLimit(weight = 1) {
  const configured = Number(process.env.AI_RATE_LIMIT);
  const max = Number.isFinite(configured) && configured >= 5 ? configured : 240; // peticiones por ventana
  const windowMs = 10 * 60_000;
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.ip || req.socket.remoteAddress || "x") as string;
    const now = Date.now();
    let h = hits.get(ip);
    if (!h || h.reset < now) h = { n: 0, reset: now + windowMs };
    h.n += weight;
    hits.set(ip, h);
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    if (h.n > max) {
      const retry = Math.ceil((h.reset - now) / 1000);
      res.setHeader("Retry-After", String(retry));
      return res.status(429).json({ error: "Demasiadas consultas seguidas. Espera un momento 🌸", retryAfterSec: retry });
    }
    next();
  };
}

function fail(res: Response, err: any, msg: string) {
  if (err instanceof TaskError) return res.status(err.status).json({ error: err.message });
  if (err instanceof AiUnavailableError) {
    if (err.retryAfterSec) res.setHeader("Retry-After", String(err.retryAfterSec));
    console.warn("IA no disponible:", err.attempts.join(" | "));
    return res.status(503).json({ error: msg, details: err.message, retryAfterSec: err.retryAfterSec, tried: err.attempts });
  }
  console.error(msg, err);
  return res.status(500).json({ error: msg, details: err?.message || String(err) });
}

/** Registra una ruta POST que ejecuta una tarea de IA compartida. */
function post(app: express.Express, path: string, weight: number, errorMessage: string, task: (body: any) => Promise<unknown>) {
  app.post(path, rateLimit(weight), async (req, res) => {
    try {
      res.json(await task(req.body));
    } catch (e) {
      fail(res, e, errorMessage);
    }
  });
}

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  // Cinnabot en Discord (la firma se comprueba sobre el cuerpo tal cual llega)
  app.post("/api/discord", express.text({ type: "*/*", limit: "1mb" }), async (req: Request, res: Response) => {
    const body = typeof req.body === "string" ? req.body : "";
    const ok = await verifyDiscord(body, req.get("x-signature-ed25519") || null, req.get("x-signature-timestamp") || null, process.env.DISCORD_PUBLIC_KEY || "");
    if (!ok) return res.status(401).send("firma inválida");
    res.json(await handleInteraction(JSON.parse(body), (p) => void p.catch(() => {})));
  });
  // Registro de errores (en la PC se guarda en memoria)
  app.all("/api/errores", express.raw({ type: "*/*", limit: "16kb" }), async (req: Request, res: Response) => {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
    const body = req.method === "GET" ? undefined : Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : undefined;
    const r = await erroresRoute(new Request(`http://local${req.originalUrl}`, { method: req.method, headers, body }));
    res.status(r.status);
    r.headers.forEach((v, k) => res.setHeader(k, v));
    res.end(r.body ? Buffer.from(await r.arrayBuffer()) : undefined);
  });
  // Biblioteca de documentos (en la PC se guarda en memoria, salvo que el servidor configure otra cosa)
  app.all(/^\/api\/biblioteca(\/.*)?$/, express.raw({ type: "*/*", limit: "8mb" }), async (req: Request, res: Response) => {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
    const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : undefined;
    const r = (await bibliotecaRoute(new Request(`http://local${req.originalUrl}`, { method: req.method, headers, body }), req.path))!;
    res.status(r.status);
    r.headers.forEach((v, k) => res.setHeader(k, v));
    if (!r.body) return res.end();
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  });
  app.get("/api/discord", async (_req: Request, res: Response) => {
    const st = discordStatus();
    const reg = st.botToken ? await registerCommands() : { ok: false, detail: "Falta DISCORD_BOT_TOKEN (solo para registrar los comandos)." };
    res.json({ ...st, comandos: reg.detail, listo: st.publicKey && reg.ok });
  });
  app.use(express.json({ limit: process.env.BODY_LIMIT || "30mb" }));
  // Cinnabot por voz (programa del PC, carpeta voz-pc/)
  app.get("/api/voz", (req, res) => {
    const ok = vozClaveOk(req.get("x-voz-clave") || null);
    res.json({ claveConfigurada: ok !== "sin-clave", claveCorrecta: ok === true });
  });
  app.post("/api/voz", rateLimit(1), async (req, res) => {
    const ok = vozClaveOk(req.get("x-voz-clave") || null);
    if (ok === "sin-clave") return res.status(503).json({ error: "Falta VOZ_CLAVE (la misma del .env del PC)." });
    if (!ok) return res.status(401).json({ error: "Clave incorrecta." });
    if (!req.body?.modo && req.body?.texto) void aprender("pc", String(req.body.texto), String(req.body.quien || ""));
    if (!req.body?.stream)
      try {
        return void res.json(await vozTask(req.body));
      } catch (e) {
        return void fail(res, e, "Cinnabot no pudo responder");
      }
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    const send = (o: unknown) => res.write(JSON.stringify(o) + "\n");
    try {
      send({ done: true, ...(await vozTask(req.body, (t) => send({ d: t }))) });
    } catch (e: any) {
      send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
    }
    res.end();
  });

  // CORS solo para la app empaquetada (APK de Capacitor) y los orígenes que tú añadas con CORS_ORIGINS.
  const allowedOrigins = (process.env.CORS_ORIGINS || "https://localhost,http://localhost,capacitor://localhost").split(",").map((o) => o.trim()).filter(Boolean);
  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Max-Age", "86400");
    }
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });

  app.get("/api/health", (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  app.get("/api/ai/status", (_req, res) => res.json(aiStatus()));
  app.get("/api/ai/diag", rateLimit(4), async (req, res) => res.json(await diagnoseAi({ tts: req.query.tts === "1" })));

  post(app, "/api/gemini/chat", 1, "Error procesando la consulta con Cinnabot", chatTask);
  post(app, "/api/cuaderno/leer", 1, "No pude leer la letra", leerLetraTask);
  post(app, "/api/cuaderno/imagen", 0.5, "No pude buscar la imagen", imagenEjemploTask);
  post(app, "/api/clase/turn", 1, "Cinnabot no pudo preparar esta parte de la clase", claseTurnTask);
  app.post("/api/clase/animation", rateLimit(1), async (req, res) => {
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    const send = (o: unknown) => res.write(JSON.stringify(o) + "\n");
    let last = 0;
    send({ p: 0 });
    try {
      const r = await claseAnimationTask(req.body, (n) => {
        if (n - last > 400) send({ p: (last = n) });
      });
      send({ done: true, ...r });
    } catch (e: any) {
      send({ error: e?.message || "No pude crear la animación" });
    }
    res.end();
  });
  post(app, "/api/clase/video", 0.5, "No pude buscar el video", claseVideoTask);
  // Chat "en vivo": una línea JSON por cada trozo de texto ({d}), y al final {done} o {error}
  app.post("/api/gemini/chat/stream", rateLimit(1), async (req, res) => {
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Accel-Buffering", "no");
    const send = (o: unknown) => res.write(JSON.stringify(o) + "\n");
    try {
      void aprender("chat", ultimoTexto(req.body));
      const meta = await chatStreamTask(req.body, (t) => send({ d: t }));
      send({ done: true, ...meta });
    } catch (e: any) {
      send({ error: e?.message || "Error procesando la consulta con Cinnabot", retryAfterSec: e?.retryAfterSec });
    }
    res.end();
  });
  post(app, "/api/gemini/flashcards", 1, "Error generando flashcards", flashcardsTask);
  post(app, "/api/gemini/quiz", 1, "Error generando quiz", quizTask);
  post(app, "/api/gemini/comprehensive-test", 3, "Error generando examen", comprehensiveTestTask);
  post(app, "/api/gemini/transcribe-note-images", 2, "Error transcribiendo las imágenes del apunte", transcribeTask);
  post(app, "/api/gemini/generate-image", 1, "Error generando imagen médica", generateImageTask);
  post(app, "/api/gemini/generate-full-note", 1, "Error generando apunte completo", fullNoteTask);
  post(app, "/api/gemini/enhance-note", 1, "Error mejorando apunte", enhanceNoteTask);

  app.get("/api/medical/pubmed-search", rateLimit(1), async (req, res) => {
    try {
      res.json(await pubmedTask({ term: req.query.term as string, query: req.query.query as string, limit: req.query.limit, translate: req.query.translate }));
    } catch (e) {
      fail(res, e, "Error consultando PubMed");
    }
  });

  // Biblioteca médica pública (Europe PMC + MedlinePlus). No gasta IA salvo para traducir la consulta (1 llamada corta y cacheada).
  app.get("/api/library/search", rateLimit(1), async (req, res) => {
    try {
      res.json(await libraryTask(req.query as any));
    } catch (e) {
      fail(res, e, "Error consultando la biblioteca médica");
    }
  });
  post(app, "/api/library/summarize", 1, "Error resumiendo el artículo", summarizeLibraryTask);
  post(app, "/api/voice/transcribe", 0.5, "No pude escuchar el audio", voiceTranscribeTask);
  post(app, "/api/voice/chat", 1, "Cinnabot no pudo responder", voiceChatTask);
  post(app, "/api/voice/speak", 0.5, "No pude generar la voz", voiceSpeakTask);
  post(app, "/api/voice/guardar", 1, "No pude guardar la clase", guardarClaseTask);
  post(app, "/api/voice/documento", 2, "Cinnabot no pudo leer esa parte del documento", documentoTask);
  app.post("/api/cinnabot", rateLimit(1), async (req, res) => {
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    void aprender("chat", ultimoTexto(req.body)).catch(() => {});
    const send = (o: unknown) => res.write(JSON.stringify(o) + "\n");
    const vivo = setInterval(() => send({ k: 1 }), 8000);
    try {
      send({ done: true, ...(await agenteTask(req.body, send)) });
    } catch (e: any) {
      send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
    }
    clearInterval(vivo);
    res.end();
  });
  app.post("/api/semestre/preparar", rateLimit(1), async (req, res) => {
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    const send = (o: unknown) => res.write(JSON.stringify(o) + "\n");
    const vivo = setInterval(() => send({ k: 1 }), 8000);
    try {
      send({ done: true, ...(await prepararExamenTask(req.body)) });
    } catch (e: any) {
      send({ error: e?.message || "Cinnabot no pudo preparar el material", retryAfterSec: e?.retryAfterSec });
    }
    clearInterval(vivo);
    res.end();
  });
  app.post("/api/preguntas/extraer", rateLimit(1), async (req, res) => {
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    const send = (o: unknown) => res.write(JSON.stringify(o) + "\n");
    const vivo = setInterval(() => send({ k: 1 }), 8000);
    try {
      send({ done: true, ...(await extraerPreguntasTask(req.body)) });
    } catch (e: any) {
      send({ error: e?.message || "Cinnabot no pudo leer esas páginas", retryAfterSec: e?.retryAfterSec });
    }
    clearInterval(vivo);
    res.end();
  });
  app.post("/api/voice/docs", rateLimit(2), async (req, res) => {
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    const send = (o: unknown) => res.write(JSON.stringify(o) + "\n");
    const vivo = setInterval(() => send({ k: 1 }), 8000);
    try {
      send({ done: true, ...(await docsTask(req.body, send)) });
    } catch (e: any) {
      send({ error: e?.message || "Cinnabot no pudo leer los documentos", retryAfterSec: e?.retryAfterSec });
    }
    clearInterval(vivo);
    res.end();
  });

  app.post("/api/voice/clase", rateLimit(1), async (req, res) => {
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    const send = (o: unknown) => res.write(JSON.stringify(o) + "\n");
    try {
      void aprender(req.body?.origen === "3d" ? "3d" : "voz", ultimoTexto(req.body));
      send({ done: true, ...(await vozClaseTask(req.body, send)) });
    } catch (e: any) {
      send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
    }
    res.end();
  });

  return app;
}
