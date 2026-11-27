/* «Mi semestre»: datos limpios, notas, horario (saltar semanas, choques), calendario, importar lo viejo,
   lo que ven Cinnabot y Discord cuando es oficial, y la preparación de exámenes con Cinnabot. */
import assert from "node:assert/strict";
import http from "node:http";
import { _setFirestoreBase } from "../src/shared/backup.ts";
import { addDocument, marcarDoc, memoryStore, setLibraryStore, guardarFichaBlob } from "../src/shared/biblioteca.ts";
import { _setCuadernosBase } from "../src/shared/cuadernos.ts";
import { cargarBanco } from "../src/shared/preguntas.ts";
import {
  comoHorarioViejo,
  comoNotasViejas,
  choques,
  estadoMateria,
  eventosDelDia,
  guardarSemestre,
  hayClase,
  iconoPara,
  importarViejo,
  limpiarSemestre,
  lunesDe,
  promedioGeneral,
  proximosExamenes,
  semestreVacio,
  tocaEn,
  type Semestre,
} from "../src/shared/semestre.ts";
import { cargarEstudio, docsDelExamen, examenesPorPreparar, prepararExamen, prepararPendientes } from "../src/shared/semestreEstudio.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

const base = (): Semestre => ({
  ...semestreVacio("2026-08-10"),
  materias: [
    { id: "far", nombre: "Farmacología", color: "rosa", icono: "💊" },
    { id: "fis", nombre: "Fisiología", color: "menta", icono: "🫀" },
  ],
  clases: [
    { id: "c1", materiaId: "far", titulo: "Teoría", dia: 1, inicio: "09:00", fin: "11:00", tipo: "clase" },
    { id: "c2", materiaId: "fis", dia: 1, inicio: "10:30", fin: "12:00", tipo: "laboratorio", saltar: ["2026-11-23"] },
  ],
  evaluaciones: [
    { id: "e1", materiaId: "far", titulo: "Parcial 1", peso: 30, nota: 2.5 },
    { id: "e2", materiaId: "far", titulo: "Parcial 2", peso: 30, nota: null, fecha: "2026-12-01", temas: "Antibióticos" },
    { id: "e3", materiaId: "far", titulo: "Final", peso: 40, nota: null },
    { id: "e4", materiaId: "fis", titulo: "Quiz", peso: 50, nota: 4.5 },
  ],
  recordatorios: [{ id: "r1", fecha: "2026-11-24", texto: "Entregar informe", hecho: false, repetir: "semanal" }],
});

// 1. limpiar: datos rotos o de otra versión no rompen nada
const sucio = limpiarSemestre({
  materias: [{ id: "a", nombre: "Anatomía", color: "verde-raro" }, { nombre: "sin id" }],
  clases: [
    { id: "x", materiaId: "a", dia: 8, inicio: "8:00", fin: "10:00" },
    { id: "y", materiaId: "a", dia: 1, inicio: "10:00", fin: "09:00" }, // termina antes de empezar
    { id: "z", materiaId: "no-existe", dia: 1, inicio: "10:00", fin: "11:00" },
  ],
  evaluaciones: [{ id: "e", materiaId: "a", titulo: "P1", peso: 150, nota: "4.2", fecha: "ayer" }],
});
assert.equal(sucio.materias.length, 1);
assert.equal(sucio.materias[0].color, "cielo");
assert.deepEqual(sucio.clases.map((c) => [c.id, c.dia, c.inicio]), [["x", 1, "08:00"]]);
assert.equal(sucio.evaluaciones[0].peso, 100);
assert.equal(sucio.evaluaciones[0].nota, 4.2);
assert.equal(sucio.evaluaciones[0].fecha, undefined);
assert.equal(limpiarSemestre(null).escala.aprobar, 3);
ok("limpia lo que viene de la nube (días, horas, % y notas fuera de rango, materias borradas)");

