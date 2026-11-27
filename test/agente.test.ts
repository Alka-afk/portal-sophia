/* Chat de Cinnabot con acciones (/api/cinnabot): planifica, ejecuta herramientas, manda tarjetas y responde en vivo.
   IA (Groq compatible) y Firestore simulados: no gasta cuota ni toca datos reales. */
import assert from "node:assert/strict";
import http from "node:http";
import { _setFirestoreBase } from "../src/shared/backup.ts";
import { memoryStore, setLibraryStore, addDocument } from "../src/shared/biblioteca.ts";
import { _setCuadernosBase, loadIndice, mutateIndice } from "../src/shared/cuadernos.ts";
import { cargarBanco } from "../src/shared/preguntas.ts";
import { cargarSemestre, guardarSemestre, semestreVacio } from "../src/shared/semestre.ts";
import { agenteTask, HERRAMIENTAS, PIDE_ACCION } from "../src/shared/agente.ts";
import { normalize } from "../src/shared/search.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off";

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

/* Firestore de mentira */
const db = new Map<string, any>();
const nube = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    const id = decodeURIComponent(new URL(req.url!, "http://x").pathname.split("/").pop()!);
    res.setHeader("content-type", "application/json");
    if (req.method === "GET") return db.has(id) ? res.end(JSON.stringify({ fields: db.get(id), updateTime: "2026-11-26T00:00:00Z" })) : ((res.statusCode = 404), res.end("{}"));
    if (req.method === "PATCH") return db.set(id, JSON.parse(b).fields), res.end(JSON.stringify({ updateTime: new Date().toISOString() }));
    if (req.method === "DELETE") return db.delete(id), res.end("{}");
    res.statusCode = 405;
    res.end("{}");
  });
});
await new Promise<void>((r) => nube.listen(0, r));
_setCuadernosBase(`http://127.0.0.1:${(nube.address() as any).port}/v1`);
_setFirestoreBase(`http://127.0.0.1:${(nube.address() as any).port}/v1`);
setLibraryStore(memoryStore());

/* IA de mentira: el planificador devuelve `plan`; cada herramienta, su JSON; la respuesta final llega en vivo */
let plan: any = { acciones: [] };
let planFalla = false;
const pedidos: any[] = [];
const ia = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    if (req.method === "GET") return res.writeHead(200, { "content-type": "application/json" }), res.end(JSON.stringify({ data: [] }));
    const body = JSON.parse(b || "{}");
    pedidos.push(body);
    const sys = String(body.messages?.[0]?.content || "");
    const resp = (content: string) => (res.writeHead(200, { "content-type": "application/json" }), res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content } }] })));
    if (body.stream) {
      const R = "¡Listo, Sophia! ☁️ Ya quedó hecho. ¿Seguimos repasando?";
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (let i = 0; i < R.length; i += 10) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: R.slice(i, i + 10) } }] })}\n\n`);
      res.write("data: [DONE]\n\n");
      return res.end();
    }
    if (/planificador del chat de Cinnabot/.test(sys)) {
      if (planFalla) return (res.writeHead(500), res.end("{}"));
      return resp(JSON.stringify(plan));
    }
    if (/Crea preguntas de selección múltiple/.test(sys))
      return resp(JSON.stringify({ preguntas: [1, 2, 3].map((i) => ({ q: `¿Pregunta ${i} sobre potasio?`, o: ["A) uno", "B) dos", "C) tres", "D) cuatro"], c: ["C"], t: "Potasio", p: "pista", m: "porque sí" })) }));
    if (/Crea flashcards/.test(sys)) return resp(JSON.stringify({ flashcards: [{ f: "¿Ion de la fase 0?", a: "Sodio" }, { f: "¿Ion de la fase 3?", a: "Potasio", m: "K de Kae" }] }));
    if (/Escribe material de estudio/.test(sys)) return resp("## Potencial de acción\n- Fase 0: entra **sodio**\n- Fase 3: sale potasio\n## Perlas clínicas\n- La hiperkalemia da T picudas.");
    resp("ok");
  });
});
await new Promise<void>((r) => ia.listen(0, r));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(ia.address() as any).port}`;
process.env.AI_PROVIDERS = "groq";

const AHORA = new Date("2026-11-26T15:00:00Z");
async function chat(texto: string, extra: any = {}) {
  const ev: any[] = [];
  const fin = await agenteTask({ messages: [...(extra.antes || []), { role: "user", content: texto, ...(extra.msg || {}) }], topic: "Fisiología", ...extra }, (o) => ev.push(o), { now: AHORA });
  return {
    fin,
    ev,
    texto: ev.filter((e) => e.d).map((e) => e.d).join(""),
    tarjetas: ev.filter((e) => e.tarjeta).map((e) => e.tarjeta),
    pasos: ev.filter((e) => e.paso).map((e) => e.paso),
    cliente: ev.filter((e) => e.cliente).map((e) => e.cliente),
  };
}
const planificados = () => pedidos.filter((p) => /planificador del chat/.test(String(p.messages?.[0]?.content))).length;

