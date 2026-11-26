/**
 * /api/preguntas/extraer — Cinnabot lee un lote de páginas de un banco de preguntas (capturas, escaneos, notas a mano
 * o texto) y devuelve las preguntas con sus alternativas, la correcta, pista y explicaciones.
 *
 * El navegador manda el documento por lotes de pocas páginas (cada una como imagen + el texto que tenga) y junta
 * los resultados con juntarLotes() (src/shared/preguntas.ts), que también aplica la clave de respuestas si el banco la trae.
 */
import { generate, parseJsonLoose, type AiPart } from "./ai";
import { TaskError } from "./tasks";

export const PROMPT_EXTRAER = `Eres Cinnabot, tutor de medicina de Sophia. Te paso páginas de un BANCO DE PREGUNTAS de la universidad (capturas de pantalla, escaneos o fotos, a veces con marcas o notas escritas a mano). Tu trabajo es pasarlo a un banco interactivo SIN inventar lo que el documento dice.

Para CADA pregunta de selección múltiple que aparezca COMPLETA en estas páginas:
- "num": el número que tiene en el documento (si se ve), si no null.
- "q": el enunciado completo, incluido el caso clínico, tal como está (corrige solo errores evidentes de tipeo). Sin el número.
- "o": las alternativas en orden, SIN la letra («Aumento de aldosterona…», no «B) Aumento…»).
- "c": índice(s) desde 0 de la(s) correcta(s).
- "marca": cómo supiste la correcta: "subrayada", "circulada", "resaltada", "visto bueno", "letra escrita a mano", "negrita", "clave", "respuesta indicada en el texto" o "ninguna".
- "t": el tema, corto (1 a 3 palabras, ej. "Endocrino", "Renal", "Farmacocinética"). Usa los MISMOS nombres de tema en todas las preguntas.
- "p": una pista que oriente sin regalar la respuesta (1 oración).
- "b": si responde bien, un dato extra que refuerce (1–2 oraciones).
- "m": si responde mal: cuál es la correcta y por qué (mecanismo), y por qué las trampas más tentadoras están mal (2–4 oraciones).
- "figura": true si la pregunta necesita ver un gráfico, imagen o esquema de la página para responderse. Si es una TABLA, transcríbela en "table": {"h":[encabezados],"r":[[celdas]…]}.
- "pag": número de la página (según la etiqueta «Página N» que te doy) donde está.

Cómo decidir la correcta:
1. Si el documento la marca (subrayado, círculo, resaltado, ✓, letra escrita al lado, «R: B», negrita, color), usa ESA aunque te parezca discutible. Si te parece discutible, agrega "flag":"disc" y explica en "m" por qué otra también podría defenderse.
2. Si hay una nota a mano tipo «anulada», «revisar», «la vimos en clase», usa "flag": "anulada" | "revisar" | "clase" y copia la nota en "nota".
3. Si NO hay ninguna marca, decide tú con razonamiento médico, pon "flag":"ia" y en "nota" di en 1 frase por qué elegiste esa.
4. Si acepta más de una correcta (lo dice el documento o una nota), pon todas en "c".

Casos especiales:
- Verdadero/Falso → "o": ["Verdadero","Falso"].
- Pregunta abierta sin alternativas → crea 4 alternativas plausibles (una correcta y 3 distractores del mismo tipo y largo), y pon "gen": true.
- Si una pregunta queda CORTADA al final de la última página de este lote${"{{CORTE}}"}.
- No incluyas portadas, instrucciones, puntajes ni texto que no sea una pregunta.

Si alguna página trae una CLAVE de respuestas (tabla «1-B, 2-D…» o similar), devuélvela en "clave": {"1":"B","2":"D"}.

Responde SOLO con JSON:
{"preguntas":[{"num":1,"q":"…","o":["…","…"],"c":[1],"marca":"subrayada","t":"…","p":"…","b":"…","m":"…","pag":1}],"clave":{}}
Todo en español.`;

const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);

export async function extraerPreguntasTask(body: any) {
  const paginas: { pag: number; imagen?: string; texto?: string }[] = Array.isArray(body?.paginas) ? body.paginas.slice(0, 6) : [];
  if (!paginas.length) throw new TaskError(400, "No llegaron páginas para leer.");
  const ultimo = body?.ultimo !== false;
  const materia = str(body?.materia, 80);
  const temas: string[] = Array.isArray(body?.temas) ? body.temas.slice(0, 20).map((t: any) => str(t, 40)) : [];
  const parts: AiPart[] = [];
  let hayImagen = false;
  for (const p of paginas) {
    parts.push({ text: `--- Página ${Number(p.pag) || "?"} ---${p.texto ? `\nTexto que se pudo leer de la página (puede venir desordenado; la imagen manda):\n${str(p.texto, 12000)}` : ""}` });
    if (p.imagen && /^[A-Za-z0-9+/=]+$/.test(p.imagen.slice(0, 100))) {
      parts.push({ inline: { mime: "image/jpeg", data: p.imagen } });
      hayImagen = true;
    }
  }
  if (!hayImagen && !paginas.some((p) => (p.texto || "").trim())) throw new TaskError(422, "Esas páginas no traen texto ni imagen.");
  parts.push({
    text: `Materia del banco: ${materia || "medicina"}.${temas.length ? ` Temas que ya usaste en las páginas anteriores (reutiliza estos nombres si corresponden): ${temas.join(", ")}.` : ""} Extrae las preguntas de estas páginas.`,
  });
  const system = PROMPT_EXTRAER.replace(
    "{{CORTE}}",
    ultimo ? ", inclúyela igual con lo que se ve y pon \"flag\":\"revisar\"" : ", NO la incluyas: viene completa en el lote siguiente",
  );
  const r = await generate({
    system,
    messages: [{ role: "user", parts }],
    json: true,
    tier: "smart",
    maxTokens: 9000,
    temperature: 0.2,
    prefer: "gemini", // lee mejor las capturas y la letra a mano
    exclude: hayImagen ? ["groq"] : [],
    timeoutMs: 75_000,
  });
  const data = parseJsonLoose<any>(r.text, { preguntas: [] });
  const preguntas = (Array.isArray(data) ? data : data?.preguntas || []).map((q: any) => {
    // «marca» y «figura» se traducen a lo que usa el banco
    const out = { ...q };
    if (q?.marca === "ninguna" && !q?.flag) out.flag = "ia";
    if (q?.marca === "clave") out.flag = undefined;
    return out;
  });
  const clave = data?.clave && typeof data.clave === "object" ? data.clave : {};
  return { preguntas, clave, ia: r.provider };
}
