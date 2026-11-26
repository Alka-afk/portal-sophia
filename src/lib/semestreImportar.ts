/**
 * Trae a «Mi semestre» lo que ya existe: clases y calendario del horario (espacio de la nube) y las
 * notas de la calculadora (proyecto promedio). Solo lee; no cambia nada de lo viejo.
 */
import { getDoc, listCollection } from "../shared/backup";
import { computeGrades, pickProfile } from "../shared/sophiaData";
import { importarViejo, type Semestre, type Viejo } from "../shared/semestre";

const json = (f: any, k: string, d: any) => {
  try {
    return JSON.parse(f?.[k]?.stringValue || "") ?? d;
  } catch {
    return d;
  }
};
const plano = (v: any): any =>
  v == null ? v : "stringValue" in v ? v.stringValue : "integerValue" in v ? Number(v.integerValue) : "doubleValue" in v ? v.doubleValue : "booleanValue" in v ? v.booleanValue : "nullValue" in v ? null : v;

export async function leerLoViejo(): Promise<Viejo & { resumen: string }> {
  const codigo = (localStorage.getItem("nube-space-code") || "").replace(/"/g, "") || "soph-horario-2026-02";
  const [f, cols] = await Promise.all([
    getDoc("horario", "spaces", codigo).catch(() => null),
    Promise.all(["perfiles", "evaluaciones", "custom_evals", "hidden_evals", "custom_ramos", "hidden_ramos"].map((c) => listCollection("promedio", c).catch(() => null))),
  ]);
  const arr = (i: number) => Object.entries(cols[i] || {}).map(([id, x]) => ({ id, ...Object.fromEntries(Object.entries((x as any) || {}).map(([k, v]) => [k, plano(v)])) }));
  const perfil = pickProfile(arr(0), "Soph");
  const materiasNotas = perfil
    ? computeGrades({ perfiles: arr(0), evaluaciones: arr(1), customEvals: arr(2), hiddenEvals: arr(3), customRamos: arr(4), hiddenRamos: arr(5) } as any, perfil.id).map((m) => ({ materia: m.materia, evals: m.evals }))
    : [];
  const clases = json(f, "schedule-v1", []);
  const notas = json(f, "notes-v1", {});
  const nRec = Object.values(notas).reduce((a: number, l: any) => a + (Array.isArray(l) ? l.length : 0), 0);
  return {
    clases: Array.isArray(clases) ? clases : [],
    notas: notas && typeof notas === "object" ? notas : {},
    materiasNotas,
    resumen: `${Array.isArray(clases) ? clases.length : 0} clases · ${materiasNotas.length} materias con notas · ${nRec} recordatorios`,
  };
}

/** Semestre armado con lo viejo encima de lo que ya hay (no duplica). Fechas del semestre: las del horario viejo. */
export async function importarTodo(base: Semestre): Promise<{ sem: Semestre; resumen: string }> {
  const v = await leerLoViejo();
  const sem = importarViejo(v, base);
  if (!base.materias.length) {
    sem.nombre = localStorage.getItem("sophia_semester_title") || sem.nombre;
    sem.inicio = localStorage.getItem("sophia_semester_start_date") || sem.inicio;
    sem.fin = localStorage.getItem("sophia_semester_end_date") || sem.fin;
  }
  return { sem, resumen: v.resumen };
}
