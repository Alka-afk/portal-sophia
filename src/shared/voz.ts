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
import { docUrl, getDocMeta, readDocument, searchDocs, updateDoc } from "./biblioteca";
import { cfConfigured, screenshotHtml, screenshotPage } from "./cfBrowser";
import { mutateIndice, textoDePagina } from "./cuadernos";
import { agregarNota, anexarTexto, apunteUrl, buscarApunte, crearApunte, eliminarApunte, leerIndice, leerPaginas, materiaPedida, moverApunte } from "./cuadernosBuscar";
import { portalContext } from "./discord";
import { toBase64 } from "./discordApi";
import { findSection } from "./discordLibrary";

export type VozRespuesta =
  | { tipo: "respuesta"; texto: string; proveedor?: string; imagen?: { mime: string; data: string; nombre: string; titulo: string }; confirmar?: { accion: "eliminar"; id: string; titulo: string } }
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
async function anotar(texto: string, quien: string, historial: { rol: string; texto: string }[] = [], ip?: Interpretado, adjunto?: { nombre: string; texto?: string }): Promise<VozRespuesta> {
  const ix = await leerIndice();
  const p = plano(texto);
  const mat = ip ? materiaDe(ip.cuaderno, texto, ix.materias) : materiaPedida(texto, ix.materias);
  if (mat && ip?.usar === "generar") {
    const g = await generarContenido(ip, texto, quien, adjunto, historial);
    if (!g.contenido) return { tipo: "respuesta", texto: "No me salió el contenido. ¿Me lo pides de nuevo?" };
    const ap = ip.apunte ? buscarApunte(`${ip.apunte} ${mat.nombre}`, ix).apunte : null;
    const r = await anexarTexto({ cuaderno: mat.id, apunte: ap?.id, texto: g.contenido, autor: quien });
    return { tipo: "respuesta", texto: `Listo, lo agregué al final del apunte ${r.apunte.titulo} de ${r.materia.nombre}${g.fuente ? `, con lo de ${g.fuente.replace(/\.[a-z0-9]{2,5}$/i, "")}` : ""}.` };
  }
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
  let nota =
    ip && ip.usar === "ultima" && ultima
      ? ultima
      : ip?.contenido
        ? ip.contenido
        : dicho
          ? ultima
          : (corte >= 0 ? texto.slice(corte) : texto.replace(QUIERE_ANOTAR, "")).replace(/^[\s,.:;-]*(?:que|lo siguiente|esto)?[\s,.:;-]*/i, "").trim();
  if (nota.length < 2) return { tipo: "respuesta", texto: `¿Qué anoto en ${mat.nombre}? Dímelo de nuevo con la nota, por ejemplo: anota en ${mat.nombre} que el potasio sale en la fase tres.` };
  nota = nota.charAt(0).toUpperCase() + nota.slice(1);
  const r = await agregarNota({ cuaderno: mat.id, texto: nota, autor: quien });
  return { tipo: "respuesta", texto: `Listo, lo anoté en ${r.materia.nombre}, en el apunte ${r.apunte.titulo}${r.pagina > 1 ? `, página ${r.pagina}` : ""}.` };
}

/* ---------------- entender el pedido de escribir en los cuadernos ---------------- */
// Hablado sale de mil formas («en el cuaderno pruebaa1 agrega este apunte: …», «súbeme un apunte a fisio con…»):
// una IA rápida separa qué hacer, en qué cuaderno y qué escribir. Si la IA no responde, quedan las reglas de abajo.
export interface Interpretado {
  accion: "nuevo" | "agregar" | "eliminar" | "mover" | "ninguna";
  cuaderno: string;
  apunte: string; // qué apunte (para agregar / eliminar / mover): título, fecha o tema que dijo
  destino: string; // cuaderno al que mover
  titulo: string;
  contenido: string;
  usar: "dictado" | "ultima" | "generar";
  pedido: string; // qué quiere que Cinnabot haga (resumen, sacar la info de X, preguntas…)
  fuente: "archivo" | "documento" | "apunte" | "conversacion" | "conocimiento";
  documento: string; // nombre del documento / app / apunte de donde sacar la info
}
export const ESCRIBIR = /\b(anot\w*|apunt(a|alo|ame|ar)|agreg\w*|anad\w*|guard\w*|escrib\w*|pon|ponlo|ponle|ponme|poner|mete\w*|crea\w*|haz|hazme|hacer|arma\w*|genera\w*|sub\w*|deja\w*|borra\w*|elimina\w*|quita\w*|muev\w*|mueve\w*|mover|pasa\w*|cambia\w*|traslad\w*)\b/;
export const DE_CUADERNO = /\b(cuadernos?|apuntes?|notas?)\b/;

