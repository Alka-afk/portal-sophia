/**
 * Preparación de exámenes: desde 7 días antes de cada examen, Cinnabot arma material de estudio.
 *
 * - El primer día: una guía (qué entra, plan día a día hasta el examen) y un banco de preguntas
 *   en la sección Preguntas («📅 Prep: Parcial 2 · Bioquímica»).
 * - Cada día siguiente (hasta el examen): suma unas preguntas nuevas al mismo banco, sin repetir.
 * - Usa lo que Sophia subió a la biblioteca de esa materia (las fichas: resumen, conceptos).
 *   Si no hay nada, busca en la biblioteca médica pública (Europe PMC) y, si tampoco, usa lo que sabe.
 *
 * Se dispara al abrir «Mi semestre» y cada noche (cinnabot-nocturno). Como mucho una vez al día por examen.
 */
import { generate, parseJsonLoose } from "./ai/ai";
import { listDocs, type DocMeta } from "./biblioteca";
import { leerFicha, type Ficha } from "./bibliotecaFicha";
import { readDoc, writeDoc } from "./cuadernos";
import { libraryTask } from "./library";
import { cargarBanco, guardarBanco, normalizarPregunta, type Banco, type Pregunta } from "./preguntas";
import { normalize } from "./search";
import { localNow } from "./sophiaData";
import { ESTUDIO_DOC, cargarSemestre, diasEntre, type Evaluacion, type Materia, type Semestre } from "./semestre";

export const DIAS_ANTES = 7;
export interface EstudioExamen {
  bancoId?: string;
  guia?: string; // markdown
  dias: string[]; // fechas (YYYY-MM-DD) en que ya se generó
  preguntas: number;
  fuentes: string[]; // de dónde salió («biblioteca: Guía de arritmias.pdf», «Europe PMC», «conocimiento general»)
  error?: string;
  actualizado: string;
}
export type Estudio = Record<string, EstudioExamen>;

export async function cargarEstudio(): Promise<Estudio> {
  const d = (await readDoc(ESTUDIO_DOC))?.data;
  return d && typeof d === "object" ? d : {};
}

/** Exámenes que tocan hoy: faltan 0–7 días, sin nota, y hoy todavía no se generó. */
export function examenesPorPreparar(sem: Semestre, estudio: Estudio, hoy: string): Evaluacion[] {
  return sem.evaluaciones
    .filter((e) => e.fecha && e.nota === null)
    .filter((e) => {
      const f = diasEntre(hoy, e.fecha!);
      return f >= 0 && f <= DIAS_ANTES && !estudio[e.id]?.dias?.includes(hoy);
    })
    .sort((a, b) => a.fecha!.localeCompare(b.fecha!));
}

