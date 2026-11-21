/**
 * Modo voz de la página (el "bot de estudio"): versión 2.
 * - Modos: rápido · clase a fondo · quiz · caso clínico · repaso.
 * - Responde EN VIVO (la página empieza a hablar con la primera frase).
 * - Usa lo de Sophia: apuntes, horario, notas, apps y la biblioteca (PDF) cuando la pregunta lo pide.
 * - Puede dejar un ESQUEMA en pantalla (la página lo dibuja) y una IMAGEN.
 * - Guarda la clase como apunte en un cuaderno.
 */
import { generate, generateStream, type AiMessage, type AiPart, type AiRequest } from "./ai/ai";
import { TaskError, VOICE_PROMPT, buildChatMessages, pickBrain } from "./ai/tasks";
import { crearApunte, leerIndice } from "./cuadernosBuscar";
import { portalContext } from "./discord";
import { toBase64 } from "./discordApi";
import { libraryAttachmentFor } from "./discordLibrary";
import { ESQUEMA_PROMPT, leerEsquema, type Esquema } from "./esquema";

export type Modo = "rapido" | "clase" | "quiz" | "caso" | "repaso";
export const MODOS: Modo[] = ["rapido", "clase", "quiz", "caso", "repaso"];

const MODO_PROMPT: Record<Modo, string> = {
  rapido: `
[MODO RÁPIDO] Respuestas cortas y directas (2 a 4 oraciones), para dudas puntuales.`,
  clase: `
[MODO CLASE A FONDO] Eres su profesor particular. Piensa bien antes de responder y explica de verdad:
- Empieza por la idea central en una frase, y después desarrolla paso a paso (mecanismo, por qué pasa).
- Da SIEMPRE ejemplos concretos: al menos un ejemplo clínico (un paciente, un signo, un examen) y una analogía cotidiana cuando ayude a entender.
- Conecta con lo que ya sabe (fisiología ↔ patología ↔ clínica) y menciona el error típico o la confusión frecuente.
- Largo: de 120 a 260 palabras habladas, en párrafos naturales (sin listas). Si el tema es enorme, explica la primera parte y ofrece seguir.
- Termina con UNA pregunta corta para comprobar que entendió.`,
  quiz: `
[MODO QUIZ] Eres su examinador amable.
- Si recién empieza o pide preguntas: haz UNA pregunta (estilo examen de medicina, puede ser de alternativas que leas en voz alta como A, B, C, D) sobre el tema, y espera su respuesta.
- Cuando responda: dile si está bien o mal, explica por qué en 2 a 4 oraciones con un ejemplo, y haz la SIGUIENTE pregunta. Sube la dificultad si va bien.
- Lleva la cuenta ("van tres de cuatro") de forma natural.`,
  caso: `
[MODO CASO CLÍNICO] Presentas un caso clínico interactivo, como en una práctica clínica.
- Si recién empieza: presenta un paciente realista del tema (edad, motivo de consulta, síntomas, antecedentes clave) en 4 a 6 oraciones, y pregúntale qué haría o qué sospecha.
- Según lo que responda, revela datos (examen físico, laboratorio, imágenes) solo cuando los pida o cuando corresponda, y guíala con preguntas hacia el diagnóstico y el manejo.
- Corrige con cariño y explica el razonamiento clínico. Al final, resume las claves del caso.`,
  repaso: `
[MODO REPASO] Repaso rápido de lo esencial del tema:
- Da los 3 a 6 puntos más importantes para el examen, cada uno en una o dos oraciones claras, con un dato o ejemplo que ayude a recordar (regla mnemotécnica si existe).
- Termina preguntando si quiere profundizar en alguno.`,
};