const INTERPRETAR = `Eres el intérprete de órdenes de voz para los Cuadernos (apuntes) de una estudiante de medicina. Te llega lo que dijo (transcrito, puede tener errores) y la lista de cuadernos.
Responde SOLO JSON:
{"accion":"nuevo|agregar|eliminar|mover|ninguna","cuaderno":"","apunte":"","destino":"","titulo":"","contenido":"","usar":"dictado|ultima|generar","pedido":"","fuente":"archivo|documento|apunte|conversacion|conocimiento","documento":""}
- accion: "nuevo" = crear/subir/hacer UN apunte nuevo · "agregar" = anotar/escribir dentro de un apunte o cuaderno que ya existe · "eliminar" = borrar un apunte · "mover" = pasar un apunte a otro cuaderno · "ninguna" = no pide nada de eso (pregunta, pide leer…).
- cuaderno: nombre EXACTO de la lista que más se parece ("prueba a 1" = "pruebaa1"); "" si no dijo. Para "mover", el cuaderno de ORIGEN si lo dijo.
- apunte: cómo identificó el apunte (título, fecha, tema: "de ayer", "el de Krebs"); "" si no dijo.
- destino: para "mover", nombre EXACTO del cuaderno de destino.
- titulo: solo si dijo cómo se llama el apunte nuevo; si no, "".
- usar:
  · "dictado": ella dicta el texto que hay que escribir → ponlo en "contenido" tal cual (sin la orden ni el nombre del cuaderno), arreglando solo puntuación.
  · "ultima": quiere guardar "eso", lo que Cinnabot acaba de decir/explicar.
  · "generar": le pide a Cinnabot que HAGA el contenido (un resumen, sacar cierta información de un documento, una lista, preguntas de repaso, explicar un tema…). Pon en "pedido" exactamente qué quiere (ej: "resumen del caso clínico", "la información sobre el tratamiento de la diabetes"), y deja "contenido" vacío.
- fuente (si usar = "generar"): "archivo" = el archivo que mandó al chat o lo que se estaba leyendo · "documento" = un documento de la biblioteca o una app del portal (lector, quiz…) · "apunte" = uno de sus apuntes · "conversacion" = lo que han hablado · "conocimiento" = no nombra fuente, de tu conocimiento médico.
- documento: el nombre del documento/app/apunte fuente si lo dijo (ej: "lector comparado documento 2", "pdf de bioquímica", "apunte de fisio de ayer").`;

async function interpretar(texto: string, materias: { nombre: string }[], o: { hayArchivo: boolean; ultima: string }): Promise<Interpretado | null> {
  const r = await generate({
    system: INTERPRETAR,
    systemCompact: INTERPRETAR,
    messages: [{ role: "user", parts: [{ text: `Cuadernos: ${JSON.stringify(materias.map((m) => m.nombre))}\nHay un archivo en el chat o leyéndose: ${o.hayArchivo ? "sí" : "no"}\n${o.ultima ? `Lo último que dijo Cinnabot: «${o.ultima.slice(0, 300)}»\n` : ""}Dijo: «${texto}»` }] }],
    tier: "fast",
    reasoning: "low",
    maxTokens: 1500,
    temperature: 0,
    timeoutMs: 12000,
  });
  const j = JSON.parse(/\{[\s\S]*\}/.exec(r.text)?.[0] || "null");
  if (!j || !["nuevo", "agregar", "eliminar", "mover", "ninguna"].includes(j.accion)) return null;
  return {
    accion: j.accion,
    cuaderno: str(j.cuaderno, 80),
    apunte: str(j.apunte, 120),
    destino: str(j.destino, 80),
    titulo: str(j.titulo, 80),
    contenido: str(j.contenido, 20000),
    usar: ["ultima", "generar"].includes(j.usar) ? j.usar : "dictado",
    pedido: str(j.pedido, 400),
    fuente: ["archivo", "documento", "apunte", "conversacion", "conocimiento"].includes(j.fuente) ? j.fuente : "conocimiento",
    documento: str(j.documento, 160),
  };
}

