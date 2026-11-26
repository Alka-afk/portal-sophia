/* Cinnabot aprende de Sophia: registro de preguntas, memoria consolidada, olvidar, contexto, resumen diario y repaso inteligente. */
import assert from "node:assert/strict";
import http from "node:http";
import { _setFirestoreBase } from "../src/shared/backup.ts";
import { memoryStore, setLibraryStore } from "../src/shared/biblioteca.ts";
import { _setCuadernosBase } from "../src/shared/cuadernos.ts";
import {
  CONVERSACIONES,
  MEMORIA,
  aprender,
  armarContexto,
  cargarConversaciones,
  cargarMemoria,
  consolidarMemoria,
  contextoSophia,
  esSophia,
  horasHabituales,
  limpiarCacheContexto,
  olvidar,
  pruebasProximas,
  queSabes,
  textoResumenDiario,
  type Memoria,
} from "../src/shared/memoriaSophia.ts";
import { armarRepaso, nuevoBanco, porRepasar, sumarRespuestas, type Banco } from "../src/shared/preguntas.ts";
import { chatRequest, conMemoria } from "../src/shared/ai/tasks.ts";

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

// nube y biblioteca de mentira (nunca se toca la real)
const db = new Map<string, any>();
const srv = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    const id = decodeURIComponent(new URL(req.url!, "http://x").pathname.split("/").pop()!);
    res.setHeader("content-type", "application/json");
    if (req.method === "GET") return db.has(id) ? res.end(JSON.stringify({ fields: db.get(id) })) : ((res.statusCode = 404), res.end("{}"));
    if (req.method === "PATCH") return db.set(id, JSON.parse(b).fields), res.end("{}");
    res.statusCode = 405;
    res.end("{}");
  });
});
await new Promise<void>((r) => srv.listen(0, r));
_setCuadernosBase(`http://127.0.0.1:${(srv.address() as any).port}/v1`);
_setFirestoreBase(`http://127.0.0.1:${(srv.address() as any).port}/v1`); // horario: 404 → sin recordatorios
setLibraryStore(memoryStore());

