/* Cuadernos: guardar en la nube, respaldo → borrar → restaurar, y la geometría del tablero. */
import assert from "node:assert/strict";
import http from "node:http";
import { _setFirestoreBase, backupDetails, createBackup, describe, listBackups, loadBackup, restoreBackup, takeSnapshot } from "../src/shared/backup.ts";
import { _setCuadernosBase, deletePagina, loadIndice, loadPagina, mutateIndice, paginaVersion, savePagina, textoDePagina, uid, type Item } from "../src/shared/cuadernos.ts";
import { boxOf, hits, moved, resized, simplify, strokePath } from "../src/lib/cuadernoDraw.ts";
import { NUEVO, agregarNota, crearApunte, buscarApunte, cuadernoContexto, fechaPedida, opcionesApunte, opcionesCuaderno } from "../src/shared/cuadernosBuscar.ts";
import { handleInteraction } from "../src/shared/discord.ts";
import { htmlEsquema, paraHablar, vozClaveOk, vozTask } from "../src/shared/voz.ts";
import { PAGE_H, altoTexto, type Texto } from "../src/shared/cuadernos.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const db = new Map<string, Record<string, any>>();
let denyList = true; // la nube real no deja listar la colección: el respaldo debe encontrar las páginas por el índice
const srv = http.createServer((req, res) => {
  const u = new URL(req.url!, "http://x");
  const m = u.pathname.match(/^\/v1\/projects\/([^/]+)\/databases\/\(default\)\/documents\/([^/]+)(?:\/([^/]+))?$/);
  const send = (code: number, body: any) => (res.writeHead(code, { "content-type": "application/json" }), res.end(JSON.stringify(body)));
  if (!m) return send(404, {});
  const [, proj, coll, rawId] = m;
  const id = rawId && decodeURIComponent(rawId);
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (!id) return denyList && coll === "spaces" ? send(403, {}) : send(200, {});
    const key = `${proj}/${coll}/${id}`;
    if (req.method === "GET") return db.has(key) ? send(200, { fields: db.get(key) }) : send(404, {});
    if (req.method === "DELETE") return db.delete(key), send(200, {});
    db.set(key, JSON.parse(body || "{}").fields || {});
    send(200, { fields: db.get(key) });
  });
});
await new Promise<void>((r) => srv.listen(0, r));
const base = `http://localhost:${(srv.address() as any).port}/v1`;
_setFirestoreBase(base);
_setCuadernosBase(base);
let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

/* ---------- nube ---------- */
assert.deepEqual(await loadIndice(), { materias: [], apuntes: [] });
const p1 = uid(), p2 = uid();
await mutateIndice((ix) => {
  ix.materias.push({ id: "m1", nombre: "Fisiología", icono: "🫀", color: "#4db6f2" });
  ix.apuntes.push({ id: "a1", materiaId: "m1", titulo: "12/11/2026", creado: "2026-11-12T00:00:00Z", actualizado: "2026-11-12T00:00:00Z", paginas: [p1, p2], fondo: "lineas", adjuntos: [{ id: "pdf1", nombre: "Guyton.pdf" }] });
});
await mutateIndice((ix) => void ix.materias.push({ id: "m2", nombre: "Anatomía", icono: "🦴", color: "#ff8fc3" })); // otra persona agrega: no pisa lo anterior
const ix = await loadIndice();
assert.equal(ix.materias.length, 2); assert.equal(ix.apuntes[0].adjuntos[0].nombre, "Guyton.pdf");
const items: Item[] = [
  { id: "t1", t: "t", x: 70, y: 60, w: 860, fs: 20, html: "<h2>Potencial de acción</h2><div>Entra <b>sodio</b></div>" },
  { id: "s1", t: "s", c: "#111", w: 2, p: [10, 10, 60, 40, 120, 10] },
  { id: "i1", t: "i", x: 100, y: 300, w: 200, h: 100, src: "/api/biblioteca/imagen/abc12345", clip: "e" },
];
const v1 = await savePagina(p1, { items });
assert.equal(await paginaVersion(p1), v1);
assert.deepEqual((await loadPagina(p1)).pagina.items, items);
assert.deepEqual((await loadPagina("no-existe")).pagina.items, []);
const v2 = await savePagina(p1, { items });
assert.notEqual(v1, v2, "cada guardado cambia la versión (así el otro dispositivo se entera)");
await assert.rejects(savePagina(p2, { items: [{ id: "x", t: "t", x: 0, y: 0, w: 1, fs: 1, html: "a".repeat(960_000) }] }), /muy llena/);
await savePagina(p2, { items: [] });
assert.equal(textoDePagina({ items }), "Potencial de acción\nEntra sodio");
ok("materias, apuntes y páginas se guardan en la nube; cambiar el índice no pisa lo de la otra persona");

