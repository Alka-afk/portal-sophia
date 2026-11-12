/* Cuadernos: guardar en la nube, respaldo → borrar → restaurar, y la geometría del tablero. */
import assert from "node:assert/strict";
import http from "node:http";
import { _setFirestoreBase, backupDetails, createBackup, describe, listBackups, loadBackup, restoreBackup, takeSnapshot } from "../src/shared/backup.ts";
import { _setCuadernosBase, deletePagina, loadIndice, loadPagina, mutateIndice, paginaVersion, savePagina, textoDePagina, uid, type Item } from "../src/shared/cuadernos.ts";
import { boxOf, hits, moved, resized, simplify, strokePath } from "../src/lib/cuadernoDraw.ts";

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

srv.close();
console.log("✔ cuadernos: todo OK");
