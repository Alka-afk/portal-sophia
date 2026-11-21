/**
 * "Clases con Cinnabot": Cinnabot enseña un tema paso a paso, con voz, y en la pizarra muestra
 * imágenes reales, diagramas, videos cortos de YouTube y animaciones que dibuja la propia IA.
 * Todo lo piensa Claude Haiku (si no está, las IAs gratis); devuelve JSON que la pantalla dibuja.
 */
import { generate, generateStream, getEnv, parseJsonLoose, type AiRequest } from "./ai";
import { TaskError } from "./tasks";
import { esquemaDeMermaid, limpiarEsquema, type EsquemaData } from "../esquema";

const str = (v: unknown, def = "", max = 4000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : def);

export type BoardItem =
  | { type: "app"; slug: string; nombre: string; icono?: string; partes: string[]; resumen?: boolean; caption: string }
  | { type: "image"; query: string; caption: string }
  | { type: "esquema"; esquema: EsquemaData; caption: string }
  | { type: "video"; query: string; caption: string }
  | { type: "animation"; idea: string; caption: string }
  | { type: "card"; title: string; points: string[] };

const CLASS_PROMPT = `Eres Cinnabot 🌸, una profesora de medicina cálida, clara y entretenida. Das una CLASE HABLADA a Sophia (estudiante de medicina) en una pantalla con una pizarra a tu lado.

Respondes SIEMPRE solo con JSON válido (sin texto fuera del JSON).

"say" = lo que dices en voz alta:
- Español neutro, cercano, como hablando (nada de markdown, viñetas, emojis ni citas [n]).
- Máximo 90 palabras. Frases cortas. Un concepto por turno, bien explicado, con un ejemplo clínico breve cuando ayude.
- Refiérete a la pizarra ("mira la imagen", "fíjate en el esquema") cuando muestres algo.
- Termina invitando a seguir ("¿seguimos?", "¿te quedó claro o lo vemos con otro ejemplo?").

"board" = 1 o 2 cosas para la pizarra, de estos tipos:
- {"type":"image","query":"búsqueda en INGLÉS 2-5 palabras","caption":"pie en español"} → imagen real (anatomía, histología, radiografías, ECG, signos clínicos). Es lo más común.
- {"type":"esquema","titulo":"corto","flujo":["paso 1","paso 2","…"],"bloques":[{"titulo":"…","puntos":["…","…"]}],"nota":"la idea clave en 1 línea","caption":"..."} → esquema que se DIBUJA MIENTRAS HABLAS: cada pieza aparece cuando la nombras. Úsalo para mecanismos, cascadas, estructuras con partes, clasificaciones, comparaciones y algoritmos. "flujo" (2-7 pasos de 2-5 palabras) solo si hay secuencia; "bloques" 0-4 cajas con 2-4 puntos cortos. IMPORTANTE: pon las piezas EN EL MISMO ORDEN en que las vas diciendo en "say" y nómbralas con LAS MISMAS PALABRAS (si dices «núcleo caseoso», la pieza dice «Núcleo caseoso»). Nada de Mermaid ni código.
- {"type":"animation","idea":"descripción precisa de qué se mueve y qué se rotula","caption":"..."} → SOLO cuando el movimiento es la clave (latido y válvulas, flujo por la nefrona, potencial de acción, peristaltismo, intercambio gaseoso). Máx. 1 por turno y no en todos.
- {"type":"video","query":"búsqueda de YouTube en español o inglés","caption":"..."} → SOLO para cosas que se entienden viéndolas hacer: técnicas de examen físico, procedimientos, ruidos cardíacos, maniobras. Ocasional.
- {"type":"card","title":"...","points":["...","..."]} → resumen de 2-4 puntos clave (también úsalo para valores, criterios o clasificaciones).

Usa el MATERIAL DE ESTUDIO si te lo dan (es lo que entra en sus pruebas); si algo no está, completa con conocimiento médico general correcto.`;

