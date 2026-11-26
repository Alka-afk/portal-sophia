/* Sección Preguntas: limpiar lo que entrega la IA, juntar lotes (repetidas y clave), nube, resultados por tema y la tarea de IA. */
import assert from "node:assert/strict";
import http from "node:http";
import { _setCuadernosBase } from "../src/shared/cuadernos.ts";
import { borrarBanco, cargarBanco, cargarIndice, cargarResultados, esDudosa, estadoPorTema, guardarBanco, guardarRespuestas, indiceDe, juntarLotes, normalizarPregunta, nuevoBanco, sinLetra, sumarRespuestas } from "../src/shared/preguntas.ts";
import { extraerPreguntasTask } from "../src/shared/ai/preguntasIA.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

// 1. letras, índices y alternativas con letra
assert.equal(indiceDe("B", 4), 1);
assert.equal(indiceDe("c)", 4), 2);
assert.equal(indiceDe(0, 4), 0);
assert.equal(indiceDe("E", 4), null);
assert.equal(sinLetra("B) Aumento de aldosterona"), "Aumento de aldosterona");
assert.equal(sinLetra("(c) Hipokalemia"), "Hipokalemia");
assert.equal(sinLetra("Hipertensión arterial"), "Hipertensión arterial");
ok("entiende «B», «c)», índices y quita la letra de las alternativas");

// 2. normalizar: sin correcta → «sin» y dudosa; alternativas creadas → «gen»
const p1 = normalizarPregunta({ q: "¿Qué hormona…?", o: ["A) Renina", "B) Aldosterona"], c: ["B"], t: "Endocrino" }, 1)!;
assert.deepEqual(p1.c, [1]);
assert.ok(!esDudosa(p1));
const p2 = normalizarPregunta({ q: "¿Y esta?", o: ["x", "y"], c: [] }, 2)!;
assert.equal(p2.flag, "sin");
assert.ok(esDudosa(p2));
const p3 = normalizarPregunta({ q: "Abierta", o: ["a", "b", "c", "d"], c: [0], gen: true }, 3)!;
assert.equal(p3.flag, "gen");
assert.equal(normalizarPregunta({ q: "", o: ["a", "b"] }, 4), null);
assert.equal(normalizarPregunta({ q: "una sola", o: ["a"] }, 5), null);
ok("marca como dudosas las que no tienen correcta o tienen alternativas creadas");

// 3. juntar lotes: repetidas (traslape) se quedan con la más completa; la clave del final se aplica
const { preguntas, claveAplicada } = juntarLotes([
  { preguntas: [{ num: 1, q: "¿Causa de hiperaldosteronismo?", o: ["Adenoma", "Feocromocitoma"], c: [0], t: "Endocrino" }, { num: 2, q: "¿Qué mide el FEV1?", o: ["Volumen", "Flujo"], c: [], t: "Respiratorio" }] },
  { preguntas: [{ num: 2, q: "¿Qué mide el FEV1?", o: ["Volumen", "Flujo"], c: [], t: "Respiratorio", m: "explicación" }, { num: 3, q: "¿Riñón?", o: ["a", "b", "c"], c: [], flag: "ia", t: "Renal" }], clave: { "2": "A", "3": "C" } },
]);
assert.equal(preguntas.length, 3);
assert.deepEqual(preguntas.map((p) => p.n), [1, 2, 3]);
assert.equal(preguntas[1].m, "explicación"); // se quedó con la versión más completa
assert.deepEqual(preguntas[1].c, [0]);
assert.equal(preguntas[1].flag, undefined);
assert.deepEqual(preguntas[2].c, [2]);
assert.equal(preguntas[2].flag, undefined);
assert.equal(claveAplicada, 2);
ok("junta lotes sin repetir y aplica la clave de respuestas del documento");

// 4. resultados: suma intentos y el dominio usa la última respuesta
let r = sumarRespuestas({ porBanco: {}, historial: [] }, [
  { b: "b1", n: 1, t: "Renal", ok: false },
  { b: "b1", n: 1, t: "Renal", ok: true, pista: true },
  { b: "b1", n: 2, t: "Renal", ok: false },
  { b: "b1", n: 3, t: "Endocrino", ok: true },
]);
assert.equal(r.porBanco.b1["1"].i, 2);
assert.equal(r.porBanco.b1["1"].a, 1);
assert.equal(r.porBanco.b1["1"].pi, 1);
const et = estadoPorTema(r);
assert.equal(et[0].tema, "Renal"); // lo que más cuesta primero
assert.equal(et[0].dominio, 0.5);
assert.equal(et[1].dominio, 1);
assert.equal(r.historial.length, 4);
ok("resultados por pregunta y por tema (lo que más cuesta va primero)");

