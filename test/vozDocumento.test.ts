/** Cinnabot explica un documento: guion de pasos (bloque + qué decir). IA simulada (Groq compatible). */
import assert from "node:assert/strict";
import http from "node:http";
import { documentoTask } from "../src/shared/vozDocumento.ts";
import { armarPedidoDoc, limpiarGuion } from "../src/shared/docPrompt.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const ok = (m: string) => console.log("  ✓", m);
const pedidos: any[] = [];
const GUION = {
  resumen: "Partes del granuloma y su medición",
  pasos: [
    { bloque: "b1", decir: "Esta página trata del granuloma.", gesto: "feliz" },
    { bloque: "b2", decir: "Al centro está la necrosis caseosa, como queso.", gesto: "explica" },
    { bloque: "b9", decir: "Este bloque no existe y se descarta." },
    { bloque: "b3", decir: "En la imagen se ven las células gigantes de Langhans.", gesto: "sorprendido" },
  ],
  esquema: { titulo: "Granuloma", flujo: ["Necrosis", "Epitelioides", "Langhans"] },
};
const srv = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    if (req.method === "GET") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ data: [{ id: "meta-llama/llama-4-scout-17b-16e-instruct" }, { id: "openai/gpt-oss-120b" }] }));
    }
    const body = JSON.parse(b || "{}");
    pedidos.push(body);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: JSON.stringify(GUION) } }] }));
  });
});
await new Promise<void>((r) => srv.listen(0, r));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(srv.address() as any).port}`;

/* pedido compacto */
const p = armarPedidoDoc({ nombre: "Patología.pdf", pagina: "página 2 de 10", pedido: "", bloques: [{ id: "b1", tipo: "titulo", texto: "Granuloma", pagina: 2 }, { id: "b3", tipo: "imagen", texto: "", pagina: 2 }] });
assert.match(p, /\[b1\] \(titulo, pág\. 2\) Granuloma/);
assert.match(p, /\[b3\] \(imagen, pág\. 2\) IMAGEN ADJUNTA/);
assert.match(p, /Explica esta parte, en orden/);
ok("arma el pedido con los bloques y sus ids");

/* guion: solo pasos con bloques que existen */
const g = limpiarGuion(GUION, new Set(["b1", "b2", "b3"]));
assert.deepEqual(g.pasos.map((x) => x.bloque), ["b1", "b2", "b3"]);
ok("descarta pasos que apuntan a bloques inexistentes");

/* la tarea completa, con una imagen adjunta */
const png = "data:image/png;base64," + Buffer.from("imagen-de-prueba").toString("base64");
const r = await documentoTask({
  nombre: "Patología.pdf",
  pagina: "página 2 de 10",
  bloques: [
    { id: "b1", tipo: "titulo", texto: "El granuloma", pagina: 2 },
    { id: "b2", tipo: "parrafo", texto: "Centro de necrosis caseosa rodeado de macrófagos epitelioides…", pagina: 2 },
    { id: "b3", tipo: "imagen", texto: "", pagina: 2 },
  ],
  imagenes: [{ id: "b3", data: png }, { id: "b99", data: png }],
});
assert.equal(r.pasos.length, 3);
assert.equal(r.pasos[2].gesto, "sorprendido");
assert.equal(r.resumen, "Partes del granuloma y su medición");
assert.deepEqual(r.esquema?.flujo, ["Necrosis", "Epitelioides", "Langhans"]);
const enviado = JSON.stringify(pedidos.at(-1));
assert.match(enviado, /Imagen b3:/);
assert.doesNotMatch(enviado, /Imagen b99/); // una imagen de un bloque que no está, no se manda
assert.match(enviado, /data:image\/png;base64|imagen-de-prueba|aW1hZ2Vu/);
ok("manda las imágenes de la parte para que la IA las vea, y devuelve guion + esquema");

/* sin contenido → error claro */
await assert.rejects(documentoTask({ nombre: "x", bloques: [] }), /no trae contenido/);
ok("sin bloques responde con un error claro");

srv.close();
console.log("✔ documentos: Cinnabot arma el guion para explicar un documento");