function cleanBoard(raw: any): BoardItem[] {
  const out: BoardItem[] = [];
  for (const b of Array.isArray(raw) ? raw.slice(0, 3) : []) {
    const caption = str(b?.caption, "", 140);
    if (b?.type === "image" && str(b.query)) out.push({ type: "image", query: str(b.query, "", 80), caption });
    else if (b?.type === "esquema" || b?.type === "diagram") {
      // un esquema propio; si la IA igual manda Mermaid, se convierte (nunca se muestra el código)
      const e = b?.type === "esquema" ? limpiarEsquema(b?.esquema && typeof b.esquema === "object" ? b.esquema : b) : esquemaDeMermaid(str(b?.mermaid, "", 1500), caption);
      if (e) out.push({ type: "esquema", esquema: { ...e, titulo: e.titulo || caption }, caption });
    }
    else if (b?.type === "video" && str(b.query)) out.push({ type: "video", query: str(b.query, "", 100), caption });
    else if (b?.type === "animation" && str(b.idea)) out.push({ type: "animation", idea: str(b.idea, "", 400), caption });
    else if (b?.type === "card" && str(b.title))
      out.push({ type: "card", title: str(b.title, "", 80), points: (Array.isArray(b.points) ? b.points : []).map((p: any) => str(p, "", 160)).filter(Boolean).slice(0, 5) });
  }
  return out;
}