/* ---------- respaldo ---------- */
const snap = await takeSnapshot();
assert.ok(snap.docs["horario/spaces/sophia-cuadernos-indice-v1"] && snap.docs[`horario/spaces/sophia-cuaderno-p-${p1}`] && snap.docs[`horario/spaces/sophia-cuaderno-p-${p2}`]);
const g = describe(snap).cuadernos;
assert.deepEqual(g.counts, { materias: 2, apuntes: 1, páginas: 2 });
const det = backupDetails(snap, "cuadernos");
assert.deepEqual(det.map((d) => d.title), ["Materias", "Apuntes"]);
assert.equal(det[1].rows[0].main, "12/11/2026"); assert.match(det[1].rows[0].sub!, /Fisiología/); assert.equal(det[1].rows[0].tag, "2 de 2 pág.");
const meta = await createBackup("manual");
assert.ok(meta.docs >= 3);
// alguien borra la materia con sus apuntes, y rayan la otra página
await mutateIndice((i) => ((i.materias = []), (i.apuntes = [])));
await deletePagina(p1);
await savePagina(p2, { items: [items[1]] });
assert.equal((await loadIndice()).apuntes.length, 0);
const back = await loadBackup((await listBackups()).find((b) => b.id === meta.id)!);
const before = await paginaVersion(p2);
const r = await restoreBackup(back, ["cuadernos"]);
assert.equal(r.restored, 3);
assert.equal((await loadIndice()).apuntes[0].titulo, "12/11/2026");
assert.deepEqual((await loadPagina(p1)).pagina.items, items);
assert.deepEqual((await loadPagina(p2)).pagina.items, []);
assert.notEqual(await paginaVersion(p2), before, "al restaurar cambia la versión: los tableros abiertos se recargan solos");
ok("el respaldo incluye los cuadernos (aunque la nube no deje listar) y restaurar devuelve materias, apuntes y dibujos");

/* ---------- geometría ---------- */
const recta: number[] = [];
for (let i = 0; i <= 100; i++) recta.push(i * 3, 50 + (i % 2) * 0.2);
assert.ok(simplify(recta).length <= 8, "una línea casi recta queda en muy pocos puntos");
const curva: number[] = [];
for (let i = 0; i <= 60; i++) curva.push(i * 5, 100 + Math.sin(i / 6) * 40);
const sc = simplify(curva);
assert.ok(sc.length < curva.length && sc.length >= 16);
assert.match(strokePath(sc), /^M0 100Q/);
const trazo = items[1];
assert.equal(hits(trazo, 35, 25, 6), true); assert.equal(hits(trazo, 35, 60, 6), false);
const rect: Item = { id: "r", t: "r", x: 100, y: 100, w: 200, h: 100, c: "#000", sw: 2 };
assert.equal(hits(rect, 100, 150, 6), true, "borde");
assert.equal(hits(rect, 200, 150, 6), false, "el centro de una figura sin relleno no cuenta (se puede tocar lo de adentro)");
assert.equal(hits({ id: "a", t: "a", x: 0, y: 0, w: 100, h: 100, c: "#000", sw: 2 }, 50, 52, 6), true);
assert.deepEqual(boxOf(moved(rect, 10, -20)), { x: 110, y: 80, w: 200, h: 100 });
const doble = resized(trazo, boxOf(trazo), { ...boxOf(trazo), w: boxOf(trazo).w * 2, h: boxOf(trazo).h * 2 });
assert.ok(Math.abs(boxOf(doble).w - boxOf(trazo).w * 2) < 3);
ok("trazos: se simplifican, se suavizan, y tocar / mover / agrandar funciona");