// 5. nube (Firestore de mentira): guardar, índice, cargar, resultados y borrar
const db = new Map<string, any>();
const srv = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    const id = decodeURIComponent(new URL(req.url!, "http://x").pathname.split("/").pop()!);
    res.setHeader("content-type", "application/json");
    if (req.url!.includes("/groq") || req.url!.includes("chat/completions") || req.url!.endsWith("/models")) return; // no aplica
    if (req.method === "GET") return db.has(id) ? res.end(JSON.stringify({ fields: db.get(id) })) : ((res.statusCode = 404), res.end("{}"));
    if (req.method === "PATCH") return db.set(id, JSON.parse(b).fields), res.end("{}");
    if (req.method === "DELETE") return db.delete(id), res.end("{}");
    res.statusCode = 405;
    res.end("{}");
  });
});
await new Promise<void>((ok) => srv.listen(0, ok));
_setCuadernosBase(`http://127.0.0.1:${(srv.address() as any).port}/v1`);
const banco = nuevoBanco("Banco de prueba", "Fisiología", "🫀");
banco.preguntas = preguntas;
await guardarBanco(banco);
const ix = await cargarIndice();
assert.equal(ix.bancos.length, 1);
assert.equal(ix.bancos[0].n, 3);
assert.deepEqual(ix.bancos[0].temas, ["Endocrino", "Respiratorio", "Renal"]);
assert.equal(ix.bancos[0].dudosas, 0);
const vuelto = await cargarBanco(banco.id);
assert.equal(vuelto?.preguntas.length, 3);
assert.equal(vuelto?.emojis?.Renal, "🫘");
await guardarRespuestas([{ b: banco.id, n: 1, t: "Endocrino", ok: true }]);
await guardarRespuestas([{ b: banco.id, n: 1, t: "Endocrino", ok: false }]); // otro dispositivo: se suma, no se pisa
const res = await cargarResultados();
assert.equal(res.porBanco[banco.id]["1"].i, 2);
await borrarBanco(banco.id);
assert.equal((await cargarIndice()).bancos.length, 0);
assert.equal(await cargarBanco(banco.id), null);
ok("nube: guarda el banco y su fila en el índice, suma resultados y borra");
srv.close();

// 6. tarea de IA (Groq de mentira, páginas de solo texto)
let pedido: any = null;
const ia = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    res.writeHead(200, { "content-type": "application/json" });
    if (req.method === "GET") return res.end(JSON.stringify({ data: [{ id: "openai/gpt-oss-120b" }] }));
    pedido = JSON.parse(b);
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: JSON.stringify({ preguntas: [{ num: 7, q: "¿Q?", o: ["A) x", "B) y"], c: ["B"], marca: "subrayada", t: "Renal" }, { num: 8, q: "¿Sin marca?", o: ["x", "y"], c: [0], marca: "ninguna", t: "Renal" }], clave: { "9": "A" } }) } }] }));
  });
});
await new Promise<void>((ok) => ia.listen(0, ok));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(ia.address() as any).port}`;
process.env.AI_PROVIDERS = "groq";
const out = await extraerPreguntasTask({ paginas: [{ pag: 1, texto: "7. ¿Q? a) x b) y (subrayada la b)" }], materia: "Renal", temas: ["Renal"], ultimo: true });
assert.equal(out.preguntas.length, 2);
assert.equal(out.preguntas[1].flag, "ia"); // sin marca → deducida por la IA
assert.deepEqual(out.clave, { "9": "A" });
const sys = JSON.stringify(pedido.messages);
assert.match(sys, /BANCO DE PREGUNTAS/);
assert.match(sys, /inclúyela igual/); // último lote: la cortada entra marcada
assert.match(sys, /Temas que ya usaste/);
await assert.rejects(extraerPreguntasTask({ paginas: [] }), /No llegaron páginas/);
ok("la IA recibe las páginas y lo que devuelve se marca bien (sin marca → «ia»)");
ia.close();
console.log("✔ preguntas: todo OK");