const EXTRA = `
- Eres un personaje animado en pantalla: la PRIMERA línea de cada respuesta es tu gesto, así: GESTO: feliz | explica | piensa | confundido | sorprendido | celebra | preocupado. (celebra = acertó en el quiz o logró algo; preocupado = se equivocó; confundido = no entendiste lo que dijo; piensa = algo difícil; explica = explicación normal; feliz = saludo o algo agradable). Esa línea no se lee.
- Tienes una PANTALLA al lado tuyo y la usas como un buen profesor usa la pizarra. TÚ decides cuándo sirve, y SIEMPRE que te lo pidan:
  · ESQUEMA (se dibuja paso a paso, con una nota clave al final): úsalo sin que te lo pidan cuando expliques un mecanismo o secuencia (fisiopatología, cascadas, ciclos, vías), una clasificación, una comparación entre 2 o más cosas, un algoritmo diagnóstico o de tratamiento, o cuando la explicación tenga 3 o más partes que conviene ver juntas. También siempre que diga esquema, diagrama, mapa, cuadro, dibújame, resúmemelo en algo visual. Para pedirlo, pon justo DESPUÉS de la línea GESTO otra línea: ESQUEMA: tema del esquema en pocas palabras. Se dibuja al lado mientras hablas; puedes decir "mira, te lo voy dibujando aquí al lado". No lo uses para preguntas cortas o de sí/no, ni repitas el mismo esquema.
  · IMAGEN (una foto o lámina real): úsala sin que te lo pidan cuando ver algo ayude de verdad a entender o reconocer (anatomía, histología, un signo clínico, una lesión de piel, una radiografía, un ECG, un instrumento, un microorganismo), y siempre que te pida "muéstrame", "cómo se ve", "una imagen" o "una foto". Para pedirla, agrega AL FINAL una línea aparte: IMAGEN: búsqueda en inglés de 2 a 5 palabras | pie corto en español. Puedes decir "te dejo una imagen en pantalla".
  · Puedes usar ESQUEMA e IMAGEN en la misma respuesta si las dos ayudan. Esas líneas no se leen en voz alta.
- Si arriba vienen DATOS DEL PORTAL (su horario, notas, apuntes, apps) o un DOCUMENTO, úsalos: son los reales de Sophia; dilo con naturalidad ("en tu apunte de fisio dice…").`;

const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const modoDe = (m: unknown): Modo => (MODOS.includes(m as Modo) ? (m as Modo) : "clase");

/** Lo que dice la IA sin las líneas IMAGEN:/ESQUEMA: y sin markdown (para leer y para el chat). */
export const GESTOS = ["feliz", "explica", "piensa", "confundido", "sorprendido", "celebra", "preocupado"] as const;
export type Gesto = (typeof GESTOS)[number];
const gestoDe = (g: string): Gesto | undefined => GESTOS.find((x) => x === sinTildes(g.trim().split(/[\s|,.]/)[0] || ""));

