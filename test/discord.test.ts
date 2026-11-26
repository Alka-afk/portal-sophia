/* Cinnabot en Discord: firma, PING, respuesta diferida, mensaje del clic derecho, trozos de 2000 y registro de comandos. */
import http from "node:http";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const hooks: { method: string; url: string; body: any; auth?: string }[] = [];
let lastAi: any = null;
let aiText = "Respuesta de prueba";

const mock = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const url = req.url || "";
    const json = body ? JSON.parse(body) : {};
    const reply = (code: number, data: any) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(data)); };
    if (url.startsWith("/groq/models")) return reply(200, { data: [{ id: "openai/gpt-oss-120b" }, { id: "meta-llama/llama-5-vision-11b" }] });
    if (url.startsWith("/groq/")) {
      lastAi = json;
      return reply(200, { model: json.model, choices: [{ message: { content: aiText } }] });
    }
    if (url.startsWith("/discord/")) {
      hooks.push({ method: req.method || "", url, body: json, auth: req.headers.authorization as string });
      return reply(200, { id: "1" });
    }
    if (url.startsWith("/img/")) { res.writeHead(200, { "Content-Type": "image/png" }); return res.end(Buffer.from([137, 80, 78, 71])); }
    reply(404, {});
  });
});
await new Promise<void>((r) => mock.listen(0, r));
const port = (mock.address() as any).port;
process.env.GROQ_BASE_URL = `http://localhost:${port}/groq`;
process.env.GROQ_API_KEY = "g-test";
process.env.AI_PROVIDERS = "groq";
process.env.DISCORD_API_BASE = `http://localhost:${port}/discord`;
process.env.APPS_ORIGIN = `http://localhost:${port}/sin-apps`;

const { verifyDiscord, handleInteraction, toDiscordChunks, registerCommands, readQuestion } = await import("../src/shared/discord");
const ok = (m: string) => console.log("  ✔", m);

/* ---------- firma ---------- */
const kp = (await webcrypto.subtle.generateKey({ name: "Ed25519" } as any, true, ["sign", "verify"])) as CryptoKeyPair;
const pub = Buffer.from(await webcrypto.subtle.exportKey("raw", kp.publicKey)).toString("hex");
const sign = async (ts: string, body: string) => Buffer.from(await webcrypto.subtle.sign("Ed25519", kp.privateKey, new TextEncoder().encode(ts + body))).toString("hex");
const body = JSON.stringify({ type: 1 });
const sig = await sign("123", body);
assert.equal(await verifyDiscord(body, sig, "123", pub), true);
assert.equal(await verifyDiscord(body + " ", sig, "123", pub), false);
assert.equal(await verifyDiscord(body, sig, "124", pub), false);
assert.equal(await verifyDiscord(body, null, "123", pub), false);
assert.equal(await verifyDiscord(body, sig, "123", ""), false);
ok("solo acepta avisos firmados por Discord");

/* ---------- PING ---------- */
assert.deepEqual(handleInteraction({ type: 1 }, () => {}), { type: 1 });
ok("responde el PING de Discord");

