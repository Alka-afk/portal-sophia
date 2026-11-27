/* Malla curricular: datos de la UPB, avance de Sophia, lo que lee Cinnabot, llevar a Mi semestre y sincronizar con las notas. */
import assert from "node:assert/strict";
import { CREDITOS_TOTALES, MALLA, areaDe, contextoMalla, limpiarProgreso, llevarAMiSemestre, marcarHasta, progresoVacio, resumenCarrera, sincronizarConNotas } from "../src/shared/malla.ts";
import { semestreVacio } from "../src/shared/semestre.ts";
import { armarContexto } from "../src/shared/memoriaSophia.ts";
process.env.CINNABOT_MEMORIA ??= "off";

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

// 1. datos
assert.equal(MALLA.length, 13);
assert.equal(MALLA.reduce((a, s) => a + s.asignaturas.length, 0), 66);
assert.equal(CREDITOS_TOTALES, 257);
assert.deepEqual([19, 24, 21, 22, 16, 13, 13, 15, 26, 11, 17, 32, 28], MALLA.map((s) => s.asignaturas.reduce((a, x) => a + x.creditos, 0)));
assert.equal(areaDe("Fisiología"), "basicas");
assert.equal(areaDe("Semiología Clínica"), "clinicas");
assert.equal(areaDe("Pediatría Internado I"), "internado");
assert.equal(areaDe("Salud Pública II"), "salud-publica");
assert.equal(areaDe("Bioética III"), "humanidades");
ok("la malla de la UPB: 13 semestres, 66 asignaturas, créditos por semestre y áreas");

// 2. avance
let p = marcarHasta(progresoVacio(), 4);
let r = resumenCarrera(p);
assert.equal(r.aprobados, 19 + 24 + 21);
assert.equal(r.cursando, 22);
assert.equal(r.asigCursando, 5);
p.estados["s1-3"] = { e: "aprobada", nota: 4.5 };
p.estados["s2-4"] = { e: "aprobada", nota: 3.5 };
r = resumenCarrera(p);
assert.equal(Number(r.promedio!.toFixed(4)), Number(((4.5 * 4 + 3.5 * 10) / 14).toFixed(4)));
const back = marcarHasta(p, 3); // bajar de semestre: lo del 4 deja de estar cursando, las notas se quedan
assert.equal(back.estados["s4-2"], undefined);
assert.equal(back.estados["s1-3"].nota, 4.5);
assert.equal(limpiarProgreso({ actual: 99, estados: { "s1-1": { e: "aprobada", nota: "4.1" }, nada: { e: "aprobada" }, "s1-2": { e: "rara" } } }).actual, 0);
assert.deepEqual(Object.keys(limpiarProgreso({ estados: { "s1-1": { e: "aprobada", nota: "4.1" }, nada: { e: "aprobada" }, "s1-2": { e: "rara" } } }).estados), ["s1-1"]);
ok("el avance: elegir semestre marca lo anterior y lo actual, promedio ponderado por créditos y datos limpios");

// 3. lo que lee Cinnabot
const ctx = contextoMalla(p);
assert.match(ctx, /Va en el semestre 4/);
assert.match(ctx, /Lleva 64 de 257 créditos/);
assert.match(ctx, /Cursa ahora: Línea Formación Humanista, Patología/);
assert.match(ctx, /Se le viene \(semestre 5\): Línea de Formación Humanista, Medicina Interna I/);
delete p.estados["s2-1"];
assert.match(contextoMalla(p), /pendientes de semestres anteriores: Lengua y Cultura/);
assert.equal(contextoMalla(progresoVacio()), "");
const bloque = armarContexto({ resultados: null, memoria: null, conversaciones: [], docs: [], recordatorios: [], hoy: "2026-11-26", carrera: ctx });
assert.match(bloque, /Va en el semestre 4/);
ok("Cinnabot sabe en qué va, qué cursa, qué le quedó pendiente y qué se le viene");

// 4. llevar a Mi semestre
const base = { ...semestreVacio("2027-01-20"), materias: [{ id: "x", nombre: "Patología", color: "rosa", icono: "🔬" }] };
const l = llevarAMiSemestre(base, 4);
assert.deepEqual(l.agregadas, ["Línea Formación Humanista", "Microbiología y Parasitología", "Farmacología II", "Semiología Clínica"]);
assert.equal(l.sem.materias.length, 5);
assert.equal(l.sem.numero, 4);
assert.equal(new Set(l.sem.materias.map((m) => m.color)).size, 5);
assert.deepEqual(llevarAMiSemestre(base, 4, false).agregadas.includes("Línea Formación Humanista"), false);
ok("lleva las asignaturas de un semestre a Mi semestre sin duplicar (con o sin humanidades)");

// 5. sincronizar con las notas
const arch = [
  {
    escala: { aprobar: 3 },
    materias: [
      { id: "a", nombre: "Fisiología" },
      { id: "b", nombre: "Farmacología I" },
      { id: "c", nombre: "Semiología Básica" },
    ],
    evaluaciones: [
      { materiaId: "a", peso: 60, nota: 4 },
      { materiaId: "a", peso: 40, nota: 3.5 },
      { materiaId: "b", peso: 100, nota: 2.5 }, // reprobada: no se marca
      { materiaId: "c", peso: 50, nota: 4 }, // incompleta: no se marca
    ],
  },
];
const sync = sincronizarConNotas(progresoVacio(), arch, [{ nombre: "Patología" }]);
assert.deepEqual(sync.p.estados["s3-2"], { e: "aprobada", nota: 3.8 });
assert.equal(sync.p.estados["s3-5"], undefined);
assert.equal(sync.p.estados["s3-4"], undefined);
assert.deepEqual(sync.p.estados["s4-2"], { e: "cursando" });
assert.equal(sync.cambios.length, 2);
const conAntes = sincronizarConNotas(marcarHasta(progresoVacio(), 4), arch, []); // aprobada sin nota → recibe la del archivo
assert.deepEqual(conAntes.p.estados["s3-2"], { e: "aprobada", nota: 3.8 });
const conNota = { ...progresoVacio(), estados: { "s3-2": { e: "aprobada" as const, nota: 5 } } };
assert.equal(sincronizarConNotas(conNota, arch, []).p.estados["s3-2"].nota, 5); // lo puesto a mano no se pisa
ok("sincroniza: aprobadas desde los semestres archivados (con nota) y cursando desde Mi semestre");

console.log("✔ Malla curricular: todo OK");