// 2. notas
const s = base();
const far = estadoMateria(s, "far");
assert.equal(far.pesoEvaluado, 30);
assert.equal(Number(far.acumulado.toFixed(2)), 0.75);
assert.equal(far.promedio, 2.5);
assert.equal(Number(far.necesita!.toFixed(4)), Number(((3 - 0.75) / 0.7).toFixed(4))); // ≈ 3,21
assert.equal(far.estado, "posible");
const fis = estadoMateria(s, "fis");
assert.equal(fis.estado, "posible"); // 2,25 de 3 con la mitad por rendir
assert.equal(promedioGeneral(s), (2.5 + 4.5) / 2);
const conUna = (nota: number) => estadoMateria({ ...s, evaluaciones: [{ id: "a", materiaId: "far", titulo: "x", peso: 80, nota }] }, "far").estado;
assert.equal(conUna(2.5), "dificil"); // necesita justo 5,0 en el 20 % que falta
assert.equal(conUna(2.0), "imposible"); // necesitaría 7,0
assert.equal(conUna(4.0), "aprobada"); // 3,2 ya asegurado
ok("notas: acumulado, promedio, lo que necesita para el 3,0 y el estado de cada materia");

const est = (await import("../src/shared/semestre.ts")).estadisticas(s, "2026-12-05");
assert.equal(est.faltantes, 2);
assert.equal(est.evaluadas, 2);
assert.equal(est.mejor?.titulo, "Quiz");
assert.equal(est.peor?.titulo, "Parcial 1");
assert.equal(est.rojas, 1);
assert.deepEqual(est.vencidas.map((e) => e.titulo), ["Parcial 2"]); // fue el 1-dic y no tiene nota
assert.equal(est.aprobadas, 0);
ok("estadísticas: notas que faltan, mejor y peor nota, notas rojas y exámenes que pasaron sin nota");

// 3. horario: semanas sin clase, choques y lunes
assert.equal(lunesDe("2026-11-26"), "2026-11-23");
assert.equal(lunesDe("2026-11-23"), "2026-11-23");
assert.equal(lunesDe("2026-11-29"), "2026-11-23"); // domingo
assert.ok(!hayClase(s.clases[1], "2026-11-23"));
assert.ok(hayClase(s.clases[1], "2026-11-30"));
assert.deepEqual(choques(s, s.clases[0]).map((c) => c.id), ["c2"]);
assert.deepEqual(choques(s, { id: "n", dia: 1, inicio: "11:00", fin: "12:00" }).map((c) => c.id), ["c2"]);
assert.deepEqual(choques(s, { id: "n", dia: 2, inicio: "09:00", fin: "12:00" }), []);
ok("horario: «no hay esta semana», choques entre clases y el lunes de cada semana");

const { carriles } = await import("../src/shared/semestre.ts");
const cr = carriles([
  { id: "a", dia: 4, ini: 780, fin: 930 },
  { id: "b", dia: 4, ini: 840, fin: 960 },
  { id: "c", dia: 4, ini: 960, fin: 1020 }, // empieza cuando terminan: no se cruza
  { id: "d", dia: 1, ini: 540, fin: 660 },
]);
assert.deepEqual([cr.get("a"), cr.get("b"), cr.get("c"), cr.get("d")], [{ carril: 0, de: 2 }, { carril: 1, de: 2 }, { carril: 0, de: 1 }, { carril: 0, de: 1 }]);
ok("las clases que se cruzan el mismo día van lado a lado en la grilla");

// 4. calendario
assert.ok(tocaEn(s.recordatorios[0], "2026-12-01"));
assert.ok(!tocaEn(s.recordatorios[0], "2026-11-25"));
assert.ok(!tocaEn(s.recordatorios[0], "2026-11-17")); // antes de empezar
assert.ok(tocaEn({ ...s.recordatorios[0], repetir: "mensual" }, "2026-12-24"));
const ev = eventosDelDia(s, "2026-12-01");
assert.deepEqual(ev.map((e) => e.tipo), ["examen", "recordatorio"]);
assert.match(ev[0].texto, /Parcial 2 · Farmacología \(30 %\)/);
const prox = proximosExamenes(s, "2026-11-26");
assert.equal(prox.length, 1);
assert.equal(prox[0].faltan, 5);
ok("calendario: recordatorios que se repiten y exámenes (con su materia y %) en su día");

