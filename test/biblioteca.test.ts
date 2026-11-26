/* Biblioteca de documentos + Discord: guardar, subir por partes, descargar, buscar, pedir archivos,
   y «muéstrame…» con foto (Cloudflare simulado) y texto de la app. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const hooks: { method: string; url: string; body: string; multipart: boolean }[] = [];
const cf: { url: string; body: any }[] = [];
const appsRoot = path.resolve("apps");
const PDF = Buffer.from("%PDF-1.4 prueba de resumen");
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

const server = http.createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const url = decodeURIComponent(req.url || "");
    const raw = Buffer.concat(chunks);
    if (url.startsWith("/discord/")) {
      hooks.push({ method: req.method || "", url, body: raw.toString("utf8"), multipart: /multipart/.test(req.headers["content-type"] || "") });
      res.writeHead(200, { "content-type": "application/json" });
      return res.end("{}");
    }
    if (url.startsWith("/cdn/")) {
      const name = url.split("/").pop()!.split("?")[0];
      res.writeHead(200, { "content-type": name.endsWith(".pdf") ? "application/pdf" : "image/png" });
      return res.end(name.endsWith(".pdf") ? PDF : Buffer.from([137, 80, 78, 71, 9, 9]));
    }
    if (url.startsWith("/cf/")) {
      const body = raw.length ? JSON.parse(raw.toString()) : {};
      cf.push({ url, body });
      if (url.includes("/browser-rendering/")) {
        res.writeHead(404, { "content-type": "application/json" });
        return res.end('{"success":false}');
      }
      if (url.endsWith("/screenshot")) {
        res.writeHead(200, { "content-type": "image/jpeg" });
        return res.end(JPG);
      }
      if (url.endsWith("/pdf")) {
        res.writeHead(200, { "content-type": "application/pdf" });
        return res.end(PDF);
      }
    }
    if (url.startsWith("/apps/")) {
      const p = path.join(appsRoot, url.slice(6).split("?")[0]);
      if (fs.existsSync(p) && fs.statSync(p).isFile()) {
        res.writeHead(200);
        return res.end(fs.readFileSync(p));
      }
    }
    res.writeHead(404);
    res.end();
  });
});
await new Promise<void>((r) => server.listen(0, r));
const port = (server.address() as any).port;
const B = `http://localhost:${port}`;
process.env.DISCORD_API_BASE = `${B}/discord`;
process.env.APPS_ORIGIN = `${B}/apps`;
process.env.PORTAL_URL = "https://sophii.netlify.app";
process.env.CF_API_BASE = `${B}/cf`;

const lib = await import("../src/shared/biblioteca");
const { bibliotecaRoute } = await import("../src/shared/bibliotecaHttp");
const cfb = await import("../src/shared/cfBrowser");
const D = await import("../src/shared/discord");
const L = await import("../src/shared/discordLibrary");
lib.setLibraryStore(lib.memoryStore());
const ok = (m: string) => console.log("  ✔", m);
const pending: Promise<unknown>[] = [];
const later = (p: Promise<unknown>) => pending.push(p);
const flush = () => Promise.all(pending.splice(0));
const it = (data: any) => ({ type: 2, application_id: "999", token: "tk", member: { user: { username: "ale", global_name: "Ale" } }, data });

/* ---------- guardar, leer, buscar, borrar ---------- */
const big = new Uint8Array(lib.PART_BYTES + 1234).map((_, i) => i % 251);
const d1 = await lib.addDocument(big, { nombre: "Guía Bioquímica parcial 2.pdf", tipo: "application/pdf", materia: "Bioquímica", origen: "discord", autor: "Ale" });
assert.equal(d1.partes, 2);
const back = await lib.readDocument(d1.id);
assert.deepEqual(back!.bytes, big);
const d2 = await lib.addDocument(new TextEncoder().encode("# Ciclo de Krebs\nhola"), { nombre: "Ciclo de Krebs.md", origen: "portal", resumen: "acetil coa y ATP" });
assert.equal(d2.tipo, "text/markdown; charset=utf-8");
assert.equal((await lib.searchDocs("bioquimica"))[0].id, d1.id);
assert.equal((await lib.searchDocs("krebs"))[0].id, d2.id);
assert.equal((await lib.searchDocs("parcial 2"))[0].id, d1.id);
await assert.rejects(lib.addDocument(new Uint8Array(0), { nombre: "x", origen: "portal" }), /vacío/);
const ren = await lib.updateDoc(d2.id, { nombre: "Krebs resumido", materia: "Bioquímica" });
assert.equal(ren.nombre, "Krebs resumido.md");
ok("guarda en partes, lee igual, busca por nombre/materia/resumen y renombra sin perder la extensión");

