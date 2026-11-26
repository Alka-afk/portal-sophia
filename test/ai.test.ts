/* Pruebas con proveedores SIMULADOS (sin gastar cuota real): failover, enrutado por tamaño, caché y endpoints. */
import http from "node:http";
import assert from "node:assert/strict";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const calls: string[] = [];
let groqMode: "ok" | "429" | "500" = "ok";
let groq404First = false;
let groq429Model: string | null = null;
let lastGroqBody: any = null;
let geminiMode: "ok" | "429" = "ok";
let anthMode: "ok" | "credit" = "ok";
let gttsMode: "ok" | "403" = "ok";
let dgMode: "ok" | "402" = "ok";
let lastDg: { url: string; body: any; auth: any } | null = null;
let lastGtts: any = null;
let lastAnth: { body: any; headers: any } | null = null;

const mock = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const url = req.url || "";
    const json = body ? JSON.parse(body) : {};
    const reply = (code: number, data: any, headers: any = {}) => { res.writeHead(code, { "Content-Type": "application/json", ...headers }); res.end(JSON.stringify(data)); };
    // listas de modelos que existen hoy (el portal elige los más nuevos)
    if (req.method === "GET" && url.startsWith("/groq/models")) return reply(200, { data: [{ id: "openai/gpt-oss-120b" }, { id: "meta-llama/llama-5-vision-11b" }, { id: "whisper-large-v3-turbo" }, { id: "meta-llama/llama-guard-4-12b" }] });
    if (req.method === "GET" && url.startsWith("/v1beta/models?"))
      return reply(200, {
        models: ["gemini-2.5-flash", "gemini-3.8-flash", "gemini-3.8-flash-lite", "gemini-3.8-flash-preview-tts", "gemini-3.8-flash-image"].map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ["generateContent"] })),
      });
    if (url.startsWith("/groq/")) {
      calls.push("groq:" + json.model);
      lastGroqBody = json;
      if (groq429Model && json.model === groq429Model) return reply(429, { error: { message: "Rate limit reached for model on tokens per day (TPD)" } });
      if (groq404First && json.model === "openai/gpt-oss-120b") return reply(404, { error: { message: "The model `openai/gpt-oss-120b` does not exist", code: "model_not_found" } });
      if (groqMode === "429") return reply(429, { error: { message: "rate limit reached for requests per minute" } }, { "retry-after": "2" });
      if (groqMode === "500") return reply(500, { error: "boom" });
      const wantsJson = json.response_format?.type === "json_object";
      const txt = wantsJson ? '```json\n{"flashcards":[{"id":"1","question":"Q","answer":"A"}],"quiz":[],"questions":[{"id":"1","question":"¿P1?","options":["A) a","B) b"],"correctIndex":0,"explanation":"x"}]}\n```' : "respuesta de groq";
      if (json.stream) {
        // en vivo, con un bloque <think> que no debe verse
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        for (const d of ["<think>pensando", "…</think>", "respuesta ", "de groq"]) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: d } }] })}\n\n`);
        res.write("data: [DONE]\n\n");
        return res.end();
      }
      return reply(200, { choices: [{ message: { content: txt } }] });
    }
    if (url.startsWith("/dg/v1/speak")) {
      calls.push("deepgram");
      lastDg = { url, body: json, auth: req.headers.authorization };
      if (dgMode === "402") return reply(402, { err_msg: "Insufficient credits" });
      res.writeHead(200, { "Content-Type": "audio/l16" });
      return res.end(Buffer.alloc(480, 7)); // 10 ms de "audio"
    }
    if (url.startsWith("/gtts/v1/text:synthesize")) {
      calls.push("google-tts");
      lastGtts = json;
      if (gttsMode === "403") return reply(403, { error: { message: "This API method requires billing to be enabled" } });
      // WAV de 44 bytes de cabecera + 4 bytes de audio "ABCD"
      const head = Buffer.alloc(44); head.write("RIFF", 0); head.write("WAVE", 8); head.write("fmt ", 12); head.write("data", 36); head.writeUInt32LE(4, 40);
      return reply(200, { audioContent: Buffer.concat([head, Buffer.from("ABCD")]).toString("base64") });
    }
    if (url.includes("/v1beta/models/")) {
      calls.push("gemini:" + url.split("/models/")[1].split(":")[0]);
      if (json?.generationConfig?.responseModalities?.includes("AUDIO")) return reply(200, { candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;rate=24000", data: Buffer.from("GEMI").toString("base64") } }] } }] });
      if (geminiMode === "429") return reply(429, { error: { message: "You exceeded your current quota, per day" } });
      return reply(200, { candidates: [{ content: { parts: [{ text: "respuesta de gemini" }] } }] });
    }
    if (url.startsWith("/anth/v1/messages")) {
      calls.push("anthropic:" + json.model);
      lastAnth = { body: json, headers: req.headers };
      if (anthMode === "credit") return reply(400, { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } });
      if (json.stream) {
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        const parts = ["Hola ", "Sophia, ", "el glomérulo ", "filtra."];
        res.write(`event: message_start\ndata: {"type":"message_start"}\n\n`);
        let k = 0;
        const tick = () => {
          if (k < parts.length) {
            res.write(`event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: parts[k++] } })}\n\n`);
            setTimeout(tick, 15);
          } else {
            res.write(`event: message_stop\ndata: {"type":"message_stop"}\n\n`);
            res.end();
          }
        };
        return tick();
      }
      return reply(200, { content: [{ type: "text", text: "respuesta de claude" }], stop_reason: "end_turn" });
    }
    if (url.startsWith("/or/")) { calls.push("openrouter:" + json.model); return reply(200, { choices: [{ message: { content: "respuesta de openrouter" } }] }); }
    reply(404, {});
  });
});

await new Promise<void>((r) => mock.listen(0, r));
const port = (mock.address() as any).port;
process.env.GROQ_BASE_URL = `http://localhost:${port}/groq`;
process.env.GEMINI_BASE_URL = `http://localhost:${port}`;
process.env.OPENROUTER_BASE_URL = `http://localhost:${port}/or`;
process.env.GROQ_API_KEY = "g-test";
process.env.GEMINI_API_KEY = "gem-test";
process.env.OPENROUTER_API_KEY = "or-test";