// 5. importar lo de antes (horario viejo + calculadora), sin duplicar
const viejo = {
  clases: [
    { title: "Fisiología Teoría", subject: "Fisiología", startTime: "14:00", endTime: "18:00", dayOfWeek: 1, location: "Aula 3", type: "class", color: "#bbf7d0" },
    { title: "Biología Molecular Laboratorio", subject: "Otra", startTime: "07:00", endTime: "09:00", dayOfWeek: 2, type: "lab", color: "#d8b4fe" },
    { title: "Malo", startTime: "10:00", endTime: "09:00", dayOfWeek: 3 },
  ],
  notas: { "2026-11-28": [{ text: "Comprar bata", repeat: "weekly", time: "9:30" }] },
  materiasNotas: [{ materia: "Bioquímica", evals: [{ titulo: "parcial 1", peso: 20, nota: 3.8 }, { titulo: "quiz 1", peso: 3, nota: null }] }],
};
let imp = importarViejo(viejo, semestreVacio());
assert.deepEqual(imp.materias.map((m) => m.nombre).sort(), ["Biología Molecular", "Bioquímica", "Fisiología"]);
const fisio = imp.materias.find((m) => m.nombre === "Fisiología")!;
assert.equal(fisio.color, "menta");
assert.equal(fisio.icono, "🫀");
assert.equal(imp.clases.length, 2);
assert.equal(imp.clases.find((c) => c.materiaId === fisio.id)?.titulo, "Teoría");
assert.equal(imp.clases.find((c) => c.tipo === "laboratorio")?.dia, 2);
assert.equal(imp.clases.find((c) => c.tipo === "laboratorio")?.titulo, "Laboratorio");
assert.equal(imp.evaluaciones.length, 2);
assert.deepEqual(imp.recordatorios.map((r) => [r.texto, r.repetir, r.hora]), [["Comprar bata", "semanal", "09:30"]]);
imp = importarViejo(viejo, imp); // otra vez: no duplica
assert.equal(imp.clases.length + imp.evaluaciones.length + imp.recordatorios.length + imp.materias.length, 2 + 2 + 1 + 3);
assert.equal(iconoPara("Farmacología II"), "💊");
ok("importa el horario, los recordatorios y la calculadora de antes (colores, tipos, íconos) sin duplicar");

// 6. lo que leen Cinnabot y Discord cuando es oficial
const h = comoHorarioViejo(s, "2026-11-26");
assert.deepEqual(h.schedule.map((c) => c.title), ["Farmacología · Teoría"]); // la de Fisiología no hay esta semana
assert.ok(h.reminders.some((r) => /Examen: Parcial 2 de Farmacología \(30 %\)/.test(r.text) && r.date === "2026-12-01"));
assert.equal(comoHorarioViejo(s, "2026-12-01").schedule.length, 2);
const notas = comoNotasViejas(s);
assert.equal(notas[0].materia, "Farmacología");
assert.equal(notas[0].evals.length, 3);
ok("cuando es oficial, Cinnabot y Discord ven el horario de esa semana, los exámenes como recordatorios y las notas");

// ---------------- nube, biblioteca e IA simuladas ----------------
const db = new Map<string, any>();
const nube = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    const id = decodeURIComponent(new URL(req.url!, "http://x").pathname.split("/").pop()!);
    res.setHeader("content-type", "application/json");
    if (req.method === "GET") return db.has(id) ? res.end(JSON.stringify({ fields: db.get(id) })) : ((res.statusCode = 404), res.end("{}"));
    if (req.method === "PATCH") return db.set(id, JSON.parse(b).fields), res.end("{}");
    res.statusCode = 405;
    res.end("{}");
  });
});
await new Promise<void>((r) => nube.listen(0, r));
_setCuadernosBase(`http://127.0.0.1:${(nube.address() as any).port}/v1`);
_setFirestoreBase(`http://127.0.0.1:${(nube.address() as any).port}/v1`);
setLibraryStore(memoryStore());
let pedidos: any[] = [];
let lote = 0;
const ia = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    res.writeHead(200, { "content-type": "application/json" });
    if (req.method === "GET") return res.end(JSON.stringify({ data: [{ id: "openai/gpt-oss-120b" }] }));
    pedidos.push(JSON.parse(b));
    lote++;
    const preguntas = Array.from({ length: lote === 1 ? 3 : 2 }, (_, i) => ({ q: `¿Pregunta ${lote}.${i}?`, o: ["A) uno", "B) dos", "C) tres", "D) cuatro"], c: ["B"], t: "Antibióticos", p: "pista", m: "porque sí" }));
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: JSON.stringify({ guia: lote === 1 ? "## Plan\n- Día 1: betalactámicos" : "", preguntas }) } }] }));
  });
});
await new Promise<void>((r) => ia.listen(0, r));
process.env.GROQ_API_KEY = "gsk_prueba";
process.env.GROQ_BASE_URL = `http://127.0.0.1:${(ia.address() as any).port}`;
process.env.AI_PROVIDERS = "groq";

