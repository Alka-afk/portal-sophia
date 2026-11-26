/** Modo voz v2 de la página: en vivo, modos, esquema en pantalla. IA simulada (Groq compatible). */
import assert from "node:assert/strict";
import http from "node:http";
import { _setFirestoreBase } from "../src/shared/backup.ts";
import { _setCuadernosBase } from "../src/shared/cuadernos.ts";
import { guardarClaseTask, limpiarVoz, modoDe, vozClaseTask } from "../src/shared/vozClase.ts";
import { htmlEsquema } from "../src/shared/esquema.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const ok = (m: string) => console.log("  ✓", m);
// Firestore apagado: el contexto del portal falla rápido y se sigue sin él
_setFirestoreBase("http://127.0.0.1:9");
_setCuadernosBase("http://127.0.0.1:9");

const pedidos: any[] = [];
const RESP_CLASE =
  "GESTO: explica\nESQUEMA: fases del potencial de acción\nLa repolarización es la vuelta al reposo. Imagina un globo que se desinfla: sale potasio y la célula vuelve a negativa. Por ejemplo, en la hiperkalemia la onda T se ve picuda. ¿Te queda claro por qué?";
const srv = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    const body = JSON.parse(b || "{}");
    pedidos.push(body);
    const sys = String(body.messages?.[0]?.content || "");
    if (/ESQUEMA visual/.test(sys)) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: JSON.stringify({ titulo: "Potencial de acción", flujo: ["Fase 0", "Fase 2", "Fase 3"], bloques: [{ titulo: "Iones", puntos: ["Na entra", "K sale"] }] }) } }] }));
    }
    const todo = JSON.stringify(body.messages);
    if (/búsqueda en inglés de 2 a 5 palabras para encontrar/.test(todo) && !body.stream) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: "erythema migrans rash | Eritema migratorio" } }] }));
    }
    if (body.stream) {
      const RESP = /SIN MARCAS/.test(todo) ? "GESTO: explica\nEl eritema migratorio es una mancha roja que crece. Aparece en la enfermedad de Lyme." : RESP_CLASE;
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (let i = 0; i < RESP.length; i += 12) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: RESP.slice(i, i + 12) } }] })}\n\n`);
      res.write("data: [DONE]\n\n");
      return res.end();
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: "ok" } }] }));
  });
});
await new Promise<void>((r) => srv.listen(0, r));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(srv.address() as any).port}`;

/* limpiar lo que se lee */
const l = limpiarVoz("GESTO: Celebra\nHola **Sophia**.\nIMAGEN: heart anatomy | Corazón\nESQUEMA: ciclo cardíaco");
assert.equal(l.gesto, "celebra");
assert.equal(l.texto, "Hola Sophia.");
assert.deepEqual(l.imagen, { query: "heart anatomy", caption: "Corazón" });
assert.equal(l.esquema, "ciclo cardíaco");
assert.equal(modoDe("quiz"), "quiz");
assert.equal(modoDe("cualquiera"), "clase");
ok("limpia IMAGEN/ESQUEMA y markdown; modos válidos");