/* ---------- fotos giradas ---------- */
const foto: Item = { id: "f", t: "i", x: 100, y: 100, w: 200, h: 100, src: "x", r: 90 };
const fb = boxOf(foto);
assert.deepEqual([Math.round(fb.x), Math.round(fb.y), Math.round(fb.w), Math.round(fb.h)], [150, 50, 100, 200], "girada 90°: la caja queda parada");
assert.equal(hits(foto, 200, 60, 4), true, "arriba (donde ahora está la foto girada)");
assert.equal(hits(foto, 110, 150, 4), false, "donde estaba antes de girar");
ok("fotos giradas: su caja y el toque siguen a la foto");

/* ---------- buscar apuntes (Discord) ---------- */
process.env.PORTAL_TZ = "America/Bogota";
const now = new Date("2026-11-12T15:00:00Z"); // jueves 12/11/2026, 10:00 en Bogotá
assert.deepEqual(fechaPedida("el apunte del 12/11", now), { date: "2026-11-12", anyYear: true });
assert.deepEqual(fechaPedida("de ayer", now), { date: "2026-11-11", anyYear: false });
assert.deepEqual(fechaPedida("del 3 de noviembre", now), { date: "2026-11-03", anyYear: true });
assert.deepEqual(fechaPedida("el del lunes", now), { date: "2026-11-09", anyYear: false });
assert.equal(fechaPedida("háblame de fisiología", now), null);
const IX = {
  materias: [{ id: "m1", nombre: "Fisiología", icono: "🫀", color: "" }, { id: "m2", nombre: "Bioquímica", icono: "🧪", color: "" }],
  apuntes: [
    { id: "a1", materiaId: "m1", titulo: "12/11/2026", creado: "2026-11-12T13:00:00Z", actualizado: "2026-11-12T14:00:00Z", paginas: ["p1"], fondo: "lineas" as const, adjuntos: [], vista: "Potencial de acción" },
    { id: "a2", materiaId: "m1", titulo: "Riñón y nefrona", creado: "2026-11-09T20:00:00Z", actualizado: "2026-11-10T14:00:00Z", paginas: ["p2"], fondo: "lineas" as const, adjuntos: [] },
    { id: "a3", materiaId: "m2", titulo: "Ciclo de Krebs", creado: "2026-11-11T03:00:00Z", actualizado: "2026-11-11T04:00:00Z", paginas: ["p3"], fondo: "lineas" as const, adjuntos: [] },
  ],
};
assert.equal(buscarApunte("háblame del apunte de fisiología del 12/11", IX, now).apunte?.id, "a1");
assert.equal(buscarApunte("el apunte de fisio del lunes", IX, now).apunte?.id, "a2");
assert.equal(buscarApunte("mi apunte de bioquímica de ayer", IX, now).apunte?.id, undefined, "creado el 11 a las 03:00 UTC = 10 de noviembre en Bogotá");
assert.equal(buscarApunte("mi apunte de bioquímica del 10/11", IX, now).apunte?.id, "a3");
assert.equal(buscarApunte("el apunte de la nefrona", IX, now).apunte?.id, "a2", "por tema");
const nada = buscarApunte("apunte de fisiología del 1/10", IX, now);
assert.equal(nada.apunte, null); assert.equal(nada.motivo, "sin-fecha"); assert.equal(nada.otros.length, 2);
assert.equal(buscarApunte("mis apuntes de fisiología", IX, now).motivo, "reciente");
// con la nube: arma el texto y el enlace
await mutateIndice((i) => {
  i.materias = IX.materias;
  i.apuntes = IX.apuntes;
});
await savePagina("p1", { items: [items[0], items[1], { id: "i9", t: "i", x: 0, y: 0, w: 10, h: 10, src: "x", pie: "Canal de sodio" }] });
const c = await cuadernoContexto("háblame del apunte de fisiología del 12/11", now);
assert.match(c.text, /«12\/11\/2026», materia Fisiología/);
assert.match(c.text, /Potencial de acción\nEntra sodio/);
assert.match(c.text, /\[imagen: Canal de sodio\]/);
assert.match(c.text, /1 trazo\(s\) escritos a mano/);
assert.equal(c.links[0].url, "https://sophii.netlify.app/?cuaderno=a1");
assert.match((await cuadernoContexto("apunte de anatomía", now)).text, /Ciclo de Krebs|Riñón/, "si no existe esa materia, ofrece los que sí hay");
ok("Discord encuentra el apunte por materia, fecha (12/11, ayer, lunes, «3 de noviembre») o tema, y arma su texto");