// 7. qué documentos de la biblioteca sirven y qué exámenes tocan
const d1 = await addDocument(new TextEncoder().encode("antibióticos"), { nombre: "Antibióticos.pdf", tipo: "application/pdf", materia: "Farmacología", origen: "portal" });
await marcarDoc(d1.id, { estado: "listo", temas: ["Betalactámicos"] });
await guardarFichaBlob(d1.id, { id: d1.id, materia: "Farmacología", temas: ["Betalactámicos"], resumen: "Resumen de antibióticos", resumenLargo: "## Betalactámicos\nInhiben la pared.", conceptos: [{ t: "Penicilina", idea: "betalactámico" }], flashcards: [], esBanco: false, ia: "x", fecha: "x" });
const d2 = await addDocument(new TextEncoder().encode("otra"), { nombre: "Riñón.pdf", tipo: "application/pdf", materia: "Fisiología", origen: "portal" });
await marcarDoc(d2.id, { estado: "listo", temas: ["Filtración"] });
const { listDocs } = await import("../src/shared/biblioteca.ts");
assert.deepEqual(docsDelExamen(await listDocs(), s.materias[0], s.evaluaciones[1]).map((d) => d.nombre), ["Antibióticos.pdf"]);
assert.deepEqual(examenesPorPreparar(s, {}, "2026-11-26").map((e) => e.id), ["e2"]);
assert.deepEqual(examenesPorPreparar(s, {}, "2026-11-20").map((e) => e.id), []); // faltan 11 días
assert.deepEqual(examenesPorPreparar(s, { e2: { dias: ["2026-11-26"], preguntas: 3, fuentes: [], actualizado: "" } }, "2026-11-26"), []);
ok("elige los documentos de la materia (y sus temas) y prepara solo los exámenes de los próximos 7 días, una vez al día");

// 8. preparar: primer día guía + banco; al día siguiente suma preguntas sin repetir
await guardarSemestre(s);
const r1 = await prepararExamen("e2", "2026-11-26");
assert.equal(r1.error, undefined);
assert.equal(r1.preguntas, 3);
assert.match(r1.guia || "", /Plan/);
assert.deepEqual(r1.fuentes, ["biblioteca: Antibióticos.pdf"]);
const prompt1 = pedidos[0].messages.map((m: any) => m.content).join("\n");
assert.match(prompt1, /Parcial 2 de Farmacología \(30 % de la nota\), el 2026-12-01 \(faltan 5 días\)/);
assert.match(prompt1, /ENTRA: Antibióticos/);
assert.match(prompt1, /Inhiben la pared/);
const b1 = await cargarBanco(r1.bancoId!);
assert.equal(b1?.titulo, "📅 Prep: Parcial 2 · Farmacología");
assert.equal(b1?.estado, "publicado");
assert.deepEqual(b1?.preguntas[0].c, [1]);
const r2 = await prepararExamen("e2", "2026-11-27");
assert.equal(r2.preguntas, 5);
assert.match(r2.guia || "", /Plan/); // la guía del primer día se queda
assert.deepEqual(r2.dias, ["2026-11-26", "2026-11-27"]);
assert.match(pedidos[1].messages.map((m: any) => m.content).join("\n"), /PREGUNTAS QUE YA TIENE[\s\S]*Pregunta 1\.0/);
assert.equal((await cargarEstudio()).e2.preguntas, 5);
ok("prepara el examen: guía y banco «📅 Prep» el primer día, y cada día suma preguntas nuevas sin repetir");

// 9. lo que corre en la noche: no repite el mismo día; si la IA falla queda anotado y se reintenta
assert.deepEqual(await prepararPendientes("2026-11-27"), []);
const antes = pedidos.length;
process.env.GROQ_BASE_URL = "http://127.0.0.1:9";
const r3 = await prepararExamen("e2", "2026-11-28");
assert.ok(r3.error);
assert.ok(!r3.dias.includes("2026-11-28"));
assert.equal(r3.preguntas, 5); // lo de antes no se pierde
assert.equal(pedidos.length, antes);
ok("la tarea de la noche no repite el mismo día; si la IA falla, queda el motivo y lo ya armado no se pierde");

