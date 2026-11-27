/**
 * La IA del portal corriendo como Netlify **Edge Function**.
 *
 * Por qué: las Netlify Functions normales se cortan a los 10 s en el plan gratis (error 502),
 * y algunas respuestas de la IA tardan más. Una Edge Function puede quedarse esperando a la IA
 * sin ese límite (solo cuenta el tiempo de CPU, que aquí es mínimo).
 *
 * Este archivo se empaqueta en `netlify/edge-functions/ai.js` con `npm run build:edge`
 * (se hace solo en `npm run build:web`). Usa exactamente el mismo código de IA que el servidor de tu PC.
 */
import { aiStatus, AiUnavailableError, diagnoseAi, setEnvGetter } from "../../src/shared/ai/ai";
import {
  TaskError,
  chatTask,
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
  chatStreamTask,
} from "../../src/shared/ai/tasks";
import { claseAnimationTask, claseTurnTask, claseVideoTask } from "../../src/shared/ai/clase";
import { libraryTask, summarizeLibraryTask } from "../../src/shared/library";
import { imagenEjemploTask, leerLetraTask } from "../../src/shared/ai/cuaderno";
import { bibliotecaRoute } from "../../src/shared/bibliotecaHttp";
import { cfConfigured } from "../../src/shared/cfBrowser";
import { discordStatus, handleInteraction, registerCommands, verifyDiscord } from "../../src/shared/discord";
import { vozClaveOk, vozTask } from "../../src/shared/voz";
import { aprender, ultimoTexto } from "../../src/shared/memoriaSophia";
import { prepararExamenTask } from "../../src/shared/semestreEstudio";
import { agenteTask } from "../../src/shared/agente";
import { guardarClaseTask, vozClaseTask } from "../../src/shared/vozClase";
import { documentoTask } from "../../src/shared/vozDocumento";
import { docsTask } from "../../src/shared/docsCerebro";
import { erroresRoute, errorDelServidor } from "../../src/shared/errores";
import { extraerPreguntasTask } from "../../src/shared/ai/preguntasIA";

declare const Netlify: { env: { get(k: string): string | undefined } };
setEnvGetter((k) => {
  try {
    return Netlify.env.get(k) || "";
  } catch {
    return "";
  }
});

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });

/* límite por IP (protege la cuota gratis si alguien abusa del enlace) */
const hits = new Map<string, { n: number; reset: number }>();
function limited(ip: string, weight: number): number {
  const max = Number(Netlify.env.get("AI_RATE_LIMIT")) >= 5 ? Number(Netlify.env.get("AI_RATE_LIMIT")) : 240;
  const now = Date.now();
  let h = hits.get(ip);
  if (!h || h.reset < now) h = { n: 0, reset: now + 600_000 };
  h.n += weight;
  hits.set(ip, h);
  return h.n > max ? Math.ceil((h.reset - now) / 1000) : 0;
}


/** Qué errores van al registro (🐞 Errores y #log-cinnabot): no los del usuario (TaskError) y las IAs sin cuota como aviso. */
function anotar(path: string, e: any, later: (p: Promise<unknown>) => void) {
  if (e instanceof TaskError) return;
  errorDelServidor(path, e, later, e instanceof AiUnavailableError ? "aviso" : "error");
}

function fail(err: any, msg: string) {
  if (err instanceof TaskError) return json({ error: err.message }, err.status);
  if (err instanceof AiUnavailableError) {
    console.warn("IA no disponible:", err.attempts.join(" | "));
    return json(
      { error: msg, details: err.message, retryAfterSec: err.retryAfterSec, tried: err.attempts },
      503,
      err.retryAfterSec ? { "retry-after": String(err.retryAfterSec) } : {},
    );
  }
  console.error(msg, err);
  return json({ error: msg, details: err?.message || String(err) }, 500);
}

