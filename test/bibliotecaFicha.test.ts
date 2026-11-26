/* Biblioteca automática: Cinnabot arma la ficha de cada documento (IA simulada), pendientes, omitidos, búsqueda y borrado. */
import assert from "node:assert/strict";
import http from "node:http";
import { addDocument, deleteDoc, leerFichaBlob, listDocs, memoryStore, searchDocs, setLibraryStore } from "../src/shared/biblioteca.ts";
import { pendientes, procesarDocumento, queProcesar, textoFicha, type Ficha } from "../src/shared/bibliotecaFicha.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);
let respuesta: any = {};
let pedido: any = null;
let falla = false;
const srv = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    if (req.method === "GET") return res.writeHead(200, { "content-type": "application/json" }), res.end(JSON.stringify({ data: [{ id: "openai/gpt-oss-120b" }] }));
    if (falla) return res.writeHead(500), res.end("boom");
    pedido = JSON.parse(b);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: JSON.stringify(respuesta) } }] }));
  });
});
await new Promise<void>((r) => srv.listen(0, r));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(srv.address() as any).port}`;
process.env.AI_PROVIDERS = "groq";
setLibraryStore(memoryStore());

// 1. un apunte en texto → ficha completa, materia detectada, temas y conceptos en el índice
const md = await addDocument(new TextEncoder().encode("# Potencial de acción\nFase 0: entra sodio. Fase 3: sale potasio."), { nombre: "potencial.md", tipo: "text/markdown", origen: "portal" });
assert.equal(pendientes(await listDocs()).length, 1);
respuesta = {
  materia: "Fisiología",
  temas: ["Potencial de acción", "Canales iónicos"],
  resumen: "Apunte sobre las fases del potencial de acción cardíaco.",
  resumenLargo: "## Fases\n- 0: sodio\n- 3: potasio",
  conceptos: [{ t: "Fase 0", idea: "Despolarización por entrada de sodio" }, { t: "Fase 3", idea: "Repolarización por salida de potasio" }],
  flashcards: [{ f: "¿Qué ion entra en la fase 0?", a: "Sodio" }, { f: "¿Y en la 3?", a: "Sale potasio" }, { f: "sin respuesta" }],
  esBanco: false,
};
const r = await procesarDocumento(md.id);
assert.equal(r.ficha?.flashcards.length, 2); // la incompleta se descarta
assert.match(JSON.stringify(pedido.messages), /Fase 0: entra sodio/); // la IA recibió el texto
const d = (await listDocs()).find((x) => x.id === md.id)!;
assert.equal(d.estado, "listo");
assert.equal(d.materia, "Fisiología");
assert.deepEqual(d.claves, ["Fase 0", "Fase 3"]);
assert.equal(d.resumen, "Apunte sobre las fases del potencial de acción cardíaco.");
assert.equal((await leerFichaBlob<Ficha>(md.id))?.conceptos.length, 2);
assert.equal(pendientes(await listDocs()).length, 0);
ok("arma la ficha (materia, temas, resumen, conceptos y flashcards) y la deja en el índice");

// 2. se encuentra buscando por un concepto o tema que no está en el nombre
assert.equal((await searchDocs("canales ionicos", 3))[0]?.id, md.id);
ok("la búsqueda encuentra el documento por sus temas y conceptos");

// 3. la materia que puso Sophia se respeta
const md2 = await addDocument(new TextEncoder().encode("Banco: 1) ¿Qué...? a) b) c)"), { nombre: "banco.txt", tipo: "text/plain", materia: "Farmacología", origen: "discord" });
respuesta = { ...respuesta, materia: "Otra", esBanco: true };
const r2 = await procesarDocumento(md2.id);
assert.equal(r2.meta?.materia, "Farmacología");
assert.equal(r2.meta?.esBanco, true);
assert.match(textoFicha(r2.meta!, r2.ficha!), /parece un banco de preguntas/);
ok("respeta la materia elegida y avisa si parece un banco de preguntas");

// 4. omitidos: Word sin PDF (vuelve a la fila cuando tiene PDF) y archivos que no lee
const docx = await addDocument(new Uint8Array([1, 2, 3]), { nombre: "clase.docx", tipo: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", origen: "portal" });
const zip = await addDocument(new Uint8Array([1, 2, 3]), { nombre: "cosas.zip", tipo: "application/zip", origen: "portal" });
assert.ok("omitir" in queProcesar(docx, await listDocs()));
const o1 = await procesarDocumento(docx.id);
assert.match(o1.omitido!, /PDF/);
const o2 = await procesarDocumento(zip.id);
assert.match(o2.omitido!, /tipo de archivo/);
assert.equal(pendientes(await listDocs()).length, 0);
const ds = await listDocs();
ds.find((x) => x.id === docx.id)!.pdf = "otro";
assert.equal(pendientes(ds).map((x) => x.id).join(), docx.id); // con PDF vuelve a la fila
ok("omite lo que no puede leer y el Word vuelve a la fila cuando tiene su PDF");

// 5. si la IA falla queda en error (para reintentar) y no se pierde nada
const md3 = await addDocument(new TextEncoder().encode("texto"), { nombre: "x.md", tipo: "text/markdown", origen: "portal" });
falla = true;
await assert.rejects(procesarDocumento(md3.id));
const e = (await listDocs()).find((x) => x.id === md3.id)!;
assert.equal(e.estado, "error");
assert.ok(e.nota);
falla = false;
ok("si la IA falla queda «error» con el motivo");

// 6. borrar el documento borra su ficha
await deleteDoc(md.id);
assert.equal(await leerFichaBlob(md.id), null);
ok("al borrar el documento se borra su ficha");

srv.close();
console.log("✔ biblioteca automática: todo OK");