const { generate, _resetAiState, parseJsonLoose, aiStatus, AiUnavailableError } = await import("../src/shared/ai/ai.ts");
const { createApp, buildChatMessages } = await import("../server/app.ts");
const U = (text: string) => ({ role: "user" as const, parts: [{ text }] });
let n = 0; const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

// 1 — camino feliz: Groq primero
_resetAiState(); calls.length = 0;
let r = await generate({ messages: [U("hola")], tier: "smart" });
assert.equal(r.provider, "groq"); assert.equal(calls[0], "groq:openai/gpt-oss-120b"); assert.equal(lastGroqBody.reasoning_effort, "medium"); ok("usa Groq primero con el modelo grande (gpt-oss-120b) y razonamiento medio");

// 2 — tier fast usa el modelo chico
calls.length = 0; r = await generate({ messages: [U("traduce")], tier: "fast" });
assert.equal(calls[0], "groq:openai/gpt-oss-20b"); assert.equal(lastGroqBody.reasoning_effort, "low"); ok("tareas simples usan el modelo chico (gpt-oss-20b) con razonamiento bajo para gastar menos");

// 3 — 429 en Groq → Gemini, y Groq queda en pausa (no se vuelve a golpear)
_resetAiState(); calls.length = 0; groqMode = "429";
r = await generate({ messages: [U("hola")] });
assert.equal(r.provider, "gemini");
calls.length = 0; r = await generate({ messages: [U("otra")] });
assert.deepEqual(calls, ["gemini:gemini-3.8-flash"]); ok("429 en Groq → pasa a Gemini (el modelo más nuevo que ofrece Google) y Groq queda en pausa");

// 4 — Groq 500 → Gemini
_resetAiState(); groqMode = "500"; r = await generate({ messages: [U("hola")] });
assert.equal(r.provider, "gemini"); ok("error 500 en Groq → Gemini");

// 5 — Gemini 429 (cuota diaria) y Groq caído → OpenRouter
_resetAiState(); groqMode = "500"; geminiMode = "429"; r = await generate({ messages: [U("hola")] });
assert.equal(r.provider, "openrouter"); ok("Groq y Gemini caídos → OpenRouter (:free)");

