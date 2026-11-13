/**
 * Cinnabot por VOZ en Discord: el "cerebro" del programa que corre en el PC de Ale (carpeta voz-pc/).
 *
 * El PC escucha la llamada, pasa la voz a texto y llama a POST /api/voz con la clave VOZ_CLAVE.
 * Aquí se decide qué hacer:
 *   • «anota en el cuaderno de fisio que …»        → la nota queda en el cuaderno (como /apuntar)
 *   • «léeme el documento 2 del lector comparado»  → { tipo: "leer", texto } (el PC lo lee por partes)
 *   • «léeme el pdf de bioquímica»                  → { tipo: "archivo", url } (el PC lo baja y saca el texto)
 *   • «léeme mi apunte de ayer»                     → texto del apunte (y lo escrito a mano, con la foto)
 *   • cualquier otra cosa                           → respuesta corta para decir en voz alta
 * Y { modo: "transcribir", imagen } pasa a texto una página escaneada (lo usa el PC para PDFs sin texto).
 *
 * Variable en Netlify: VOZ_CLAVE (la misma que en el .env del PC).
 */
import { generate, generateStream, getEnv, type AiMessage, type AiPart, type AiRequest } from "./ai/ai";
import { CINNABOT_SYSTEM_PROMPT } from "./ai/prompts";
import { TaskError, VOICE_PROMPT } from "./ai/tasks";
import { docUrl, searchDocs } from "./biblioteca";
import { cfConfigured, screenshotPage } from "./cfBrowser";
import { textoDePagina } from "./cuadernos";
import { agregarNota, apunteUrl, buscarApunte, crearApunte, leerIndice, leerPaginas, materiaPedida } from "./cuadernosBuscar";
import { portalContext } from "./discord";
import { toBase64 } from "./discordApi";
import { findSection } from "./discordLibrary";

export type VozRespuesta =
  | { tipo: "respuesta"; texto: string; proveedor?: string }
  | { tipo: "leer"; titulo: string; texto: string; aviso?: string }
  | { tipo: "archivo"; titulo: string; url: string; mime: string }
  | { tipo: "transcripcion"; texto: string };