export function limpiarVoz(t: string): { texto: string; imagen?: { query: string; caption: string }; esquema?: string; gesto?: Gesto } {
  let imagen: { query: string; caption: string } | undefined;
  let esquema: string | undefined;
  let gesto: Gesto | undefined;
  const sin = (t || "")
    .replace(/^\s*\**GESTO\**\s*:\s*(.+)$/gim, (_m, g: string) => {
      gesto ||= gestoDe(g);
      return "";
    })
    .replace(/^\s*\**IMAGEN\**\s*:\s*(.+)$/gim, (_m, spec: string) => {
      const [q, cap = ""] = spec.split("|").map((x) => x.trim());
      if (!imagen && q) imagen = { query: q.slice(0, 80), caption: cap.slice(0, 120) };
      return "";
    })
    .replace(/^\s*\**ESQUEMA\**\s*:\s*(.+)$/gim, (_m, tema: string) => {
      if (!esquema) esquema = tema.trim().slice(0, 120);
      return "";
    });
  const texto = sin
    .replace(/[*_#`>|]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return { texto, imagen, esquema, gesto };
}

export const PIDE_ESQUEMA = /\b(esquema\w*|diagrama\w*|mapa (conceptual|mental)|cuadro (comparativo|resumen|sinoptico)|dibuj\w*|grafica\w*|tabla comparativa|resumen visual|algo visual)\b/;
export const PIDE_IMAGEN = /\b(imagen\w*|fotos?|fotografia\w*|como se ve\w*|como es por fuera|muestrame|ensename|lamina)\b/;

/** Búsqueda de imagen para lo que pidió (cuando lo pidió y la IA no la puso). */
async function imagenPara(pregunta: string, explicado: string): Promise<{ query: string; caption: string } | null> {
  const r = await generate({
    messages: [{ role: "user", parts: [{ text: `Una estudiante de medicina pidió: «${pregunta}».\n${explicado ? `Se le explicó: «${explicado.slice(0, 600)}»\n` : ""}Responde SOLO una línea así: búsqueda en inglés de 2 a 5 palabras para encontrar una buena imagen médica | pie corto en español` }] }],
    tier: "fast",
    maxTokens: 80,
    temperature: 0.2,
    timeoutMs: 8000,
  });
  const [q, cap = ""] = r.text.replace(/^\s*IMAGEN\s*:\s*/i, "").split("\n")[0].split("|").map((x) => x.trim().replace(/^["«]|["»]$/g, ""));
  return q && q.length > 2 ? { query: q.slice(0, 80), caption: cap.slice(0, 120) } : null;
}

const conTiempo = <T>(p: Promise<T>, ms: number, def: T) => Promise.race([p.catch(() => def), new Promise<T>((r) => setTimeout(() => r(def), ms))]);

/** Pide un esquema (JSON) y lo devuelve listo para dibujar en la página. */
export async function armarEsquema(tema: string, contexto: string): Promise<Esquema | null> {
  const r = await generate({
    system: ESQUEMA_PROMPT,
    systemCompact: ESQUEMA_PROMPT,
    messages: [{ role: "user", parts: [{ text: `${contexto ? `[LO QUE SE ESTÁ EXPLICANDO]\n${contexto.slice(0, 4000)}\n\n` : ""}Esquema de: ${tema}` }] }],
    tier: "fast",
    maxTokens: 1000,
    temperature: 0.3,
    timeoutMs: 20000,
  });
  return leerEsquema(r.text);
}

export interface EventoClase {
  d?: string;
  gesto?: Gesto;
  preparando?: string; // empezó a dibujar un esquema de este tema
  esquema?: Esquema;
  imagen?: { query: string; caption: string };
}

/**
 * Una respuesta del modo voz. `emitir` recibe el texto en vivo ({d}) y, al final, el esquema si lo hay.
 * Devuelve el texto completo, limpio.
 */
export async function vozClaseTask(body: any, emitir: (e: EventoClase) => void = () => {}) {
  const { messages, topic = "Medicina" } = body || {};
  if (!Array.isArray(messages) || !messages.length) throw new TaskError(400, "messages array is required");
  const modo = modoDe(body?.modo);
  const ultima = [...messages].reverse().find((m: any) => m?.role !== "assistant") || {};
  const pregunta = String(ultima.content || "");
  const msgs: AiMessage[] = buildChatMessages(messages.slice(-12));

  // Lo de Sophia: apuntes, horario, notas, apps (rápido: si tarda, se sigue sin eso) y un PDF de la biblioteca si lo nombra
  const [ctx, doc] = await Promise.all([
    conTiempo(portalContext(pregunta), 3500, { text: "", links: [] } as any),
    /\b(biblioteca|pdf|documento)\b/.test(sinTildes(pregunta)) ? conTiempo(libraryAttachmentFor(pregunta), 6000, null) : Promise.resolve(null),
  ]);
  const last = msgs[msgs.length - 1];
  if (last && last.role === "user") {
    const extra: AiPart[] = [];
    if (ctx?.text) last.parts.unshift({ text: `${ctx.text}\n[FIN DE LOS DATOS DEL PORTAL]\n` });
    if (doc) {
      last.parts.unshift({ text: `[DOCUMENTO DE SU BIBLIOTECA: «${doc.meta.nombre}» (adjunto)]` });
      extra.push({ inline: { mime: doc.meta.tipo.split(";")[0], data: toBase64(doc.bytes) } });
    }
    last.parts.push(...extra);
  }

  const profundo = modo !== "rapido";
  const sys = VOICE_PROMPT.replace(/- Sé breve: 2 a 5 oraciones \(máximo ~90 palabras\), salvo que te pida explícitamente más detalle\.\n/, profundo ? "" : "$&") + EXTRA + MODO_PROMPT[modo] + `\nTema actual: ${str(topic, 160) || "Medicina"}`;
  const req: AiRequest = {
    system: sys,
    systemCompact: sys,
    messages: msgs,
    tier: profundo ? "smart" : "fast",
    prefer: profundo ? "anthropic" : pickBrain({ text: pregunta, attachment: !!(ultima.imageBase64 || doc) }).prefer,
    reasoning: profundo ? "medium" : "low",
    maxTokens: profundo ? 1400 : 450,
    temperature: modo === "caso" || modo === "quiz" ? 0.8 : 0.6,
    timeoutMs: profundo ? 30000 : 12000,
  };
  // mientras llega el texto: el gesto y el esquema se avisan apenas aparecen (el esquema se arma EN PARALELO a la voz)
  let acum = "";
  let gestoDicho = false;
  let dibujando: Promise<Esquema | null> | null = null;
  const dibujar = (tema: string) => {
    emitir({ preparando: tema });
    dibujando = armarEsquema(tema, `${pregunta}\n${acum}`)
      .then((e) => (e && emitir({ esquema: e }), e))
      .catch(() => null);
  };
  const r = await generateStream(req, (t) => {
    acum += t;
    if (!gestoDicho) {
      const g = /^\s*\**GESTO\**\s*:\s*([^\n]+)\n/im.exec(acum);
      if (g) {
        gestoDicho = true;
        const ges = gestoDe(g[1]);
        if (ges) emitir({ gesto: ges });
      } else if (acum.length > 60 || (acum.includes("\n") && !/^\s*\**GESTO/i.test(acum))) gestoDicho = true;
    }
    if (!dibujando) {
      const e = /^\s*\**ESQUEMA\**\s*:\s*([^\n]+)\n/im.exec(acum);
      if (e) dibujar(e[1].trim().slice(0, 120));
    }
    emitir({ d: t });
  });
  const limpio = limpiarVoz(r.text);
  const { texto, esquema } = limpio;
  let imagen = limpio.imagen;
  const q = sinTildes(pregunta);
  // si lo pidió y la IA no lo puso, se hace igual
  if (!imagen && PIDE_IMAGEN.test(q)) imagen = (await imagenPara(pregunta, texto).catch(() => null)) || undefined;
  if (imagen) emitir({ imagen });
  if (!dibujando && esquema) dibujar(esquema); // la línea vino al final
  if (!dibujando && PIDE_ESQUEMA.test(q)) dibujar(pregunta.replace(/^(oye|cinnabot|porfa|por favor)[\s,]+/gi, "").slice(0, 120));
  const dibujo: Esquema | null = dibujando ? await dibujando : null;
  return { text: texto || (imagen || dibujo ? "Te dejo algo en pantalla." : "Perdón, no alcancé a responder. ¿Me lo repites?"), image: imagen, esquema: dibujo || undefined, modo, model: r.model, provider: r.provider };
}

/* ---------------- guardar la clase como apunte ---------------- */
const APUNTE_CLASE = `Convierte esta CLASE HABLADA entre Sophia (estudiante de medicina) y su tutor Cinnabot en un APUNTE DE ESTUDIO.
Primera línea: "TITULO: <título corto del tema>". Después, texto simple:
- Títulos de sección con "## ", puntos con "- ".
- Incluye lo que se explicó (conceptos, mecanismos, ejemplos clínicos, datos clave), las preguntas que hizo Sophia con su respuesta, y si hubo quiz o caso clínico, las preguntas/decisiones y lo correcto.
- No inventes contenido que no se habló (puedes ordenar y aclarar). Sin saludos ni relleno. Máximo ~700 palabras.`;

export async function guardarClaseTask(body: any) {
  const turnos = Array.isArray(body?.turns) ? body.turns : [];
  const charla = turnos
    .slice(-60)
    .map((t: any) => `${t?.role === "assistant" ? "Cinnabot" : "Sophia"}: ${String(t?.content || "").replace(/```imagen[\s\S]*?```/g, "").trim()}`)
    .filter((l: string) => l.length > 10)
    .join("\n");
  if (charla.length < 40) throw new TaskError(400, "Todavía no hay una clase para guardar.");
  const cuaderno = str(body?.cuaderno, 60);
  const ix = await leerIndice();
  if (!ix.materias.some((m) => m.id === cuaderno || m.nombre === cuaderno)) throw new TaskError(400, "Elige un cuaderno.");
  const r = await generate({
    system: APUNTE_CLASE,
    systemCompact: APUNTE_CLASE,
    messages: [{ role: "user", parts: [{ text: `Tema: ${str(body?.topic, 120) || "Medicina"}\n"""\n${charla.slice(-30000)}\n"""` }] }],
    tier: "smart",
    maxTokens: 2400,
    temperature: 0.3,
    timeoutMs: 45000,
  });
  const t = r.text.replace(/^```\w*\s*|```\s*$/g, "").trim();
  const titulo = (/^\s*TITULO:\s*(.+)$/im.exec(t)?.[1] || `Clase: ${str(body?.topic, 60) || "Medicina"}`).replace(/[*#"«»]/g, "").trim().slice(0, 80);
  const texto = t.replace(/^\s*TITULO:.*$/im, "").trim();
  const a = await crearApunte({ cuaderno, titulo, texto, autor: "Sophia", origen: "🎙️ Clase por voz" });
  return { apunte: { id: a.apunte.id, titulo: a.apunte.titulo }, cuaderno: a.materia.nombre, paginas: a.pagina, url: a.url };
}