// 10. Discord y Cinnabot leen «Mi semestre» solo si es oficial
const { loadGrades, loadSpace } = await import("../src/shared/sophiaData.ts");
await guardarSemestre({ ...s, oficial: false });
assert.equal((await loadGrades(true).catch(() => ({ materias: [] as any[] }))).materias.some((m: any) => m.materia === "Farmacología"), false); // (la calculadora vieja no existe en la nube simulada)
await guardarSemestre({ ...s, oficial: true });
const g = await loadGrades(true);
assert.deepEqual(g.materias.map((m) => m.materia), ["Farmacología", "Fisiología"]);
assert.ok((await loadSpace(true)).reminders.some((r) => /Examen: Parcial 2/.test(r.text)));
process.env.PORTAL_SEMESTRE = "off";
assert.equal((await loadGrades(true).catch(() => ({ materias: [] as any[] }))).materias.some((m: any) => m.materia === "Farmacología"), false); // (la calculadora vieja no existe en la nube simulada)
delete process.env.PORTAL_SEMESTRE;
ok("Discord y Cinnabot usan «Mi semestre» solo cuando está marcado como oficial");

// archivar: semestre completo con su número, materia suelta, traer de vuelta; y mover a mano
{
  const { archivarSemestre, archivarMaterias, restaurarSemestre, resumenArchivado, numeroSugerido, cargarArchivo, guardarArchivo, moverEvaluacion, moverEn } = await import("../src/shared/semestre.ts");
  const s0 = { ...base(), numero: 4 };
  const vacio = { semestres: [] };
  assert.equal(numeroSugerido(s0, vacio), 4);
  assert.equal(numeroSugerido({ ...s0, numero: undefined }, { semestres: [{ numero: 2 } as any] }), 3);
  const r1 = archivarMaterias(s0, vacio, ["fis"], 4, "2026-11-26");
  assert.deepEqual(r1.sem.materias.map((m) => m.id), ["far"]);
  assert.ok(!r1.sem.clases.some((c) => c.materiaId === "fis") && !r1.sem.evaluaciones.some((e) => e.materiaId === "fis"));
  assert.equal(r1.archivo.semestres[0].materias[0].nombre, "Fisiología");
  const r2 = archivarSemestre(r1.sem, r1.archivo, 4, "2026-11-26");
  assert.equal(r2.archivo.semestres.length, 1); // se suma al semestre 4
  assert.deepEqual(r2.archivo.semestres[0].materias.map((m) => m.id).sort(), ["far", "fis"]);
  assert.equal(r2.sem.materias.length + r2.sem.clases.length + r2.sem.evaluaciones.length, 0);
  assert.equal(r2.sem.numero, 5);
  assert.equal(r2.sem.recordatorios.length, 1); // el semanal se queda
  const res = resumenArchivado(r2.archivo.semestres[0]);
  assert.equal(res.materias.length, 2);
  assert.ok(res.promedio !== null);
  await guardarArchivo(r2.archivo);
  assert.equal((await cargarArchivo()).semestres[0].evaluaciones.length, 4);
  const r3 = restaurarSemestre(r2.sem, r2.archivo, 4);
  assert.equal(r3.archivo.semestres.length, 0);
  assert.equal(r3.sem.materias.length, 2);
  // mover
  assert.deepEqual(moverEn([{ id: "a" }, { id: "b" }, { id: "c" }], "a", "c", true).map((x) => x.id), ["b", "c", "a"]);
  const m1 = moverEvaluacion(s0, "e3", { evalId: "e1", materiaId: "far", despues: false });
  assert.deepEqual(m1.evaluaciones.filter((e) => e.materiaId === "far").map((e) => e.id), ["e3", "e1", "e2"]);
  const m2 = moverEvaluacion(s0, "e1", { materiaId: "fis" });
  assert.deepEqual(m2.evaluaciones.filter((e) => e.materiaId === "fis").map((e) => e.id), ["e4", "e1"]);
  assert.equal(limpiarSemestre({ ...s0, numero: "7" }).numero, 7);
  ok("archiva el semestre con su número (o materias sueltas), lo trae de vuelta, y mueve materias y notas a mano");
}

nube.close();
ia.close();
console.log("✔ Mi semestre: todo OK");
