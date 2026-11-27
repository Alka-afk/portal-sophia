/**
 * Malla curricular de Medicina de la UPB (Universidad Pontificia Bolivariana, sede Medellín), la carrera de Sophia.
 * Copiada del plan de estudios publicado en https://upb.edu.co/pregrados/medicina-medellin (revisado el 26-11-2026).
 * Si la universidad lo cambia, se actualiza aquí. Va en `src/shared` para que Cinnabot también la pueda usar.
 */
import { readDoc, writeDoc } from "./cuadernos";
import { CLAVES_COLOR, iconoPara, materiaParecida, nuevoId, type Semestre } from "./semestre";

export type Area = "basicas" | "clinicas" | "salud-publica" | "humanidades" | "investigacion" | "internado";

export interface Asignatura {
  id: string;
  nombre: string;
  creditos: number;
  area: Area;
}
export interface SemestreMalla {
  numero: number;
  asignaturas: Asignatura[];
}

export const MALLA_FUENTE = { universidad: "Universidad Pontificia Bolivariana", sede: "Medellín", programa: "Medicina", url: "https://upb.edu.co/pregrados/medicina-medellin", revisada: "2026-11-26", creditosAnunciados: 247 };

export const AREAS: Record<Area, { nombre: string; icono: string; color: string; suave: string; oscuro: string }> = {
  basicas: { nombre: "Ciencias básicas", icono: "🧬", color: "#0284c7", suave: "#e0f2fe", oscuro: "rgba(56,189,248,.16)" },
  clinicas: { nombre: "Clínica", icono: "🩺", color: "#db2777", suave: "#fce7f3", oscuro: "rgba(244,114,182,.16)" },
  "salud-publica": { nombre: "Salud pública", icono: "🌎", color: "#059669", suave: "#d1fae5", oscuro: "rgba(52,211,153,.16)" },
  humanidades: { nombre: "Humanidades y ética", icono: "📜", color: "#d97706", suave: "#fef3c7", oscuro: "rgba(251,191,36,.15)" },
  investigacion: { nombre: "Investigación", icono: "🔬", color: "#7c3aed", suave: "#ede9fe", oscuro: "rgba(167,139,250,.17)" },
  internado: { nombre: "Internado", icono: "🏥", color: "#4f46e5", suave: "#e0e7ff", oscuro: "rgba(129,140,248,.17)" },
};

/** Área de una asignatura según su nombre. */
export function areaDe(nombre: string): Area {
  const n = nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/internado|integracion medica/.test(n)) return "internado";
  if (/investigacion/.test(n)) return "investigacion";
  if (/salud publica/.test(n)) return "salud-publica";
  if (/bioetica|humanis|historia|lengua|cristologia|emprendedora|responsabilidad/.test(n)) return "humanidades";
  if (/biologia|bioquimica|anatomia|histo|fisiologia|psicobiologia|patologia|microbiologia|farmacologia/.test(n)) return "basicas";
  return "clinicas";
}

const S: [number, [string, number][]][] = [
  [1, [["Bioética I", 2], ["Humanismo, Cultura y Valores", 2], ["Biología Celular", 4], ["Bioquímica I", 4], ["Historia Medicina", 1], ["Psicobiología", 2], ["Salud Pública I", 4]]],
  [2, [["Lengua y Cultura", 2], ["Cristología", 2], ["Biología Molecular", 2], ["Anatomía", 10], ["Histoembriología", 6], ["Bioquímica II", 2]]],
  [3, [["Línea Formación Humanista", 2], ["Fisiología", 10], ["Biología Molecular", 2], ["Semiología Básica", 4], ["Farmacología I", 3]]],
  [4, [["Línea Formación Humanista", 2], ["Patología", 5], ["Microbiología y Parasitología", 6], ["Farmacología II", 3], ["Semiología Clínica", 6]]],
  [5, [["Línea de Formación Humanista", 2], ["Medicina Interna I", 8], ["Psicopatología", 1], ["Salud Pública II", 3], ["Bioética II", 2]]],
  [6, [["Mentalidad Emprendedora", 2], ["Medicina Interna II", 8], ["Salud Pública III", 3]]],
  [7, [["Medicina Interna III", 8], ["Psiquiatría Clínica", 3], ["Investigación I", 2]]],
  [8, [["Otorrinolaringología", 2], ["Oftalmología", 2], ["Investigación II", 2], ["Dermatología", 3], ["Ortopedia y Traumatología", 4], ["Técnicas Quirúrgicas", 2]]],
  [9, [["Práctica de Gestión de la Salud Pública", 8], ["Urología y Andrología", 2], ["Ginecología y Obstetricia", 12], ["Investigación III", 2], ["Bioética III", 2]]],
  [10, [["Pediatría", 8], ["Responsabilidad Civil", 1], ["Medicina Forense", 2]]],
  [11, [["Cirugía General", 8], ["Anestesiología", 4], ["Salud Pública IV", 3], ["Bioética IV", 2]]],
  [12, [["Medicina Interna Internado I", 5], ["Medicina Interna Internado II", 5], ["Ginecología – Obstetricia Internado I", 5], ["Ginecología – Obstetricia Internado II", 5], ["Pediatría Internado I", 5], ["Pediatría Internado II", 5], ["Integración Médica I", 2]]],
  [13, [["Urgencias Internado I", 5], ["Urgencias Internado II", 5], ["Salud Pública Internado", 4], ["Optativa: Ortopedia o Cirugía Internado", 4], ["Optativa Internado", 4], ["Optativa Internado", 4], ["Integración Médica II", 2]]],
];

