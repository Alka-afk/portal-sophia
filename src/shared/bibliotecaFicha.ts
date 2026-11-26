/**
 * Procesamiento automático de la biblioteca: cuando entra un documento (portal, Discord o llamada),
 * Cinnabot lo lee y arma su FICHA: materia, temas, resumen corto y largo, conceptos clave y flashcards.
 * También avisa si parece un banco de preguntas (para pasarlo a la sección Preguntas).
 *
 *  - La ficha completa vive en Netlify Blobs (biblioteca, clave ficha/<id>).
 *  - En el índice quedan estado, temas y conceptos (para buscar rápido y para Cinnabot).
 *  - Un Word se procesa a través de su versión en PDF.
 */
import { generate, parseJsonLoose, type AiPart } from "./ai/ai";
import { esWord, getDocMeta, guardarFichaBlob, leerFichaBlob, listDocs, marcarDoc, readDocument, type DocMeta } from "./biblioteca";

export interface Ficha {
  id: string;
  materia: string;
  temas: string[];
  resumen: string; // 2–3 oraciones
  resumenLargo: string; // markdown
  conceptos: { t: string; idea: string }[];
  flashcards: { f: string; a: string }[];
  esBanco: boolean;
  ia: string;
  fecha: string;
}

export const MAX_PROCESAR = 15_000_000; // la IA recibe el archivo entero
const TEXTO = /^(text\/|application\/(json|xml))|markdown/;
const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

/** ¿Se puede procesar? (y qué documento usar: un Word usa su PDF) */
export function queProcesar(d: DocMeta, docs: DocMeta[]): { usar: DocMeta } | { omitir: string } {
  if (esWord(d)) {
    const pdf = d.pdf ? docs.find((x) => x.id === d.pdf) : null;
    return pdf ? { usar: pdf } : { omitir: "Ábrelo una vez en la biblioteca para pasarlo a PDF y Cinnabot lo leerá." };
  }
  if (d.size > MAX_PROCESAR) return { omitir: `Pesa ${(d.size / 1e6).toFixed(0)} MB: Cinnabot lee hasta ${MAX_PROCESAR / 1e6} MB.` };
  if (d.tipo === "application/pdf" || d.tipo.startsWith("image/") || TEXTO.test(d.tipo)) return { usar: d };
  return { omitir: "Cinnabot todavía no lee este tipo de archivo (sí PDF, Word, imágenes y texto)." };
}
/** Pendientes: sin ficha, o Word que ya tiene PDF y quedó omitido. Las versiones en PDF de un Word se procesan por su Word. */
export function pendientes(docs: DocMeta[]): DocMeta[] {
  return docs.filter((d) => !d.desde && (!d.estado || (d.estado === "omitido" && esWord(d) && !!d.pdf)));
}

export const PROMPT_FICHA = `Eres Cinnabot, tutor de medicina de Sophia. Lee COMPLETO este documento de su biblioteca y arma su ficha de estudio. No inventes nada que el documento no diga.

Responde SOLO con JSON:
{
 "materia": "la materia de medicina a la que pertenece (ej. Fisiología, Farmacología, Inmunología). Si te doy una, respétala.",
 "temas": ["3 a 8 temas concretos que trata, cortos"],
 "resumen": "2 o 3 oraciones: qué es el documento y de qué trata",
 "resumenLargo": "resumen de estudio en markdown (150–350 palabras): ## secciones cortas, viñetas, lo que más preguntan en las pruebas y una «💡 Perla clínica» si aplica",
 "conceptos": [{"t": "término o concepto clave", "idea": "qué es o por qué importa, en 1 oración"}],
 "flashcards": [{"f": "pregunta corta de repaso", "a": "respuesta corta y precisa"}],
 "esBanco": true si el documento es principalmente un banco o examen de preguntas de alternativas
}
Entre 5 y 12 conceptos y entre 8 y 15 flashcards, sacados del documento. Todo en español.`;