// 6 — todos caídos → error claro con tiempo de espera
_resetAiState(); delete process.env.OPENROUTER_API_KEY;
await assert.rejects(() => generate({ messages: [U("hola")] }), (e: any) => e instanceof AiUnavailableError && e.retryAfterSec > 0);
ok("sin ninguna IA disponible → error amigable con 'reintentar en X s'");
process.env.OPENROUTER_API_KEY = "or-test"; groqMode = "ok"; geminiMode = "ok";

// 7 — enrutado por tamaño: documento grande NO va a Groq (límite de tokens por minuto) sino a Gemini
_resetAiState(); calls.length = 0;
r = await generate({ messages: [U("x".repeat(40000))] });
assert.equal(r.provider, "gemini"); ok("documento grande (≈11k tokens) va directo a Gemini, sin gastar intentos en Groq");

// 8 — PDF solo Gemini
_resetAiState(); calls.length = 0;
r = await generate({ messages: [{ role: "user", parts: [{ inline: { mime: "application/pdf", data: "A".repeat(300) } }, { text: "resume" }] }] });
assert.equal(r.provider, "gemini"); ok("PDF → Gemini (Groq no lee PDFs)");

// 9 — imagen pequeña → modelo de visión de Groq
_resetAiState(); calls.length = 0;
r = await generate({ messages: [{ role: "user", parts: [{ inline: { mime: "image/jpeg", data: "A".repeat(4000) } }, { text: "qué ves" }] }] });
assert.equal(calls[0], "groq:meta-llama/llama-5-vision-11b"); ok("imagen pequeña → modelo de visión de Groq que existe hoy (descubierto, sin el retirado)");

// 10 — caché
_resetAiState(); calls.length = 0;
await generate({ messages: [U("hola")], cacheKey: "k1" }); const c1 = calls.length;
const hit = await generate({ messages: [U("hola")], cacheKey: "k1" });
assert.equal(calls.length, c1); assert.equal(hit.cached, true); ok("misma consulta con caché → 0 llamadas extra (ahorra cuota)");

// 11 — parseJsonLoose
assert.deepEqual(parseJsonLoose('```json\n{"a":1}\n```', null), { a: 1 });
assert.deepEqual(parseJsonLoose('Claro! {"a":2} listo', null), { a: 2 });
assert.deepEqual(parseJsonLoose("basura", { z: 1 }), { z: 1 }); ok("parser de JSON tolera ```json, texto alrededor y basura");

// 12 — historial del chat: recorta, quita bienvenida del asistente, solo el último adjunto va completo
const hist: any[] = [{ role: "assistant", content: "bienvenida" }];
for (let i = 0; i < 30; i++) hist.push({ role: i % 2 ? "assistant" : "user", content: "m" + i });
hist.push({ role: "user", content: "última", imageBase64: "data:image/jpeg;base64," + "A".repeat(500), imageMime: "image/jpeg" });
const built = buildChatMessages(hist);
assert.equal(built[0].role, "user"); assert.ok(built.length <= 14);
assert.ok(built[built.length - 1].parts.some((p: any) => p.inline)); ok("historial recortado a 14, empieza por el usuario y el último adjunto va completo");

// 13 — endpoints HTTP
_resetAiState();
const app = createApp(); const srv = app.listen(0); const base = `http://localhost:${(srv.address() as any).port}`;
const post = (p: string, b: any) => fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(async (x) => ({ s: x.status, j: await x.json() }));
let h = await post("/api/gemini/chat", { messages: [{ role: "user", content: "hola" }] });
assert.equal(h.s, 200); assert.equal(h.j.text, "respuesta de groq");
h = await post("/api/gemini/chat", {}); assert.equal(h.s, 400);
h = await post("/api/gemini/flashcards", { topic: "x", count: 999 }); assert.equal(h.s, 200); assert.ok(Array.isArray(h.j.flashcards));
h = await post("/api/gemini/comprehensive-test", { topic: "x", count: 12 }); assert.equal(h.s, 200); assert.ok(h.j.totalQuestions >= 1);
h = await post("/api/gemini/enhance-note", { title: "t", content: "c" }); assert.equal(h.s, 200);
const st = await fetch(base + "/api/ai/status").then((x) => x.json());
assert.ok(!JSON.stringify(st).includes("g-test")); ok("endpoints responden con el mismo formato que antes; /api/ai/status no expone keys");