const nrm = (s: string) => normalize(s || "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
const palabras = (s: string) => nrm(s).split(" ").filter((w) => w.length > 3);
/** Documentos de la biblioteca que sirven para ese examen (por materia y por temas). */
export function docsDelExamen(docs: DocMeta[], materia: Materia, ex: Evaluacion): DocMeta[] {
  const mat = nrm(materia.nombre);
  const temas = palabras(ex.temas || "");
  return docs
    .filter((d) => !d.desde && d.estado === "listo")
    .map((d) => {
      const m = nrm(d.materia || "");
      const t = nrm([...(d.temas || []), ...(d.claves || []), d.nombre, d.resumen || ""].join(" "));
      let s = 0;
      if (m && (m === mat || m.includes(mat) || mat.includes(m))) s += 10;
      if (t.includes(mat)) s += 4;
      for (const w of temas) if (t.includes(w)) s += 3;
      return { d, s };
    })
    .filter((x) => x.s >= 4)
    .sort((a, b) => b.s - a.s || b.d.creado.localeCompare(a.d.creado))
    .slice(0, 5)
    .map((x) => x.d);
}

export const PROMPT_ESTUDIO = `Eres Cinnabot, tutor de medicina de Sophia. Prepara material para un examen que se viene.
Devuelve SOLO JSON:
{"guia": "markdown corto: qué entra, lo más preguntable y un plan día a día hasta el examen (si te lo piden)",
 "preguntas": [{"q": "enunciado (de preferencia caso clínico corto)", "o": ["A", "B", "C", "D"], "c": [índice correcta], "t": "tema", "p": "pista que no regala la respuesta", "b": "dato clave", "m": "por qué es la correcta y por qué no las otras"}]}
Reglas:
- Preguntas de opción múltiple con 4 alternativas y UNA correcta, nivel universitario de medicina, en español.
- Basa las preguntas en el MATERIAL si lo hay; si no alcanza, completa con conocimiento médico sólido (sin inventar datos raros).
- No repitas las preguntas que ya tiene. Varía los temas y prioriza lo que más se pregunta.
- "guia" solo si te la piden; si no, devuelve "guia": "".`;

/** Arma (o suma a) el material de un examen. Nunca lanza: deja el error anotado. */
export async function prepararExamen(evalId: string, hoy: string, o: { sem?: Semestre; estudio?: Estudio } = {}): Promise<EstudioExamen> {
  const sem = o.sem || (await cargarSemestre()).sem;
  const estudio = o.estudio || (await cargarEstudio());
  const ex = sem.evaluaciones.find((e) => e.id === evalId);
  const materia = ex && sem.materias.find((m) => m.id === ex.materiaId);
  const prev: EstudioExamen = estudio[evalId] || { dias: [], preguntas: 0, fuentes: [], actualizado: "" };
  if (!ex || !materia || !ex.fecha) return prev;
  const primera = !prev.guia;
  const faltan = diasEntre(hoy, ex.fecha);
  try {
    // 1. material: fichas de la biblioteca de esa materia
    const docs = docsDelExamen(await listDocs().catch(() => []), materia, ex);
    const fichas = (await Promise.all(docs.map((d) => leerFicha(d.id).then((f) => (f ? { d, f } : null)).catch(() => null)))).filter(Boolean) as { d: DocMeta; f: Ficha }[];
    let material = fichas
      .map(({ d, f }) => `[${d.nombre}]\n${f.resumenLargo || f.resumen}\nConceptos: ${f.conceptos.map((c) => `${c.t}: ${c.idea}`).join(" · ")}`)
      .join("\n\n")
      .slice(0, 14000);
    const fuentes = fichas.map(({ d }) => `biblioteca: ${d.nombre}`);
    // 2. si no hay nada suyo, busca en la biblioteca médica pública
    if (!material) {
      const r = await libraryTask({ query: `${materia.nombre} ${ex.temas || ""}`.trim().slice(0, 150), lang: "all" } as any).catch(() => null);
      const items = (r?.items || []).filter((i) => i.abstract).slice(0, 5);
      if (items.length) {
        material = items.map((i) => `[${i.title} (${i.year})]\n${i.abstract.slice(0, 1800)}`).join("\n\n");
        fuentes.push(...items.slice(0, 3).map((i) => `Europe PMC: ${i.title.slice(0, 80)}`));
      } else fuentes.push("conocimiento general de Cinnabot");
    }
    // 3. banco actual (para no repetir)
    let banco: Banco | null = prev.bancoId ? await cargarBanco(prev.bancoId).catch(() => null) : null;
    const ya = (banco?.preguntas || []).map((q) => `- ${q.q.slice(0, 140)}`).slice(-40).join("\n");
    const cuantas = primera ? 8 : 5;
    const r = await generate({
      system: PROMPT_ESTUDIO,
      messages: [
        {
          role: "user",
          parts: [
            {
              text:
                `EXAMEN: ${ex.titulo} de ${materia.nombre} (${ex.peso} % de la nota), el ${ex.fecha} (faltan ${faltan} días).\n` +
                (ex.temas ? `ENTRA: ${ex.temas}\n` : "") +
                (primera ? `Arma la "guia" con un plan para los ${faltan + 1} días que quedan.\n` : `No hace falta guía.\n`) +
                `Haz ${cuantas} preguntas nuevas.\n\n` +
                (material ? `[MATERIAL]\n${material}\n[FIN DEL MATERIAL]\n\n` : "") +
                (ya ? `[PREGUNTAS QUE YA TIENE]\n${ya}\n` : ""),
            },
          ],
        },
      ],
      json: true,
      tier: "smart",
      prefer: "gemini",
      maxTokens: 6000,
      temperature: 0.5,
      timeoutMs: 45000,
    });
    const j = parseJsonLoose<any>(r.text || "", {});
    const nuevas = (Array.isArray(j?.preguntas) ? j.preguntas : [])
      .map((x: any, i: number) => normalizarPregunta({ ...x, t: x.t || materia.nombre, flag: undefined }, i + 1))
      .filter((x: Pregunta | null): x is Pregunta => !!x && x.c.length > 0)
      .map((q: Pregunta) => ({ ...q, flag: undefined }));
    if (!nuevas.length) throw new Error("La IA no devolvió preguntas.");
    if (!banco) {
      const ahora = new Date().toISOString();
      banco = { id: `prep-${evalId}`, titulo: `📅 Prep: ${ex.titulo} · ${materia.nombre}`, materia: materia.nombre, icono: materia.icono || "📅", preguntas: [], estado: "publicado", origen: "ia", creado: ahora, actualizado: ahora };
    }
    banco.preguntas = [...banco.preguntas, ...nuevas];
    banco.titulo = `📅 Prep: ${ex.titulo} · ${materia.nombre}`;
    await guardarBanco(banco);
    const hecho: EstudioExamen = {
      bancoId: banco.id,
      guia: primera ? String(j?.guia || "").slice(0, 8000) || prev.guia : prev.guia,
      dias: [...new Set([...prev.dias, hoy])].slice(-14),
      preguntas: banco.preguntas.length,
      fuentes: [...new Set([...fuentes, ...prev.fuentes])].slice(0, 8),
      actualizado: new Date().toISOString(),
    };
    await guardarEstudio(evalId, hecho);
    return hecho;
  } catch (e: any) {
    const fallo = { ...prev, error: String(e?.message || e).slice(0, 200), actualizado: new Date().toISOString() };
    await guardarEstudio(evalId, fallo).catch(() => {});
    return fallo;
  }
}
/** Guarda un examen en el documento de estudio (leyendo lo último, para no pisar otros). */
async function guardarEstudio(evalId: string, e: EstudioExamen) {
  const todo = await cargarEstudio();
  todo[evalId] = e;
  await writeDoc(ESTUDIO_DOC, todo);
}

/** Lo que corre cada noche y al abrir «Mi semestre»: prepara los exámenes que tocan hoy (máx. `max`). */
export async function prepararPendientes(hoy: string, max = 2): Promise<{ evalId: string; ok: boolean }[]> {
  const { sem } = await cargarSemestre();
  const estudio = await cargarEstudio();
  const out: { evalId: string; ok: boolean }[] = [];
  for (const ex of examenesPorPreparar(sem, estudio, hoy).slice(0, max)) {
    const r = await prepararExamen(ex.id, hoy, { sem, estudio });
    out.push({ evalId: ex.id, ok: !r.error || r.dias.includes(hoy) });
  }
  return out;
}

/** Ruta /api/semestre/preparar: {evalId, hoy?} → el material de ese examen. */
export async function prepararExamenTask(body: any): Promise<EstudioExamen> {
  const evalId = String(body?.evalId || "").slice(0, 40);
  if (!evalId) throw Object.assign(new Error("Falta el examen."), { status: 400 });
  const hoy = /^\d{4}-\d{2}-\d{2}$/.test(String(body?.hoy)) ? String(body.hoy) : localNow().date;
  const r = await prepararExamen(evalId, hoy);
  if (r.error && !r.dias.includes(hoy)) throw Object.assign(new Error(r.error), { status: 502 });
  return r;
}