/** Lee el documento con la IA y guarda su ficha. Devuelve la ficha o el motivo por el que se omitió. */
export async function procesarDocumento(id: string): Promise<{ meta: DocMeta | null; ficha?: Ficha; omitido?: string }> {
  const docs = await listDocs();
  const d = docs.find((x) => x.id === id);
  if (!d) return { meta: null, omitido: "Ese documento ya no está." };
  const q = queProcesar(d, docs);
  if ("omitir" in q) return { meta: await marcarDoc(id, { estado: "omitido", nota: q.omitir, procesado: new Date().toISOString() }), omitido: q.omitir };
  try {
    const leido = await readDocument(q.usar.id);
    if (!leido) throw new Error("No pude leer el archivo.");
    const parts: AiPart[] = [];
    if (TEXTO.test(q.usar.tipo)) parts.push({ text: `Documento «${d.nombre}»:\n\n${new TextDecoder().decode(leido.bytes).slice(0, 80_000)}` });
    else {
      let bin = "";
      for (let i = 0; i < leido.bytes.length; i += 0x8000) bin += String.fromCharCode(...leido.bytes.subarray(i, i + 0x8000));
      parts.push({ text: `Documento «${d.nombre}»${d.materia ? ` (materia: ${d.materia})` : ""}:` }, { inline: { mime: q.usar.tipo === "application/pdf" ? "application/pdf" : q.usar.tipo, data: btoa(bin) } });
    }
    if (d.materia) parts.push({ text: `La materia ya está elegida: ${d.materia}.` });
    const r = await generate({ system: PROMPT_FICHA, messages: [{ role: "user", parts }], json: true, tier: "smart", maxTokens: 5000, temperature: 0.3, prefer: "gemini", timeoutMs: 90_000 });
    const j = parseJsonLoose<any>(r.text, {});
    const ficha: Ficha = {
      id,
      materia: str(d.materia || j.materia, 60),
      temas: (Array.isArray(j.temas) ? j.temas : []).map((t: any) => str(t, 50)).filter(Boolean).slice(0, 8),
      resumen: str(j.resumen, 600),
      resumenLargo: str(j.resumenLargo, 6000),
      conceptos: (Array.isArray(j.conceptos) ? j.conceptos : []).map((c: any) => ({ t: str(c?.t ?? c?.termino, 80), idea: str(c?.idea, 300) })).filter((c: any) => c.t).slice(0, 14),
      flashcards: (Array.isArray(j.flashcards) ? j.flashcards : []).map((c: any) => ({ f: str(c?.f ?? c?.frente ?? c?.pregunta, 300), a: str(c?.a ?? c?.respuesta, 500) })).filter((c: any) => c.f && c.a).slice(0, 20),
      esBanco: !!j.esBanco,
      ia: r.provider,
      fecha: new Date().toISOString(),
    };
    if (!ficha.resumen && !ficha.conceptos.length) throw new Error("La IA no devolvió una ficha.");
    await guardarFichaBlob(id, ficha);
    const meta = await marcarDoc(id, {
      estado: "listo",
      procesado: ficha.fecha,
      nota: undefined,
      temas: ficha.temas,
      claves: ficha.conceptos.map((c) => c.t).slice(0, 12),
      esBanco: ficha.esBanco || undefined,
      materia: d.materia || ficha.materia || undefined,
      resumen: d.resumen || ficha.resumen,
    });
    return { meta, ficha };
  } catch (e: any) {
    // queda en error con el motivo; se puede reintentar (los errores de cuota se reintentan solos más tarde)
    await marcarDoc(id, { estado: "error", nota: str(e?.message || e, 200), procesado: new Date().toISOString() }).catch(() => null);
    throw e;
  }
}

export async function leerFicha(id: string): Promise<Ficha | null> {
  const d = await getDocMeta(id);
  if (!d) return null;
  // un Word muestra la ficha guardada a su nombre (se procesa con su PDF, pero la ficha es del Word)
  return leerFichaBlob<Ficha>(id);
}

/** Texto para Discord después de guardar un archivo: lo que Cinnabot entendió. */
export function textoFicha(d: DocMeta, f: Ficha): string {
  const l = [`✨ **Ya leí «${d.nombre}»**${f.materia ? ` · ${f.materia}` : ""}`, `> ${f.resumen.replace(/\n+/g, " ")}`];
  if (f.temas.length) l.push(`**Temas:** ${f.temas.join(" · ")}`);
  if (f.flashcards.length) l.push(`🃏 Armé ${f.flashcards.length} flashcards${f.esBanco ? " · ❓ parece un banco de preguntas: súbelo a la sección Preguntas" : ""}.`);
  return l.join("\n");
}