// 13b — modelo retirado (404): prueba el siguiente de la lista y recuerda que el primero ya no existe
_resetAiState(); calls.length = 0; groq404First = true;
r = await generate({ messages: [U("hola")], tier: "smart" });
assert.equal(r.provider, "groq"); assert.equal(r.model, "openai/gpt-oss-20b");
calls.length = 0; await generate({ messages: [U("otra")], tier: "smart" });
assert.deepEqual(calls, ["groq:openai/gpt-oss-20b"]); groq404First = false; ok("si Groq retira un modelo (404) prueba el siguiente de la lista y no vuelve a intentar el retirado");

// 13c — cuota diaria agotada en el 120B: usa el 20B (otra cuota) y NO salta a Gemini
_resetAiState(); calls.length = 0; groq429Model = "openai/gpt-oss-120b";
r = await generate({ messages: [U("hola")], tier: "smart" });
assert.equal(r.provider, "groq"); assert.equal(r.model, "openai/gpt-oss-20b");
calls.length = 0; await generate({ messages: [U("otra")], tier: "smart" });
assert.deepEqual(calls, ["groq:openai/gpt-oss-20b"]); groq429Model = null;
ok("si se agota la cuota del 120B pasa al 20B (cada modelo tiene su propia cuota) sin gastar Gemini");