/* ---------- rutas HTTP ---------- */
const req = (method: string, p: string, init: RequestInit = {}) => bibliotecaRoute(new Request(`https://x${p}`, { method, ...init }), p.split("?")[0]) as Promise<Response>;
let r = await req("GET", "/api/biblioteca");
let j: any = await r.json();
assert.equal(j.docs.length, 2); assert.equal(j.parte, lib.PART_BYTES);
// subida por partes desde el portal
const file = new Uint8Array(5_000_000).map((_, i) => (i * 7) % 256);
const id = "abcdefgh12345678";
for (let i = 0; i < 2; i++) {
  r = await req("POST", "/api/biblioteca/subir", { headers: { "x-id": id, "x-parte": String(i), "x-total": "2", "x-size": String(file.length), "x-nombre": encodeURIComponent("Atlas de histología ñ.pdf"), "x-tipo": "application/pdf", "x-materia": encodeURIComponent("Histoembriología") }, body: file.slice(i * lib.PART_BYTES, (i + 1) * lib.PART_BYTES) });
  j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.listo, i === 1);
}
r = await req("GET", `/api/biblioteca/archivo/${id}/x.pdf`);
assert.equal(r.headers.get("content-type"), "application/pdf");
assert.match(r.headers.get("content-disposition")!, /^inline; .*filename\*=UTF-8''Atlas%20de%20histolog%C3%ADa%20%C3%B1\.pdf/);
assert.deepEqual(new Uint8Array(await r.arrayBuffer()), file);
// por rangos (el visor de PDF pide trozos): cruzando el borde entre las dos partes, el final y el comienzo
for (const [h, a, b] of [[`bytes=${lib.PART_BYTES - 10}-${lib.PART_BYTES + 9}`, lib.PART_BYTES - 10, lib.PART_BYTES + 9], ["bytes=-100", file.length - 100, file.length - 1], ["bytes=0-0", 0, 0], [`bytes=${lib.PART_BYTES}-`, lib.PART_BYTES, file.length - 1]] as [string, number, number][]) {
  r = await req("GET", `/api/biblioteca/archivo/${id}/x.pdf`, { headers: { range: h } });
  assert.equal(r.status, 206, h);
  assert.equal(r.headers.get("content-range"), `bytes ${a}-${b}/${file.length}`);
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), file.slice(a, b + 1), h);
}
assert.equal((await req("GET", `/api/biblioteca/archivo/${id}/x.pdf`, { headers: { range: `bytes=${file.length}-` } })).status, 416);
assert.equal((await req("HEAD", `/api/biblioteca/archivo/${id}/x.pdf`)).headers.get("accept-ranges"), "bytes");
r = await req("GET", `/api/biblioteca/archivo/${id}/x.pdf?descargar=1`);
assert.match(r.headers.get("content-disposition")!, /^attachment/);
r = await req("POST", "/api/biblioteca/subir", { headers: { "x-id": "../malo", "x-parte": "0", "x-total": "1", "x-size": "3" }, body: new Uint8Array(3) });
assert.equal(r.status, 400);
r = await req("PATCH", `/api/biblioteca/${id}`, { body: JSON.stringify({ materia: "Histo" }) });
assert.equal(((await r.json()) as any).doc.materia, "Histo");
r = await req("DELETE", `/api/biblioteca/${id}`);
assert.equal(r.status, 200);
assert.equal((await req("GET", `/api/biblioteca/archivo/${id}/x`)).status, 404);
// juntar traducción + original
const tr = await lib.addDocument(new TextEncoder().encode("%PDF-1.4 es"), { nombre: "Capítulo 1 (español).pdf", tipo: "application/pdf", origen: "portal" });
const og = await lib.addDocument(new TextEncoder().encode("%PDF-1.4 en"), { nombre: "Chapter 1.pdf", tipo: "application/pdf", origen: "portal" });
r = await req("PATCH", `/api/biblioteca/${og.id}`, { body: JSON.stringify({ par: tr.id, rol: "original" }) });
let all: any[] = ((await r.json()) as any).docs;
const T = all.find((x) => x.id === tr.id), O = all.find((x) => x.id === og.id);
assert.equal(T.par, og.id); assert.equal(T.rol, "traduccion"); assert.equal(O.par, tr.id); assert.equal(O.rol, "original");
await assert.rejects(lib.setPair(tr.id, d2.id), /Solo se pueden juntar dos PDF/);
r = await req("PATCH", `/api/biblioteca/${tr.id}`, { body: JSON.stringify({ par: null }) });
all = ((await r.json()) as any).docs;
assert.ok(!all.find((x) => x.id === og.id).par && !all.find((x) => x.id === tr.id).par);
await lib.setPair(tr.id, og.id, "traduccion");
await lib.deleteDoc(og.id);
assert.equal((await lib.getDocMeta(tr.id))!.par, undefined, "al borrar uno, el otro queda suelto");
await lib.deleteDoc(tr.id);
ok("API: lista, subida por partes, descarga (inline o descarga), cambia materia, borra y rechaza ids raros");

