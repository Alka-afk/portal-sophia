/**
 * «Mi semestre»: horario, notas y calendario juntos, con una sola fuente de datos.
 *
 * Todo vive en UN documento de Firestore (proyecto del horario, `spaces/sophia-semestre-v1`):
 *  - materias: las asignaturas (color e ícono). El horario y las notas cuelgan de ellas.
 *  - clases: bloques del horario (día, inicio, fin, lugar, tipo, color propio opcional) y las semanas
 *    en que no hay (`saltar`, con el lunes de esa semana).
 *  - evaluaciones: lo que suma a la nota (título, %, nota, fecha). Un EXAMEN es una evaluación con fecha.
 *  - recordatorios: lo demás del calendario (tareas, avisos).
 *
 * La preparación de exámenes (lo que arma Cinnabot desde una semana antes) va en otro documento,
 * `sophia-semestre-estudio-v1`, para que el servidor no pise lo que Sophia está editando.
 *
 * Código compartido (navegador, Express, Edge): sin APIs de Node.
 */
import { readDoc, writeDoc } from "./cuadernos";
import { normalize } from "./search";

export const SEMESTRE_DOC = "sophia-semestre-v1";
export const ESTUDIO_DOC = "sophia-semestre-estudio-v1";
export const ARCHIVO_DOC = "sophia-semestre-archivo-v1";

export type TipoClase = "clase" | "laboratorio" | "practica" | "estudio" | "otro";
export interface Materia {
  id: string;
  nombre: string;
  color: string; // uno de COLORES (clave)
  icono: string;
}
export interface Clase {
  id: string;
  materiaId: string;
  titulo?: string; // «Teoría», «Práctica»… (si no, el nombre de la materia)
  dia: number; // 1 = lunes … 6 = sábado, 0 = domingo
  inicio: string; // HH:MM
  fin: string;
  lugar?: string;
  tipo: TipoClase;
  color?: string; // si se quiere distinto al de la materia
  saltar?: string[]; // lunes (YYYY-MM-DD) de las semanas en que no hay
}
export interface Evaluacion {
  id: string;
  materiaId: string;
  titulo: string;
  peso: number; // %
  nota: number | null;
  fecha?: string; // YYYY-MM-DD → es un examen/entrega con fecha
  hora?: string;
  temas?: string; // qué entra (para que Cinnabot prepare el estudio)
}
export interface Recordatorio {
  id: string;
  fecha: string;
  hora?: string;
  texto: string;
  hecho: boolean;
  repetir: "no" | "diario" | "semanal" | "mensual";
}
export interface Semestre {
  v: 1;
  nombre: string;
  inicio: string; // YYYY-MM-DD
  fin: string;
  escala: { min: number; max: number; aprobar: number };
  mascota?: string; // imagen de la tarjeta de estadísticas (por defecto /cinna.gif)
  numero?: number; // qué semestre de la carrera es (1, 2, 3…), para archivarlo con ese número
  oficial: boolean; // si es true, Cinnabot, Discord y el resumen leen esto en vez del horario y la calculadora viejos
  materias: Materia[];
  clases: Clase[];
  evaluaciones: Evaluacion[];
  recordatorios: Recordatorio[];
  actualizado: string;
}