/* ---------- /cinnabot ---------- */
const pending: Promise<unknown>[] = [];
const later = (p: Promise<unknown>) => pending.push(p);
const slash = {
  type: 2, application_id: "999", token: "tok1",
  member: { user: { username: "ale", global_name: "Ale" } },
  data: { name: "cinnabot", type: 1, options: [{ name: "pregunta", value: "¿Qué es la nefrona?" }] },
};
assert.deepEqual(handleInteraction(slash, later), { type: 5 });
await Promise.all(pending.splice(0));
assert.equal(hooks.length, 1);
assert.equal(hooks[0].method, "PATCH");
assert.ok(hooks[0].url.endsWith("/webhooks/999/tok1/messages/@original"));
assert.match(hooks[0].body.content, /\*\*Ale:\*\* ¿Qué es la nefrona\?/);
assert.match(hooks[0].body.content, /Respuesta de prueba/);
assert.match(hooks[0].body.content, /-# 🌸 Cinnabot · Groq/);
assert.deepEqual(hooks[0].body.allowed_mentions, { parse: [] });
assert.match(JSON.stringify(lastAi.messages), /RESPONDES EN DISCORD/);
ok("/cinnabot: dice «pensando…» y luego edita el mensaje con la respuesta de la IA");

/* ---------- clic derecho en un mensaje (con imagen) ---------- */
hooks.length = 0;
const ctx = {
  type: 2, application_id: "999", token: "tok2",
  member: { user: { username: "sophia", global_name: "Sophia" } },
  data: {
    name: "Preguntar a Cinnabot", type: 3, target_id: "55",
    resolved: { messages: { "55": { content: "no entiendo el asa de Henle", author: { username: "ale" }, attachments: [{ url: `http://localhost:${port}/img/a.png`, content_type: "image/png", size: 4 }], embeds: [] } } },
  },
};
const q = readQuestion(ctx)!;
assert.equal(q.texto, "no entiendo el asa de Henle");
assert.equal(q.imagenes.length, 1);
handleInteraction(ctx, later);
await Promise.all(pending.splice(0));
assert.match(hooks[0].body.content, /^> no entiendo el asa de Henle/);
const sent = JSON.stringify(lastAi.messages);
assert.match(sent, /Sophia te pide que leas este mensaje de ale/);
assert.match(sent, /image\/png|image_url/);
ok("«Preguntar a Cinnabot»: lee el mensaje elegido y también su imagen");

/* mensaje vacío */
const empty = { ...ctx, data: { ...ctx.data, resolved: { messages: { "55": { content: "", attachments: [], embeds: [] } } } } };
const r: any = handleInteraction(empty, later);
assert.equal(r.type, 4); assert.equal(r.data.flags, 64);
ok("si el mensaje no tiene texto ni imagen, avisa solo a quien preguntó");

/* ---------- respuestas largas ---------- */
const long = Array.from({ length: 60 }, (_, i) => `Párrafo ${i} ` + "x".repeat(80)).join("\n\n") + "\n```mermaid\ngraph TD;A-->B\n```\nIMAGEN: riñón";
const parts = toDiscordChunks(long);
assert.ok(parts.length >= 3 && parts.every((p) => p.length <= 2000));
assert.ok(!parts.join("").includes("mermaid") && !/IMAGEN:/.test(parts.join("")));
const code = toDiscordChunks("```\n" + "linea de código\n".repeat(200) + "```");
assert.ok(code.every((p) => (p.match(/```/g) || []).length % 2 === 0));
ok("respuestas largas se reparten en mensajes de ≤ 2000 caracteres sin romper el código");

hooks.length = 0;
aiText = long;
handleInteraction(slash, later);
await Promise.all(pending.splice(0));
assert.equal(hooks[0].method, "PATCH");
assert.ok(hooks.length >= 3 && hooks.slice(1).every((h) => h.method === "POST" && h.url.endsWith("/webhooks/999/tok1")));
assert.match(hooks[hooks.length - 1].body.content, /-# 🌸 Cinnabot/);
ok("el resto de una respuesta larga llega como mensajes siguientes");

/* ---------- registrar comandos ---------- */
delete process.env.DISCORD_BOT_TOKEN;
assert.equal((await registerCommands()).ok, false);
process.env.DISCORD_BOT_TOKEN = Buffer.from("123456789012345678").toString("base64url") + ".abc.def";
hooks.length = 0;
const reg = await registerCommands();
assert.equal(reg.ok, true, reg.detail);
assert.equal(hooks[0].method, "PUT");
assert.ok(hooks[0].url.endsWith("/applications/123456789012345678/commands"));
assert.match(hooks[0].auth || "", /^Bot /);
assert.deepEqual(hooks[0].body.map((c: any) => c.name), ["cinnabot", "Preguntar a Cinnabot", "Guardar en la biblioteca", "apuntar", "guardar", "biblioteca", "archivo", "horario", "notas"]);
ok("registra /cinnabot y «Preguntar a Cinnabot» sacando el ID de la app del token");

/* ---------- por HTTP (servidor de la PC) ---------- */
process.env.DISCORD_PUBLIC_KEY = pub;
const { createApp } = await import("../server/app");
const srv = createApp().listen(0);
const base = `http://localhost:${(srv.address() as any).port}`;
const ping = JSON.stringify({ type: 1 });
let res = await fetch(`${base}/api/discord`, { method: "POST", headers: { "content-type": "application/json", "x-signature-ed25519": await sign("77", ping), "x-signature-timestamp": "77" }, body: ping });
assert.equal(res.status, 200); assert.deepEqual(await res.json(), { type: 1 });
res = await fetch(`${base}/api/discord`, { method: "POST", headers: { "content-type": "application/json", "x-signature-ed25519": "00".repeat(64), "x-signature-timestamp": "77" }, body: ping });
assert.equal(res.status, 401);
const st = await (await fetch(`${base}/api/discord`)).json();
assert.equal(st.publicKey, true); assert.equal(st.listo, true); assert.ok(!JSON.stringify(st).includes(pub));
srv.close();
ok("/api/discord: PING firmado → 200, firma falsa → 401, estado sin mostrar claves");

mock.close();
console.log("Discord: todo OK");