const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Igual que sinTildes pero sin cambiar el largo (para cortar el texto original en la misma posición). */
const plano = (t: string) => Array.from(t.toLowerCase(), (c) => c.normalize("NFD")[0] || c).join("");
const str = (v: unknown, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const QUIERE_ANOTAR = /^(?:(?:oye|ya|ok|cinnabot|porfa|por favor)[\s,]+)*(anota(?:me|lo)?|apunta(?:me|lo)?|agrega|anade|guarda(?:me)?|escribe)\b/;
export const QUIERE_LEER = /\b(leeme|leenos|lee(?:lo|la)?|leer|me lees|me puedes leer|en voz alta)\b/;

export function vozClaveOk(given: string | null): boolean | "sin-clave" {
  const want = getEnv("VOZ_CLAVE") || "";
  if (want.length < 16) return "sin-clave";
  if (!given || given.length !== want.length) return false;
  let d = 0;
  for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return d === 0;
}

/** Quita markdown, emojis y enlaces: lo que vuelve se dice en voz alta. */
export function paraHablar(t: string): string {
  return t
    .replace(/^\s*\**IMAGEN\**\s*:.*$/gim, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`>|~]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\p{Extended_Pictographic}️?/gu, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** «### Título\ntexto» de las secciones → texto corrido para leer. */
const textoLeible = (t: string) =>
  t
    .replace(/^#{1,6}\s*(.+)$/gm, "$1.")
    .replace(/\s*›\s*/g, ", ")
    .replace(/\(\d+\/\d+\)/g, "")
    .trim();

async function transcribir(img: { mime: string; data: string }, pista = ""): Promise<string> {
  const r = await generate({
    messages: [
      {
        role: "user",
        parts: [
          {
            text: `Esta imagen es una página (impresa, escaneada o escrita a mano) de material de estudio de medicina en español.${pista ? ` ${pista}` : ""}
Transcribe EXACTAMENTE todo el texto en orden de lectura, respetando los saltos de línea. Usa "→" para las flechas. No agregues comentarios ni explicaciones. Si una palabra es ilegible escribe [?]. Si no hay texto, responde solo: (sin texto).`,
          },
          { inline: img },
        ],
      },
    ],
    tier: "smart",
    maxTokens: 2500,
    temperature: 0.1,
    timeoutMs: 40000,
  });
  const t = r.text.replace(/^```\w*\s*/, "").replace(/```\s*$/, "").trim();
  return /^\(sin texto\)\.?$/i.test(t) ? "" : t;
}

/* ---------------- anotar ---------------- */
async function anotar(texto: string, quien: string, historial: { rol: string; texto: string }[] = []): Promise<VozRespuesta> {
  const ix = await leerIndice();
  const p = plano(texto);
  const mat = materiaPedida(texto, ix.materias);
  const nombres = ix.materias.map((m) => m.nombre).join(", ");
  if (!mat) return { tipo: "respuesta", texto: ix.materias.length ? `¿En qué cuaderno lo anoto? Tienes ${nombres}.` : "Todavía no tienes cuadernos en el portal. Crea uno y lo anoto ahí." };
  // lo que va después del nombre del cuaderno (o de «que» / «:»)
  let corte = -1;
  const nombre = plano(mat.nombre);
  for (const w of [nombre, ...nombre.split(/\s+/).filter((w) => w.length > 3), ...nombre.split(/\s+/).filter((w) => w.length > 3).map((w) => w.slice(0, 5))]) {
    const i = p.indexOf(w);
    if (i >= 0) {
      // avanza hasta el final de esa palabra
      let j = i + w.length;
      while (j < p.length && /[a-zñ]/.test(p[j])) j++;
      corte = j;
      break;
    }
  }
  const ultima = [...historial].reverse().find((h) => h.rol === "bot")?.texto || "";
  const dicho = ultima && SE_REFIERE_A_LO_DICHO.test(sinTildes(texto)) && /^\W*(eso|lo que|tu respuesta|la explicacion)/.test(sinTildes(texto.replace(QUIERE_ANOTAR, "").replace(/^(anota|apunta|guarda|agrega|escribe)\w*\s*/i, "")));
  let nota = dicho ? ultima : (corte >= 0 ? texto.slice(corte) : texto.replace(QUIERE_ANOTAR, "")).replace(/^[\s,.:;-]*(?:que|lo siguiente|esto)?[\s,.:;-]*/i, "").trim();
  if (nota.length < 2) return { tipo: "respuesta", texto: `¿Qué anoto en ${mat.nombre}? Dímelo de nuevo con la nota, por ejemplo: anota en ${mat.nombre} que el potasio sale en la fase tres.` };
  nota = nota.charAt(0).toUpperCase() + nota.slice(1);
  const r = await agregarNota({ cuaderno: mat.id, texto: nota, autor: quien });
  return { tipo: "respuesta", texto: `Listo, lo anoté en ${r.materia.nombre}, en el apunte ${r.apunte.titulo}${r.pagina > 1 ? `, página ${r.pagina}` : ""}.` };
}

/* ---------------- crear un apunte nuevo ---------------- */
export const QUIERE_CREAR =
  /\b(crea(me|r)?|haz(me)?|arma(me)?|genera(me)?|abre(me)?|guarda(me|lo)?|pasa(lo|me)?|sube(lo|me)?|subir|subelo)\b[^.]*\b(un |una |el )?(apunte|nota) nuev[oa]\b|\b(apunte|nota) nuev[oa]\b|\b(crea(me|r)?|haz(me)?|arma(me)?|genera(me)?|sube(lo|me)?|subir)\b[^.]*\bapuntes?\b|\b(guarda(lo|me)?|pasa(lo)?|deja(lo)?)\b[^.]*\bcomo (un )?apunte\b/;
const PIDE_RESUMEN = /\b(resum\w*|apunte de estudio|con lo (que|mas importante)|con lo que (dice|leiste|lei)|del (archivo|documento|pdf|caso)|de (esto|eso|este|esta))\b/;
const SE_REFIERE_A_LO_DICHO = /\b(eso|lo que (me )?(dijiste|explicaste|respondiste)|tu respuesta|la explicacion)\b/;

const APUNTE_PROMPT = `Haz un APUNTE DE ESTUDIO en español a partir del material. Formato de texto simple:
- Títulos de sección en líneas que empiezan con "## ".
- Puntos con "- " (frases cortas y claras).
- Incluye lo importante para estudiar: definiciones, mecanismos, datos clave del caso, valores, diagnóstico, tratamiento, y si es un caso clínico, las preguntas con su respuesta razonada.
- Sin introducciones ni despedidas, sin tablas ni emojis. Máximo ~700 palabras.`;

function tituloPedido(texto: string): string {
  const m = /(?:llamad[oa]|titulad[oa]|que se llame|con el (?:titulo|nombre)(?: de)?|de titulo|de nombre)\s+[«"']?([^«»"',.:;]{2,70})/i.exec(texto);
  return m ? m[1].replace(/\s+(con|que|y)\s+.*$/i, "").trim() : "";
}

async function crear(texto: string, quien: string, adjunto?: { nombre: string; texto?: string }, historial: { rol: string; texto: string }[] = []): Promise<VozRespuesta> {
  const ix = await leerIndice();
  const mat = materiaPedida(texto, ix.materias);
  if (!mat) return { tipo: "respuesta", texto: ix.materias.length ? `¿En qué cuaderno creo el apunte? Tienes ${ix.materias.map((m) => m.nombre).join(", ")}.` : "Todavía no tienes cuadernos en el portal. Crea uno y ahí hago el apunte." };
  const q = sinTildes(texto);
  let titulo = tituloPedido(texto);
  let contenido = "";
  const ultima = [...historial].reverse().find((h) => h.rol === "bot")?.texto || "";
  if (adjunto?.texto && PIDE_RESUMEN.test(q)) {
    const r = await generate({
      system: APUNTE_PROMPT,
      systemCompact: APUNTE_PROMPT,
      messages: [{ role: "user", parts: [{ text: `Material: «${adjunto.nombre}»\n"""\n${adjunto.texto.slice(0, 28000)}\n"""\n\nPedido de ${quien}: ${texto}` }] }],
      tier: "smart",
      maxTokens: 2200,
      temperature: 0.3,
      timeoutMs: 45000,
    });
    contenido = r.text.replace(/^```\w*\s*|```\s*$/g, "").trim();
    titulo ||= `Resumen: ${adjunto.nombre}`.slice(0, 80);
  } else if (ultima && SE_REFIERE_A_LO_DICHO.test(q)) {
    contenido = ultima;
  } else {
    // lo dictado: lo que va después de «:», «que diga», «con el texto», «con esto»
    const m = /(?::|\bque diga\b|\bcon el texto\b|\bcon esto\b|\by anota\b|\by escribe\b|\banota\b)\s*(.+)$/i.exec(texto);
    contenido = m ? m[1].trim() : "";
  }
  const r = await crearApunte({ cuaderno: mat.id, titulo, texto: contenido, autor: quien });
  const pags = r.pagina > 1 ? `, con ${r.pagina} páginas` : "";
  return {
    tipo: "respuesta",
    texto: contenido ? `Listo, creé el apunte ${r.apunte.titulo} en ${r.materia.nombre}${pags}. Ya lo puedes ver en el portal.` : `Listo, creé el apunte ${r.apunte.titulo} en ${r.materia.nombre}. Está vacío: dime qué le anoto.`,
  };
}

/* ---------------- leer ---------------- */
async function leerApunte(texto: string): Promise<VozRespuesta | null> {
  const ix = await leerIndice();
  if (!ix.apuntes.length) return null;
  const r = buscarApunte(texto, ix);
  if (!r.apunte) return { tipo: "respuesta", texto: `No encontré ese apunte${r.materia ? ` de ${r.materia.nombre}` : ""}. ${r.otros.length ? `Tienes, por ejemplo, ${r.otros.slice(0, 3).map((a) => a.titulo).join(", ")}.` : ""}`.trim() };
  const a = r.apunte;
  const pages = await leerPaginas(a);
  const conTinta = pages.map((items) => items.some((i) => i.t === "s" && !(i as any).hl));
  const partes: string[] = [];
  let aviso = "";
  for (let n = 0; n < pages.length; n++) {
    let t = textoDePagina({ items: pages[n] });
    if (conTinta[n]) {
      if (cfConfigured() && n < 6) {
        try {
          const jpg = await screenshotPage(`${apunteUrl(a)}&foto=${n + 1}`, "[data-foto-listo]", 1000, 1414);
          const leido = await transcribir({ mime: "image/jpeg", data: toBase64(jpg) }, "Es una página de su cuaderno digital (texto tipeado y escrito a mano con lápiz).");
          if (leido) t = leido; // la foto trae todo: lo tipeado y lo escrito a mano
        } catch {
          aviso = "Una parte está escrita a mano y no la pude leer.";
        }
      } else aviso = "Tiene partes escritas a mano que no pude leer.";
    }
    t = t.replace(/^💬 Discord · ([^·\n]+) · .*$/gm, "Nota de $1:");
    if (t.trim()) partes.push(pages.length > 1 ? `Página ${n + 1}.\n${t}` : t);
  }
  const mat = ix.materias.find((m) => m.id === a.materiaId)?.nombre || "";
  if (!partes.length) return { tipo: "respuesta", texto: `El apunte ${a.titulo} no tiene texto para leer.` };
  return { tipo: "leer", titulo: `${a.titulo}${mat ? ` (${mat})` : ""}`, texto: partes.join("\n\n"), aviso: aviso || undefined };
}

async function leer(texto: string): Promise<VozRespuesta> {
  const q = sinTildes(texto);
  if (/\b(apuntes?|cuadernos?)\b/.test(q)) {
    const r = await leerApunte(texto).catch(() => null);
    if (r) return r;
  }
  const v = await findSection(texto).catch(() => null);
  if (v?.texto) return { tipo: "leer", titulo: `${v.app.nombre}, ${v.seccion.replace(/\s*›\s*/g, ", ")}`, texto: textoLeible(v.texto) };
  const limpio = q.replace(/\b(leeme|leenos|lee|lo|la|leer|me|puedes|lees|en|voz|alta|el|la|los|las|de|del|mi|mis|un|una|que|por|favor|cinnabot|documento|archivo|biblioteca|pdf)\b/g, " ").replace(/\s+/g, " ").trim();
  if (limpio.length > 2) {
    const [d] = await searchDocs(limpio, 1).catch(() => []);
    if (d) return { tipo: "archivo", titulo: d.nombre.replace(/\.[a-z0-9]+$/i, ""), url: docUrl(d), mime: d.tipo };
  }
  if (v) return { tipo: "respuesta", texto: `Encontré la app ${v.app.nombre}, pero dime qué parte te leo, por ejemplo el resumen del documento 1.` };
  return { tipo: "respuesta", texto: "No encontré qué leerte. Dime el nombre del documento, la app y la parte, o tu apunte con la materia y el día." };
}

/* ---------------- conversar ---------------- */
const VOZ_DISCORD = `

[ESTÁS EN UNA LLAMADA DE DISCORD]
- Te hablan por voz en una llamada; lo que escribas se dirá en voz alta con una voz sintética. Puede haber más de una persona: quien te habla viene indicado.
- No digas enlaces ni URLs. No describas imágenes en pantalla (no hay pantalla compartida). Nada de la línea IMAGEN.
- Si arriba vienen DATOS DEL PORTAL (horario, notas, apuntes, material de sus apps), úsalos: son los reales. Las cuentas de notas ya vienen hechas.
- Si viene un ARCHIVO QUE MANDARON AL CHAT (o un DOCUMENTO QUE ESTÁS LEYENDO EN VOZ ALTA), respóndele sobre ese documento.
- Si estás leyendo un documento: «eso», «esa parte», «lo último», «lo que acabas de decir» es lo último que leíste. Si te piden repetir una parte o una pregunta del documento, búscala en el texto y dila de nuevo completa y textual (puedes decir las abreviaturas como se pronuncian). Si te piden explicarla mejor, explícala con calma y con ejemplos clínicos. Si piden la respuesta de una pregunta del caso, razónala con los datos del caso. Al terminar, si la lectura iba por la mitad, pregunta corto si sigues leyendo.
- Si no se entendió bien la pregunta (la transcripción puede tener errores), interpreta lo más probable o pide que lo repitan.`;

export async function conversar(o: { texto: string; quien: string; historial?: { rol: string; texto: string }[]; adjunto?: { nombre: string; texto?: string; posicion?: string; imagen?: { mime: string; data: string } } }, onText?: (t: string) => void): Promise<VozRespuesta> {
  const ctx = await portalContext(o.texto).catch(() => ({ text: "", links: [] }));
  const msgs: AiMessage[] = [];
  for (const h of (o.historial || []).slice(-8)) {
    const t = str(h?.texto, 1500);
    if (t) msgs.push({ role: h.rol === "bot" ? "assistant" : "user", parts: [{ text: t }] });
  }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  let pre = ctx.text ? `${ctx.text}\n\n[FIN DE LOS DATOS DEL PORTAL]\n\n` : "";
  const parts: AiPart[] = [];
  if (o.adjunto?.texto)
    pre = o.adjunto.posicion
      ? `[DOCUMENTO QUE ESTÁS LEYENDO EN VOZ ALTA: «${o.adjunto.nombre}»]\n${o.adjunto.texto.slice(0, 28000)}\n[FIN DEL DOCUMENTO]\n[DÓNDE VA LA LECTURA] ${o.adjunto.posicion}\n\n` + pre
      : `[ARCHIVO QUE MANDARON AL CHAT: «${o.adjunto.nombre}»]\n${o.adjunto.texto.slice(0, 24000)}\n[FIN DEL ARCHIVO]\n\n` + pre;
  if (o.adjunto?.imagen) {
    pre = `[IMAGEN QUE MANDARON AL CHAT: «${o.adjunto.nombre}» (adjunta)]\n\n` + pre;
    parts.push({ inline: o.adjunto.imagen });
  }
  msgs.push({ role: "user", parts: [{ text: `${pre}${o.quien} dice: ${o.texto}` }, ...parts] });
  const pideLargo = /\b(resum\w*|explica\w*|detalle|a fondo|todo sobre|completo)\b/.test(sinTildes(o.texto));
  const req: AiRequest = {
    system: VOICE_PROMPT + VOZ_DISCORD,
    systemCompact: VOICE_PROMPT + VOZ_DISCORD,
    messages: msgs,
    tier: o.adjunto || pideLargo ? "smart" : "fast",
    reasoning: "low",
    maxTokens: pideLargo ? 900 : 500,
    temperature: 0.6,
    timeoutMs: 20000,
  };
  // con onText: el PC empieza a hablar con la primera frase mientras la IA sigue escribiendo
  const r = onText ? await generateStream(req, onText) : await generate(req);
  return { tipo: "respuesta", texto: paraHablar(r.text) || "Perdón, no alcancé a responder. ¿Me lo repites?", proveedor: r.provider };
}

/* ---------------- preparar una página para leerla en voz alta ---------------- */
const PREPARAR = `Vas a preparar UNA página de un documento para que una voz sintética la LEA EN VOZ ALTA a una estudiante de medicina.
Reglas:
- NO resumas ni cambies el contenido: todo lo clínico y lo que se enseña debe quedar (datos del paciente, antecedentes, examen físico, resultados, preguntas).
- QUITA lo que no se lee: encabezados y pies de página repetidos, nombre de la universidad/facultad/hospital, logos, códigos de curso, números de página, fechas de impresión, "página X de Y", URLs, marcas de agua.
- Convierte campos de formulario y tablas en frases naturales y fluidas: "Nombre: Juan Pérez / Edad: 45" → "Nombre: Juan Pérez, 45 años." Una tabla de laboratorio → "Hemoglobina 10,2 gramos por decilitro; leucocitos 12.500 por milímetro cúbico…".
- Une las líneas cortadas en oraciones completas, con puntuación correcta para que la voz no haga pausas raras.
- Escribe las abreviaturas y unidades como se dicen: HTA → hipertensión arterial, FC → frecuencia cardíaca, PA 120/80 mmHg → presión arterial 120 sobre 80 milímetros de mercurio, mg/dL → miligramos por decilitro, c/8h → cada 8 horas, VO → vía oral, Rx → radiografía. Si una abreviatura es ambigua, déjala.
- Sin markdown, viñetas, emojis ni comentarios tuyos. Responde SOLO el texto a leer. Si la página no tiene nada que leer (portada vacía, solo logos), responde solo: (nada).`;

async function prepararLectura(body: any): Promise<VozRespuesta> {
  const texto = str(body?.texto, 9000);
  if (texto.length < 30) return { tipo: "transcripcion", texto };
  const titulo = str(body?.titulo, 120);
  const pag = Number(body?.pagina) || 1;
  const total = Number(body?.total) || 1;
  const r = await generate({
    system: PREPARAR,
    systemCompact: PREPARAR,
    messages: [{ role: "user", parts: [{ text: `Documento: «${titulo}», página ${pag} de ${total}.${pag > 1 ? " (Las páginas anteriores ya se leyeron: no repitas el encabezado.)" : ""}\n"""\n${texto}\n"""` }] }],
    tier: "fast",
    reasoning: "low",
    maxTokens: Math.min(4000, Math.round(texto.length / 2.2) + 300),
    temperature: 0.2,
    timeoutMs: 25000,
  });
  const t = paraHablar(r.text);
  return { tipo: "transcripcion", texto: /^\(nada\)\.?$/i.test(t) ? "" : t };
}

export async function vozTask(body: any, onText?: (t: string) => void): Promise<VozRespuesta> {
  if (body?.modo === "preparar-lectura") return prepararLectura(body);
  if (body?.modo === "transcribir") {
    const im = body?.imagen;
    if (!im || typeof im.data !== "string" || !/^image\/(png|jpeg|webp)$/.test(im.mime) || im.data.length > 6_000_000) throw new TaskError(400, "Falta la imagen de la página.");
    return { tipo: "transcripcion", texto: await transcribir({ mime: im.mime, data: im.data }) };
  }
  const texto = str(body?.texto, 2000);
  const quien = str(body?.quien, 60) || "Sophia";
  if (!texto) throw new TaskError(400, "Falta lo que dijeron.");
  const q = sinTildes(texto);
  const historial = Array.isArray(body?.historial) ? body.historial : [];
  const adjunto0 = body?.adjunto && typeof body.adjunto === "object" ? { nombre: str(body.adjunto.nombre, 120) || "archivo", texto: str(body.adjunto.texto, 30000) } : undefined;
  if (QUIERE_CREAR.test(q)) return crear(texto, quien, adjunto0, historial);
  const verbo = QUIERE_ANOTAR.exec(q)?.[1] || "";
  if (/^(anota|apunta)/.test(verbo) || (verbo && /\b(cuaderno|apunte|apuntes|nota)\b/.test(q))) return anotar(texto, quien, historial);
  if (QUIERE_LEER.test(q) && !body?.adjunto) return leer(texto);
  const adj = body?.adjunto && typeof body.adjunto === "object" ? body.adjunto : undefined;
  return conversar(
    {
    texto,
    quien,
    historial: Array.isArray(body?.historial) ? body.historial : [],
    adjunto: adj ? { nombre: str(adj.nombre, 120) || "archivo", texto: str(adj.texto, 30000) || undefined, posicion: str(adj.posicion, 1600) || undefined, imagen: adj.imagen && /^image\/(png|jpeg|webp|gif)$/.test(adj.imagen.mime) && String(adj.imagen.data || "").length < 6_000_000 ? adj.imagen : undefined } : undefined,
    },
    onText,
  );
}
