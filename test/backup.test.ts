/* Respaldos: respaldar → "alguien borra cosas" → restaurar → todo vuelve (y se puede deshacer) */
import assert from "node:assert/strict";
import http from "node:http";
import { _setFirestoreBase, autoBackup, backupDetails, createBackup, describe, KEEP, listBackups, loadBackup, restoreBackup } from "../src/shared/backup.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

// ---- nube de mentira (Firestore REST mínimo) ----
const db = new Map<string, Record<string, any>>(); // "proyecto/colección/id" → fields
let denyList = false;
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
    if (!id && req.method === "GET") {
      if (denyList && coll === "spaces") return send(403, { error: "no list" });
      const docs = [...db.entries()].filter(([k]) => k.startsWith(`${proj}/${coll}/`)).map(([k, f]) => ({ name: `projects/${proj}/databases/(default)/documents/${coll}/${k.split("/")[2]}`, fields: f }));
      return send(200, docs.length ? { documents: docs } : {});
    }
    const key = `${proj}/${coll}/${id}`;
    if (req.method === "GET") return db.has(key) ? send(200, { name: key, fields: db.get(key) }) : send(404, { error: "nf" });
    if (req.method === "DELETE") return db.delete(key), send(200, {});
    if (req.method === "PATCH") {
      const f = JSON.parse(body || "{}").fields || {};
      const masks = u.searchParams.getAll("updateMask.fieldPaths");
      db.set(key, masks.length ? { ...(db.get(key) || {}), ...f } : f);
      return send(200, { name: key, fields: db.get(key) });
    }
    send(405, {});
  });
});
await new Promise<void>((r) => srv.listen(0, r));
_setFirestoreBase(`http://localhost:${(srv.address() as any).port}/v1`);
const S = (v: any) => ({ stringValue: JSON.stringify(v) });
let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

// ---- datos iniciales ----
const SPACE = "horario-dc8c8/spaces/soph-horario-2026-02";
db.set(SPACE, { "schedule-v1": S([{ id: "c1", subject: "Semiología" }]), "notes-v1": S({ "2026-11-10": [{ id: "n1", text: "Prueba" }] }), "medical-notes-v1": S([{ id: "a1" }, { id: "a2" }, { id: "a3" }]), "sessions-v1": S([{ id: "s1" }]) });
db.set("horario-dc8c8/spaces/sophia-cartas-space-2026", { "cartas-sorpresa-v1": S([{ id: "L1" }, { id: "L2" }]), "cartas-borradas-v1": S([]) });
db.set("horario-dc8c8/spaces/sophia-lector-anotaciones-v1", { i_1: S({ t: "subrayado" }), i_2: S({ t: "nota" }) });
db.set("promedio-c6830/evaluaciones/e1", { nota: { doubleValue: 6.5 } });
db.set("promedio-c6830/perfiles/p1", { nombre: { stringValue: "Sophia" } });

// 1) respaldo
const meta = await createBackup("manual");
assert.equal(meta.docs, 5);
assert.equal(meta.counts.apuntes, 3); assert.equal(meta.counts.cartas, 2); assert.equal(meta.counts.elementos, 2); assert.equal(meta.counts.evaluaciones, 1);
assert.equal((await listBackups()).length, 1);
ok("respaldo: 5 documentos (3 apuntes, 2 cartas, 2 del lector, 1 evaluación) comprimidos en la nube");

// 2) "alguien" borra cosas y agrega basura
db.set(SPACE, { ...db.get(SPACE)!, "medical-notes-v1": S([{ id: "a1" }]) });
db.set("horario-dc8c8/spaces/sophia-cartas-space-2026", { "cartas-sorpresa-v1": S([{ id: "L1" }, { id: "L2" }]), "cartas-borradas-v1": S(["L2"]) });
db.delete("horario-dc8c8/spaces/sophia-lector-anotaciones-v1");
db.set("promedio-c6830/evaluaciones/basura", { nota: { doubleValue: 1.0 } });

// 3) abrir el respaldo y comparar
const snap = await loadBackup((await listBackups())[0]);
const g = describe(snap);
assert.deepEqual(Object.keys(g).sort(), ["cartas", "lector", "notas", "space:soph-horario-2026-02"]);
ok("el respaldo se abre y se agrupa: espacio, cartas, lector y calculadora");

// 4) restaurar solo apuntes/horario y cartas (lector y notas aún no)
const r1 = await restoreBackup(snap, ["space:soph-horario-2026-02", "cartas"]);
assert.equal(JSON.parse(db.get(SPACE)!["medical-notes-v1"].stringValue).length, 3);
assert.ok(db.get(SPACE)!.restauradoEn?.stringValue, "marca de restauración para los dispositivos");
assert.deepEqual(JSON.parse(db.get("horario-dc8c8/spaces/sophia-cartas-space-2026")!["cartas-borradas-v1"].stringValue), []);
assert.ok(!db.has("horario-dc8c8/spaces/sophia-lector-anotaciones-v1"), "lo no marcado no se toca");
assert.ok(db.has("promedio-c6830/evaluaciones/basura"), "lo no marcado no se toca");
assert.equal(r1.safety.reason, "antes de restaurar");
ok("restaurar lo marcado: vuelven los 3 apuntes y la carta borrada; lo no marcado queda igual; se guardó un respaldo previo");