/* ---------- Cloudflare: foto y PDF ---------- */
assert.equal(cfb.cfConfigured(), false);
process.env.CF_ACCOUNT_ID = "acc123";
process.env.CF_BROWSER_TOKEN = "tok";
const shot = await cfb.screenshotSection(`${B}/apps/lector/`, ["Capítulo 4 · Inmunidad innata"], true);
assert.deepEqual(Buffer.from(shot), JPG);
assert.ok(cf[0].url.endsWith("/accounts/acc123/browser-rendering/screenshot") && cf[1].url.endsWith("/accounts/acc123/browser-run/screenshot"));
assert.match(cf[1].body.addScriptTag[0].content, /cinnabot:ir/);
assert.match(cf[1].body.addScriptTag[0].content, /Capítulo 4 · Inmunidad innata/);
assert.equal(cf[1].body.waitForSelector.selector, ".cinnabot-aqui");
const html = cfb.markdownToHtml("### Krebs\n- **ATP** neto\n1. uno\n> perla", "Resumen Krebs");
assert.match(html, /<h4>Krebs<\/h4>/); assert.match(html, /<li><b>ATP<\/b> neto<\/li>/); assert.match(html, /<ol>/); assert.match(html, /<blockquote>perla/);
ok("Cloudflare: foto con la app llevada a la sección (y prueba el nombre nuevo del servicio) y Markdown → HTML para el PDF");