export const MALLA: SemestreMalla[] = S.map(([numero, lista]) => ({
  numero,
  asignaturas: lista.map(([nombre, creditos], i) => ({ id: `s${numero}-${i + 1}`, nombre, creditos, area: areaDe(nombre) })),
}));

export const creditosDe = (s: SemestreMalla) => s.asignaturas.reduce((a, x) => a + x.creditos, 0);
export const CREDITOS_TOTALES = MALLA.reduce((a, s) => a + creditosDe(s), 0);

/** Etapas de la carrera (para agrupar visualmente). */
export const ETAPAS = [
  { nombre: "Ciclo básico", desde: 1, hasta: 4 },
  { nombre: "Ciclo clínico", desde: 5, hasta: 11 },
  { nombre: "Internado", desde: 12, hasta: 13 },
];

/* ------------------------------ avance de Sophia en la carrera ------------------------------ */

export const MALLA_DOC = "sophia-malla-v1";
export type EstadoAsig = "aprobada" | "cursando";
export interface Progreso {
  actual: number; // semestre en el que va (0 = sin elegir)
  estados: Record<string, { e: EstadoAsig; nota?: number }>; // por id de asignatura; lo que no está, pendiente
  actualizado: string;
}
export const progresoVacio = (): Progreso => ({ actual: 0, estados: {}, actualizado: "" });
const IDS = new Set(MALLA.flatMap((s) => s.asignaturas.map((a) => a.id)));

export function limpiarProgreso(d: any): Progreso {
  const p = progresoVacio();
  if (!d || typeof d !== "object") return p;
  const n = Math.round(Number(d.actual));
  p.actual = n >= 1 && n <= MALLA.length ? n : 0;
  for (const [id, v] of Object.entries(d.estados || {})) {
    const x = v as any;
    if (!IDS.has(id) || (x?.e !== "aprobada" && x?.e !== "cursando")) continue;
    const nota = Number(x.nota);
    p.estados[id] = x.e === "aprobada" && Number.isFinite(nota) && x.nota !== null && x.nota !== "" ? { e: "aprobada", nota: Math.max(0, Math.min(10, nota)) } : { e: x.e };
  }
  p.actualizado = String(d.actualizado || "");
  return p;
}
export async function cargarProgreso(): Promise<Progreso> {
  return limpiarProgreso((await readDoc(MALLA_DOC))?.data);
}
export const guardarProgreso = (p: Progreso) => writeDoc(MALLA_DOC, { ...p, actualizado: new Date().toISOString() });

export const estadoDe = (p: Progreso, id: string): EstadoAsig | "pendiente" => p.estados[id]?.e || "pendiente";

/** Al elegir el semestre actual: lo anterior queda aprobado (sin tocar las notas que ya tenga) y lo de ese semestre, cursando. */
export function marcarHasta(p: Progreso, actual: number): Progreso {
  const estados = { ...p.estados };
  for (const s of MALLA)
    for (const a of s.asignaturas) {
      if (s.numero < actual) estados[a.id] = estados[a.id]?.e === "aprobada" ? estados[a.id] : { e: "aprobada" };
      else if (s.numero === actual) estados[a.id] = estados[a.id]?.e === "aprobada" ? estados[a.id] : { e: "cursando" };
      else if (estados[a.id]?.e === "cursando") delete estados[a.id];
    }
  return { ...p, actual, estados };
}

export interface ResumenCarrera {
  aprobados: number; // créditos
  cursando: number;
  total: number;
  asigAprobadas: number;
  asigCursando: number;
  promedio: number | null; // ponderado por créditos, de las que tienen nota
  porSemestre: { numero: number; aprobados: number; total: number }[];
}
export function resumenCarrera(p: Progreso): ResumenCarrera {
  let aprobados = 0,
    cursando = 0,
    asigAprobadas = 0,
    asigCursando = 0,
    suma = 0,
    peso = 0;
  const porSemestre = MALLA.map((s) => {
    let ap = 0;
    for (const a of s.asignaturas) {
      const e = p.estados[a.id];
      if (e?.e === "aprobada") {
        ap += a.creditos;
        asigAprobadas++;
        if (e.nota !== undefined) (suma += e.nota * a.creditos), (peso += a.creditos);
      } else if (e?.e === "cursando") (cursando += a.creditos), asigCursando++;
    }
    aprobados += ap;
    return { numero: s.numero, aprobados: ap, total: creditosDe(s) };
  });
  return { aprobados, cursando, total: CREDITOS_TOTALES, asigAprobadas, asigCursando, promedio: peso ? suma / peso : null, porSemestre };
}