const POST: Record<string, [number, string, (b: any) => Promise<unknown>]> = {
  "/api/gemini/chat": [1, "Error procesando la consulta con Cinnabot", chatTask],
  "/api/gemini/flashcards": [1, "Error generando flashcards", flashcardsTask],
  "/api/gemini/quiz": [1, "Error generando quiz", quizTask],
  "/api/gemini/comprehensive-test": [3, "Error generando examen", comprehensiveTestTask],
  "/api/gemini/transcribe-note-images": [2, "Error transcribiendo las imágenes del apunte", transcribeTask],
  "/api/gemini/generate-image": [1, "Error generando imagen médica", generateImageTask],
  "/api/gemini/generate-full-note": [1, "Error generando apunte completo", fullNoteTask],
  "/api/gemini/enhance-note": [1, "Error mejorando apunte", enhanceNoteTask],
  "/api/library/summarize": [1, "Error resumiendo el artículo", summarizeLibraryTask],
  "/api/voice/transcribe": [0.5, "No pude escuchar el audio", voiceTranscribeTask],
  "/api/voice/chat": [1, "Cinnabot no pudo responder", voiceChatTask],
  "/api/voice/speak": [0.25, "No pude generar la voz", voiceSpeakTask],
  "/api/voice/guardar": [1, "No pude guardar la clase", guardarClaseTask],
  "/api/voice/documento": [2, "Cinnabot no pudo leer esa parte del documento", documentoTask],
  "/api/cuaderno/leer": [1, "No pude leer la letra", leerLetraTask],
  "/api/cuaderno/imagen": [0.5, "No pude buscar la imagen", imagenEjemploTask],
  "/api/clase/turn": [1, "Cinnabot no pudo preparar esta parte de la clase", claseTurnTask],
  "/api/clase/video": [0.5, "No pude buscar el video", claseVideoTask],
};