// 14 — rate limit por IP
process.env.AI_RATE_LIMIT = "5"; const app2 = createApp(); const s2 = app2.listen(0);
let last = 0; for (let i = 0; i < 8; i++) last = (await fetch(`http://localhost:${(s2.address() as any).port}/api/gemini/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "x" }] }) })).status;
assert.equal(last, 429); ok("límite por IP corta el abuso antes de gastar tu cuota");


/* fitRequest: los pedidos largos se achican para caber en Groq */
{
  const { fitRequest, estimateTokens } = await import("../src/shared/ai/ai");
  const long = "Respuesta larga de Cinnabot. ".repeat(400);
  const ctx = "[FUENTES] " + "Texto del lector sobre quimiocinas y receptores. ".repeat(300);
  const req = {
    systemCompact: "Eres Cinnabot. ".repeat(80),
    messages: [
      { role: "user" as const, parts: [{ text: "pregunta vieja" }] },
      { role: "assistant" as const, parts: [{ text: long }] },
      { role: "user" as const, parts: [{ text: "otra" }] },
      { role: "assistant" as const, parts: [{ text: long }] },
      { role: "user" as const, parts: [{ text: ctx + "\n\nPregunta de Sophia:\ncuales son las quimiocinas y sus receptores" }] },
    ],
  };
  const f = fitRequest(req as any, 5000);
  const tok = estimateTokens({ ...f, system: f.systemCompact } as any);
  if (tok > 5000) throw new Error("fitRequest no achicó: " + tok);
  const lastText = (f.messages.at(-1)!.parts[0] as any).text as string;
  if (!lastText.endsWith("cuales son las quimiocinas y sus receptores")) throw new Error("se perdió la pregunta");
  ok(`fitRequest: ${estimateTokens(req as any)} → ${tok} tokens, conserva la pregunta`);
}

/* Solo Groq configurado + pedido largo → se achica y responde Groq (antes: error "ocupadas") */
{
  const { generate: gen, _resetAiState: reset } = await import("../src/shared/ai/ai");
  const saved = { g: process.env.GEMINI_API_KEY, o: process.env.OPENROUTER_API_KEY };
  delete process.env.GEMINI_API_KEY; delete process.env.OPENROUTER_API_KEY;
  reset();
  const r2 = await gen({ systemCompact: "Eres Cinnabot.", messages: [{ role: "user", parts: [{ text: "contexto ".repeat(5000) + "\nPregunta: ¿qué son las quimiocinas?" }] }] });
  if (r2.provider !== "groq") throw new Error("no respondió Groq");
  ok("solo Groq + pedido largo → se achica y responde Groq (antes: error)");
  process.env.GEMINI_API_KEY = saved.g; process.env.OPENROUTER_API_KEY = saved.o; reset();
}

/* Claude Haiku: cerebro del chat (prefer), respaldo de las gratis y sin créditos → sigue con las gratis */
{
  process.env.ANTHROPIC_BASE_URL = `http://localhost:${port}/anth`;
  process.env.ANTHROPIC_API_KEY = "sk-ant-test";
  _resetAiState(); calls.length = 0; groqMode = "ok"; geminiMode = "ok"; anthMode = "ok";
  let r = await generate({ system: "Eres Cinnabot.", reference: "MATERIAL ".repeat(2000), prefer: "anthropic", messages: [U("resúmeme la unidad")] });
  assert.equal(r.provider, "anthropic"); assert.equal(calls[0], "anthropic:claude-haiku-5-5");
  assert.equal(lastAnth!.headers["x-api-key"], "sk-ant-test"); assert.equal(lastAnth!.headers["anthropic-version"], "2023-06-01");
  assert.equal(lastAnth!.body.thinking.type, "disabled"); assert.ok(lastAnth!.body.system.some((b: any) => b.cache_control && b.text.startsWith("MATERIAL")));
  ok("Claude Haiku responde primero en el chat y guarda la app completa en caché");
  _resetAiState(); calls.length = 0; groqMode = "429"; geminiMode = "429";
  r = await generate({ messages: [U("hola")] });
  assert.equal(r.provider, "anthropic"); assert.ok(!calls.some((c) => c.startsWith("openrouter"))); ok("Groq y Gemini sin cuota → responde Claude (antes que OpenRouter)");
  _resetAiState(); calls.length = 0; groqMode = "ok"; geminiMode = "ok"; anthMode = "credit";
  r = await generate({ prefer: "anthropic", messages: [U("hola")] });
  assert.equal(r.provider, "groq"); assert.ok(aiStatus().providers.find((p: any) => p.provider === "anthropic")!.cooling[0].reason === "sin créditos");
  ok("sin créditos en Claude → sigue gratis con Groq y avisa «sin créditos»");
  // en vivo: el texto llega en trozos
  _resetAiState(); calls.length = 0; groqMode = "ok"; geminiMode = "ok"; anthMode = "ok";
  const { generateStream } = await import("../src/shared/ai/ai.ts");
  const pieces: string[] = [];
  r = await generateStream({ prefer: "anthropic", messages: [U("¿qué hace el glomérulo?")] }, (t) => pieces.push(t));
  assert.equal(r.provider, "anthropic"); assert.equal(pieces.length, 4); assert.equal(r.text, "Hola Sophia, el glomérulo filtra."); assert.equal(lastAnth!.body.stream, true);
  ok("chat en vivo: Claude entrega la respuesta en trozos mientras la escribe");
  _resetAiState(); calls.length = 0; anthMode = "credit"; pieces.length = 0;
  r = await generateStream({ prefer: "anthropic", messages: [U("hola")] }, (t) => pieces.push(t));
  assert.equal(r.provider, "groq"); assert.equal(pieces.join(""), "respuesta de groq"); assert.equal(r.text, "respuesta de groq"); assert.equal(calls.filter((c) => c.startsWith("anthropic")).length, 1);
  ok("chat en vivo sin créditos en Claude → sigue Groq, también en vivo y sin mostrar su <think>");
  // ¿Quién responde?
  const { pickBrain } = await import("../src/shared/ai/tasks.ts");
  const who = (text: string, o: any = {}) => pickBrain({ text, ...o }).prefer;
  assert.equal(who("¿Qué es la albúmina?"), "groq");
  assert.equal(who("¿Cuál es la dosis de amoxicilina en niños?"), "groq");
  assert.equal(who("gracias!"), "groq");
  assert.equal(who("Explícame el síndrome nefrótico"), "anthropic");
  assert.equal(who("¿Por qué se produce edema en el nefrótico?"), "anthropic");
  assert.equal(who("diferencias entre nefrítico y nefrótico"), "anthropic");
  assert.equal(who("muéstrame un ECG con fibrilación auricular"), "anthropic");
  assert.equal(who("¿qué es esto?", { attachment: true }), "anthropic");
  assert.equal(who("hola", { thinking: true }), "anthropic");
  assert.equal(who("¿qué entra en la prueba?", { reference: true }), "anthropic");
  ok("reparto: preguntas simples → Groq (gratis); explicar, comparar, mostrar, adjuntos, app completa o pensar a fondo → Haiku");
  delete process.env.ANTHROPIC_API_KEY; _resetAiState();
}

/* Voz: primero Google Cloud (Chirp 3 HD), y si falla, Gemini */
{
  const { synthesizeSpeech, aiStatus: st } = await import("../src/shared/ai/ai.ts");
  process.env.GOOGLE_TTS_BASE_URL = `http://localhost:${port}/gtts`;
  process.env.GOOGLE_TTS_API_KEY = "gtts-test";
  _resetAiState(); calls.length = 0; gttsMode = "ok";
  let v = await synthesizeSpeech("Hola Sophia", "Kore");
  assert.equal(v.model, "chirp3-hd"); assert.equal(Buffer.from(v.audio, "base64").toString(), "ABCD"); assert.equal(v.mime, "audio/L16;rate=24000");
  assert.equal(lastGtts.voice.name, "es-US-Chirp3-HD-Kore"); assert.equal(lastGtts.input.text, "Hola Sophia");
  ok("voz con Google Cloud (Chirp 3 HD, misma voz elegida) y sin la cabecera WAV");
  _resetAiState(); calls.length = 0; gttsMode = "403";
  v = await synthesizeSpeech("Hola", "Leda");
  assert.notEqual(v.model, "chirp3-hd"); assert.equal(Buffer.from(v.audio, "base64").toString(), "GEMI");
  v = await synthesizeSpeech("Hola otra vez", "Leda");
  assert.equal(calls.filter((c) => c === "google-tts").length, 1, "tras un 403 no insiste con Google");
  assert.ok((st() as any).voz.google.cooling);
  ok("si Google no deja (sin facturación o sin permiso), sigue la voz de Gemini y no insiste");
  delete process.env.GOOGLE_TTS_API_KEY; _resetAiState();

  // Deepgram primero (voz elegida), y si se acaban los créditos, sigue Gemini
  process.env.DEEPGRAM_BASE_URL = `http://localhost:${port}/dg`;
  process.env.DEEPGRAM_API_KEY = "dg-test";
  _resetAiState(); calls.length = 0; dgMode = "ok";
  let d = await synthesizeSpeech("Hola Sophia", "Leda", "", 0, "estrella");
  assert.equal(d.model, "aura-2"); assert.equal(d.voice, "estrella"); assert.equal(Buffer.from(d.audio, "base64").length, 480);
  assert.match(lastDg!.url, /model=aura-2-estrella-es/); assert.match(lastDg!.url, /container=none/); assert.equal(lastDg!.auth, "Token dg-test"); assert.equal(lastDg!.body.text, "Hola Sophia");
  d = await synthesizeSpeech("Hola", "Leda", "", 0, "inventada");
  assert.equal(d.voice, "selena");
  ok("voz con Deepgram (Aura-2 en español, voz elegida; si no existe, Selena)");
  calls.length = 0;
  d = await synthesizeSpeech("Hola desde el chat", "Leda", "", 0, "selena", false);
  assert.notEqual(d.model, "aura-2"); assert.equal(calls.filter((c) => c === "deepgram").length, 0);
  ok("si en ese lugar eligió Gemini, no se usa Deepgram (no gasta créditos)");
  _resetAiState(); calls.length = 0; dgMode = "402";
  d = await synthesizeSpeech("Hola", "Leda", "", 0, "selena");
  assert.notEqual(d.model, "aura-2"); assert.equal(Buffer.from(d.audio, "base64").toString(), "GEMI");
  await synthesizeSpeech("Hola de nuevo", "Leda");
  assert.equal(calls.filter((c) => c === "deepgram").length, 1, "sin créditos no insiste");
  assert.equal((st() as any).voz.deepgram.cooling, "sin créditos");
  ok("sin créditos en Deepgram → sigue la voz de Gemini y avisa «sin créditos»");
  delete process.env.DEEPGRAM_API_KEY; _resetAiState();
}

console.log(`\n✔ ${n} pruebas OK`);
srv.close(); s2.close(); mock.close(); process.exit(0);