/* ---------------- Cinnabot arma el contenido (resumen, sacar información…) ---------------- */
const GENERAR_PROMPT = `Eres Cinnabot y vas a escribir en el CUADERNO de una estudiante de medicina exactamente lo que te pide.
Primera línea: "TITULO: <título corto>". Después el contenido en texto simple:
- Títulos de sección con "## ", puntos con "- ", frases claras. Sin introducciones, despedidas, tablas ni emojis.
- Haz EXACTAMENTE lo pedido: si pide un resumen, resume; si pide cierta información (ej. "el tratamiento", "los criterios"), saca SOLO eso; si pide preguntas, escribe preguntas con su respuesta.
- Si viene MATERIAL, básate en él (no inventes datos que no estén). Si no viene, usa conocimiento médico correcto.
- Largo según lo pedido (máx. ~800 palabras).`;

async function materialPara(ip: Interpretado, texto: string, adjunto?: { nombre: string; texto?: string }, historial: { rol: string; texto: string }[] = []): Promise<{ nombre: string; texto?: string; parte?: AiPart } | null> {
  if (ip.fuente === "conversacion") return { nombre: "la conversación", texto: historial.map((h) => `${h.rol === "bot" ? "Cinnabot" : ""} ${h.texto}`).join("\n") };
  if (ip.fuente === "archivo" && adjunto?.texto) return adjunto;
  if (ip.fuente === "apunte") {
    const r = await leerApunte(ip.documento || texto).catch(() => null);
    if (r?.tipo === "leer") return { nombre: r.titulo, texto: r.texto };
  }
  if (ip.fuente === "documento" || (ip.fuente === "archivo" && !adjunto?.texto)) {
    const q = ip.documento || texto;
    const v = await findSection(q).catch(() => null);
    if (v?.texto) return { nombre: `${v.app.nombre}, ${v.seccion}`, texto: textoLeible(v.texto) };
    const [d] = await searchDocs(q.replace(/\b(pdf|documento|archivo|biblioteca|de la|del|el|la)\b/gi, " "), 1).catch(() => []);
    if (d) {
      const usar = d.pdf ? (await getDocMeta(d.pdf)) || d : d;
      if (/^(application\/pdf|image\/)/.test(usar.tipo) && usar.size < 15_000_000) {
        const doc = await readDocument(usar.id);
        if (doc) return { nombre: usar.nombre, parte: { inline: { mime: usar.tipo.split(";")[0], data: toBase64(doc.bytes) } } };
      }
      if (/^text\//.test(usar.tipo)) {
        const doc = await readDocument(usar.id);
        if (doc) return { nombre: usar.nombre, texto: new TextDecoder().decode(doc.bytes) };
      }
    }
  }
  return adjunto?.texto ? adjunto : null;
}