/* ---------- Discord: guardar desde un mensaje ---------- */
hooks.length = 0;
const msgFiles = it({ name: "Guardar en la biblioteca", type: 3, target_id: "m1", resolved: { messages: { m1: { content: "", attachments: [{ url: `${B}/cdn/apunte.pdf`, filename: "apunte.pdf", content_type: "application/pdf", size: PDF.length }] } } } });
assert.deepEqual(D.handleInteraction(msgFiles, later), { type: 5 });
await flush();
assert.match(hooks[0].body, /Guardado en la biblioteca/); assert.match(hooks[0].body, /apunte\.pdf/);
assert.ok((await lib.listDocs()).some((d) => d.nombre === "apunte.pdf" && d.origen === "discord" && d.autor === "Ale"));
hooks.length = 0;
const answer = "> **Ale:** resume krebs\n\n### Ciclo de Krebs\n- Produce **NADH**\n-# 🌸 Cinnabot · Groq";
D.handleInteraction(it({ name: "Guardar en la biblioteca", type: 3, target_id: "m2", resolved: { messages: { m2: { content: answer, attachments: [] } } } }), later);
await flush();
const saved = (await lib.listDocs()).find((d) => d.nombre === "Ciclo de Krebs.pdf")!;
assert.ok(saved, "el resumen se guarda como PDF");
assert.deepEqual(Buffer.from((await lib.readDocument(saved.id))!.bytes), PDF);
const pdfReq = cf.find((c) => c.url.endsWith("/pdf"))!;
assert.match(pdfReq.body.html, /<h1>Ciclo de Krebs<\/h1>/); assert.ok(!/Cinnabot · Groq/.test(pdfReq.body.html)); assert.ok(!/resume krebs/.test(pdfReq.body.html));
ok("clic derecho «Guardar en la biblioteca»: guarda los adjuntos, o el resumen de Cinnabot como PDF (sin la pregunta ni el pie)");