// 1. el filtro: preguntas normales no gastan el planificador
assert.ok(PIDE_ACCION.test(normalize("hazme un apunte de esto")));
assert.ok(PIDE_ACCION.test(normalize("Créame flashcards de farmaco")));
assert.ok(PIDE_ACCION.test(normalize("pásalo a pdf")));
assert.ok(!PIDE_ACCION.test(normalize("¿por qué sube el potasio en la acidosis?")));
assert.equal(new Set(HERRAMIENTAS.map((h) => h.id)).size, HERRAMIENTAS.length);
const r1 = await chat("¿por qué sube el potasio en la acidosis?");
assert.equal(planificados(), 0);
assert.equal(r1.tarjetas.length, 0);
assert.match(r1.texto, /Listo, Sophia/);
assert.equal(r1.fin.provider, "groq");
const sys1 = String(pedidos.filter((p) => p.stream).pop().messages[0].content);
assert.match(sys1, /doctora que además es una profesora|doctora-profesora/);
assert.match(sys1, /```esquema/);
ok("una pregunta normal responde en vivo, como profesora (paso a paso y con esquema), sin planificar ni hacer acciones");

// 2. crear un apunte en un cuaderno que existe
await mutateIndice((i) => void i.materias.push({ id: "fis", nombre: "Fisiología", icono: "🫀", color: "#34d399" }));
plan = { acciones: [{ h: "crear_apunte", a: { cuaderno: "fisiologia", titulo: "Potencial de acción", tema: "potencial de acción cardíaco" } }] };
const r2 = await chat("Crea un apunte del potencial de acción en mi cuaderno de fisiología");
const ap = r2.tarjetas.find((t) => t.tipo === "apunte");
assert.ok(ap, "tarjeta del apunte");
assert.equal(ap.cuaderno, "Fisiología");
assert.equal(ap.titulo, "Potencial de acción");
assert.equal(ap.nuevoCuaderno, false);
assert.match(ap.url, /cuaderno=/);
assert.deepEqual(r2.pasos.map((p) => p.estado), ["haciendo", "listo"]);
const ix = await loadIndice();
assert.equal(ix.apuntes.length, 1);
assert.equal(ix.apuntes[0].materiaId, "fis");
const final = pedidos.filter((p) => p.stream).pop();
assert.match(String(final.messages[0].content), /ACCIONES:\n- crear_apunte: Creé el apunte «Potencial de acción» en el cuaderno Fisiología/);
// el planificador vio los cuadernos que existen
const pl = pedidos.filter((p) => /planificador del chat/.test(String(p.messages?.[0]?.content))).pop();
assert.match(JSON.stringify(pl.messages), /CUADERNOS: Fisiología/);
ok("crea el apunte en el cuaderno pedido, avisa el progreso y Cinnabot responde sabiendo qué hizo");

// 3. cuaderno que no existe → lo crea; sin cuaderno → pregunta cuál, con botones
plan = { acciones: [{ h: "crear_apunte", a: { cuaderno: "Farmacología", tema: "antibióticos" } }] };
const r3 = await chat("haz un apunte de antibióticos en farmacología");
assert.equal(r3.tarjetas[0].nuevoCuaderno, true);
assert.ok((await loadIndice()).materias.some((m) => m.nombre === "Farmacología"));
plan = { acciones: [{ h: "crear_apunte", a: { tema: "riñón" } }] };
const r3b = await chat("hazme un apunte del riñón");
assert.equal(r3b.tarjetas[0].tipo, "elegir");
assert.ok(r3b.tarjetas[0].opciones.some((o: any) => /Fisiología/.test(o.etiqueta)));
assert.equal(r3b.pasos.pop().estado, "falta");
ok("si el cuaderno no existe lo crea; si no dijo cuál, pregunta con botones");

// 4. preguntas → banco guardado y tarjeta para responder ahí
plan = { acciones: [{ h: "crear_preguntas", a: { tema: "potasio", cantidad: 3 } }] };
const r4 = await chat("hazme un quiz de potasio");
const bc = r4.tarjetas[0];
assert.equal(bc.tipo, "banco");
assert.equal(bc.n, 3);
assert.deepEqual(bc.preguntas[0].c, [2]);
const guardado = await cargarBanco(bc.id);
assert.equal(guardado?.preguntas.length, 3);
ok("las preguntas quedan como banco en Preguntas y se pueden responder en el chat");

// 5. flashcards desde el adjunto (el texto viaja, el archivo queda en el navegador)
plan = { acciones: [{ h: "flashcards", a: { tema: "fases", desde: "adjunto" } }] };
const r5 = await chat("hazme flashcards de esto", { adjunto: { nombre: "clase.docx", tipo: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }, msg: { extractedText: "La fase 0 es la despolarización rápida por sodio.", fileName: "clase.docx" } });
assert.equal(r5.tarjetas[0].tipo, "flashcards");
assert.equal(r5.tarjetas[0].items.length, 2);
const pf = pedidos.filter((p) => /Crea flashcards/.test(String(p.messages?.[0]?.content))).pop();
assert.match(JSON.stringify(pf.messages), /MATERIAL: el archivo «clase.docx»/);
assert.match(JSON.stringify(pf.messages), /despolarización rápida/);
ok("usa el archivo adjunto como material cuando lo pide «de esto»");

// 6. examen en Mi semestre (materia nueva) y recordatorio
await guardarSemestre({ ...semestreVacio("2026-08-10"), materias: [{ id: "far", nombre: "Farmacología", color: "rosa", icono: "💊" }] });
plan = {
  acciones: [
    { h: "agregar_examen", a: { materia: "Patología", titulo: "Parcial 2", fecha: "2026-12-03", peso: 25, temas: "Inflamación" } },
    { h: "agregar_recordatorio", a: { texto: "Comprar bata", fecha: "2026-11-28" } },
  ],
};
const r6 = await chat("tengo parcial de patología el 3 de diciembre que vale 25% y recuérdame comprar bata el sábado");
const { sem } = await cargarSemestre();
const pat = sem.materias.find((m) => m.nombre === "Patología");
assert.ok(pat);
assert.deepEqual(sem.evaluaciones.map((e) => [e.titulo, e.peso, e.fecha, e.materiaId]), [["Parcial 2", 25, "2026-12-03", pat!.id]]);
assert.equal(sem.recordatorios[0].texto, "Comprar bata");
assert.equal(r6.tarjetas[0].faltan, 7);
assert.equal(r6.tarjetas[0].materiaNueva, true);
assert.equal(r6.tarjetas[1].tipo, "recordatorio");
plan = { acciones: [{ h: "agregar_examen", a: { materia: "Patología" } }] };
const r6b = await chat("anota un examen de patología");
assert.equal(r6b.pasos.pop().estado, "falta");
assert.match(String(pedidos.filter((p) => p.stream).pop().messages[0].content), /falta la fecha/);
ok("anota exámenes (creando la materia) y recordatorios en Mi semestre; si falta la fecha, la pregunta");

// 7. biblioteca y acciones del navegador
await addDocument(new TextEncoder().encode("pdf"), { nombre: "Guía de potasio.pdf", tipo: "application/pdf", materia: "Fisiología", origen: "portal" });
plan = { acciones: [{ h: "buscar_biblioteca", a: { consulta: "potasio" } }, { h: "convertir", a: { formato: "pdf" } }] };
const r7 = await chat("tráeme el pdf de potasio y pasa esta foto a pdf", { adjunto: { nombre: "foto.jpg", tipo: "image/jpeg" } });
assert.equal(r7.tarjetas[0].tipo, "archivos");
assert.equal(r7.tarjetas[0].items[0].nombre, "Guía de potasio.pdf");
assert.deepEqual(r7.cliente, [{ h: "convertir", a: { formato: "pdf" } }]);
const r7b = await chat("pasa esto a pdf");
assert.deepEqual(r7b.cliente, []); // sin adjunto no hay nada que convertir
ok("trae archivos de la biblioteca y deja al navegador las conversiones (solo si hay adjunto)");

// 8. acción elegida en el menú «/», aunque el planificador no la proponga
plan = { acciones: [] };
const r8 = await chat("ciclo cardíaco", { herramienta: "flashcards" });
assert.equal(r8.tarjetas[0].tipo, "flashcards");
ok("el menú «/» fuerza la acción elegida");

// 8b. la malla: en qué va y qué se le viene
{
  const { guardarProgreso, marcarHasta, progresoVacio } = await import("../src/shared/malla.ts");
  await guardarProgreso(marcarHasta(progresoVacio(), 4));
  plan = { acciones: [{ h: "ver_malla", a: { semestre: "siguiente" } }] };
  const rm = await chat("¿qué se me viene el próximo semestre?");
  assert.equal(rm.tarjetas[0].tipo, "malla");
  assert.equal(rm.tarjetas[0].numero, 5);
  assert.equal(rm.tarjetas[0].aprobados, 64);
  assert.match(String(pedidos.filter((p) => p.stream).pop().messages[0].content), /Semestre 5 \(16 créditos\): Línea de Formación Humanista/);
  ok("lee la malla: el semestre que se le viene y cuánto lleva");
}

// 9. si el planificador falla, Cinnabot igual responde
planFalla = true;
const r9 = await chat("crea un apunte de algo");
assert.equal(r9.tarjetas.length, 0);
assert.match(r9.texto, /Listo/);
planFalla = false;
ok("si el planificador falla, responde igual sin acciones");

nube.close();
ia.close();
console.log(`\nChat de Cinnabot: ${n} pruebas OK`);