async function generarContenido(ip: Interpretado, texto: string, quien: string, adjunto?: { nombre: string; texto?: string }, historial: { rol: string; texto: string }[] = []): Promise<{ titulo: string; contenido: string; fuente?: string }> {
  const mat = await materialPara(ip, texto, adjunto, historial);
  const parts: AiPart[] = [];
  let pre = "";
  if (mat?.texto) pre = `MATERIAL: «${mat.nombre}»\n"""\n${mat.texto.slice(0, 28000)}\n"""\n\n`;
  if (mat?.parte) (parts.push(mat.parte), (pre = `MATERIAL: «${mat.nombre}» (adjunto)\n\n`));
  const r = await generate({
    system: GENERAR_PROMPT,
    systemCompact: GENERAR_PROMPT,
    messages: [{ role: "user", parts: [{ text: `${pre}Pedido de ${quien}: ${ip.pedido || texto}\n(Lo que dijo: «${texto}»)` }, ...parts] }],
    tier: "smart",
    maxTokens: 2600,
    temperature: 0.3,
    timeoutMs: 45000,
  });
  const t = r.text.replace(/^```\w*\s*|```\s*$/g, "").trim();
  const m = /^\s*TITULO:\s*(.+)$/im.exec(t);
  return { titulo: (m?.[1] || "").replace(/[*#"«»]/g, "").trim().slice(0, 80), contenido: t.replace(/^\s*TITULO:.*$/im, "").trim(), fuente: mat?.nombre };
}

const materiaDe = (nombre: string, texto: string, materias: { id: string; nombre: string }[]) =>
  (nombre && (materias.find((m) => sinTildes(m.nombre) === sinTildes(nombre)) || materiaPedida(nombre, materias as any))) || materiaPedida(texto, materias as any);

/* ---------------- borrar y mover apuntes ---------------- */
function apuntePedido(ip: Interpretado, texto: string, ix: Awaited<ReturnType<typeof leerIndice>>) {
  const mat = ip.cuaderno ? materiaDe(ip.cuaderno, "", ix.materias) : null;
  // por título (aunque haya dicho mal el cuaderno)
  const t = sinTildes(ip.apunte || "").replace(/^(el|la|mi)\s+(apunte\s+)?(de\s+|del\s+|llamado\s+)?/, "").trim();
  if (t.length > 2) {
    const hits = ix.apuntes.filter((a) => sinTildes(a.titulo).includes(t) || (sinTildes(a.titulo).length > 3 && t.includes(sinTildes(a.titulo))));
    const hit = hits.find((a) => !mat || a.materiaId === mat.id) || hits[0];
    if (hit) return { apunte: hit, materia: mat, fecha: null, otros: [], motivo: "exacto" as const };
  }
  const desc = [ip.apunte, mat?.nombre].filter(Boolean).join(" ") || texto;
  return buscarApunte(`apunte ${desc}`, ix);
}

async function eliminar(ip: Interpretado, texto: string): Promise<VozRespuesta> {
  const ix = await leerIndice();
  const r = apuntePedido(ip, texto, ix);
  if (!r.apunte || (!ip.apunte && r.motivo !== "exacto" && !ip.cuaderno)) return { tipo: "respuesta", texto: "¿Qué apunte borro? Dime el cuaderno y el título o el día." };
  const mat = ix.materias.find((m) => m.id === r.apunte!.materiaId)?.nombre || "";
  return {
    tipo: "respuesta",
    texto: `¿Seguro que borro el apunte ${r.apunte.titulo}${mat ? ` de ${mat}` : ""}? Dime «sí, bórralo» para confirmar.`,
    confirmar: { accion: "eliminar", id: r.apunte.id, titulo: r.apunte.titulo },
  };
}

async function mover(ip: Interpretado, texto: string): Promise<VozRespuesta> {
  const ix = await leerIndice();
  const dest = ip.destino ? materiaDe(ip.destino, "", ix.materias) : null;
  if (!dest) return { tipo: "respuesta", texto: `¿A qué cuaderno lo muevo? Tienes ${ix.materias.map((m) => m.nombre).join(", ")}.` };
  const r = apuntePedido(ip, texto, ix);
  if (!r.apunte) return { tipo: "respuesta", texto: "No encontré ese apunte. Dime el cuaderno y el título o el día." };
  if (r.apunte.materiaId === dest.id) return { tipo: "respuesta", texto: `El apunte ${r.apunte.titulo} ya está en ${dest.nombre}.` };
  const de = ix.materias.find((m) => m.id === r.apunte!.materiaId)?.nombre || "";
  await moverApunte(r.apunte.id, dest.id);
  return { tipo: "respuesta", texto: `Listo, moví el apunte ${r.apunte.titulo}${de ? ` de ${de}` : ""} a ${dest.nombre}.` };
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

async function crear(texto: string, quien: string, adjunto?: { nombre: string; texto?: string }, historial: { rol: string; texto: string }[] = [], ip?: Interpretado): Promise<VozRespuesta> {
  const ix = await leerIndice();
  const mat = ip ? materiaDe(ip.cuaderno, texto, ix.materias) : materiaPedida(texto, ix.materias);
  if (!mat) return { tipo: "respuesta", texto: ix.materias.length ? `¿En qué cuaderno creo el apunte? Tienes ${ix.materias.map((m) => m.nombre).join(", ")}.` : "Todavía no tienes cuadernos en el portal. Crea uno y ahí hago el apunte." };
  const q = sinTildes(texto);
  let titulo = ip?.titulo || tituloPedido(texto);
  let contenido = "";
  const ultima = [...historial].reverse().find((h) => h.rol === "bot")?.texto || "";
  let deDonde = "";
  if (ip && ip.usar === "generar") {
    const g = await generarContenido(ip, texto, quien, adjunto, historial);
    contenido = g.contenido;
    titulo ||= g.titulo;
    if (g.fuente) deDonde = ` con lo de ${g.fuente.replace(/\.[a-z0-9]{2,5}$/i, "")}`;
  } else if (ip && ip.usar === "ultima" && ultima) contenido = ultima;
  else if (ip && ip.usar === "dictado" && ip.contenido) contenido = ip.contenido;
  else if (adjunto?.texto && (PIDE_RESUMEN.test(q))) {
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
    texto: contenido ? `Listo, creé el apunte ${r.apunte.titulo} en ${r.materia.nombre}${deDonde}${pags}. Ya lo puedes ver en el portal.` : `Listo, creé el apunte ${r.apunte.titulo} en ${r.materia.nombre}. Está vacío: dime qué le anoto.`,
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
- Puedes dejar un ESQUEMA como imagen en el chat de la llamada: si ayudaría verlo (un mecanismo, una clasificación, una comparación), ofrécelo al final con una frase corta («¿Te dejo un esquema en el chat?»). No lo dibujes tú en texto.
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

/* ---------------- archivo del chat → biblioteca (y al apunte) ---------------- */
const QUITAR_ORDEN = /\b(adjunt\w*|guarda\w*|sube\w*|agrega\w*|pon\w*|pega\w*|deja\w*|este|esta|ese|esa|el|la|archivo|documento|pdf|word|biblioteca|al|a|en|del|de|mi|tambien|y)\b/g;

async function archivoGuardado(body: any): Promise<VozRespuesta> {
  const id = str(body?.id, 40);
  const texto = str(body?.texto, 600);
  const doc = id ? await getDocMeta(id) : null;
  if (!doc) throw new TaskError(404, "No encontré el archivo en la biblioteca.");
  const pdf = doc.pdf ? await getDocMeta(doc.pdf) : null;
  const ix = await leerIndice();
  const mat = materiaPedida(texto, ix.materias);
  if (mat && !doc.materia) await updateDoc(doc.id, { materia: mat.nombre }).catch(() => {});
  const donde = mat ? ` de ${mat.nombre}` : "";
  const extra = doc.pdf || !/\.docx$/i.test(doc.nombre) ? "" : " Cuando lo abras en el portal se pasa a PDF.";
  if (!body?.adjuntar) return { tipo: "respuesta", texto: `Listo, guardé ${doc.nombre.replace(/\.[a-z0-9]+$/i, "")} en la biblioteca${donde}.${extra}` };
  // ¿a qué apunte?
  const pedido = sinTildes(texto).replace(QUITAR_ORDEN, " ").replace(/\s+/g, " ");
  const r = buscarApunte(`apunte ${pedido}`, ix);
  if (!r.apunte) return { tipo: "respuesta", texto: `Lo guardé en la biblioteca${donde}, pero no encontré ${mat ? `apuntes de ${mat.nombre}` : "a qué apunte adjuntarlo"}. Dime por ejemplo: adjúntalo al apunte de fisio de hoy.` };
  const a = r.apunte;
  const adj = { id: pdf?.id || doc.id, nombre: (pdf || doc).nombre };
  await mutateIndice((i) => {
    const x = i.apuntes.find((y) => y.id === a.id);
    if (x && !x.adjuntos.some((z) => z.id === adj.id || z.id === doc.id)) x.adjuntos = [...(x.adjuntos || []), adj];
  });
  const matA = ix.materias.find((m) => m.id === a.materiaId)?.nombre || "";
  return { tipo: "respuesta", texto: `Listo, lo guardé en la biblioteca y lo adjunté al apunte ${a.titulo}${matA ? ` de ${matA}` : ""}. Lo ves con el botón PDF del apunte.${extra}` };
}

/* ---------------- esquemas (imagen en el chat de la llamada) ---------------- */
export const QUIERE_ESQUEMA = /\b(esquema\w*|diagrama\w*|mapa conceptual|mapa mental|cuadro (resumen|comparativo|sinoptico)|dibuja\w*|grafica\w*|tabla comparativa)\b/;
const AFIRMA = /^(si|sii+|si porfa|si por favor|dale|ya|ok|okay|bueno|claro|si muestramelo|si hazlo|hazlo|muestramelo|por favor)\b/;

const ESQUEMA_PROMPT = `Arma un ESQUEMA visual para estudiar medicina. Responde SOLO JSON válido, sin texto extra:
{"titulo": "corto", "flujo": ["paso 1", "paso 2", "..."], "bloques": [{"titulo": "…", "puntos": ["…", "…"]}], "nota": "una línea clave (opcional)"}
- "flujo": solo si hay una secuencia o mecanismo (2 a 7 pasos de pocas palabras); si no, [].
- "bloques": 2 a 6 cajas con 2 a 5 puntos cortos cada una (máx. 12 palabras por punto).
- Español, contenido correcto y útil para estudiar.`;

const escH = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function htmlEsquema(e: { titulo?: string; flujo?: string[]; bloques?: { titulo?: string; puntos?: string[] }[]; nota?: string }): string {
  const colores = ["#7c3aed", "#0ea5e9", "#ec4899", "#10b981", "#f59e0b", "#6366f1"];
  const flujo = (e.flujo || []).filter(Boolean).slice(0, 8);
  const bloques = (e.bloques || []).filter((b) => b && (b.titulo || b.puntos?.length)).slice(0, 6);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;padding:28px;width:1100px;background:linear-gradient(135deg,#fdf4ff,#eff6ff);font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b}
h1{margin:0 0 18px;font-size:30px;color:#4c1d95;text-align:center}
.flujo{display:flex;align-items:stretch;justify-content:center;flex-wrap:wrap;gap:8px;margin:0 0 22px}
.paso{background:#fff;border:2px solid #a78bfa;border-radius:14px;padding:10px 14px;font-weight:600;font-size:17px;max-width:200px;text-align:center;box-shadow:0 2px 6px #0001;display:flex;align-items:center}
.flecha{display:flex;align-items:center;font-size:26px;color:#7c3aed;font-weight:700}
.grid{display:grid;grid-template-columns:repeat(${bloques.length <= 2 ? bloques.length || 1 : bloques.length === 4 ? 2 : 3},1fr);gap:16px}
.caja{background:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 3px 10px #0001;border-top:6px solid var(--c)}
.caja h2{margin:0 0 8px;font-size:20px;color:var(--c)}ul{margin:0;padding-left:20px}li{margin:4px 0;font-size:16.5px;line-height:1.35}
.nota{margin-top:20px;background:#fef3c7;border-left:6px solid #f59e0b;border-radius:10px;padding:10px 14px;font-size:17px;font-weight:600}
.pie{margin-top:14px;text-align:right;font-size:13px;color:#94a3b8}
</style></head><body><div id="esquema">
<h1>${escH(e.titulo || "Esquema")}</h1>
${flujo.length ? `<div class="flujo">${flujo.map((p, i) => `${i ? '<div class="flecha">→</div>' : ""}<div class="paso">${escH(p)}</div>`).join("")}</div>` : ""}
${bloques.length ? `<div class="grid">${bloques.map((b, i) => `<div class="caja" style="--c:${colores[i % colores.length]}"><h2>${escH(b.titulo || "")}</h2><ul>${(b.puntos || []).slice(0, 7).map((p) => `<li>${escH(p)}</li>`).join("")}</ul></div>`).join("")}</div>` : ""}
${e.nota ? `<div class="nota">💡 ${escH(e.nota)}</div>` : ""}
<div class="pie">🌸 Cinnabot</div></div></body></html>`;
}

async function esquema(texto: string, quien: string, historial: { rol: string; texto: string }[], adjunto?: { nombre: string; texto?: string }): Promise<VozRespuesta> {
  if (!cfConfigured()) return { tipo: "respuesta", texto: "Para dibujar esquemas falta configurar Cloudflare en el portal." };
  const ctx = historial.slice(-6).map((h) => `${h.rol === "bot" ? "Cinnabot" : "Persona"}: ${h.texto}`).join("\n");
  const r = await generate({
    system: ESQUEMA_PROMPT,
    systemCompact: ESQUEMA_PROMPT,
    messages: [{ role: "user", parts: [{ text: `${adjunto?.texto ? `[DOCUMENTO «${adjunto.nombre}»]\n${adjunto.texto.slice(0, 20000)}\n\n` : ""}${ctx ? `[CONVERSACIÓN RECIENTE]\n${ctx}\n\n` : ""}${quien} pide: ${texto}\n(Si pide «sí» o «muéstramelo», el esquema es del tema de la conversación.)` }] }],
    tier: "smart",
    maxTokens: 1200,
    temperature: 0.3,
    timeoutMs: 30000,
  });
  let e: any = null;
  try {
    e = JSON.parse(/\{[\s\S]*\}/.exec(r.text)?.[0] || "null");
  } catch {}
  if (!e || !(e.bloques?.length || e.flujo?.length)) return { tipo: "respuesta", texto: "No me salió el esquema esta vez. ¿Me lo pides de nuevo con el tema?" };
  const png = await screenshotHtml(htmlEsquema(e), "#esquema", 1100);
  const titulo = String(e.titulo || "Esquema").slice(0, 80);
  return { tipo: "respuesta", texto: `Listo, te dejé el esquema de ${titulo} en el chat de la llamada.`, imagen: { mime: "image/png", data: toBase64(png), nombre: "esquema.png", titulo } };
}

export async function vozTask(body: any, onText?: (t: string) => void): Promise<VozRespuesta> {
  if (body?.modo === "preparar-lectura") return prepararLectura(body);
  if (body?.modo === "archivo-guardado") return archivoGuardado(body);
  if (body?.modo === "confirmar" && body?.accion === "eliminar") {
    const a = await eliminarApunte(str(body.id, 40));
    return { tipo: "respuesta", texto: a ? `Listo, borré el apunte ${a.titulo}.` : "Ese apunte ya no estaba." };
  }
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
  const verbo = QUIERE_ANOTAR.exec(q)?.[1] || "";
  const reglaAnotar = /^(anota|apunta)/.test(verbo) || (verbo && /\b(cuaderno|apunte|apuntes|nota)\b/.test(q));
  if ((ESCRIBIR.test(q) && DE_CUADERNO.test(q)) || QUIERE_CREAR.test(q) || reglaAnotar) {
    const ix = await leerIndice().catch(() => null);
    const ultima = [...historial].reverse().find((h: any) => h?.rol === "bot")?.texto || "";
    const ip = ix ? await interpretar(texto, ix.materias, { hayArchivo: !!adjunto0?.texto, ultima }).catch(() => null) : null;
    if (ip?.usar === "generar" && (ip.accion === "nuevo" || ip.accion === "agregar")) onText?.("Va, lo preparo y te aviso. ");
    if (ip?.accion === "nuevo") return crear(texto, quien, adjunto0, historial, ip);
    if (ip?.accion === "agregar") return anotar(texto, quien, historial, ip, adjunto0);
    if (ip?.accion === "eliminar") return eliminar(ip, texto);
    if (ip?.accion === "mover") return mover(ip, texto);
    if (!ip) {
      // sin IA: reglas
      if (QUIERE_CREAR.test(q)) return crear(texto, quien, adjunto0, historial);
      if (reglaAnotar) return anotar(texto, quien, historial);
    }
  }
  const ofrecio = /\b(esquema|diagrama|mapa)\b/.test(sinTildes([...historial].reverse().find((h: any) => h?.rol === "bot")?.texto || ""));
  if (QUIERE_ESQUEMA.test(q) || (ofrecio && AFIRMA.test(q) && q.split(" ").length <= 5)) return esquema(texto, quien, historial, adjunto0);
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