/* ---------- /apuntar desde Discord ---------- */
const later8 = new Date("2026-11-12T13:30:00Z");
const before1 = (await loadPagina("p1")).pagina.items;
const lowest = Math.max(...before1.map((i) => ((b) => b.y + b.h)(boxOf(i, (id) => altoTexto(before1.find((x) => x.id === id) as Texto)))));
let r1 = await agregarNota({ cuaderno: "fisio", texto: "Ojo: el potasio sale en la repolarización", autor: "Ale", now: later8 });
assert.equal(r1.apunte.id, "a1", "sin elegir apunte: el último que se usó del cuaderno");
assert.equal(r1.pagina, 1); assert.equal(r1.creado, false);
let after = (await loadPagina("p1")).pagina.items;
const nota = after[after.length - 1] as Texto;
assert.equal(after.length, before1.length + 1, "lo anterior queda igual");
assert.ok(nota.y >= lowest + 70 && nota.y <= lowest + 90, `2–3 renglones más abajo (${lowest} → ${nota.y})`);
assert.match(nota.html, /💬 Discord · Ale · 12\/11 08:30/);
assert.match(nota.html, /text-decoration:underline;text-decoration-color:#8b5cf6/);
assert.match(nota.html, />Ojo: el potasio sale en la repolarización</);
const r2 = await agregarNota({ cuaderno: "m1", texto: "segunda <b>nota</b>\notra línea", autor: "Sophia", now: later8 });
after = (await loadPagina("p1")).pagina.items;
const n2 = after[after.length - 1] as Texto;
assert.ok(n2.y > nota.y + altoTexto(nota) + 70, "cada nota va debajo de la anterior");
assert.match(n2.html, /segunda &lt;b&gt;nota&lt;\/b&gt;<br>otra línea/, "el texto de Discord no se vuelve código");
assert.equal(r2.url, "https://sophii.netlify.app/?cuaderno=a1");
// si no cabe en la hoja: página nueva
await savePagina("p2", { items: [{ id: "big", t: "t", x: 70, y: PAGE_H - 220, w: 860, fs: 20, html: "casi al final" }] });
const r3 = await agregarNota({ cuaderno: "Fisiología", apunte: "a2", texto: "x ".repeat(300), autor: "Ale", now: new Date("2026-11-12T14:00:00Z") });
assert.equal(r3.pagina, 2); assert.equal((await loadIndice()).apuntes.find((a) => a.id === "a2")!.paginas.length, 2);
// apunte nuevo con la fecha de hoy
const r4 = await agregarNota({ cuaderno: "Bioquímica", apunte: NUEVO, texto: "Glucólisis", autor: "Ale", now: later8 });
assert.equal(r4.creado, true); assert.equal(r4.apunte.titulo, "12/11/2026"); assert.equal(r4.materia.nombre, "Bioquímica");
assert.equal(((await loadPagina(r4.apunte.paginas[0])).pagina.items[0] as Texto).y, 62);
await assert.rejects(agregarNota({ cuaderno: "Astronomía", texto: "x", autor: "Ale" }), /No encontré el cuaderno «Astronomía». Tus cuadernos: Fisiología, Bioquímica/);
// autocompletar
const ix2 = await loadIndice();
assert.deepEqual(opcionesCuaderno(ix2, "bio").map((c) => c.value), ["m2"]);
const oa = opcionesApunte(ix2, "m1", "", later8);
assert.equal(oa[0].value, NUEVO); assert.match(oa[0].name, /Apunte nuevo \(12\/11\/2026\)/); assert.equal(oa[1].value, "a2", "el más reciente primero");
const ac: any = await handleInteraction({ type: 4, data: { name: "apuntar", options: [{ name: "cuaderno", value: "fis", focused: true }] } }, () => {});
assert.deepEqual(ac, { type: 8, data: { choices: [{ name: "🫀 Fisiología", value: "m1" }] } });
ok("/apuntar: agrega la nota abajo (2–3 renglones), subrayada en morado, con página nueva si no cabe, y autocompleta cuadernos y apuntes");

/* ---------- voz (programa del PC) ---------- */
const later9 = new Date();
let v: any = await vozTask({ texto: "Cinnabot, anota en el cuaderno de bioquímica que la glucólisis gasta dos ATP al inicio", quien: "Ale" });
assert.equal(v.tipo, "respuesta"); assert.match(v.texto, /Listo, lo anoté en Bioquímica/);
const ixv = await loadIndice();
const ab = ixv.apuntes.filter((a) => a.materiaId === "m2").sort((a, b) => b.actualizado.localeCompare(a.actualizado))[0];
const itv = (await loadPagina(ab.paginas[ab.paginas.length - 1])).pagina.items;
assert.match((itv[itv.length - 1] as Texto).html, /💬 Discord · Ale · .*>La glucólisis gasta dos ATP al inicio</);
v = await vozTask({ texto: "anota en fisio: repasar el ECG", quien: "Sophia" });
assert.match(v.texto, /Fisiología/);
v = await vozTask({ texto: "anota en el cuaderno de astronomía que hay luna llena", quien: "Ale" });
assert.match(v.texto, /¿En qué cuaderno lo anoto\? Tienes Fisiología, Bioquímica/);
v = await vozTask({ texto: "anota en el cuaderno de bioquímica", quien: "Ale" });
assert.match(v.texto, /¿Qué anoto en Bioquímica\?/);
v = await vozTask({ texto: "léeme mi apunte de fisiología del 12/11", quien: "Ale" }); // fecha fija: la prueba no depende del día en que se corre
assert.equal(v.tipo, "leer"); assert.match(v.titulo, /Fisiología/); assert.match(v.texto, /Nota de Ale:\nOjo: el potasio/); assert.doesNotMatch(v.texto, /💬/);
assert.equal(paraHablar("### Hola **Sophia** 🌸\n- uno\n- [link](https://x.y)\nIMAGEN: heart | corazón"), "Hola Sophia\nuno\nlink");
process.env.VOZ_CLAVE = "x".repeat(20);
assert.equal(vozClaveOk("x".repeat(20)), true); assert.equal(vozClaveOk("y".repeat(20)), false); assert.equal(vozClaveOk(null), false);
delete process.env.VOZ_CLAVE; assert.equal(vozClaveOk("x"), "sin-clave");
// apunte nuevo por voz
v = await vozTask({ texto: "Cinnabot, crea un apunte nuevo en bioquímica llamado Krebs en mitocondria: ocurre en la mitocondria y produce NADH", quien: "Ale" });
assert.match(v.texto, /creé el apunte Krebs en mitocondria en Bioquímica/);
let ixc = await loadIndice();
let nuevo = ixc.apuntes.find((a) => a.titulo === "Krebs en mitocondria")!;
assert.equal(nuevo.materiaId, "m2");
let its = (await loadPagina(nuevo.paginas[0])).pagina.items as Texto[];
assert.match(its[0].html, /Creado desde Discord · Ale/);
assert.match(its[1].html, /ocurre en la mitocondria y produce NADH/);
v = await vozTask({ texto: "hazme un apunte nuevo de astronomía", quien: "Ale" });
assert.match(v.texto, /¿En qué cuaderno creo el apunte\?/);
v = await vozTask({ texto: "crea un apunte en fisio", quien: "Sophia" });
assert.match(v.texto, /creé el apunte \d\d\/\d\d\/\d{4} en Fisiología\. Está vacío/);
// «guárdalo / guarda eso» = lo último que respondió Cinnabot
const hist = [{ rol: "user", texto: "Ale: explícame la repolarización" }, { rol: "bot", texto: "La repolarización es la salida de potasio.\nPasa en la fase tres." }];
v = await vozTask({ texto: "crea un apunte nuevo en fisio con eso", quien: "Ale", historial: hist });
ixc = await loadIndice();
nuevo = ixc.apuntes.filter((a) => a.materiaId === "m1").sort((a, b) => b.creado.localeCompare(a.creado))[0];
its = (await loadPagina(nuevo.paginas[0])).pagina.items as Texto[];
assert.match(its[1].html, /La repolarización es la salida de potasio\.<br>Pasa en la fase tres\./);
v = await vozTask({ texto: "guarda eso en el cuaderno de bioquímica", quien: "Ale", historial: hist });
assert.match(v.texto, /lo anoté en Bioquímica/);
// texto largo: varias páginas, con títulos y viñetas
const largo = Array.from({ length: 40 }, (_, i) => `## Tema ${i + 1}\n- punto uno del tema ${i + 1} con bastante texto para ocupar espacio en la hoja\n- punto dos`).join("\n");
const rl = await crearApunte({ cuaderno: "Fisiología", titulo: "Largo", texto: largo, autor: "Ale" });
assert.ok(rl.pagina >= 2, `reparte en páginas (${rl.pagina})`);
const pl1 = (await loadPagina(rl.apunte.paginas[0])).pagina.items as Texto[];
assert.ok(pl1.every((t) => t.y + altoTexto(t) <= PAGE_H - 40), "nada se sale de la hoja");
assert.match(pl1[1].html, /<b style="color:#4c1d95">Tema 1<\/b><br>• punto uno/);
// archivo del chat → biblioteca y apunte
const { addDocument, getDocMeta } = await import("../src/shared/biblioteca.ts");
const pdfDoc = await addDocument(new Uint8Array([37, 80, 68, 70, 1, 2]), { nombre: "Caso IAM.pdf", origen: "discord", autor: "Ale" });
v = await vozTask({ modo: "archivo-guardado", id: pdfDoc.id, texto: "guárdalo en la biblioteca de fisio", quien: "Ale" });
assert.match(v.texto, /guardé Caso IAM en la biblioteca de Fisiología/);
assert.equal((await getDocMeta(pdfDoc.id))!.materia, "Fisiología");
v = await vozTask({ modo: "archivo-guardado", id: pdfDoc.id, texto: "adjunta este archivo al apunte de fisio", quien: "Ale", adjuntar: true });
assert.match(v.texto, /lo adjunté al apunte .* de Fisiología/);
ixc = await loadIndice();
const conAdj = ixc.apuntes.filter((a) => a.materiaId === "m1" && a.adjuntos.some((x) => x.id === pdfDoc.id));
assert.equal(conAdj.length, 1, "queda adjunto a un apunte de Fisiología");
await vozTask({ modo: "archivo-guardado", id: pdfDoc.id, texto: "adjunta este archivo al apunte de fisio", quien: "Ale", adjuntar: true });
assert.equal((await loadIndice()).apuntes.find((a) => a.id === conAdj[0].id)!.adjuntos.filter((x) => x.id === pdfDoc.id).length, 1, "no se repite");
// esquema: lo pide, o dice «sí» cuando Cinnabot lo ofreció (sin Cloudflare avisa)
v = await vozTask({ texto: "hazme un esquema del potencial de acción", quien: "Ale" });
assert.match(v.texto, /Para dibujar esquemas falta configurar Cloudflare/);
v = await vozTask({ texto: "sí, porfa", quien: "Ale", historial: [{ rol: "bot", texto: "La fase 3 es la salida de potasio. ¿Te dejo un esquema en el chat?" }] });
assert.match(v.texto, /Para dibujar esquemas/);
const hEsq = htmlEsquema({ titulo: "Krebs <b>", flujo: ["Acetil-CoA", "Citrato"], bloques: [{ titulo: "Produce", puntos: ["3 NADH", "1 FADH2"] }], nota: "En la mitocondria" });
assert.match(hEsq, /Krebs &lt;b&gt;/); assert.match(hEsq, /Acetil-CoA<\/div><div class="flecha">→/); assert.match(hEsq, /<li>3 NADH<\/li>/); assert.match(hEsq, /💡 En la mitocondria/);
ok("voz: anota y crea apuntes por voz, guarda archivos del chat en la biblioteca y los adjunta al apunte, esquemas, y lee el apunte");

/* ---------- voz: la IA entiende el pedido aunque se diga de otra forma ---------- */
let pedidoIA = "";
const pedidosGen: string[] = [];
const iaSrv = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    const body = JSON.parse(b || "{}");
    const todo = JSON.stringify(body.messages);
    let out: any;
    if (/vas a escribir en el CUADERNO/.test(todo)) {
      pedidosGen.push(todo);
      out = "TITULO: Tratamiento de la diabetes\n## Tratamiento\n- Metformina de primera línea\n- Insulina si HbA1c muy alta";
    } else {
      pedidoIA = todo;
      const dijo = /Dijo: «([^»]*)»/.exec(todo)?.[1] || "";
      const base = { cuaderno: "", apunte: "", destino: "", titulo: "", contenido: "", usar: "dictado", pedido: "", fuente: "conocimiento", documento: "" };
      out = /agrega este apunte/.test(dijo)
        ? { ...base, accion: "nuevo", cuaderno: "Fisiología", contenido: "El sodio entra en la fase cero." }
        : /saca el tratamiento/.test(dijo)
          ? { ...base, accion: "nuevo", cuaderno: "Bioquímica", usar: "generar", pedido: "el tratamiento de la diabetes", fuente: "archivo" }
          : /agrega al apunte/.test(dijo)
            ? { ...base, accion: "agregar", cuaderno: "Fisiología", usar: "generar", pedido: "el tratamiento", fuente: "conocimiento" }
            : /borra/.test(dijo)
              ? { ...base, accion: "eliminar", cuaderno: "Bioquímica", apunte: "Tratamiento de la diabetes" }
              : /mueve/.test(dijo)
                ? { ...base, accion: "mover", cuaderno: "Fisiología", apunte: "Krebs en mitocondria", destino: "Fisiología" }
                : { ...base, accion: "ninguna" };
      out = JSON.stringify(out);
    }
    const content = out;
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content } }], model: "x" }));
  });
});
await new Promise<void>((r) => iaSrv.listen(0, r));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(iaSrv.address() as any).port}`;
const antes = (await loadIndice()).apuntes.length;
v = await vozTask({ texto: "En el cuaderno de fisio a gotita agrega este apunte: el sodio entra en la fase cero", quien: "Ale" });
assert.match(v.texto, /^Listo, creé el apunte .* en Fisiología\. Ya lo puedes ver/, "no lo lee entero: crea el apunte y avisa corto");
assert.match(pedidoIA, /Fisiolog/, "a la IA le pasa los cuadernos");
const ixIA = await loadIndice();
assert.equal(ixIA.apuntes.length, antes + 1);
const nuevoIA = ixIA.apuntes.filter((a) => a.materiaId === "m1").sort((a, b) => b.creado.localeCompare(a.creado))[0];
assert.match(((await loadPagina(nuevoIA.paginas[0])).pagina.items[1] as Texto).html, /El sodio entra en la fase cero\./);
// «saca el tratamiento del documento y hazme un apunte»: Cinnabot ARMA el contenido con el archivo (no pega lo que dijo)
const avisos: string[] = [];
v = await vozTask({ texto: "Cinnabot, saca el tratamiento de este documento y hazme un apunte en bioquímica", quien: "Ale", adjunto: { nombre: "Caso diabetes", texto: "Paciente con diabetes tipo 2. Se inicia metformina." } }, (t) => avisos.push(t));
assert.deepEqual(avisos, ["Va, lo preparo y te aviso. "], "avisa al tiro que lo está preparando");
assert.match(v.texto, /creé el apunte Tratamiento de la diabetes en Bioquímica con lo de Caso diabetes/);
assert.match(pedidosGen[0], /Se inicia metformina/, "le pasa el documento a la IA");
assert.match(pedidosGen[0], /el tratamiento de la diabetes/);
let ixG = await loadIndice();
const apG = ixG.apuntes.find((a) => a.titulo === "Tratamiento de la diabetes")!;
const itG = (await loadPagina(apG.paginas[0])).pagina.items as Texto[];
assert.match(itG[1].html, /<b style="color:#4c1d95">Tratamiento<\/b><br>• Metformina de primera línea/);
assert.doesNotMatch(itG.map((t) => t.html).join(" "), /saca el tratamiento/, "no pega lo que dijo");
// «agrega al apunte de fisio …»: lo arma y lo agrega al final del apunte existente
const apF = ixG.apuntes.filter((a) => a.materiaId === "m1").sort((a, b) => b.actualizado.localeCompare(a.actualizado))[0];
const antesF = (await loadPagina(apF.paginas[apF.paginas.length - 1])).pagina.items.length;
v = await vozTask({ texto: "agrega al apunte de fisio el tratamiento", quien: "Ale" });
assert.match(v.texto, /lo agregué al final del apunte .* de Fisiología/);
ixG = await loadIndice();
const apF2 = ixG.apuntes.find((a) => a.id === apF.id)!;
const ultF = (await loadPagina(apF2.paginas[apF2.paginas.length - 1])).pagina.items as Texto[];
assert.ok(apF2.paginas.length > apF.paginas.length || ultF.length > antesF);
assert.ok(ultF.some((t) => /Metformina/.test(t.html)));
// borrar: pide confirmación primero
v = await vozTask({ texto: "Cinnabot, borra el apunte de tratamiento de bioquímica", quien: "Ale" });
assert.match(v.texto, /¿Seguro que borro el apunte Tratamiento de la diabetes de Bioquímica\?/);
assert.equal(v.confirmar.id, apG.id);
assert.ok((await loadIndice()).apuntes.some((a) => a.id === apG.id), "todavía no lo borra");
v = await vozTask({ modo: "confirmar", accion: "eliminar", id: apG.id });
assert.match(v.texto, /borré el apunte Tratamiento de la diabetes/);
assert.ok(!(await loadIndice()).apuntes.some((a) => a.id === apG.id));
// mover
v = await vozTask({ texto: "mueve el apunte Krebs en mitocondria a fisiología", quien: "Ale" });
assert.match(v.texto, /moví el apunte Krebs en mitocondria de Bioquímica a Fisiología/);
assert.equal((await loadIndice()).apuntes.find((a) => a.titulo === "Krebs en mitocondria")!.materiaId, "m1");
delete process.env.GROQ_API_KEY;
delete process.env.GROQ_BASE_URL;
iaSrv.close();
ok("voz: entiende «agrega este apunte» de cualquier forma, ARMA resúmenes o saca info de documentos (no pega lo dicho), agrega al final, borra (con confirmación) y mueve apuntes");

srv.close();
console.log("✔ cuadernos: todo OK");