const cleanSay = (t: unknown) =>
  str(t, "", 1400)
    .replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "")
    .replace(/[*_#`>]/g, "")
    .trim();

/**
 * Un turno de la clase.
 * mode: "start" (plan + 1.ª parte) · "next" (siguiente parte del plan) · "ask" (responde la pregunta de Sophia) · "quiz" (preguntas)
 */
export async function claseTurnTask(body: any) {
  const materia = str(body?.materia, "Medicina", 80);
  const tema = str(body?.tema, "", 160);
  if (!tema) throw new TaskError(400, "Falta el tema de la clase");
  const mode = ["start", "next", "ask", "quiz"].includes(body?.mode) ? body.mode : "ask";
  const outline: string[] = Array.isArray(body?.outline) ? body.outline.map((x: any) => str(x, "", 120)).filter(Boolean).slice(0, 8) : [];
  const step = Math.max(0, Math.min(outline.length, Number(body?.step) || 0));
  const history = (Array.isArray(body?.history) ? body.history : [])
    .slice(-8)
    .map((m: any) => `${m?.role === "user" ? "Sophia" : "Cinnabot"}: ${str(m?.content, "", 600)}`)
    .join("\n");
  const material = str(body?.context, "", body?.abrir ? 9000 : 6000);

  let task = "";
  let maxTokens = 1300;
  if (mode === "start")
    task = `Empieza la clase de ${materia} sobre «${tema}».
Devuelve {"outline":["5 a 7 títulos cortos de las partes de la clase, en orden"],"say":"saludo de 1 frase + explica la PRIMERA parte","board":[...]}`;
  else if (mode === "next")
    task = step < outline.length
      ? `Plan de la clase: ${outline.map((t, i) => `${i + 1}. ${t}`).join(" · ")}.
Ahora explica la parte ${step + 1}: «${outline[step]}». Devuelve {"say":"...","board":[...]}`
      : `Ya se vieron todas las partes (${outline.join(", ")}). Haz un cierre: resume en 3 ideas y ofrece hacerle preguntas para practicar. Devuelve {"say":"...","board":[{"type":"card",...}],"done":true}`;
  else if (mode === "ask" && body?.abrir?.nombre)
    task = `Sophia te pidió: «${str(body?.question, "", 600)}». Ya abriste en la pizarra la app «${str(body.abrir.nombre, "", 120)}» en la parte «${str(body.abrir.seccion, "", 200)}» (el MATERIAL DE ESTUDIO es exactamente el texto de esa parte).
Explícale esa parte con tus palabras, siguiendo el material: lo más importante primero, con un ejemplo clínico breve (máximo 120 palabras en "say"). Menciona que lo está viendo en la app ("como ves ahí en el lector…").
En "board" pon como máximo 1 cosa que complemente (una imagen real o un esquema); la app ya ocupa la pizarra. ${outline.length ? `Al final ofrece seguir con la clase.` : ""} Devuelve {"say":"...","board":[...]}`;
  else if (mode === "ask")
    task = `Sophia te interrumpe y dice: «${str(body?.question, "", 600)}».
Respóndele (si pide algo concreto como una imagen, un video o una animación, muéstralo en la pizarra). ${outline.length ? `Después ofrece seguir con la parte ${step + 1} del plan («${outline[Math.min(step, outline.length - 1)] || ""}»).` : ""} Devuelve {"say":"...","board":[...]}`;
  else {
    const n = Math.max(1, Math.min(10, Number(body?.n) || 5));
    maxTokens = 2200;
    task = `Haz ${n} preguntas de selección múltiple sobre «${tema}» (${materia}), del nivel de una prueba de medicina, sobre lo visto en la clase.
Cada una con 4 alternativas plausibles y una sola correcta (varía la posición de la correcta).
Devuelve {"say":"1 frase animándola a empezar","questions":[{"q":"enunciado corto","options":["…","…","…","…"],"correct":0,"explanation":"por qué es la correcta, 1-2 frases"}]}`;
  }

  const base: AiRequest = {
    system: CLASS_PROMPT,
    messages: [
      {
        role: "user",
        parts: [
          {
            text: `Materia: ${materia}\nTema: ${tema}\n${material ? `\n[MATERIAL DE ESTUDIO]\n${material}\n[FIN DEL MATERIAL]\n` : ""}${history ? `\nConversación reciente:\n${history}\n` : ""}\n${task}`,
          },
        ],
      },
    ],
    tier: "smart",
    json: true,
    maxTokens,
    temperature: 0.6,
  };
  // Netlify corta la respuesta a los 40 s. Por eso se reparte el tiempo: primero Haiku (hasta 17 s)
  // y, si no alcanza o falla, las otras IAs (hasta 14 s). Así siempre se responde a tiempo.
  let r: Awaited<ReturnType<typeof generate>>;
  let data: any;
  try {
    r = await generate({ ...base, prefer: "anthropic", exclude: ["groq", "gemini", "openrouter"], timeoutMs: mode === "quiz" ? 20000 : 17000 });
    data = parseJsonLoose(r.text, {});
    if (!data?.say && !data?.questions?.length) throw new Error("respuesta incompleta");
  } catch {
    r = await generate({ ...base, exclude: ["anthropic"], timeoutMs: 14000 });
    data = parseJsonLoose(r.text, {});
  }
  const res: any = { say: cleanSay(data.say), board: cleanBoard(data.board), provider: r.provider };
  if (mode === "start") res.outline = (Array.isArray(data.outline) ? data.outline : []).map((x: any) => str(x, "", 120)).filter(Boolean).slice(0, 8);
  if (data.done) res.done = true;
  if (mode === "quiz")
    res.questions = (Array.isArray(data.questions) ? data.questions : [])
      .map((q: any) => {
        const options = (Array.isArray(q?.options) ? q.options : []).map((o: any) => str(o, "", 220).replace(/^[A-Da-d][).:-]\s*/, "")).filter(Boolean).slice(0, 5);
        const correct = Math.max(0, Math.min(options.length - 1, Number(q?.correct) || 0));
        return { q: str(q?.q, "", 400), options, correct, explanation: str(q?.explanation, "", 500) };
      })
      .filter((q: any) => q.q && q.options.length >= 2);
  if (!res.say && !res.questions?.length) throw new TaskError(502, "Cinnabot no pudo preparar esta parte. Intenta de nuevo.");
  return res;
}

const ANIMATION_PROMPT = `Eres una ilustradora médica que programa animaciones educativas.
Devuelve SOLO un documento HTML completo (sin explicaciones ni bloques de código) que anime lo pedido:
- Todo en un solo archivo: SVG + CSS (+ un poco de JavaScript si hace falta). PROHIBIDO cargar nada externo (sin <img src=http>, fuentes, librerías ni fetch).
- Ocupa toda la ventana (html, body 100% alto y ancho, sin márgenes, fondo #fffaf7), el dibujo centrado con viewBox y preserveAspectRatio, se ve bien de 320 a 900 px de ancho.
- Animación en bucle, suave y lenta (4-8 s por ciclo) para que se entienda; rótulos en español, cortos, legibles (font-family: system-ui, sans-serif; mínimo 14px).
- Colores pastel y claros (rosados, celestes, lilas), contornos #334155. Estilo de esquema de libro, no realista.
- Si hay fases, muestra el nombre de la fase actual en un rótulo arriba.
- Máximo ~7000 caracteres.`;

/**
 * Animación hecha por la IA (HTML autónomo que la pantalla muestra en un marco aislado).
 * onProgress (opcional) recibe cuántos caracteres lleva: sirve para mostrar avance y para no cortar la conexión.
 */
export async function claseAnimationTask(body: any, onProgress?: (chars: number) => void) {
  const idea = str(body?.idea, "", 500);
  if (!idea) throw new TaskError(400, "Falta la idea de la animación");
  const tema = str(body?.tema, "", 160);
  let chars = 0;
  const req: AiRequest = {
    system: ANIMATION_PROMPT,
    messages: [{ role: "user", parts: [{ text: `Tema de la clase: ${tema}\nAnima esto: ${idea}` }] }],
    prefer: "anthropic",
    tier: "smart",
    maxTokens: 4000,
    temperature: 0.4,
    timeoutMs: 45000,
  };
  const r = onProgress ? await generateStream(req, (t) => onProgress((chars += t.length))) : await generate(req);
  let html = r.text.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = html.search(/<!doctype html|<html|<svg|<div|<style/i);
  if (start > 0) html = html.slice(start);
  if (!/<(svg|html|div|canvas)/i.test(html)) throw new TaskError(502, "No salió la animación. Prueba de nuevo.");
  return { html: html.slice(0, 30000), provider: r.provider };
}

/* ---------------------------- YouTube ---------------------------- */
const ytCache = new Map<string, { exp: number; items: any[] }>();

/** Busca videos cortos de YouTube (necesita YOUTUBE_API_KEY). Cada búsqueda gasta 100 de las 10.000 unidades gratis del día. */
export async function claseVideoTask(body: any) {
  const q = str(body?.query, "", 120);
  if (!q) throw new TaskError(400, "Falta qué buscar");
  const key = getEnv("YOUTUBE_API_KEY");
  if (!key) return { items: [], reason: "sin-clave" };
  const ck = q.toLowerCase();
  const hit = ytCache.get(ck);
  if (hit && hit.exp > Date.now()) return { items: hit.items, cached: true };
  const search = async (duration: string) => {
    const p = new URLSearchParams({
      part: "snippet",
      type: "video",
      maxResults: "6",
      q,
      videoEmbeddable: "true",
      safeSearch: "strict",
      relevanceLanguage: "es",
      videoDuration: duration,
      key,
    });
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`);
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new TaskError(res.status === 403 ? 503 : 502, /quota/i.test(t) ? "Se acabó la cuota diaria de YouTube (vuelve mañana)." : `YouTube respondió ${res.status}`);
    }
    const d: any = await res.json();
    return (d.items || [])
      .map((it: any) => ({
        id: it.id?.videoId,
        title: String(it.snippet?.title || "").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"),
        channel: it.snippet?.channelTitle || "",
        thumb: it.snippet?.thumbnails?.medium?.url || it.snippet?.thumbnails?.default?.url || "",
      }))
      .filter((v: any) => v.id);
  };
  let items = await search("short"); // menos de 4 minutos
  if (items.length < 2) items = [...items, ...(await search("medium"))].slice(0, 6); // 4 a 20 minutos
  ytCache.set(ck, { exp: Date.now() + 24 * 3600_000, items });
  return { items };
}
