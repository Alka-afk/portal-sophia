/**
 * /api/voice/documento — Cinnabot explica un documento recorriéndolo.
 * Recibe los bloques de una parte (texto) y sus imágenes, y devuelve un guion: qué bloque señalar y qué decir en cada paso.
 */
import { generate, parseJsonLoose, type AiPart } from "./ai/ai";
import { TaskError } from "./ai/tasks";
import { DOC_PROMPT, armarPedidoDoc, limpiarGuion, type BloqueDoc } from "./docPrompt";
import { limpiarEsquema } from "./esquema";

const MAX_TEXTO = 14000;

export async function documentoTask(body: any) {
  const nombre = String(body?.nombre || "documento").slice(0, 160);
  const bloques: BloqueDoc[] = (Array.isArray(body?.bloques) ? body.bloques : [])
    .slice(0, 120)
    .map((b: any) => ({ id: String(b?.id || "").slice(0, 12), tipo: String(b?.tipo || "parrafo").slice(0, 12), texto: String(b?.texto || "").replace(/\s+/g, " ").trim().slice(0, 900), pagina: Number(b?.pagina) || 1 }))
    .filter((b: BloqueDoc) => b.id && (b.texto || b.tipo === "imagen"));
  if (!bloques.length) throw new TaskError(400, "El documento no trae contenido para explicar.");
  // recorta el texto total (si es mucho, acorta cada bloque parejo)
  let total = bloques.reduce((n, b) => n + b.texto.length, 0);
  if (total > MAX_TEXTO) {
    const k = MAX_TEXTO / total;
    for (const b of bloques) b.texto = b.texto.slice(0, Math.max(80, Math.floor(b.texto.length * k)));
    total = MAX_TEXTO;
  }
  const ids = new Set(bloques.map((b) => b.id));
  const parts: AiPart[] = [{ text: armarPedidoDoc({ nombre, pagina: String(body?.pagina || "").slice(0, 80), pedido: String(body?.pedido || "").slice(0, 500), contexto: String(body?.contexto || "").slice(0, 1200), bloques }) }];
  // imágenes de esta parte (para que las vea de verdad)
  for (const im of (Array.isArray(body?.imagenes) ? body.imagenes : []).slice(0, 6)) {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(String(im?.data || ""));
    if (!m || m[2].length > 1_600_000 || !ids.has(String(im?.id))) continue;
    parts.push({ text: `Imagen ${im.id}:` }, { inline: { mime: m[1], data: m[2] } });
  }
  const r = await generate({ system: DOC_PROMPT, messages: [{ role: "user", parts }], json: true, tier: "smart", temperature: 0.5, maxTokens: 2200, reasoning: "low" });
  const g = limpiarGuion(parseJsonLoose(r.text, {}), ids);
  if (!g.pasos.length) throw new TaskError(502, "No pude armar la explicación de esta parte.");
  const esquema = g.esquema ? limpiarEsquema(g.esquema) : null;
  return { ...g, esquema: esquema || undefined, model: r.model, provider: r.provider };
}