export default async function handler(req: Request, context: any) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "");
  const ip = context?.ip || "x";
  const later = (p: Promise<unknown>) => (context?.waitUntil ? context.waitUntil(p) : p.catch(() => {}));
  const failR = (e: any, msg: string) => (anotar(path, e, later), fail(e, msg));
  try {
    /* Registro de errores: la página reporta (POST) y el panel de admin lo ve (con PIN) */
    if (path === "/api/errores") {
      if (req.method === "POST") {
        const wait = limited(ip + ":err", 0.5);
        if (wait) return new Response(null, { status: 204 }); // si una página manda demasiados, se ignoran sin molestar
      }
      return await erroresRoute(req, later);
    }
    /* Cinnabot en Discord: Discord avisa aquí cuando alguien usa /cinnabot o "Preguntar a Cinnabot" */
    if (path === "/api/discord") {
      if (req.method === "GET") {
        const st = discordStatus();
        const wait = limited(ip + ":discord", 10);
        const reg = st.botToken && !wait ? await registerCommands() : { ok: false, detail: st.botToken ? "Espera unos minutos para volver a registrar." : "Falta DISCORD_BOT_TOKEN (solo para registrar los comandos)." };
        return json({ ...st, cloudflareFotos: cfConfigured(), comandos: reg.detail, listo: st.publicKey && reg.ok });
      }
      if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
      const body = await req.text();
      const pk = Netlify.env.get("DISCORD_PUBLIC_KEY") || "";
      if (!(await verifyDiscord(body, req.headers.get("x-signature-ed25519"), req.headers.get("x-signature-timestamp"), pk))) {
        return new Response("firma inválida", { status: 401 });
      }
      return json(await handleInteraction(JSON.parse(body), later));
    }
    /* Modo voz de la página (v2): responde en vivo, con modos, esquemas e imágenes */
    if (path === "/api/voice/clase" && req.method === "POST") {
      const wait = limited(ip + ":vozclase", 1);
      if (wait) return json({ error: "Demasiadas preguntas seguidas; espera un poco.", retryAfterSec: wait }, 429);
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido" }, 400);
      }
      later(aprender(body?.origen === "3d" ? "3d" : "voz", ultimoTexto(body)));
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8000);
          try {
            send({ done: true, ...(await vozClaseTask(body, send)) });
          } catch (e: any) {
            anotar(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    /* Chat de Cinnabot con acciones: planifica, ejecuta herramientas y responde en vivo (NDJSON) */
    if (path === "/api/cinnabot" && req.method === "POST") {
      const wait = limited(ip + ":cinnabot", 1);
      if (wait) return json({ error: "Demasiados mensajes seguidos; espera un poquito.", retryAfterSec: wait }, 429);
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido" }, 400);
      }
      later(aprender("chat", ultimoTexto(body)));
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8000);
          try {
            send({ done: true, ...(await agenteTask(body, send)) });
          } catch (e: any) {
            anotar(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    /* Mi semestre: Cinnabot prepara material para un examen que se viene (tarda: NDJSON con latidos) */
    if (path === "/api/semestre/preparar" && req.method === "POST") {
      const wait = limited(ip + ":prep", 1);
      if (wait) return json({ error: "Espera un poco antes de pedir más material.", retryAfterSec: wait }, 429);
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido" }, 400);
      }
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8000);
          try {
            send({ done: true, ...(await prepararExamenTask(body)) });
          } catch (e: any) {
            anotar(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo preparar el material", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    /* Sección Preguntas: leer un lote de páginas de un banco y sacar las preguntas (tarda: NDJSON con latidos) */
    if (path === "/api/preguntas/extraer" && req.method === "POST") {
      const wait = limited(ip + ":preg", 1);
      if (wait) return json({ error: "Demasiados lotes seguidos; espera un poco.", retryAfterSec: wait }, 429);
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido (¿las páginas pesan demasiado?)" }, 400);
      }
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8000);
          try {
            send({ done: true, ...(await extraerPreguntasTask(body)) });
          } catch (e: any) {
            anotar(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo leer esas páginas", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    /* Cinnabot 3D con documentos: analiza (razona) y arma pasos. Puede tardar: va en NDJSON con latidos */
    if (path === "/api/voice/docs" && req.method === "POST") {
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido" }, 400);
      }
      const wait = limited(ip + ":vozdocs", body?.modo === "analizar" ? 3 : 2);
      if (wait) return json({ error: "Demasiados pedidos seguidos; espera un poco.", retryAfterSec: wait }, 429);
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8000);
          try {
            send({ done: true, ...(await docsTask(body, send)) });
          } catch (e: any) {
            anotar(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo leer los documentos", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    /* Cinnabot por voz: el programa del PC (voz-pc/) pregunta aquí */
    if (path === "/api/voz") {
      const ok = vozClaveOk(req.headers.get("x-voz-clave"));
      if (req.method === "GET") return json({ claveConfigurada: ok !== "sin-clave", claveCorrecta: ok === true });
      if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
      if (ok === "sin-clave") return json({ error: "Falta VOZ_CLAVE en Netlify (la misma del .env del PC)." }, 503);
      if (!ok) return json({ error: "Clave incorrecta." }, 401);
      const wait = limited(ip + ":voz", 1);
      if (wait) return json({ error: "Demasiadas preguntas seguidas; espera un poco.", retryAfterSec: wait }, 429);
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido" }, 400);
      }
      if (!body?.modo && body?.texto) later(aprender("pc", String(body.texto), String(body.quien || "")));
      if (!body?.stream)
        try {
          return json(await vozTask(body));
        } catch (e) {
          return failR(e, "Cinnabot no pudo responder");
        }
      // en vivo: {d: "texto…"} mientras la IA escribe y al final {done: true, tipo, texto…}
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          // mientras arma algo largo (un resumen de un PDF) manda señales de vida: la conexión no se corta
          const vivo = setInterval(() => send({ k: 1 }), 8000);
          try {
            send({ done: true, ...(await vozTask(body, (t) => send({ d: t }))) });
          } catch (e: any) {
            anotar(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    /* Biblioteca de documentos (Netlify Blobs) */
    if (path.startsWith("/api/biblioteca")) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        const wait = limited(ip + ":bib", req.method === "POST" ? 1 : 2);
        if (wait) return json({ error: "Demasiadas acciones seguidas; espera unos minutos.", retryAfterSec: wait }, 429);
      }
      return (await bibliotecaRoute(req, path))!;
    }
    if (req.method === "GET") {
      if (path === "/api/health") return json({ ok: true, time: new Date().toISOString(), runtime: "edge" });
      if (path === "/api/ai/status") return json({ ...aiStatus(), runtime: "edge" });
      if (path === "/api/ai/diag") {
        const wait = limited(ip + ":diag", 4);
        if (wait) return json({ error: "Espera unos minutos para volver a diagnosticar", retryAfterSec: wait }, 429);
        return json(await diagnoseAi({ tts: url.searchParams.get("tts") === "1" }));
      }
      const q = Object.fromEntries(url.searchParams);
      if (path === "/api/medical/pubmed-search" || path === "/api/library/search") {
        const wait = limited(ip, 1);
        if (wait) return json({ error: "Demasiadas consultas seguidas. Espera un momento 🌸", retryAfterSec: wait }, 429, { "retry-after": String(wait) });
        try {
          return json(path === "/api/library/search" ? await libraryTask(q as any) : await pubmedTask({ term: q.term, query: q.query, limit: q.limit, translate: q.translate }));
        } catch (e) {
          return failR(e, path === "/api/library/search" ? "Error consultando la biblioteca médica" : "Error consultando PubMed");
        }
      }
    }
    if (req.method === "POST" && path === "/api/gemini/chat/stream") {
      // Chat "en vivo": se envía una línea JSON por cada trozo de texto ({d}), y al final {done} o {error}
      const len = Number(req.headers.get("content-length") || 0);
      if (len > 4_000_000) return context.next();
      const wait = limited(ip, 1);
      if (wait) return json({ error: "Demasiadas consultas seguidas. Espera un momento 🌸", retryAfterSec: wait }, 429, { "retry-after": String(wait) });
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido" }, 400);
      }
      later(aprender("chat", ultimoTexto(body)));
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          try {
            const meta = await chatStreamTask(body, (t) => send({ d: t }));
            send({ done: true, ...meta });
          } catch (e: any) {
            anotar(path, e, later);
            if (e instanceof AiUnavailableError) console.warn("IA no disponible:", e.attempts.join(" | "));
            send({ error: e?.message || "Error procesando la consulta con Cinnabot", retryAfterSec: e?.retryAfterSec });
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (req.method === "POST" && path === "/api/clase/animation") {
      // La animación puede tardar >40 s: se responde "en vivo" con el avance ({p}) y al final {done, html}
      const wait = limited(ip, 1);
      if (wait) return json({ error: "Demasiadas consultas seguidas. Espera un momento 🌸", retryAfterSec: wait }, 429, { "retry-after": String(wait) });
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido" }, 400);
      }
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          let last = 0;
          send({ p: 0 });
          try {
            const r = await claseAnimationTask(body, (n) => {
              if (n - last > 400) send({ p: (last = n) });
            });
            send({ done: true, ...r });
          } catch (e: any) {
            anotar(path, e, later);
            send({ error: e?.message || "No pude crear la animación" });
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (req.method === "POST" && POST[path]) {
      // Archivos muy grandes (PDF pesados): los atiende la función normal, que tiene más memoria
      const len = Number(req.headers.get("content-length") || 0);
      if (len > 4_000_000) return context.next();
      const [weight, msg, task] = POST[path];
      const wait = limited(ip, weight);
      if (wait) return json({ error: "Demasiadas consultas seguidas. Espera un momento 🌸", retryAfterSec: wait }, 429, { "retry-after": String(wait) });
      let body: any = {};
      try {
        body = await req.json();
      } catch {
        return json({ error: "Pedido inválido" }, 400);
      }
      try {
        return json(await task(body));
      } catch (e) {
        return failR(e, msg);
      }
    }
  } catch (e) {
    return failR(e, "Error en el servidor de IA");
  }
  return context.next(); // cualquier otra ruta /api/* sigue a la función normal
}

export const config = { path: "/api/*" };