// 5) restaurar lector y calculadora: vuelve el lector y se quita la evaluación agregada después
const r2 = await restoreBackup(snap, ["lector", "notas"]);
assert.equal(Object.keys(db.get("horario-dc8c8/spaces/sophia-lector-anotaciones-v1")!).filter((k) => k.startsWith("i_")).length, 2);
assert.ok(!db.has("promedio-c6830/evaluaciones/basura")); assert.equal(r2.removed, 1);
ok("lector vuelve completo y en la calculadora se quita lo que se agregó después");

// 6) deshacer: el respaldo "antes de restaurar" tiene el estado con 1 apunte
const undo = await loadBackup((await listBackups()).find((m) => m.id === r1.safety.id)!);
assert.equal(describe(undo)["space:soph-horario-2026-02"].counts.apuntes, 1);
ok("se puede deshacer: el respaldo previo guarda cómo estaba antes de restaurar");

// 7) si la nube no deja listar, igual respalda los documentos conocidos
denyList = true;
const m2 = await createBackup("manual");
assert.ok(m2.docs >= 4); denyList = false;
ok("sin permiso para listar, respalda igual los documentos conocidos");

// 8) se guardan solo los últimos KEEP y se borran las partes viejas
for (let i = 0; i < KEEP + 2; i++) await createBackup("manual");
const all = await listBackups();
assert.equal(all.length, KEEP);
const parts = [...db.keys()].filter((k) => k.includes("/spaces/zz-respaldo-")).length;
assert.equal(parts, all.reduce((a, m) => a + m.parts, 0));
ok(`se conservan los últimos ${KEEP} y se borran las partes de los más viejos`);

// 9) automático: no repite si el último es reciente
const a = await autoBackup(60);
assert.equal(a.skipped, true);
ok("el automático no repite si hubo un respaldo hace menos de 2,5 días");

// 10) datos grandes (fotos en apuntes): se reparten en varias partes y vuelven idénticos
let big = "";
for (let i = 0; i < 200000; i++) big += Math.random().toString(36).slice(2);
db.set("horario-dc8c8/spaces/sophia-fuentes-v1", { lector: { stringValue: big } });
const mb = await createBackup("manual");
assert.ok(mb.parts >= 2, `partes: ${mb.parts}`);
const back = await loadBackup(mb);
assert.equal(back.docs["horario/spaces/sophia-fuentes-v1"].lector.stringValue, big);
ok(`datos grandes (${(big.length / 1e6).toFixed(1)} MB) → ${mb.parts} partes y vuelven idénticos`);

// 11) detalle: clases y notas con nombre y materia, comparadas con hoy
{
  const snapA: any = { createdAt: "", listed: ["promedio/evaluaciones"], docs: {
    "horario/spaces/soph-horario-2026-02": { "schedule-v1": S([{ id: "c1", subject: "Semiología", day: 1, start: "08:00", end: "10:00" }, { id: "c2", subject: "Farmacología", day: 3, start: "10:00", end: "12:00" }]) },
    "promedio/perfiles/p1": { nombre: { stringValue: "Sophia" }, emoji: { stringValue: "🌸" } },
    "promedio/evaluaciones/e1": { profileId: { stringValue: "p1" }, materia: { stringValue: "Farmacología" }, titulo: { stringValue: "Solemne 1" }, calificacion: { doubleValue: 6.5 }, peso: { integerValue: "30" } },
    "promedio/evaluaciones/e2": { profileId: { stringValue: "p1" }, materia: { stringValue: "Semiología" }, titulo: { stringValue: "Control 2" }, calificacion: { doubleValue: 5.8 }, peso: { integerValue: "10" } },
  } };
  const snapNow: any = JSON.parse(JSON.stringify(snapA));
  delete snapNow.docs["promedio/evaluaciones/e2"];
  snapNow.docs["promedio/evaluaciones/e1"].calificacion = { doubleValue: 4.0 };
  snapNow.docs["promedio/evaluaciones/e3"] = { profileId: { stringValue: "p1" }, materia: { stringValue: "Anatomía" }, titulo: { stringValue: "Prueba X" } };
  const sp = JSON.parse(snapNow.docs["horario/spaces/soph-horario-2026-02"]["schedule-v1"].stringValue); sp.pop();
  snapNow.docs["horario/spaces/soph-horario-2026-02"]["schedule-v1"] = S(sp);
  const clases = backupDetails(snapA, "space:soph-horario-2026-02", snapNow).find((x) => x.title === "Clases del horario")!;
  assert.deepEqual(clases.rows.map((r) => [r.main, r.sub, r.status]), [["Semiología", "Lunes · 08:00–10:00", "igual"], ["Farmacología", "Miércoles · 10:00–12:00", "falta"]]);
  const notas = backupDetails(snapA, "notas", snapNow).find((x) => x.title === "Notas")!;
  const row = (t: string) => notas.rows.find((r) => r.main === t)!;
  assert.equal(row("Solemne 1").sub, "Farmacología · 🌸 Sophia"); assert.equal(row("Solemne 1").tag, "6,5 · 30%");
  assert.equal(row("Solemne 1").status, "cambio"); assert.equal(row("Solemne 1").now, "4,0 · 30%");
  assert.equal(row("Control 2").status, "falta"); assert.equal(row("Prueba X").status, "nuevo");
  ok("detalle: clases (día y hora) y notas (nombre, materia, nota y %) marcando lo que falta, cambió o se agregó");
}

srv.close();
console.log(`\n✔ ${n} pruebas de respaldos OK`);
