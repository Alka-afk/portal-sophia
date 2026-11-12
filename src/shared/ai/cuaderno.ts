/** IA para los Cuadernos: leer la letra escrita con lápiz y buscar una imagen de ejemplo para un texto. */
import { generate, parseJsonLoose, type AiPart } from "./ai";
import { TaskError } from "./tasks";
const str = (v: unknown, def = "", max = 4000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : def);

/** Lee lo escrito a mano (imagen de los trazos) y lo devuelve como texto. */
export async function leerLetraTask(body: any) {
  const img = String(body?.image || "");
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(img);
  if (!m || m[2].length > 5_500_000) throw new TaskError(400, "Falta la imagen de lo escrito (o es muy grande).");
  const parts: AiPart[] = [
    {
      text: `Esta imagen es un apunte escrito A MANO por una estudiante de medicina (en español; puede tener términos médicos, abreviaturas, flechas y fórmulas).${str(body?.materia, "", 80) ? ` Materia: ${str(body?.materia, "", 80)}.` : ""}
Transcribe EXACTAMENTE lo que está escrito, respetando los saltos de línea y el orden de lectura. Usa "→" para las flechas. No corrijas el contenido, no agregues explicaciones ni comentarios. Si una palabra es ilegible, escribe [?]. Si no hay texto, responde solo: (sin texto).`,
    },
    { inline: { mime: m[1], data: m[2] } },
  ];
  const r = await generate({ messages: [{ role: "user", parts }], tier: "smart", maxTokens: 1500, temperature: 0.1, timeoutMs: 30000 });
  const text = r.text.replace(/^```\w*\s*/, "").replace(/```\s*$/, "").trim();
  if (!text) throw new TaskError(502, "No pude leer la letra. Prueba de nuevo.");
  return { text, provider: r.provider };
}

/** De un trozo de apunte saca qué imagen buscar (Wikimedia, en inglés) y cómo pedírsela a la IA que dibuja. */
export async function imagenEjemploTask(body: any) {
  const texto = str(body?.texto, "", 1200);
  if (!texto) throw new TaskError(400, "Selecciona o escribe el texto que quieres ilustrar.");
  const materia = str(body?.materia, "Medicina", 80);
  let data: any = {};
  try {
    const r = await generate({
      messages: [
        {
          role: "user",
          parts: [
            {
              text: `Una estudiante de medicina (materia: ${materia}) quiere una imagen de ejemplo para este fragmento de sus apuntes:
"""${texto}"""
Responde SOLO JSON: {"busqueda":"2-4 palabras EN INGLÉS para buscar en Wikimedia Commons la imagen que mejor lo muestre (término anatómico/histológico/clínico exacto, sin verbos)","alternativa":"otra búsqueda en inglés, más general","pie":"pie de foto corto en español","dibujo":"prompt EN INGLÉS para una ilustración médica didáctica y limpia de este concepto, fondo blanco, estilo atlas, con etiquetas simples"}`,
            },
          ],
        },
      ],
      tier: "fast",
      json: true,
      maxTokens: 300,
      temperature: 0.3,
      timeoutMs: 15000,
    });
    data = parseJsonLoose(r.text, {});
  } catch {}
  const corto = texto.split(/\s+/).slice(0, 5).join(" ");
  return {
    busqueda: str(data?.busqueda, corto, 80),
    alternativa: str(data?.alternativa, "", 80),
    pie: str(data?.pie, corto, 140),
    dibujo: str(data?.dibujo, `clean educational medical illustration of: ${corto}, white background, labeled`, 400),
  };
}