// IA de mentira
let llamadasIA = 0;
let pedido: any = null;
let respuestaIA: unknown = {};
const ia = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    res.writeHead(200, { "content-type": "application/json" });
    if (req.method === "GET") return res.end(JSON.stringify({ data: [{ id: "openai/gpt-oss-120b" }] }));
    llamadasIA++;
    pedido = JSON.parse(b);
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: typeof respuestaIA === "string" ? respuestaIA : JSON.stringify(respuestaIA) } }] }));
  });
});
await new Promise<void>((r) => ia.listen(0, r));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(ia.address() as any).port}`;
process.env.AI_PROVIDERS = "groq";
delete process.env.CINNABOT_MEMORIA;

// 1. de quién aprende
assert.ok(esSophia("Sophia"));
assert.ok(esSophia("sofi"));
assert.ok(esSophia("Sofía Pérez"));
assert.ok(esSophia("")); // el portal (chat y voz de la página) es de ella
assert.ok(!esSophia("Ale"));
assert.ok(!esSophia("alka"));
process.env.DISCORD_SOPHIA_ID = "123";
assert.ok(esSophia("cuenta-rara", "123"));
delete process.env.DISCORD_SOPHIA_ID;
ok("aprende de Sophia (por nombre o por su id de Discord), no de Ale");

// 2. registro de preguntas
await aprender("discord", "hola");
await aprender("discord", "¿Qué es la poscarga?", "Ale");
await aprender("discord", "  ¿Cómo   se calcula la fracción de eyección?  ", "Sophia");
await aprender("chat", "x".repeat(500));
let conv = await cargarConversaciones();
assert.equal(conv.length, 2);
assert.equal(conv[0].t, "¿Cómo se calcula la fracción de eyección?");
assert.equal(conv[0].c, "discord");
assert.equal(conv[1].t.length, 300);
ok("anota lo que pregunta Sophia (recortado), ignora saludos y lo que pregunta otra persona");

// 3. consolidar: con 2 preguntas no gasta IA; con 3 o más y memoria vieja, sí; después no repite
assert.equal((await consolidarMemoria()).hecho, false);
assert.equal(llamadasIA, 0);
respuestaIA = {
  hechos: ["Prepara el certamen de cardiología", "Estudia fisiología cardiovascular"],
  preferencias: ["Pide ejemplos clínicos"],
  observaciones: ["Vuelve seguido a la fracción de eyección"],
  salud: ["esto no debería guardarse"],
};
await aprender("voz", "Explícame la precarga con un ejemplo clínico");
assert.equal(llamadasIA, 1); // aprender consolidó solo (había 3 nuevas y no había memoria)
let mem = await cargarMemoria();
assert.deepEqual(mem.hechos, ["Prepara el certamen de cardiología", "Estudia fisiología cardiovascular"]);
assert.equal((mem as any).salud, undefined);
assert.ok(mem.actualizada && mem.hasta === (await cargarConversaciones()).at(-1)!.f);
assert.match(pedido.messages.map((m: any) => m.content).join("\n"), /SOLO cosas de estudio/);
assert.match(pedido.messages.map((m: any) => m.content).join("\n"), /precarga con un ejemplo/);
for (const t of ["¿Qué es el gasto cardíaco?", "Dame preguntas de soplos", "¿Qué es la ley de Frank-Starling?"]) await aprender("discord", t, "Sophia");
assert.equal(llamadasIA, 1); // memoria fresca (menos de 20 h): no vuelve a llamar
assert.equal((await consolidarMemoria(true)).hecho, true);
assert.equal(llamadasIA, 2);
ok("consolida con IA solo cuando hay 3+ preguntas nuevas y la memoria tiene más de 20 h; guarda solo hechos, preferencias y observaciones");

// 4. contexto para la IA (sin IA)
const ahora = Date.now();
const iso = (horasAtras: number) => new Date(ahora - horasAtras * 3600_000).toISOString();
let res = sumarRespuestas({ porBanco: {}, historial: [] }, [
  ...[1, 2, 3, 4].map((k) => ({ b: "cardio", n: k, t: "Arritmias", ok: k === 1, f: iso(30) })),
  ...[5, 6, 7].map((k) => ({ b: "cardio", n: k, t: "Hemodinamia", ok: true, f: iso(29) })),
  { b: "renal", n: 1, t: "Equilibrio ácido-base", ok: false, f: iso(2) },
]);
const memoria: Memoria = { ...mem, observaciones: ["Vuelve seguido a la fracción de eyección"] };
const hoy = new Date(ahora).toISOString().slice(0, 10);
const enDias = (d: number) => new Date(ahora + d * 86400_000).toISOString().slice(0, 10);
const recordatorios = [
  { date: enDias(3), time: "", text: "Certamen de cardiología", done: false, repeat: "" },
  { date: enDias(2), time: "", text: "Comprar regalo", done: false, repeat: "" },
  { date: enDias(40), time: "", text: "Examen final", done: false, repeat: "" },
];
const docs = [{ nombre: "Guía de arritmias.pdf", materia: "Cardiología", temas: ["Arritmias", "ECG"], creado: iso(5) }];
const ctx = armarContexto({ resultados: res, memoria, conversaciones: [], docs, recordatorios, hoy });
assert.match(ctx, /LO QUE CINNABOT SABE DE SOPHIA/);
assert.match(ctx, /Le cuesta.*Arritmias \(25%\)/);
assert.match(ctx, /Va bien en: Hemodinamia \(100%\)/);
assert.match(ctx, /Falló hace poco en: .*Equilibrio ácido-base/);
assert.match(ctx, /Guía de arritmias \(Arritmias, ECG\)/);
assert.match(ctx, /Certamen de cardiología \(en 3 días\)/);
assert.doesNotMatch(ctx, /regalo|Examen final/); // no es prueba / está muy lejos
assert.match(ctx, /Prepara el certamen de cardiología/);
assert.match(ctx, /no lo recites/);
assert.ok(ctx.length <= 1600, `contexto largo: ${ctx.length}`);
assert.equal(armarContexto({ resultados: null, memoria: null, conversaciones: [], docs: [], recordatorios: [], hoy }), "");
assert.equal(pruebasProximas(recordatorios, hoy).length, 1);
const noches = Array.from({ length: 10 }, (_, i) => `2026-11-${10 + i}T03:30:00Z`); // 22:30 en Colombia
assert.equal(horasHabituales(noches, "America/Bogota"), "suele estudiar en la noche");
assert.equal(horasHabituales(noches.slice(0, 3)), "");
ok("arma un contexto corto: temas que cuestan y que domina, fallas recientes, biblioteca, pruebas próximas, hábito y memoria");

// 5. el chat recibe ese contexto en el system (y en la versión corta)
limpiarCacheContexto();
const req = await conMemoria(chatRequest({ messages: [{ role: "user", content: "¿Qué es la poscarga?" }] }));
assert.match(req.system, /LO QUE CINNABOT SABE DE SOPHIA/);
assert.match(req.system, /Prepara el certamen/);
assert.match(req.systemCompact || "", /LO QUE CINNABOT SABE DE SOPHIA/);
assert.ok((await contextoSophia()).length > 0);
process.env.CINNABOT_MEMORIA = "off";
const sin = await conMemoria(chatRequest({ messages: [{ role: "user", content: "hola" }] }));
assert.doesNotMatch(sin.system, /LO QUE CINNABOT SABE/);
await aprender("chat", "Esto no se debería guardar porque está apagada");
assert.ok(!(await cargarConversaciones()).some((c) => /apagada/.test(c.t)));
delete process.env.CINNABOT_MEMORIA;
ok("el chat recibe lo que sabe de Sophia; con CINNABOT_MEMORIA=off no aprende ni lo usa");

// 6. «qué sabes de mí» y «olvida»
let txt = await queSabes();
assert.match(txt, /De lo que me has preguntado/);
assert.match(txt, /Prepara el certamen de cardiología/);
assert.match(txt, /olvida lo de/);
const borradas = await olvidar("olvida lo del certamen");
assert.deepEqual(borradas, ["Prepara el certamen de cardiología"]);
mem = await cargarMemoria();
assert.ok(!mem.hechos.some((h) => /certamen/i.test(h)));
assert.ok(mem.hechos.includes("Estudia fisiología cardiovascular"));
assert.deepEqual(await olvidar("olvida lo de los dinosaurios"), []);
await olvidar("olvida todo lo que sabes");
mem = await cargarMemoria();
assert.equal(mem.hechos.length + mem.preferencias.length + mem.observaciones.length, 0);
assert.equal((await cargarConversaciones()).length, 0);
assert.ok(db.has(MEMORIA) && db.has(CONVERSACIONES));
limpiarCacheContexto();
txt = await queSabes();
assert.match(txt, /Todavía no sé mucho de ti/);
ok("«qué sabes de mí» muestra la memoria; «olvida …» borra lo que calce (y «olvida todo» borra todo)");

// 7. resumen del día (sin IA)
// se usa la fecha local del portal para no depender de la hora a la que corre la prueba
const { localNow } = await import("../src/shared/sophiaData.ts");
const hoyLocal = localNow().date;
const r7 = textoResumenDiario({
  resultados: sumarRespuestas({ porBanco: {}, historial: [] }, [
    { b: "x", n: 1, t: "Soplos", ok: true, f: new Date().toISOString() },
    { b: "x", n: 2, t: "Soplos", ok: false, f: new Date().toISOString() },
    { b: "x", n: 3, t: "Soplos", ok: false, f: new Date().toISOString() },
  ]),
  memoria: null,
  conversaciones: [{ f: new Date().toISOString(), c: "discord", t: "¿Qué es un soplo?" }],
  docs: [{ nombre: "Soplos.pdf", materia: "", creado: new Date().toISOString() }],
  recordatorios: [{ date: hoyLocal, time: "", text: "Control de semiología", done: false, repeat: "" }],
  hoy: hoyLocal,
});
assert.match(r7, /Resumen de hoy/);
assert.match(r7, /Respondiste \*\*3\*\* preguntas y acertaste \*\*33%\*\*. Costaron: Soplos/);
assert.match(r7, /Me hiciste \*\*1\*\* pregunta\./);
assert.match(r7, /Subiste «Soplos.pdf»/);
assert.match(r7, /Control de semiología \(hoy\)/);
assert.match(r7, /repaso corto de \*\*Soplos\*\*/);
assert.ok(r7.length < 1990);
assert.equal(textoResumenDiario({ resultados: null, memoria: null, conversaciones: [], docs: [], recordatorios: [], hoy: hoyLocal }), "");
ok("resumen del día: preguntas y acierto, lo que preguntó, lo que subió, pruebas y qué repasar; vacío si no hubo nada");

// 8. repaso inteligente: junta lo que falló en todos los bancos y cada respuesta vuelve a su banco
const b1: Banco = { ...nuevoBanco("Cardio", "Cardiología"), id: "cardio" };
b1.preguntas = [1, 2, 3, 4].map((k) => ({ n: k, t: "Arritmias", q: `¿C${k}?`, o: ["a", "b"], c: [0], p: "", b: "", m: "" }));
b1.preguntas[3].flag = "anulada";
const b2: Banco = { ...nuevoBanco("Renal", "Nefrología"), id: "renal" };
b2.preguntas = [{ n: 1, t: "Ácido-base", q: "¿R1?", o: ["a", "b"], c: [1], p: "", b: "", m: "", fig: "f1" }];
b2.figs = { f1: "data:image/png;base64,AAA" };
res = sumarRespuestas({ porBanco: {}, historial: [] }, [
  { b: "cardio", n: 1, t: "Arritmias", ok: true },
  { b: "cardio", n: 2, t: "Arritmias", ok: false },
  { b: "cardio", n: 3, t: "Arritmias", ok: false },
  { b: "cardio", n: 3, t: "Arritmias", ok: true }, // acertó la última y lleva 1 de 2 (no menos de la mitad): no entra
  { b: "cardio", n: 4, t: "Arritmias", ok: false }, // anulada: no entra
  { b: "renal", n: 1, t: "Ácido-base", ok: false },
]);
assert.deepEqual(porRepasar(res).map((x) => `${x.b}#${x.n}`).sort(), ["cardio#2", "cardio#4", "renal#1"]);
const rep = armarRepaso(res, [b1, b2])!;
assert.equal(rep.id, "repaso-inteligente");
assert.equal(rep.preguntas.length, 2);
assert.deepEqual(rep.preguntas.map((p) => p.n), [1, 2]);
assert.deepEqual(Object.values(rep.repaso!).map((x) => `${x.b}#${x.n}`).sort(), ["cardio#2", "renal#1"]);
assert.equal(rep.figs?.f1, "data:image/png;base64,AAA");
assert.equal(armarRepaso({ porBanco: {}, historial: [] }, [b1]), null);
ok("repaso inteligente: junta las falladas de todos los bancos (sin anuladas), numera de nuevo y recuerda de qué banco viene cada una");


// 9. Discord entiende los pedidos sobre la memoria (y no los confunde con otros)
const { QUE_SABES, OLVIDA } = await import("../src/shared/discord.ts");
const sinT = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
for (const t of ["Qué sabes de mí?", "que recuerdas sobre mi", "qué has aprendido de mí"]) assert.ok(QUE_SABES.test(sinT(t)), t);
for (const t of ["Olvida lo del certamen", "olvídate de eso", "borra de tu memoria lo de soplos"]) assert.ok(OLVIDA.test(sinT(t)), t);
for (const t of ["qué sabes de arritmias", "borra el apunte del lunes", "me olvidé de estudiar"]) assert.ok(!QUE_SABES.test(sinT(t)) && !OLVIDA.test(sinT(t)), t);
console.log("  ✅ 9. Discord: «qué sabes de mí» y «olvida …» se reconocen sin confundirse con otros pedidos");

srv.close();
ia.close();
console.log("✔ Cinnabot aprende de Sophia: todo OK");