/* ------------------------------ colores (paleta de la página) ------------------------------ */
/** fondo suave · borde · texto (modo claro) y fondo para modo oscuro. */
export const COLORES: Record<string, { nombre: string; bg: string; borde: string; texto: string; oscuro: string }> = {
  cielo: { nombre: "Cielo", bg: "#e0f2fe", borde: "#7dd3fc", texto: "#0369a1", oscuro: "rgba(56,189,248,.22)" },
  rosa: { nombre: "Rosa", bg: "#fce7f3", borde: "#f9a8d4", texto: "#be185d", oscuro: "rgba(244,114,182,.22)" },
  lila: { nombre: "Lila", bg: "#f3e8ff", borde: "#d8b4fe", texto: "#7e22ce", oscuro: "rgba(192,132,252,.22)" },
  menta: { nombre: "Menta", bg: "#dcfce7", borde: "#86efac", texto: "#15803d", oscuro: "rgba(74,222,128,.2)" },
  durazno: { nombre: "Durazno", bg: "#ffedd5", borde: "#fdba74", texto: "#c2410c", oscuro: "rgba(251,146,60,.22)" },
  limon: { nombre: "Limón", bg: "#fef9c3", borde: "#fde047", texto: "#854d0e", oscuro: "rgba(250,204,21,.2)" },
  coral: { nombre: "Coral", bg: "#ffe4e6", borde: "#fda4af", texto: "#be123c", oscuro: "rgba(251,113,133,.22)" },
  agua: { nombre: "Agua", bg: "#ccfbf1", borde: "#5eead4", texto: "#0f766e", oscuro: "rgba(45,212,191,.2)" },
  indigo: { nombre: "Índigo", bg: "#e0e7ff", borde: "#a5b4fc", texto: "#4338ca", oscuro: "rgba(129,140,248,.24)" },
};
export const CLAVES_COLOR = Object.keys(COLORES);
export const ICONOS = ["🩺", "🧬", "🫀", "🧠", "💊", "🦴", "🔬", "🧪", "🩻", "👶", "📚", "🌸", "📝", "🫁", "🩸"];
const ICONO_NOMBRE: [RegExp, string][] = [
  [/fisio/, "🫀"], [/farmac/, "💊"], [/bioq|quimic/, "🧪"], [/semio|clinic/, "🩺"], [/anato/, "🦴"], [/pato/, "🔬"], [/histo|embrio|celul/, "🔬"],
  [/pedia|neonat/, "👶"], [/molec|genet/, "🧬"], [/neuro/, "🧠"], [/micro|infect|inmuno/, "🦠"], [/radio|imagen/, "🩻"], [/hemat/, "🩸"], [/neumo|respir/, "🫁"], [/lengua|cultura|ingles|etica/, "📚"],
];
/** Un ícono que calce con el nombre de la materia (si no, uno de la lista). */
export const iconoPara = (nombre: string, i = 0) => ICONO_NOMBRE.find(([r]) => r.test(normalize(nombre)))?.[1] || ICONOS[i % ICONOS.length];
export const TIPOS: Record<TipoClase, string> = { clase: "Clase", laboratorio: "Laboratorio", practica: "Práctica clínica", estudio: "Estudio", otro: "Otro" };
export const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/* ------------------------------ utilidades ------------------------------ */
export const nuevoId = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const aMin = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
};
export const aHora = (min: number) => {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const iso = (d: Date) => d.toISOString().slice(0, 10);
const deIso = (s: string) => new Date(s + "T12:00:00Z");
export const sumarDias = (s: string, n: number) => {
  const d = deIso(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
export const diasEntre = (a: string, b: string) => Math.round((deIso(b).getTime() - deIso(a).getTime()) / 86400_000);
export const diaSemana = (s: string) => deIso(s).getUTCDay();
/** Lunes de la semana de una fecha (YYYY-MM-DD). */
export const lunesDe = (s: string) => sumarDias(s, -((diaSemana(s) + 6) % 7));

export function semestreVacio(hoy = iso(new Date())): Semestre {
  return { v: 1, nombre: "Mi semestre", inicio: hoy, fin: sumarDias(hoy, 120), escala: { min: 1, max: 5, aprobar: 3 }, oficial: false, materias: [], clases: [], evaluaciones: [], recordatorios: [], actualizado: "" };
}

const num = (x: unknown, d: number) => (Number.isFinite(Number(x)) ? Number(x) : d);
const txt = (x: unknown, max = 120) => String(x ?? "").trim().slice(0, max);
const fecha = (x: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(x)) ? String(x) : "");
const hora = (x: unknown) => (aMin(String(x)) >= 0 ? aHora(aMin(String(x))) : "");

/** Deja el documento sano (venga de donde venga). */
export function limpiarSemestre(d: any): Semestre {
  const base = semestreVacio();
  if (!d || typeof d !== "object") return base;
  const materias: Materia[] = (Array.isArray(d.materias) ? d.materias : [])
    .filter((m: any) => m?.id && m?.nombre)
    .map((m: any) => ({ id: txt(m.id, 40), nombre: txt(m.nombre, 80), color: COLORES[m.color] ? m.color : "cielo", icono: txt(m.icono, 8) || "📚" }));
  const ids = new Set(materias.map((m) => m.id));
  const clases: Clase[] = (Array.isArray(d.clases) ? d.clases : [])
    .filter((c: any) => c?.id && ids.has(c.materiaId) && aMin(c.inicio) >= 0 && aMin(c.fin) > aMin(c.inicio))
    .map((c: any) => ({
      id: txt(c.id, 40),
      materiaId: c.materiaId,
      titulo: txt(c.titulo, 60) || undefined,
      dia: ((num(c.dia, 1) % 7) + 7) % 7,
      inicio: hora(c.inicio),
      fin: hora(c.fin),
      lugar: txt(c.lugar, 80) || undefined,
      tipo: (TIPOS as any)[c.tipo] ? c.tipo : "clase",
      color: COLORES[c.color] ? c.color : undefined,
      saltar: Array.isArray(c.saltar) ? [...new Set(c.saltar.map(fecha).filter(Boolean) as string[])].sort() : undefined,
    }));
  const evaluaciones: Evaluacion[] = (Array.isArray(d.evaluaciones) ? d.evaluaciones : [])
    .filter((e: any) => e?.id && ids.has(e.materiaId))
    .map((e: any) => {
      const nota = e.nota === null || e.nota === "" || e.nota === undefined || !Number.isFinite(Number(e.nota)) ? null : Number(e.nota);
      return {
        id: txt(e.id, 40),
        materiaId: e.materiaId,
        titulo: txt(e.titulo, 80) || "Evaluación",
        peso: Math.max(0, Math.min(100, num(e.peso, 0))),
        nota,
        fecha: fecha(e.fecha) || undefined,
        hora: hora(e.hora) || undefined,
        temas: txt(e.temas, 600) || undefined,
      };
    });
  const recordatorios: Recordatorio[] = (Array.isArray(d.recordatorios) ? d.recordatorios : [])
    .filter((r: any) => r?.id && fecha(r.fecha) && r.texto)
    .map((r: any) => ({ id: txt(r.id, 40), fecha: fecha(r.fecha), hora: hora(r.hora) || undefined, texto: txt(r.texto, 200), hecho: !!r.hecho, repetir: ["diario", "semanal", "mensual"].includes(r.repetir) ? r.repetir : "no" }));
  const esc = d.escala || {};
  return {
    v: 1,
    nombre: txt(d.nombre, 60) || base.nombre,
    inicio: fecha(d.inicio) || base.inicio,
    fin: fecha(d.fin) || base.fin,
    escala: { min: num(esc.min, 1), max: num(esc.max, 5), aprobar: num(esc.aprobar, 3) },
    oficial: !!d.oficial,
    numero: Number.isInteger(Number(d.numero)) && Number(d.numero) > 0 && Number(d.numero) < 40 ? Number(d.numero) : undefined,
    mascota: /^(\/[\w./-]+|\/api\/biblioteca\/imagen\/[a-z0-9]+|https:\/\/[^\s"']+)$/i.test(String(d.mascota || "")) ? String(d.mascota) : undefined,
    materias,
    clases,
    evaluaciones,
    recordatorios,
    actualizado: String(d.actualizado || ""),
  };
}

/* ------------------------------ nube ------------------------------ */
export async function cargarSemestre(): Promise<{ sem: Semestre; existe: boolean; version: string }> {
  const r = await readDoc(SEMESTRE_DOC);
  return { sem: limpiarSemestre(r?.data), existe: !!r?.data, version: r?.updatedAt || "" };
}
export async function guardarSemestre(sem: Semestre): Promise<string> {
  return writeDoc(SEMESTRE_DOC, { ...sem, actualizado: new Date().toISOString() });
}

/* ------------------------------ notas ------------------------------ */
export interface EstadoMateria {
  materia: Materia;
  evals: Evaluacion[];
  pesoTotal: number;
  pesoEvaluado: number;
  acumulado: number; // puntos ganados (nota × peso)
  promedio: number | null; // promedio de lo evaluado
  necesita: number | null; // nota que necesita en lo que falta para aprobar
  estado: "sin-notas" | "aprobada" | "posible" | "dificil" | "imposible" | "reprobada";
}
export function estadoMateria(sem: Semestre, materiaId: string): EstadoMateria {
  const materia = sem.materias.find((m) => m.id === materiaId)!;
  const evals = sem.evaluaciones.filter((e) => e.materiaId === materiaId);
  const { aprobar, max } = sem.escala;
  let acc = 0,
    hecho = 0,
    total = 0;
  for (const e of evals) {
    total += e.peso;
    if (e.nota !== null) {
      acc += e.nota * (e.peso / 100);
      hecho += e.peso;
    }
  }
  const falta = Math.max(0, 100 - hecho);
  const promedio = hecho ? acc / (hecho / 100) : null;
  const necesita = falta > 0 ? (aprobar - acc) / (falta / 100) : null;
  let estado: EstadoMateria["estado"];
  if (!hecho) estado = "sin-notas";
  else if (acc >= aprobar - 1e-9) estado = "aprobada";
  else if (necesita === null) estado = "reprobada";
  else if (necesita > max + 1e-9) estado = "imposible";
  else if (necesita > aprobar + (max - aprobar) * 0.5) estado = "dificil";
  else estado = "posible";
  return { materia, evals, pesoTotal: total, pesoEvaluado: hecho, acumulado: acc, promedio, necesita, estado };
}
/** Números para la tarjeta de estadísticas de notas. */
export function estadisticas(sem: Semestre, hoy: string) {
  const mats = sem.materias.map((m) => estadoMateria(sem, m.id));
  const evals = sem.evaluaciones;
  const conNota = evals.filter((e) => e.nota !== null);
  const sinNota = evals.filter((e) => e.nota === null);
  const notas = conNota.map((e) => e.nota as number);
  const mejor = conNota.length ? conNota.reduce((a, b) => ((b.nota as number) > (a.nota as number) ? b : a)) : null;
  const peor = conNota.length ? conNota.reduce((a, b) => ((b.nota as number) < (a.nota as number) ? b : a)) : null;
  const vencidas = sinNota.filter((e) => e.fecha && e.fecha < hoy);
  return {
    materias: mats,
    aprobadas: mats.filter((m) => m.estado === "aprobada").length,
    enRiesgo: mats.filter((m) => m.estado === "dificil" || m.estado === "imposible" || m.estado === "reprobada"),
    sinEmpezar: mats.filter((m) => m.estado === "sin-notas").length,
    evaluadas: conNota.length,
    faltantes: sinNota.length,
    vencidas,
    rojas: notas.filter((n) => n < sem.escala.aprobar).length,
    mejor,
    peor,
    promedio: promedioGeneral(sem),
    nombreDe: (id: string) => sem.materias.find((m) => m.id === id)?.nombre || "",
  };
}

/** Promedio general: el promedio de lo evaluado en cada materia (las que tienen notas). */
export function promedioGeneral(sem: Semestre): number | null {
  const ps = sem.materias.map((m) => estadoMateria(sem, m.id).promedio).filter((x): x is number => x !== null);
  return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : null;
}

/* ------------------------------ archivo de semestres ------------------------------ */
/** Un semestre terminado: sus materias con notas (y el horario que tuvo), guardado con su número. */
export interface SemestreArchivado {
  numero: number;
  nombre: string;
  archivado: string; // fecha
  escala: Semestre["escala"];
  materias: Materia[];
  evaluaciones: Evaluacion[];
  clases: Clase[];
}
export interface Archivo {
  semestres: SemestreArchivado[];
}
export function limpiarArchivo(d: any): Archivo {
  const semestres = (Array.isArray(d?.semestres) ? d.semestres : [])
    .map((x: any) => {
      const s = limpiarSemestre({ materias: x?.materias, evaluaciones: x?.evaluaciones, clases: x?.clases, escala: x?.escala });
      const numero = Math.round(Number(x?.numero));
      if (!(numero > 0)) return null;
      return { numero, nombre: txt(x?.nombre, 60) || `Semestre ${numero}`, archivado: fecha(x?.archivado) || "", escala: s.escala, materias: s.materias, evaluaciones: s.evaluaciones, clases: s.clases };
    })
    .filter(Boolean) as SemestreArchivado[];
  return { semestres: semestres.sort((a, b) => a.numero - b.numero) };
}
export async function cargarArchivo(): Promise<Archivo> {
  return limpiarArchivo((await readDoc(ARCHIVO_DOC))?.data);
}
export const guardarArchivo = (a: Archivo) => writeDoc(ARCHIVO_DOC, a);
/** Número que se propone al archivar: el del semestre, si no el siguiente al último archivado. */
export const numeroSugerido = (sem: Semestre, a: Archivo) => sem.numero || (a.semestres.length ? Math.max(...a.semestres.map((s) => s.numero)) + 1 : 1);

/** Pasa materias (con sus notas y clases) al archivo, dentro del semestre `numero` (lo crea o lo completa). */
export function archivarMaterias(sem: Semestre, a: Archivo, materiaIds: string[], numero: number, hoy: string, nombre = ""): { sem: Semestre; archivo: Archivo } {
  const ids = new Set(materiaIds);
  const previo = a.semestres.find((s) => s.numero === numero);
  const entra: SemestreArchivado = {
    numero,
    nombre: nombre || previo?.nombre || `Semestre ${numero}`,
    archivado: hoy,
    escala: previo?.escala || sem.escala,
    materias: [...(previo?.materias || []), ...sem.materias.filter((m) => ids.has(m.id) && !previo?.materias.some((x) => x.id === m.id))],
    evaluaciones: [...(previo?.evaluaciones || []), ...sem.evaluaciones.filter((e) => ids.has(e.materiaId))],
    clases: [...(previo?.clases || []), ...sem.clases.filter((c) => ids.has(c.materiaId))],
  };
  return {
    archivo: { semestres: [...a.semestres.filter((s) => s.numero !== numero), entra].sort((x, y) => x.numero - y.numero) },
    sem: { ...sem, materias: sem.materias.filter((m) => !ids.has(m.id)), evaluaciones: sem.evaluaciones.filter((e) => !ids.has(e.materiaId)), clases: sem.clases.filter((c) => !ids.has(c.materiaId)) },
  };
}
/** Termina el semestre: todo va al archivo con su número y «Mi semestre» queda listo para el siguiente
 *  (se guardan los recordatorios que todavía no pasan). */
export function archivarSemestre(sem: Semestre, a: Archivo, numero: number, hoy: string, nombre = ""): { sem: Semestre; archivo: Archivo } {
  const r = archivarMaterias(sem, a, sem.materias.map((m) => m.id), numero, hoy, nombre || (/^mi semestre$/i.test(sem.nombre) ? "" : sem.nombre));
  return {
    archivo: r.archivo,
    sem: { ...r.sem, numero: numero + 1, nombre: `Semestre ${numero + 1}`, recordatorios: sem.recordatorios.filter((x) => x.repetir !== "no" || x.fecha >= hoy) },
  };
}
/** Trae de vuelta un semestre archivado (sus materias se suman a las de ahora). */
export function restaurarSemestre(sem: Semestre, a: Archivo, numero: number): { sem: Semestre; archivo: Archivo } {
  const s = a.semestres.find((x) => x.numero === numero);
  if (!s) return { sem, archivo: a };
  const ya = new Set(sem.materias.map((m) => m.id));
  return {
    archivo: { semestres: a.semestres.filter((x) => x.numero !== numero) },
    sem: { ...sem, materias: [...sem.materias, ...s.materias.filter((m) => !ya.has(m.id))], evaluaciones: [...sem.evaluaciones, ...s.evaluaciones], clases: [...sem.clases, ...s.clases] },
  };
}
/** Nota final de cada materia archivada y el promedio del semestre. */
export function resumenArchivado(s: SemestreArchivado) {
  const como: Semestre = { ...semestreVacio(), escala: s.escala, materias: s.materias, evaluaciones: s.evaluaciones };
  const materias = s.materias.map((m) => estadoMateria(como, m.id));
  return { materias, promedio: promedioGeneral(como) };
}

/* ------------------------------ mover (orden propio) ------------------------------ */
/** Mueve un elemento de una lista para dejarlo antes o después de otro. */
export function moverEn<T extends { id: string }>(lista: T[], id: string, destino: string, despues: boolean): T[] {
  if (id === destino) return lista;
  const item = lista.find((x) => x.id === id);
  if (!item) return lista;
  const resto = lista.filter((x) => x.id !== id);
  const i = resto.findIndex((x) => x.id === destino);
  if (i < 0) return lista;
  resto.splice(despues ? i + 1 : i, 0, item);
  return resto;
}
/** Mueve una evaluación: antes o después de otra (puede ser de otra materia) o al final de una materia. */
export function moverEvaluacion(sem: Semestre, id: string, destino: { evalId?: string; materiaId: string; despues?: boolean }): Semestre {
  const e = sem.evaluaciones.find((x) => x.id === id);
  if (!e) return sem;
  const movida = { ...e, materiaId: destino.materiaId };
  let lista = sem.evaluaciones.map((x) => (x.id === id ? movida : x));
  if (destino.evalId && destino.evalId !== id) lista = moverEn(lista, id, destino.evalId, !!destino.despues);
  else if (!destino.evalId) {
    lista = lista.filter((x) => x.id !== id);
    const ult = lista.map((x) => x.materiaId).lastIndexOf(destino.materiaId);
    lista.splice(ult + 1, 0, movida);
  }
  return { ...sem, evaluaciones: lista };
}

/* ------------------------------ horario ------------------------------ */
export const hayClase = (c: Clase, lunes: string) => !c.saltar?.includes(lunes);
export const colorDe = (sem: Semestre, c: Clase) => COLORES[c.color || sem.materias.find((m) => m.id === c.materiaId)?.color || "cielo"] || COLORES.cielo;
export const nombreClase = (sem: Semestre, c: Clase) => {
  const m = sem.materias.find((x) => x.id === c.materiaId);
  return c.titulo ? `${m?.nombre || "Clase"} · ${c.titulo}` : m?.nombre || "Clase";
};
/** Rango de horas a mostrar (con margen), de 7 a 19 si no hay clases. */
export function rangoHoras(sem: Semestre): { desde: number; hasta: number } {
  if (!sem.clases.length) return { desde: 7, hasta: 19 };
  const desde = Math.min(...sem.clases.map((c) => Math.floor(aMin(c.inicio) / 60)));
  const hasta = Math.max(...sem.clases.map((c) => Math.ceil(aMin(c.fin) / 60)));
  return { desde: Math.max(0, Math.min(desde, 8)), hasta: Math.min(24, Math.max(hasta, 17) + 1) };
}
/** ¿Choca con otra clase el mismo día? (para avisar, no para impedir) */
export function choques(sem: Semestre, c: Pick<Clase, "id" | "dia" | "inicio" | "fin">): Clase[] {
  return sem.clases.filter((o) => o.id !== c.id && o.dia === c.dia && aMin(o.inicio) < aMin(c.fin) && aMin(c.inicio) < aMin(o.fin));
}

/** Clases que se cruzan el mismo día van lado a lado: carril y cuántos carriles tiene su grupo. */
export function carriles(clases: { id: string; dia: number; ini: number; fin: number }[]): Map<string, { carril: number; de: number }> {
  const out = new Map<string, { carril: number; de: number }>();
  const porDia = new Map<number, typeof clases>();
  for (const c of clases) porDia.set(c.dia, [...(porDia.get(c.dia) || []), c]);
  for (const lista of porDia.values()) {
    const orden = [...lista].sort((a, b) => a.ini - b.ini || b.fin - a.fin);
    let grupo: typeof clases = [];
    let finGrupo = -1;
    const cerrar = () => {
      const fines: number[] = [];
      const asig: [string, number][] = [];
      for (const c of grupo) {
        let k = fines.findIndex((f) => f <= c.ini);
        if (k < 0) k = fines.push(c.fin) - 1;
        else fines[k] = c.fin;
        asig.push([c.id, k]);
      }
      for (const [id, k] of asig) out.set(id, { carril: k, de: fines.length });
    };
    for (const c of orden) {
      if (grupo.length && c.ini >= finGrupo) {
        cerrar();
        grupo = [];
        finGrupo = -1;
      }
      grupo.push(c);
      finGrupo = Math.max(finGrupo, c.fin);
    }
    if (grupo.length) cerrar();
  }
  return out;
}

/* ------------------------------ calendario ------------------------------ */
export interface Evento {
  tipo: "examen" | "recordatorio";
  fecha: string;
  hora?: string;
  texto: string;
  id: string;
  materiaId?: string;
  hecho?: boolean;
}
/** ¿Toca un recordatorio que se repite en esta fecha? */
export function tocaEn(r: Recordatorio, dia: string): boolean {
  if (dia < r.fecha) return false;
  if (r.repetir === "no") return dia === r.fecha;
  if (r.repetir === "diario") return true;
  if (r.repetir === "semanal") return diasEntre(r.fecha, dia) % 7 === 0;
  return r.fecha.slice(8) === dia.slice(8);
}
export function eventosDelDia(sem: Semestre, dia: string): Evento[] {
  const out: Evento[] = [];
  for (const e of sem.evaluaciones)
    if (e.fecha === dia) {
      const m = sem.materias.find((x) => x.id === e.materiaId);
      out.push({ tipo: "examen", fecha: dia, hora: e.hora, texto: `${e.titulo} · ${m?.nombre || ""} (${e.peso} %)`, id: e.id, materiaId: e.materiaId, hecho: e.nota !== null });
    }
  for (const r of sem.recordatorios) if (tocaEn(r, dia)) out.push({ tipo: "recordatorio", fecha: dia, hora: r.hora, texto: r.texto, id: r.id, hecho: r.repetir === "no" ? r.hecho : false });
  return out.sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99"));
}
/** Exámenes que vienen (desde hoy), el más cercano primero. */
export function proximosExamenes(sem: Semestre, hoy: string, dias = 60): (Evaluacion & { faltan: number; materia?: Materia })[] {
  return sem.evaluaciones
    .filter((e) => e.fecha && e.nota === null && e.fecha >= hoy && diasEntre(hoy, e.fecha) <= dias)
    .map((e) => ({ ...e, faltan: diasEntre(hoy, e.fecha!), materia: sem.materias.find((m) => m.id === e.materiaId) }))
    .sort((a, b) => a.faltan - b.faltan);
}

/* ------------------------------ importar lo que ya existe ------------------------------ */
const nrm = (s: string) => normalize(s).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
/** «Fisiología Teoría 2» → «Fisiología» si esa materia existe. */
export function materiaParecida(materias: Materia[], nombre: string): Materia | undefined {
  const q = nrm(nombre);
  return materias.find((m) => nrm(m.nombre) === q) || materias.find((m) => q.startsWith(nrm(m.nombre)) || (q.split(" ")[0].length > 4 && nrm(m.nombre).startsWith(q.split(" ")[0])));
}
const COLOR_VIEJO: [RegExp, string][] = [
  [/7dd3fc|38bdf8|bae6fd|e0f2fe|sky|blue/i, "cielo"],
  [/fbcfe8|f472b6|f9a8d4|pink/i, "rosa"],
  [/d8b4fe|c084fc|e9d5ff|purple|violet/i, "lila"],
  [/bbf7d0|86efac|green|emerald/i, "menta"],
  [/fed7aa|fb923c|orange/i, "durazno"],
  [/fef08a|fde047|yellow|amber/i, "limon"],
  [/fecdd3|fda4af|rose|red/i, "coral"],
  [/99f6e4|5eead4|teal|cyan/i, "agua"],
  [/c7d2fe|a5b4fc|indigo/i, "indigo"],
];
const colorViejo = (c: string, i: number) => COLOR_VIEJO.find(([r]) => r.test(c || ""))?.[1] || CLAVES_COLOR[i % CLAVES_COLOR.length];
const TIPO_VIEJO = (t: string): TipoClase => (/lab/i.test(t) ? "laboratorio" : /pract|clinic|hosp/i.test(t) ? "practica" : /estud|study/i.test(t) ? "estudio" : /exam|eval/i.test(t) ? "otro" : "clase");

export interface Viejo {
  clases: any[]; // schedule-v1 tal cual
  notas: Record<string, any[]>; // notes-v1 (calendario)
  materiasNotas: { materia: string; evals: { titulo: string; peso: number; nota: number | null }[] }[];
}
/** Arma un semestre con el horario y la calculadora de ahora (no toca lo viejo). */
export function importarViejo(v: Viejo, base: Semestre): Semestre {
  const sem: Semestre = { ...base, materias: [...base.materias], clases: [...base.clases], evaluaciones: [...base.evaluaciones], recordatorios: [...base.recordatorios] };
  const materia = (nombre: string, color?: string, icono?: string): Materia => {
    const ya = materiaParecida(sem.materias, nombre);
    if (ya) return ya;
    const m: Materia = { id: nuevoId(), nombre: nombre.trim(), color: color || colorViejo("", sem.materias.length), icono: icono && /\p{Extended_Pictographic}/u.test(icono) ? icono : iconoPara(nombre, sem.materias.length) };
    sem.materias.push(m);
    return m;
  };
  for (const g of v.materiasNotas) {
    const m = materia(g.materia);
    for (const e of g.evals) if (!sem.evaluaciones.some((x) => x.materiaId === m.id && nrm(x.titulo) === nrm(e.titulo))) sem.evaluaciones.push({ id: nuevoId(), materiaId: m.id, titulo: e.titulo, peso: e.peso, nota: e.nota });
  }
  const DETALLE = /\s+((teor[ií]a|te[oó]rica|pr[aá]ctica|laboratorio|lab|seminario|taller)(\s*\d+)?)\s*$/i;
  for (const [i, b] of (v.clases || []).entries()) {
    const ini = hora(b.startTime || b.start),
      fin = hora(b.endTime || b.end);
    if (!ini || !fin || aMin(fin) <= aMin(ini)) continue;
    const titulo = String(b.title || "").trim();
    const sujeto = b.subject && !/^otra$/i.test(b.subject) ? String(b.subject) : "";
    const nombre = sujeto || titulo.replace(DETALLE, "").trim() || "Clase";
    const m = materia(nombre, colorViejo(String(b.color || ""), i));
    const dia = ((num(b.dayOfWeek ?? b.day, 1) % 7) + 7) % 7;
    if (sem.clases.some((c) => c.dia === dia && c.inicio === ini && c.materiaId === m.id)) continue;
    const detalle = titulo.toLowerCase().startsWith(m.nombre.toLowerCase()) ? titulo.slice(m.nombre.length).trim() : DETALLE.exec(titulo)?.[1] || "";
    sem.clases.push({ id: nuevoId(), materiaId: m.id, titulo: detalle || undefined, dia, inicio: ini, fin, lugar: String(b.location || "") || undefined, tipo: TIPO_VIEJO(String(b.type || "")) });
  }
  for (const [f, lista] of Object.entries(v.notas || {}))
    for (const it of Array.isArray(lista) ? lista : []) {
      if (!fecha(f) || !it?.text) continue;
      if (sem.recordatorios.some((r) => r.fecha === f && r.texto === String(it.text))) continue;
      const rep = String(it.repeat || "none");
      sem.recordatorios.push({ id: nuevoId(), fecha: f, hora: hora(it.time) || undefined, texto: txt(it.text, 200), hecho: !!it.isCompleted, repetir: rep === "daily" ? "diario" : rep === "weekly" ? "semanal" : rep === "monthly" ? "mensual" : "no" });
    }
  return sem;
}

/* ------------------------------ para Cinnabot y Discord ------------------------------ */
/** El semestre visto como el horario viejo (lo usa sophiaData cuando el semestre es oficial). */
export function comoHorarioViejo(sem: Semestre, hoy: string) {
  const lunes = lunesDe(hoy);
  const schedule = sem.clases
    .filter((c) => hayClase(c, lunes))
    .map((c) => ({ title: nombreClase(sem, c), day: c.dia, start: c.inicio, end: c.fin, location: c.lugar || "" }))
    .sort((a, b) => aMin(a.start) - aMin(b.start));
  const reminders = [
    ...sem.recordatorios.map((r) => ({ date: r.fecha, time: r.hora || "", text: r.texto, done: r.hecho, repeat: r.repetir === "no" ? "none" : r.repetir === "diario" ? "daily" : r.repetir === "semanal" ? "weekly" : "monthly" })),
    ...sem.evaluaciones
      .filter((e) => e.fecha)
      .map((e) => ({ date: e.fecha!, time: e.hora || "", text: `Examen: ${e.titulo} de ${sem.materias.find((m) => m.id === e.materiaId)?.nombre || ""} (${e.peso} %)`, done: e.nota !== null, repeat: "none" })),
  ];
  return { schedule, reminders };
}
/** Las notas vistas como la calculadora vieja. */
export function comoNotasViejas(sem: Semestre) {
  return sem.materias.map((m) => {
    const s = estadoMateria(sem, m.id);
    return { materia: m.nombre, evals: s.evals.map((e) => ({ titulo: e.titulo, peso: e.peso, nota: e.nota })), acumulado: s.acumulado, pesoEvaluado: s.pesoEvaluado, pesoTotal: s.pesoTotal, promedio: s.promedio, necesita: s.necesita, estado: s.estado };
  });
}