/* ---------- /guardar, /biblioteca, /archivo ---------- */
hooks.length = 0;
D.handleInteraction(it({ name: "guardar", options: [{ name: "archivo", value: "a1" }, { name: "nombre", value: "Lámina riñón" }, { name: "materia", value: "Fisiología" }], resolved: { attachments: { a1: { url: `${B}/cdn/foto.png`, filename: "foto.png", content_type: "image/png", size: 6 } } } }), later);
await flush();
assert.ok((await lib.listDocs()).some((d) => d.nombre === "Lámina riñón.png" && d.materia === "Fisiología"));
hooks.length = 0;
D.handleInteraction(it({ name: "biblioteca", options: [{ name: "buscar", value: "riñón" }] }), later);
await flush();
assert.match(hooks[0].body, /Lámina riñón\.png/); assert.match(hooks[0].body, /api\/biblioteca\/archivo\//);
hooks.length = 0;
D.handleInteraction(it({ name: "archivo", options: [{ name: "buscar", value: "krebs" }] }), later);
await flush();
assert.ok(hooks[0].multipart, "manda el archivo adjunto");
assert.match(hooks[0].body, /filename="Ciclo de Krebs\.pdf"/); assert.match(hooks[0].body, /%PDF-1\.4/);
ok("/guardar (con nombre y materia), /biblioteca (buscar) y /archivo (manda el archivo en el mensaje)");

/* ---------- «muéstrame…» ---------- */
const v = (await L.findSection("muéstrame el resumen del documento 2 del lector comparado"))!;
assert.equal(v.app.slug, "lector"); assert.equal(v.resumen, true);
assert.match(v.partes[0], /^Capítulo 4/); assert.match(v.seccion, /Documento 2/); assert.ok(v.texto.length > 20000);
hooks.length = 0; cf.length = 0;
D.handleInteraction(it({ name: "cinnabot", type: 1, options: [{ name: "pregunta", value: "muéstrame el resumen del documento 2 del lector comparado" }] }), later);
await flush();
assert.ok(hooks[0].multipart);
assert.match(hooks[0].body, /filename="lector\.jpg"/);
assert.match(hooks[0].body, /filename="lector-[\w-]+\.md"/);
assert.match(hooks[0].body, /📖 Lector comparado › Resumen · Documento 2/);
assert.match(hooks[0].body, /apps\/lector\?ir=Cap%C3%ADtulo%204/);
assert.ok(cf.some((c) => c.body.url === `${B}/apps/lector/`), "la foto se saca de la app publicada");
ok("«muéstrame el resumen del documento 2 del lector comparado»: foto de esa parte + texto + archivo con todo + enlace");

const v2 = (await L.findSection("muéstrame los macrófagos del documento 2 del lector comparado"))!;
assert.match(v2.partes[1], /^Capítulo 4/, "el tema se busca dentro de ESE documento");

/* sin Cloudflare: igual manda el texto y avisa */
delete process.env.CF_ACCOUNT_ID;
hooks.length = 0;
D.handleInteraction(it({ name: "cinnabot", type: 1, options: [{ name: "pregunta", value: "muéstrame la pregunta 65 de preguntas de inmunología" }] }), later);
await flush();
assert.ok(!hooks[0].multipart); assert.match(hooks[0].body, /Pregunta 65/); assert.match(hooks[0].body, /falta conectar Cloudflare/);
ok("sin Cloudflare manda el texto de la parte y avisa qué falta para la foto");

/* ---------- Word → PDF ---------- */
process.env.CF_ACCOUNT_ID = "acc123";
const word = await lib.addDocument(new Uint8Array([80, 75, 3, 4, 1, 2, 3]), { nombre: "Caso clínico.docx", materia: "Fisiología", origen: "discord", autor: "Ale" });
cf.length = 0;
let rr = await bibliotecaRoute(new Request(`https://x/api/biblioteca/convertir/${word.id}`, { method: "POST", body: "<h1>Caso</h1><p>Paciente de 45 años</p>" }), `/api/biblioteca/convertir/${word.id}`);
let jj: any = await rr!.json();
assert.equal(rr!.status, 200, JSON.stringify(jj));
assert.equal(jj.doc.nombre, "Caso clínico.pdf"); assert.equal(jj.doc.desde, word.id); assert.equal(jj.doc.materia, "Fisiología");
assert.equal((await lib.getDocMeta(word.id))!.pdf, jj.doc.id);
assert.deepEqual(Buffer.from((await lib.readDocument(jj.doc.id))!.bytes), PDF);
const cfPdf = cf.find((c) => c.url.endsWith("/pdf"))!;
assert.match(cfPdf.body.html, /<p>Paciente de 45 años<\/p>/); assert.equal(cfPdf.body.pdfOptions.format, "a4");
// la 2.ª vez no convierte de nuevo
cf.length = 0;
rr = await bibliotecaRoute(new Request(`https://x/api/biblioteca/convertir/${word.id}`, { method: "POST", body: "<p>x</p>" }), `/api/biblioteca/convertir/${word.id}`);
assert.equal(((await rr!.json()) as any).doc.id, jj.doc.id); assert.equal(cf.length, 0);
// un PDF no se «convierte»
rr = await bibliotecaRoute(new Request(`https://x/api/biblioteca/convertir/${jj.doc.id}`, { method: "POST", body: "<p>x</p>" }), `/api/biblioteca/convertir/${jj.doc.id}`);
assert.equal(rr!.status, 400);
// cambiar la materia o el nombre del Word arrastra su PDF; borrar el Word borra su PDF
await lib.updateDoc(word.id, { materia: "Bioquímica", nombre: "Caso 2" });
assert.equal((await lib.getDocMeta(jj.doc.id))!.materia, "Bioquímica"); assert.equal((await lib.getDocMeta(jj.doc.id))!.nombre, "Caso 2.pdf");
await lib.deleteDoc(word.id);
assert.equal(await lib.getDocMeta(jj.doc.id), null);
// esquemas: foto del HTML armado (PNG, alto según contenido)
cf.length = 0;
await cfb.screenshotHtml("<div id=e>hola</div>", "#e", 1100);
const sh = cf.find((c) => c.url.endsWith("/screenshot"))!;
assert.equal(sh.body.html, "<div id=e>hola</div>"); assert.equal(sh.body.screenshotOptions.fullPage, true); assert.equal(sh.body.viewport.deviceScaleFactor, 2);
delete process.env.CF_ACCOUNT_ID;
ok("Word → PDF: se guarda unido al Word (sigue su nombre y materia, se borra con él) y no se repite; foto de esquemas");

assert.equal(L.titleFromText("> **Ale:** x\n\n### Ciclo de Krebs\nhola"), "Ciclo de Krebs");
server.close();
console.log("✔ biblioteca y Discord: todo OK");
