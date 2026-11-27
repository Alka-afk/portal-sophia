/**
 * Malla curricular de Medicina de la UPB (Universidad Pontificia Bolivariana, sede Medellín), la carrera de Sophia.
 * Copiada del plan de estudios publicado en https://upb.edu.co/pregrados/medicina-medellin (revisado el 26-11-2026).
 * Si la universidad lo cambia, se actualiza aquí. Va en `src/shared` para que Cinnabot también la pueda usar.
 */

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
