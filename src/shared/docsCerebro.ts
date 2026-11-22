/**
 * /api/voice/docs — Cinnabot razona sobre los documentos de Sophia.
 *  - modo "analizar": lee todos los documentos y devuelve el MAPA (qué son, temas, conceptos, cómo se relacionan y un plan de clase).
 *  - modos "explicar" | "seccion" | "pedido" | "evaluar": devuelve PASOS (qué dice, qué señala, esquema, imagen, palabras clave, movimiento).
 * Usa el modelo inteligente con razonamiento, y los documentos completos van como referencia (en Claude quedan en caché).
 */
import { generate, parseJsonLoose, tieneProveedor, type AiPart } from "./ai/ai";
import { TaskError } from "./ai/tasks";
import { ANALIZAR_PROMPT, PASOS_PROMPT, limpiarMapa, limpiarPasos, pedidoPasos, referenciaDocs, type DocIA } from "./docsPrompts";

const MODOS = ["analizar", "explicar", "seccion", "pedido", "evaluar"];
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function leerDocs(body: any): DocIA[] {
  const docs: DocIA[] = (Array.isArray(body?.documentos) ? body.documentos : []).slice(0, 6).map((d: any, i: number) => ({
    id: str(d?.id, 6) || `d${i + 1}`,
    nombre: str(d?.nombre, 160) || `documento ${i + 1}`,
    tipo: str(d?.tipo, 12) || "pdf",
    bloques: (Array.isArray(d?.bloques) ? d.bloques : [])
      .slice(0, 1500)
      .map((b: any) => ({ id: str(b?.id, 16), tipo: str(b?.tipo, 12) || "parrafo", texto: String(b?.texto || "").replace(/\s+/g, " ").trim().slice(0, 1500), pagina: Number(b?.pagina) || 1 }))
      .filter((b: any) => b.id && (b.texto || b.tipo === "imagen")),
  }));
  return docs.filter((d) => d.bloques.length);
}

function imagenes(body: any, ids: Set<string>, max: number): AiPart[] {
  const parts: AiPart[] = [];
  for (const im of (Array.isArray(body?.imagenes) ? body.imagenes : []).slice(0, max)) {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(String(im?.data || ""));
    if (!m || m[2].length > 1_600_000 || !ids.has(String(im?.id))) continue;
    parts.push({ text: `Imagen ${im.id}:` }, { inline: { mime: m[1], data: m[2] } });
  }
  return parts;
}

/** Groq no recibe la referencia (los documentos): si hay Claude o Gemini, no se usa para esto. */
const sinGroq = () => (tieneProveedor("anthropic") || tieneProveedor("gemini") ? (["groq"] as const) : undefined);

export async function docsTask(body: any, emitir: (o: any) => void = () => {}) {
  const modo = MODOS.includes(body?.modo) ? body.modo : "explicar";
  const docs = leerDocs(body);
  if (!docs.length) throw new TaskError(400, "No llegaron documentos con contenido.");
  const ids = new Set(docs.flatMap((d) => d.bloques.map((b) => b.id)));
  const reference = `DOCUMENTOS DE SOPHIA (referencia):\n${referenciaDocs(docs)}`;
  emitir({ fase: modo === "analizar" ? "leyendo" : "razonando" });

  if (modo === "analizar") {
    const parts: AiPart[] = [{ text: `Analiza ${docs.length === 1 ? "este documento" : `estos ${docs.length} documentos`}: ${docs.map((d) => `${d.id} «${d.nombre}» (${d.bloques.length} bloques)`).join(", ")}.${body?.pedido ? `\nSophia quiere: ${str(body.pedido, 400)}` : ""}` }, ...imagenes(body, ids, 8)];
    emitir({ fase: "razonando" });
    const r = await generate({ system: ANALIZAR_PROMPT, reference, messages: [{ role: "user", parts }], json: true, tier: "smart", thinking: true, reasoning: "high", temperature: 0.4, maxTokens: 6000, prefer: "anthropic", timeoutMs: 110000, exclude: sinGroq() as any });
    const mapa = limpiarMapa(parseJsonLoose(r.text, {}), ids, docs);
    if (!mapa.clase.secciones.length && !mapa.conceptos.length) throw new TaskError(502, "No pude entender los documentos; prueba de nuevo.");
    return { mapa, model: r.model, provider: r.provider };
  }

  const parts: AiPart[] = [{ text: pedidoPasos({ modo, foco: (Array.isArray(body?.foco) ? body.foco : []).map((x: any) => str(x, 16)).filter((x: string) => ids.has(x)).slice(0, 120), seccion: body?.seccion, pedido: str(body?.pedido, 800), contexto: str(body?.contexto, 1500), mapa: body?.mapa }) }, ...imagenes(body, ids, 6)];
  const r = await generate({ system: PASOS_PROMPT, reference, messages: [{ role: "user", parts }], json: true, tier: "smart", thinking: modo !== "evaluar", reasoning: modo === "evaluar" ? "low" : "medium", temperature: 0.55, maxTokens: 5000, prefer: "anthropic", timeoutMs: 90000, exclude: modo === "evaluar" ? undefined : (sinGroq() as any) });
  const pasos = limpiarPasos(parseJsonLoose(r.text, {}), ids);
  if (!pasos.length) throw new TaskError(502, "No pude preparar esta parte; prueba de nuevo.");
  return { pasos, model: r.model, provider: r.provider };
}
