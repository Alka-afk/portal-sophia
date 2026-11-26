/** Cinnabot razona sobre varios documentos: mapa (análisis) y pasos (explicación con pizarra y movimientos). IA simulada. */
import assert from "node:assert/strict";
import http from "node:http";
import { docsTask } from "../src/shared/docsCerebro.ts";
import { limpiarPasos, pedidoPasos, referenciaDocs } from "../src/shared/docsPrompts.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const ok = (m: string) => console.log("  ✓", m);
let respuesta: any = {};
const pedidos: any[] = [];
const srv = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    res.writeHead(200, { "content-type": "application/json" });
    if (req.method === "GET") return res.end(JSON.stringify({ data: [{ id: "meta-llama/llama-4-scout-17b-16e-instruct" }, { id: "openai/gpt-oss-120b" }] }));
    pedidos.push(JSON.parse(b || "{}"));
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: JSON.stringify(respuesta) } }] }));
  });
});
await new Promise<void>((r) => srv.listen(0, r));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(srv.address() as any).port}`;

const docs = [
  { id: "d1", nombre: "Banco TBC.pdf", tipo: "pdf", bloques: [{ id: "d1b1", tipo: "titulo", texto: "Banco de preguntas: tuberculosis", pagina: 1 }, { id: "d1b2", tipo: "lista", texto: "1. ¿Cuál es la lesión típica? a) granuloma caseificante b) absceso c) fibrosis", pagina: 1 }] },
  { id: "d2", nombre: "Apunte granuloma.docx", tipo: "docx", bloques: [{ id: "d2b1", tipo: "parrafo", texto: "El granuloma caseificante tiene necrosis central rodeada de macrófagos epitelioides.", pagina: 1 }, { id: "d2b2", tipo: "imagen", texto: "", pagina: 1 }] },
];

/* referencia y pedido */
const ref = referenciaDocs(docs as any);
assert.match(ref, /=== Documento d1: «Banco TBC\.pdf» \(pdf\) ===/);
assert.match(ref, /\[d2b1\] \(parrafo, pág\. 1\) El granuloma caseificante/);
assert.match(ref, /\[d2b2\] \(imagen, pág\. 1\) IMAGEN/);
assert.ok(referenciaDocs(docs as any, 100).length < ref.length, "recorta si hay mucho texto");
assert.match(pedidoPasos({ modo: "explicar", foco: ["d1b1", "d1b2"] }), /PARTE A EXPLICAR \(bloques, en orden\): d1b1, d1b2/);
ok("arma la referencia con todos los documentos y el pedido");

/* análisis: el mapa */
respuesta = {
  tema: "Tuberculosis y granuloma",
  saludo: "¡Hola! Tienes un banco de tuberculosis y un apunte del granuloma.",
  documentos: [{ id: "d1", tipo: "banco", resumen: "Preguntas de TBC", temas: ["TBC"], preguntas: 1 }, { id: "d2", tipo: "apunte", resumen: "Teoría", temas: ["granuloma"] }],
  conceptos: [{ nombre: "Granuloma caseificante", idea: "Necrosis central", bloques: ["d2b1", "d9b9"] }],
  relaciones: "El banco pregunta lo que explica el apunte.",
  clase: { titulo: "TBC sin miedo", secciones: [{ titulo: "Qué es un granuloma", objetivo: "Reconocerlo", bloques: ["d2b1", "d2b2", "zzz"], ideas: ["necrosis central"] }] },
};
const fases: any[] = [];
const a = await docsTask({ modo: "analizar", documentos: docs }, (o) => fases.push(o));
assert.equal(a.mapa.documentos[0].tipo, "banco");
assert.equal(a.mapa.documentos[1].tipo, "apunte");
assert.deepEqual(a.mapa.conceptos[0].bloques, ["d2b1"]); // el bloque que no existe se descarta
assert.deepEqual(a.mapa.clase.secciones[0].bloques, ["d2b1", "d2b2"]);
assert.ok(fases.some((f) => f.fase === "razonando"));
ok("analiza: tipo de cada documento, conceptos con dónde están y plan de clase");

/* pasos: explicación de un banco llevando a la teoría del otro documento */
respuesta = {
  pasos: [
    { bloque: "d1b2", decir: "Mira la pregunta uno: te pregunta la lesión típica.", gesto: "piensa", mov: "pensar", claves: ["lesión típica"] },
    { bloque: "d2b1", decir: "Esto está en tu apunte: necrosis central con macrófagos.", gesto: "explica", mov: "volar-raro", esquema: { titulo: "Granuloma", flujo: ["Necrosis", "Epitelioides", "Langhans"] } },
    { bloque: "noexiste", decir: "La respuesta es la a.", gesto: "celebra", mov: "celebrar", imagen: { query: "caseating granuloma", pie: "Granuloma" }, pregunta: { texto: "¿Qué tipo de necrosis?", respuesta: "caseosa" } },
    { decir: "" },
  ],
};
const p = await docsTask({ modo: "explicar", documentos: docs, foco: ["d1b1", "d1b2"], mapa: a.mapa });
assert.equal(p.pasos.length, 3);
assert.equal(p.pasos[0].mov, "pensar");
assert.deepEqual(p.pasos[0].claves, ["lesión típica"]);
assert.equal(p.pasos[1].bloque, "d2b1"); // salta al otro documento
assert.equal(p.pasos[1].mov, undefined); // movimiento inventado → fuera
assert.deepEqual(p.pasos[1].esquema?.flujo, ["Necrosis", "Epitelioides", "Langhans"]);
assert.equal(p.pasos[2].bloque, undefined); // bloque inexistente → se dice igual, sin señalar
assert.equal(p.pasos[2].imagen?.caption, "Granuloma");
assert.equal(p.pasos[2].pregunta?.respuesta, "caseosa");
const enviado = JSON.stringify(pedidos.at(-1));
assert.match(enviado, /MODO: explicar/);
assert.match(enviado, /MAPA: /);
ok("pasos: señala bloques de cualquier documento, esquemas, imágenes, claves, movimientos y una pregunta");

/* limpieza */
assert.equal(limpiarPasos({ pasos: [{ decir: "hola", claves: ["a", "b", "c", "d"] }] }, new Set()).at(0)?.claves?.length, 3);
await assert.rejects(docsTask({ modo: "explicar", documentos: [] }), /No llegaron documentos/);
respuesta = { pasos: [] };
await assert.rejects(docsTask({ modo: "pedido", documentos: docs, pedido: "¿?" }), /No pude preparar/);
ok("errores claros sin documentos o sin pasos");

srv.close();
console.log("✔ documentos: Cinnabot analiza y explica varios documentos");