/* una respuesta en modo clase */
const eventos: any[] = [];
const r = await vozClaseTask({ modo: "clase", topic: "Fisiología cardíaca", messages: [{ role: "user", content: "explícame la repolarización" }] }, (e) => eventos.push(e));
const enVivo = eventos.filter((e) => e.d).map((e) => e.d).join("");
assert.ok(eventos.filter((e) => e.d).length > 3, "llega en pedacitos (en vivo)");
assert.match(enVivo, /^GESTO: explica\nESQUEMA: fases del potencial de acción\nLa repolarización es la vuelta al reposo\./);
const iGesto = eventos.findIndex((e) => e.gesto), iPrep = eventos.findIndex((e) => e.preparando), iUltimo = eventos.map((e) => !!e.d).lastIndexOf(true);
assert.equal(eventos[iGesto].gesto, "explica");
assert.equal(eventos[iPrep].preparando, "fases del potencial de acción");
assert.ok(iGesto < iUltimo && iPrep < iUltimo, "el gesto y el esquema se avisan mientras todavía habla (no al final)");
assert.doesNotMatch(r.text, /GESTO/);
assert.equal(r.text.includes("ESQUEMA"), false, "la línea ESQUEMA no queda en lo que se dice");
assert.match(r.text, /onda T se ve picuda/);
const esq = eventos.find((e) => e.esquema)?.esquema;
assert.equal(esq.titulo, "Potencial de acción");
assert.deepEqual(r.esquema, esq);
const pedidoClase = pedidos.find((p) => p.stream);
const sysClase = pedidoClase.messages[0].content;
assert.match(sysClase, /MODO CLASE A FONDO/);
assert.match(sysClase, /ejemplo clínico/);
assert.doesNotMatch(sysClase, /Sé breve: 2 a 5 oraciones/, "a fondo: sin el límite de respuestas cortas");
assert.ok(pedidoClase.max_tokens >= 1400 || pedidoClase.max_completion_tokens >= 1400, "deja respuestas largas");
assert.match(sysClase, /Tema actual: Fisiología cardíaca/);
ok("modo clase: responde en vivo, piensa más (sin límite corto), y deja un esquema en pantalla");

/* modo rápido: corto */
pedidos.length = 0;
await vozClaseTask({ modo: "rapido", messages: [{ role: "user", content: "qué es la repolarización" }] });
const pr = pedidos.find((p) => p.stream);
assert.match(pr.messages[0].content, /MODO RÁPIDO/);
assert.match(pr.messages[0].content, /Sé breve: 2 a 5 oraciones/);
assert.ok(pr.max_tokens < (pedidoClase.max_tokens), "menos largo que a fondo");
ok("modo rápido: respuestas cortas");

/* quiz y caso clínico llevan sus instrucciones */
for (const [modo, marca] of [["quiz", /MODO QUIZ/], ["caso", /MODO CASO CLÍNICO/], ["repaso", /MODO REPASO/]] as const) {
  pedidos.length = 0;
  await vozClaseTask({ modo, messages: [{ role: "user", content: "empecemos con riñón" }] });
  assert.match(pedidos.find((p) => p.stream).messages[0].content, marca);
}
ok("quiz, caso clínico y repaso tienen sus propias reglas");

/* lo pide y la IA no lo puso: se hace igual */
const ev2: any[] = [];
const r2 = await vozClaseTask({ modo: "clase", messages: [{ role: "user", content: "SIN MARCAS hazme un esquema del eritema y muéstrame una foto" }] }, (e) => ev2.push(e));
assert.ok(ev2.some((e) => e.preparando), "empieza a dibujar el esquema aunque la IA no lo marcó");
assert.ok(r2.esquema, "y lo entrega");
assert.deepEqual(r2.image, { query: "erythema migrans rash", caption: "Eritema migratorio" });
assert.ok(ev2.some((e) => e.imagen));
const ev3: any[] = [];
const r3 = await vozClaseTask({ modo: "rapido", messages: [{ role: "user", content: "SIN MARCAS qué es el eritema" }] }, (e) => ev3.push(e));
assert.ok(!ev3.some((e) => e.preparando || e.imagen) && !r3.image, "si no lo pide ni la IA lo ve útil, no muestra nada");
const sysProactivo = pedidos.find((p) => p.stream).messages[0].content;
assert.match(sysProactivo, /TÚ decides cuándo sirve, y SIEMPRE que te lo pidan/);
ok("decide solo cuándo mostrar esquema o imagen, y si se lo piden lo hace aunque la IA lo olvide");

/* esquema de la página: versión que se adapta a la pantalla */
assert.match(htmlEsquema({ titulo: "X", bloques: [{ titulo: "a", puntos: ["b"] }] }, { fluido: true }), /width:auto/);
await assert.rejects(guardarClaseTask({ turns: [], cuaderno: "m1" }), /Todavía no hay una clase/);
ok("esquema adaptable y guardar pide una clase");

srv.close();
console.log("✔ modo voz v2: todo OK");