/** Lo que lee Cinnabot: en qué va, qué cursa, qué le falta de antes y qué se viene. */
export function contextoMalla(p: Progreso): string {
  const r = resumenCarrera(p);
  if (!p.actual && !r.asigAprobadas && !r.asigCursando) return "";
  const nombres = (xs: Asignatura[]) => xs.map((a) => a.nombre).join(", ");
  const l: string[] = [];
  l.push(`Carrera: Medicina UPB Medellín (13 semestres). ${p.actual ? `Va en el semestre ${p.actual}. ` : ""}Lleva ${r.aprobados} de ${r.total} créditos aprobados (${Math.round((r.aprobados / r.total) * 100)} %)${r.promedio !== null ? `, promedio de carrera ${r.promedio.toFixed(2)}` : ""}.`);
  const cursa = MALLA.flatMap((s) => s.asignaturas).filter((a) => p.estados[a.id]?.e === "cursando");
  if (cursa.length) l.push(`Cursa ahora: ${nombres(cursa)}.`);
  const atrasadas = MALLA.filter((s) => p.actual && s.numero < p.actual).flatMap((s) => s.asignaturas).filter((a) => !p.estados[a.id]);
  if (atrasadas.length) l.push(`Le quedan pendientes de semestres anteriores: ${nombres(atrasadas.slice(0, 6))}.`);
  const sig = MALLA.find((s) => s.numero === (p.actual || 0) + 1);
  if (sig) l.push(`Se le viene (semestre ${sig.numero}): ${nombres(sig.asignaturas)}.`);
  return l.join(" ");
}

/**
 * Pasa las asignaturas de un semestre de la malla a «Mi semestre» (para la calculadora de notas y el horario).
 * No duplica las que ya están. Devuelve el semestre nuevo y cuántas agregó.
 */
export function llevarAMiSemestre(sem: Semestre, numero: number, conHumanidades = true): { sem: Semestre; agregadas: string[] } {
  const s = MALLA.find((x) => x.numero === numero);
  if (!s) return { sem, agregadas: [] };
  const materias = [...sem.materias];
  const agregadas: string[] = [];
  for (const a of s.asignaturas) {
    if (!conHumanidades && a.area === "humanidades") continue;
    if (materias.some((m) => m.nombre.toLowerCase() === a.nombre.toLowerCase()) || materiaParecida(materias, a.nombre)?.nombre.toLowerCase() === a.nombre.toLowerCase()) continue;
    const usados = new Set(materias.map((m) => m.color));
    materias.push({ id: nuevoId(), nombre: a.nombre, color: CLAVES_COLOR.find((c) => !usados.has(c)) || CLAVES_COLOR[materias.length % CLAVES_COLOR.length], icono: iconoPara(a.nombre, materias.length) });
    agregadas.push(a.nombre);
  }
  return { sem: { ...sem, materias, numero: sem.numero || numero }, agregadas };
}

/**
 * Junta la malla con las notas: lo de semestres archivados con nota final ≥ aprobar queda aprobado (con su nota)
 * y lo que está en «Mi semestre» ahora queda cursando. Empareja por nombre. No borra nada de lo marcado a mano
 * (a lo aprobado sin nota le pone la del archivo; lo que ya tiene nota no se toca).
 */
export function sincronizarConNotas(
  p: Progreso,
  archivados: { escala: { aprobar: number }; materias: { id: string; nombre: string }[]; evaluaciones: { materiaId: string; peso: number; nota: number | null }[] }[],
  actuales: { nombre: string }[],
): { p: Progreso; cambios: string[] } {
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const buscar = (nombre: string) => {
    const n = norm(nombre);
    return MALLA.flatMap((s) => s.asignaturas).find((a) => norm(a.nombre) === n) || MALLA.flatMap((s) => s.asignaturas).find((a) => n.length > 5 && (norm(a.nombre).startsWith(n) || n.startsWith(norm(a.nombre))));
  };
  const estados = { ...p.estados };
  const cambios: string[] = [];
  for (const s of archivados)
    for (const m of s.materias) {
      const a = buscar(m.nombre);
      if (!a || (estados[a.id]?.e === "aprobada" && estados[a.id]?.nota !== undefined)) continue; // ya tiene nota: se respeta
      const ev = s.evaluaciones.filter((e) => e.materiaId === m.id);
      const peso = ev.reduce((x, e) => x + (e.nota !== null ? e.peso : 0), 0);
      const acc = ev.reduce((x, e) => x + (e.nota !== null ? (e.nota * e.peso) / 100 : 0), 0);
      if (peso < 99.5) continue; // incompleta: no se sabe si aprobó
      if (acc + 1e-9 < s.escala.aprobar) continue;
      estados[a.id] = { e: "aprobada", nota: Math.round(acc * 100) / 100 };
      cambios.push(`${a.nombre} ✓ ${acc.toFixed(2)}`);
    }
  for (const m of actuales) {
    const a = buscar(m.nombre);
    if (!a || estados[a.id]) continue;
    estados[a.id] = { e: "cursando" };
    cambios.push(`${a.nombre}: cursando`);
  }
  return { p: { ...p, estados }, cambios };
}
