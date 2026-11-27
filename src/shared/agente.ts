/**
 * Chat de Cinnabot con acciones (ruta /api/cinnabot).
 *
 * Sophia escribe como en cualquier chat. Si el mensaje pide HACER algo (crear un apunte, un cuaderno,
 * preguntas, flashcards, anotar un examen, traer un archivo de la biblioteca, convertir el adjunto…),
 * un planificador chico elige las herramientas, el servidor las ejecuta y manda tarjetas al chat.
 * Al final Cinnabot responde en vivo, sabiendo qué se hizo.
 *
 * Responde NDJSON:
 *   {paso:{id,texto,estado}}  progreso de una acción ("haciendo" → "listo" | "error")
 *   {tarjeta:{tipo,…}}         resultado para mostrar (apunte, banco, flashcards, archivos…)
 *   {cliente:{h,a}}            acción que hace el navegador (convertir, guardar en la biblioteca, abrir una sección…)
 *   {d:"texto"}                la respuesta, de a poco
 *   {done:true,provider,model} | {error}
 *
 * Corre igual en la Edge Function y en Express (sin APIs de Node).
 */
import { generate, generateStream, parseJsonLoose, type AiRequest } from "./ai/ai";
import { chatRequest, conMemoria, generateImageTask } from "./ai/tasks";
import { normalize } from "./search";
import { loadIndice, mutateIndice, uid, type Materia as Cuaderno } from "./cuadernos";
import { anexarTexto, apunteUrl, buscarApunte, crearApunte, materiaPedida } from "./cuadernosBuscar";
import { searchDocs } from "./biblioteca";
import { libraryTask } from "./library";
import { guardarBanco, nuevoBanco, normalizarPregunta, type Pregunta } from "./preguntas";
import { cargarSemestre, guardarSemestre, CLAVES_COLOR, COLORES, eventosDelDia, iconoPara, materiaParecida, nuevoId, proximosExamenes, sumarDias, diasEntre, DIAS, type Semestre } from "./semestre";
import { prepararExamen } from "./semestreEstudio";
import { loadGrades, loadSpace, localNow, scheduleSummary, subjectLine } from "./sophiaData";
import { olvidar, queSabes } from "./memoriaSophia";
import { AREAS, MALLA, cargarProgreso, contextoMalla, creditosDe, estadoDe, resumenCarrera } from "./malla";

/* ------------------------------ catálogo ------------------------------ */
export type Donde = "servidor" | "cliente";
export interface Herramienta {
  id: string;
  donde: Donde;
  /** cuándo usarla y qué argumentos lleva (lo lee el planificador) */
  desc: string;
  /** texto de la tarjeta de progreso */
  paso: string;
}
export const HERRAMIENTAS: Herramienta[] = [
  { id: "crear_apunte", donde: "servidor", paso: "Escribiendo el apunte en tu cuaderno", desc: 'Crea un apunte NUEVO en un cuaderno (los apuntes a mano del portal). a: {"cuaderno":"nombre del cuaderno/materia","titulo":"…","tema":"de qué trata","desde":"adjunto|conversacion|tema"}' },
  { id: "agregar_a_apunte", donde: "servidor", paso: "Agregando al apunte", desc: 'Agrega texto al final de un apunte que YA existe. a: {"cuaderno":"…","tema":"qué agregar","desde":"adjunto|conversacion|tema"}' },
  { id: "buscar_apunte", donde: "servidor", paso: "Buscando en tus cuadernos", desc: 'Busca apuntes de sus cuadernos (por materia, fecha o tema). a: {"consulta":"…"}' },
  { id: "crear_cuaderno", donde: "servidor", paso: "Creando el cuaderno", desc: 'Crea un cuaderno nuevo (una materia en Cuadernos). a: {"nombre":"…"}' },
  { id: "apunte_medico", donde: "servidor", paso: "Redactando el apunte para Apuntes Médicos", desc: 'Crea una nota escrita en la sección Apuntes Médicos (texto, no cuaderno). a: {"titulo":"…","materia":"…","tema":"…","desde":"adjunto|conversacion|tema"}' },
  { id: "buscar_biblioteca", donde: "servidor", paso: "Buscando en tu biblioteca", desc: 'Trae archivos/PDF/Word que subió a su Biblioteca. a: {"consulta":"…"}' },
  { id: "crear_preguntas", donde: "servidor", paso: "Armando las preguntas", desc: 'Crea preguntas de selección múltiple (quiz, test, examen de práctica, casos clínicos) y las guarda como banco en Preguntas. a: {"tema":"…","cantidad":8,"desde":"adjunto|conversacion|tema"}' },
  { id: "flashcards", donde: "servidor", paso: "Haciendo flashcards", desc: 'Crea flashcards para memorizar. a: {"tema":"…","cantidad":8,"desde":"adjunto|conversacion|tema"}' },
  { id: "ver_horario", donde: "servidor", paso: "Mirando tu horario", desc: 'Muestra sus clases, exámenes y recordatorios. a: {"cuando":"hoy|manana|semana"}' },
  { id: "ver_notas", donde: "servidor", paso: "Revisando tus notas", desc: 'Muestra notas y cuánto le falta para pasar. a: {"materia":"(opcional)"}' },
  { id: "agregar_examen", donde: "servidor", paso: "Anotando el examen en Mi semestre", desc: 'Anota un examen/evaluación con fecha en Mi semestre. a: {"materia":"…","titulo":"Parcial 1","fecha":"YYYY-MM-DD","peso":20,"temas":"qué entra","hora":"HH:MM opcional"}' },
  { id: "agregar_recordatorio", donde: "servidor", paso: "Guardando el recordatorio", desc: 'Recordatorio en Mi semestre (no examen). a: {"texto":"…","fecha":"YYYY-MM-DD","hora":"HH:MM opcional"}' },
  { id: "preparar_examen", donde: "servidor", paso: "Preparando material para tu examen", desc: 'Prepara guía y preguntas para un examen ya anotado en Mi semestre. a: {"materia":"…"}' },
  { id: "ver_malla", donde: "servidor", paso: "Mirando tu malla curricular", desc: 'Su carrera (malla de Medicina UPB, 13 semestres): en qué semestre va, créditos aprobados, qué materias tiene un semestre y qué se le viene. a: {"semestre":"actual|siguiente|<número>"}' },
  { id: "articulos", donde: "servidor", paso: "Buscando artículos científicos", desc: 'Busca artículos médicos/científicos (Europe PMC, PubMed). a: {"consulta":"en inglés si se puede"}' },
  { id: "generar_imagen", donde: "servidor", paso: "Dibujando la ilustración", desc: 'Genera una ilustración médica nueva con IA. a: {"descripcion":"…"}' },
  { id: "memoria", donde: "servidor", paso: "Revisando lo que sé de ti", desc: 'Lo que Cinnabot recuerda de ella, u olvidar algo. a: {"accion":"ver|olvidar","que":"…"}' },
  { id: "convertir", donde: "cliente", paso: "Convirtiendo el archivo", desc: 'Convierte el ARCHIVO ADJUNTO a otro formato (pdf, png, jpg, webp, txt). Solo si hay adjunto. a: {"formato":"pdf|png|jpg|webp|txt"}' },
  { id: "guardar_biblioteca", donde: "cliente", paso: "Guardando en tu biblioteca", desc: 'Guarda el ARCHIVO ADJUNTO en su Biblioteca. a: {"materia":"…"}' },
  { id: "buscar_imagenes", donde: "cliente", paso: "Buscando imágenes", desc: 'Busca fotos/diagramas reales ya existentes (Wikimedia). a: {"consulta":"en inglés"}' },
  { id: "abrir", donde: "cliente", paso: "Abriendo la sección", desc: 'Abre una sección del portal. a: {"seccion":"semestre|cuadernos|apuntes|biblioteca|preguntas|apps|hub|perfil"}' },
];
const POR_ID = new Map(HERRAMIENTAS.map((h) => [h.id, h]));
export const esHerramienta = (id: string) => POR_ID.has(id);

/** ¿El mensaje parece pedir una acción? (si no, se responde directo, sin gastar el planificador) */
export const PIDE_ACCION =
  /\b(crea\w*|haz\w*|hace\w*|hacer|genera\w*|arma\w*|prepar\w*|agreg\w*|anad\w*|anot\w*|apunt\w*|guard\w*|sub(?:ir|elo|ela|ilo|ila)|busc\w*|encuentr\w*|tra[ei]\w*|muestr\w*|mostr\w*|abr[ei]\w*|abre|convier\w*|convert\w*|pasa\w*\s+a|transform\w*|exporta\w*|cuaderno\w*|apunte\w*|flash\s?cards?|tarjetas|quiz\w*|preguntas|test|simulacro|examen\w*|parcial\w*|certamen\w*|recordatorio\w*|recuerdame|horario|clases?|notas?|promedio|cuanto me falta|articulo\w*|paper\w*|pubmed|imagen\w*|ilustra\w*|dibuj\w*|foto\w*|biblioteca|archivo\w*|pdf|word|docx|olvida\w*|que sabes|malla|carrera|creditos?|se me viene|que me falta|semestres?)\b/;

/* ------------------------------ utilidades ------------------------------ */
const s = (v: unknown, max = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const entero = (v: unknown, min: number, max: number, def: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const fechaOk = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : "");
const horaOk = (v: unknown) => (/^\d{1,2}:\d{2}$/.test(String(v)) ? String(v).padStart(5, "0") : undefined);

export interface MensajeChat {
  role: "user" | "assistant";
  content: string;
  extractedText?: string;
  fileName?: string;
  fileType?: string;
  imageBase64?: string;
  imageMime?: string;
  sourcesContext?: string;
}
export interface PedidoAgente {
  messages: MensajeChat[];
  topic?: string;
  highThinking?: boolean;
  reference?: string;
  /** acción elegida en el menú «/» (el planificador la usa sí o sí) */
  herramienta?: string;
  /** archivo adjunto del último mensaje (el archivo en sí queda en el navegador) */
  adjunto?: { nombre: string; tipo: string; size?: number };
}
export interface Accion {
  h: string;
  a: Record<string, any>;
}
export type Enviar = (o: unknown) => void;

const ultimoUsuario = (b: PedidoAgente) => [...(b.messages || [])].reverse().find((m) => m?.role !== "assistant");
const ultimaRespuesta = (b: PedidoAgente) => [...(b.messages || [])].slice(0, -1).reverse().find((m) => m?.role === "assistant");

/** Material para redactar: el adjunto, la conversación o solo el tema. */
function material(b: PedidoAgente, desde: unknown, tema: string): { texto: string; origen: string } {
  const u = ultimoUsuario(b);
  const adj = (u?.extractedText || "").trim();
  const conv = (ultimaRespuesta(b)?.content || "").trim();
  const d = String(desde || "");
  if ((d === "adjunto" || (!d && adj)) && adj) return { texto: adj.slice(0, 24000), origen: `el archivo «${u?.fileName || b.adjunto?.nombre || "adjunto"}»` };
  if ((d === "conversacion" || (!d && !tema)) && conv) return { texto: conv.slice(0, 12000), origen: "lo que conversamos" };
  const fuentes = (u?.sourcesContext || "").trim();
  return { texto: fuentes.slice(0, 7000), origen: fuentes ? "tus fuentes del portal" : "conocimiento médico de Cinnabot" };
}

const PROMPT_REDACTAR = `Eres Cinnabot, el tutor de medicina de Sophia (estudiante de medicina en Colombia).
Escribe material de estudio en español, claro y bonito, en Markdown: títulos con ##, viñetas cortas, **negritas** para lo clave,
una tabla si compara cosas, y al final "## Perlas clínicas" con 3-5 puntos para el examen.
Sin saludos ni despedidas: solo el contenido. Si te dan MATERIAL, básate en él (no inventes datos que contradigan el material).`;

async function redactar(tema: string, mat: { texto: string; origen: string }, largo: "corto" | "normal" = "normal"): Promise<string> {
  const r = await generate({
    system: PROMPT_REDACTAR,
    messages: [{ role: "user", parts: [{ text: `TEMA: ${tema || "lo más importante del material"}\nLargo: ${largo === "corto" ? "breve (media página)" : "1-2 páginas"}\n${mat.texto ? `\n[MATERIAL: ${mat.origen}]\n${mat.texto}\n[FIN DEL MATERIAL]` : ""}` }] }],
    tier: "smart",
    maxTokens: largo === "corto" ? 1200 : 3000,
    temperature: 0.4,
    timeoutMs: 45000,
  });
  const t = (r.text || "").trim();
  if (t.length < 40) throw new Error("La IA no alcanzó a escribir el contenido.");
  return t;
}

/* ------------------------------ planificador ------------------------------ */
export const PROMPT_PLAN = `Eres el planificador del chat de Cinnabot, el asistente de estudio de Sophia (estudiante de medicina).
Decides si su ÚLTIMO mensaje pide HACER algo en el portal y con qué herramientas. Responde SOLO JSON:
{"acciones":[{"h":"id_herramienta","a":{...}}]}
Reglas:
- Si solo pregunta, conversa o pide una explicación, responde {"acciones":[]} (Cinnabot contesta solo).
- "Explícame X" NO es crear apunte. Crear apunte/flashcards/preguntas solo si lo pide.
- Máximo 3 acciones, en orden. No inventes herramientas.
- Si hay ADJUNTO y pide "hazme un resumen/apunte/preguntas de esto", usa "desde":"adjunto". Si dice "de esto/lo que me explicaste" sin adjunto, "desde":"conversacion".
- Fechas en formato YYYY-MM-DD, calculadas desde HOY. "el martes" = el próximo martes.
- Para cuadernos y materias usa el nombre más parecido de las listas; si nombra uno que no existe, usa su nombre tal cual.
HERRAMIENTAS:
`;

export async function planificar(b: PedidoAgente, ctx: { hoy: string; dia: string; cuadernos: string[]; materias: string[] }): Promise<Accion[]> {
  const u = ultimoUsuario(b);
  const texto = s(u?.content, 1500);
  const forzada = b.herramienta && POR_ID.has(b.herramienta) ? b.herramienta : "";
  if (!forzada && !PIDE_ACCION.test(normalize(texto)) && !b.adjunto) return [];
  const previo = (b.messages || [])
    .slice(-5, -1)
    .map((m) => `${m.role === "assistant" ? "Cinnabot" : "Sophia"}: ${s(m.content, 220)}`)
    .join("\n");
  const r = await generate({
    system: PROMPT_PLAN + HERRAMIENTAS.map((h) => `- ${h.id}: ${h.desc}`).join("\n"),
    messages: [
      {
        role: "user",
        parts: [
          {
            text:
              `HOY: ${ctx.hoy} (${ctx.dia})\n` +
              `CUADERNOS: ${ctx.cuadernos.join(", ") || "(ninguno)"}\n` +
              `MATERIAS DEL SEMESTRE: ${ctx.materias.join(", ") || "(ninguna)"}\n` +
              (b.adjunto ? `ADJUNTO: ${b.adjunto.nombre} (${b.adjunto.tipo || "?"})\n` : "ADJUNTO: no hay\n") +
              (previo ? `\nCONVERSACIÓN RECIENTE:\n${previo}\n` : "") +
              (forzada ? `\nSophia eligió la acción "${forzada}" en el menú: úsala sí o sí (completa sus argumentos).\n` : "") +
              `\nÚLTIMO MENSAJE DE SOPHIA:\n${texto || "(solo mandó el adjunto)"}`,
          },
        ],
      },
    ],
    json: true,
    tier: "fast",
    maxTokens: 500,
    temperature: 0.1,
    timeoutMs: 15000,
  });
  const j = parseJsonLoose<any>(r.text || "", {});
  let acciones: Accion[] = (Array.isArray(j?.acciones) ? j.acciones : [])
    .map((x: any) => ({ h: String(x?.h || x?.herramienta || ""), a: x?.a && typeof x.a === "object" ? x.a : {} }))
    .filter((x: Accion) => POR_ID.has(x.h))
    .slice(0, 3);
  if (forzada && !acciones.some((x) => x.h === forzada)) acciones = [{ h: forzada, a: { tema: texto, consulta: texto, nombre: texto, descripcion: texto } }, ...acciones].slice(0, 3);
  // sin adjunto no hay nada que convertir ni guardar
  if (!b.adjunto) acciones = acciones.filter((x) => x.h !== "convertir" && x.h !== "guardar_biblioteca");
  return acciones;
}

/* ------------------------------ herramientas del servidor ------------------------------ */
export interface Hecho {
  /** lo que lee Cinnabot para responder */
  resultado: string;
  tarjeta?: Record<string, any>;
  ok: boolean;
}
type Ctx = { b: PedidoAgente; hoy: string; enviar: Enviar };

const COLORES_CUADERNO = ["#4db6f2", "#ff8fc3", "#a78bfa", "#34d399", "#fbbf24", "#fb7185", "#22d3ee", "#f97316"];

async function cuadernoPara(nombre: string, crear: boolean): Promise<{ c: Cuaderno | null; nuevo: boolean; todos: Cuaderno[] }> {
  const ix = await loadIndice();
  const n = s(nombre, 60);
  const c = (n && (ix.materias.find((m) => normalize(m.nombre) === normalize(n)) || materiaPedida(n, ix.materias))) || null;
  if (c || !crear || !n) return { c, nuevo: false, todos: ix.materias };
  const nuevo: Cuaderno = { id: uid(), nombre: n.charAt(0).toUpperCase() + n.slice(1), icono: iconoPara(n, ix.materias.length), color: COLORES_CUADERNO[ix.materias.length % COLORES_CUADERNO.length] };
  const out = await mutateIndice((i) => void i.materias.push(nuevo));
  return { c: nuevo, nuevo: true, todos: out.materias };
}

const elegirCuaderno = (todos: Cuaderno[], pedido: string, que: string): Hecho => ({
  ok: false,
  resultado: todos.length ? `Falta saber en qué cuaderno. Sus cuadernos: ${todos.map((m) => m.nombre).join(", ")}. Pregúntale cuál.` : "No tiene cuadernos todavía; ofrécele crear uno.",
  tarjeta: {
    tipo: "elegir",
    pregunta: todos.length ? `¿En qué cuaderno guardo ${que}?` : "Todavía no tienes cuadernos. ¿Creo uno?",
    opciones: (todos.length ? todos.slice(0, 8).map((m) => ({ etiqueta: `${m.icono} ${m.nombre}`, enviar: `${pedido} en el cuaderno ${m.nombre}` })) : []).concat([{ etiqueta: "➕ Cuaderno nuevo…", enviar: "/cuaderno " }]),
  },
});

async function hCrearApunte({ b, a }: Ctx & { a: any }, anexar: boolean): Promise<Hecho> {
  const tema = s(a.tema || a.titulo, 200);
  const { c, nuevo, todos } = await cuadernoPara(a.cuaderno, !anexar);
  if (!c) return elegirCuaderno(todos, anexar ? `Agrega ${tema || "esto"} a mi apunte` : `Crea un apunte de ${tema || "esto"}`, "el apunte");
  const mat = material(b, a.desde, tema);
  const texto = await redactar(tema, mat);
  const r = anexar
    ? await anexarTexto({ cuaderno: c.id, texto, autor: "Cinnabot" })
    : await crearApunte({ cuaderno: c.id, titulo: s(a.titulo, 80) || tema.slice(0, 80) || undefined, texto, autor: "Cinnabot", origen: "☁️ Escrito por Cinnabot en el chat" });
  return {
    ok: true,
    resultado: `${r.creado ? "Creé el apunte" : "Agregué al apunte"} «${r.apunte.titulo}» en el cuaderno ${c.nombre}${nuevo ? " (cuaderno nuevo)" : ""}, basado en ${mat.origen}. Tiene ${r.apunte.paginas.length} página(s).`,
    tarjeta: { tipo: "apunte", id: r.apunte.id, titulo: r.apunte.titulo, cuaderno: c.nombre, icono: c.icono, color: c.color, nuevoCuaderno: nuevo, creado: r.creado, paginas: r.apunte.paginas.length, url: r.url, vista: texto.slice(0, 600), origen: mat.origen },
  };
}

async function hBuscarApunte({ a }: { a: any }): Promise<Hecho> {
  const ix = await loadIndice();
  const q = s(a.consulta || a.tema, 200);
  const f = buscarApunte(q, ix);
  const lista = (f.apunte ? [f.apunte, ...f.otros] : f.otros).slice(0, 8);
  const items = lista.map((x) => {
    const m = ix.materias.find((y) => y.id === x.materiaId);
    return { id: x.id, titulo: x.titulo, cuaderno: m?.nombre || "", icono: m?.icono || "📓", fecha: x.actualizado || x.creado, url: apunteUrl(x) };
  });
  return {
    ok: true,
    resultado: items.length ? `${f.motivo === "exacto" ? "Encontré" : f.motivo === "sin-fecha" ? "No hay apuntes de esa fecha; los más recientes son" : "No calzó exacto; los más recientes son"} ${items.length} apunte(s): ${items.map((i) => `«${i.titulo}» (${i.cuaderno})`).join(", ")}.` : `No encontré apuntes para «${q}». Cuadernos: ${ix.materias.map((m) => m.nombre).join(", ") || "ninguno"}.`,
    tarjeta: { tipo: "apuntes", consulta: q, items },
  };
}

async function hCrearCuaderno({ a }: { a: any }): Promise<Hecho> {
  const nombre = s(a.nombre || a.tema, 50);
  if (!nombre) return { ok: false, resultado: "Falta el nombre del cuaderno: pregúntaselo." };
  const { c, nuevo } = await cuadernoPara(nombre, true);
  return {
    ok: true,
    resultado: nuevo ? `Creé el cuaderno «${c!.nombre}».` : `El cuaderno «${c!.nombre}» ya existía; no hice otro.`,
    tarjeta: { tipo: "cuaderno", nombre: c!.nombre, icono: c!.icono, color: c!.color, nuevo },
  };
}

async function hApunteMedico({ b, a }: Ctx & { a: any }): Promise<Hecho> {
  const tema = s(a.tema || a.titulo, 200);
  const mat = material(b, a.desde, tema);
  const contenido = await redactar(tema, mat);
  const titulo = s(a.titulo, 90) || tema.slice(0, 90) || "Apunte de Cinnabot";
  return {
    ok: true,
    resultado: `Escribí la nota «${titulo}» y quedó guardada en Apuntes Médicos (basada en ${mat.origen}).`,
    tarjeta: { tipo: "apunte_medico", id: "am-" + uid(), titulo, materia: s(a.materia, 60) || s(b.topic, 60) || "General", tags: ["Cinnabot"], contenido: contenido.slice(0, 16000) },
  };
}

async function hBiblioteca({ a }: { a: any }): Promise<Hecho> {
  const q = s(a.consulta || a.tema, 160);
  const docs = (await searchDocs(q, 8)).filter((d) => !d.desde);
  const items = docs.map((d) => ({ id: d.id, nombre: d.nombre, tipo: d.tipo, size: d.size, materia: d.materia, resumen: s(d.resumen, 220), pdf: d.pdf }));
  return {
    ok: true,
    resultado: items.length ? `En su biblioteca hay ${items.length} archivo(s) para «${q}»: ${items.map((i) => `${i.nombre}${i.resumen ? ` (${i.resumen.slice(0, 90)})` : ""}`).join("; ")}.` : `No hay archivos para «${q}» en su biblioteca.`,
    tarjeta: { tipo: "archivos", consulta: q, items },
  };
}

const PROMPT_PREGUNTAS = `Eres Cinnabot, examinador de medicina de Sophia. Crea preguntas de selección múltiple estilo examen (casos clínicos cortos cuando sirva).
Responde SOLO JSON: {"preguntas":[{"q":"enunciado","o":["A) …","B) …","C) …","D) …"],"c":["B"],"t":"subtema","p":"pista corta","m":"por qué es la correcta y por qué no las otras (2-3 líneas)"}]}
4 opciones, una correcta, en español. Si hay MATERIAL, pregunta sobre él.`;

async function hPreguntas({ b, a }: Ctx & { a: any }): Promise<Hecho> {
  const tema = s(a.tema, 160) || s(b.topic, 120) || "Medicina general";
  const n = entero(a.cantidad, 3, 20, 8);
  const mat = material(b, a.desde, tema);
  const r = await generate({
    system: PROMPT_PREGUNTAS,
    messages: [{ role: "user", parts: [{ text: `TEMA: ${tema}\nCANTIDAD: ${n}\n${mat.texto ? `\n[MATERIAL: ${mat.origen}]\n${mat.texto}\n[FIN]` : ""}` }] }],
    json: true,
    tier: "smart",
    maxTokens: Math.min(8000, 450 * n + 600),
    temperature: 0.5,
    timeoutMs: 50000,
  });
  const j = parseJsonLoose<any>(r.text || "", {});
  const qs: Pregunta[] = (Array.isArray(j?.preguntas) ? j.preguntas : [])
    .map((x: any, i: number) => normalizarPregunta({ ...x, t: x?.t || tema, flag: undefined }, i + 1))
    .filter((x: Pregunta | null): x is Pregunta => !!x && x.c.length > 0)
    .map((q: Pregunta) => ({ ...q, flag: undefined }));
  if (!qs.length) throw new Error("La IA no devolvió preguntas.");
  const banco = nuevoBanco(`☁️ ${tema.slice(0, 60)}`, s(b.topic, 60) || tema.slice(0, 60), "☁️", "ia");
  banco.preguntas = qs;
  banco.estado = "publicado";
  await guardarBanco(banco);
  return {
    ok: true,
    resultado: `Armé ${qs.length} preguntas sobre ${tema} (basadas en ${mat.origen}) y las guardé como banco en Preguntas. Las puede responder aquí mismo en la tarjeta.`,
    tarjeta: { tipo: "banco", id: banco.id, titulo: banco.titulo, n: qs.length, preguntas: qs.slice(0, 20).map((q) => ({ q: q.q, o: q.o, c: q.c, m: q.m, p: q.p, t: q.t })) },
  };
}

async function hFlashcards({ b, a }: Ctx & { a: any }): Promise<Hecho> {
  const tema = s(a.tema, 160) || s(b.topic, 120) || "Medicina general";
  const n = entero(a.cantidad, 3, 20, 8);
  const mat = material(b, a.desde, tema);
  const r = await generate({
    system: `Eres Cinnabot. Crea flashcards de alto rendimiento para una estudiante de medicina. Responde SOLO JSON: {"flashcards":[{"f":"frente: pregunta o concepto","a":"reverso: respuesta precisa y corta","m":"mnemotecnia (opcional)"}]} En español.`,
    messages: [{ role: "user", parts: [{ text: `TEMA: ${tema}\nCANTIDAD: ${n}\n${mat.texto ? `\n[MATERIAL: ${mat.origen}]\n${mat.texto}\n[FIN]` : ""}` }] }],
    json: true,
    tier: "smart",
    maxTokens: Math.min(5000, 220 * n + 400),
    temperature: 0.5,
    timeoutMs: 40000,
  });
  const j = parseJsonLoose<any>(r.text || "", {});
  const items = (Array.isArray(j?.flashcards) ? j.flashcards : Array.isArray(j) ? j : [])
    .map((x: any) => ({ f: s(x?.f || x?.question || x?.frente, 400), a: s(x?.a || x?.answer || x?.reverso, 700), m: s(x?.m || x?.mnemonic, 200) || undefined }))
    .filter((x: any) => x.f && x.a)
    .slice(0, 20);
  if (!items.length) throw new Error("La IA no devolvió flashcards.");
  return { ok: true, resultado: `Hice ${items.length} flashcards de ${tema}; están en la tarjeta para girarlas.`, tarjeta: { tipo: "flashcards", tema, items } };
}

async function hHorario({ a, hoy }: Ctx & { a: any }): Promise<Hecho> {
  const cuando = /seman/.test(String(a.cuando)) ? "semana" : /mana/.test(normalize(String(a.cuando || ""))) ? "manana" : "hoy";
  const { sem } = await cargarSemestre().catch(() => ({ sem: null as Semestre | null }));
  const texto = await loadSpace()
    .then((d) => scheduleSummary(d, localNow()))
    .catch(() => null);
  const resumen = texto ? (cuando === "semana" ? texto.semana : cuando === "manana" ? texto.manana : `${texto.ahora}\n${texto.hoy}`) + (texto.recordatorios ? `\n${texto.recordatorios}` : "") : "";
  let dias: any[] = [];
  if (sem && sem.materias.length) {
    const fechas = cuando === "semana" ? Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)) : [cuando === "manana" ? sumarDias(hoy, 1) : hoy];
    dias = fechas.map((f) => {
      const d = new Date(f + "T12:00:00Z").getUTCDay();
      const clases = sem.clases
        .filter((c) => c.dia === d)
        .map((c) => {
          const m = sem.materias.find((x) => x.id === c.materiaId);
          return { hora: c.inicio, fin: c.fin, texto: `${m?.nombre || "Clase"}${c.titulo ? ` · ${c.titulo}` : ""}`, lugar: c.lugar, tipo: "clase", color: COLORES[c.color || m?.color || "cielo"]?.texto || "#0369a1" };
        });
      const ev = eventosDelDia(sem, f).map((e) => ({ hora: e.hora, texto: e.texto, tipo: e.tipo, color: e.tipo === "examen" ? "#e11d48" : "#7c3aed" }));
      return { fecha: f, etiqueta: `${DIAS[d]} ${Number(f.slice(8))}`, eventos: [...clases, ...ev].sort((x, y) => (x.hora || "99").localeCompare(y.hora || "99")) };
    });
  }
  return { ok: true, resultado: resumen || "No encontré horario cargado.", tarjeta: { tipo: "horario", cuando, dias, texto: dias.length ? "" : resumen.slice(0, 1500) } };
}

async function hNotas({ a }: { a: any }): Promise<Hecho> {
  const { materias } = await loadGrades();
  const q = normalize(s(a.materia, 60));
  const lista = q ? materias.filter((m) => normalize(m.materia).includes(q) || q.includes(normalize(m.materia).split(" ")[0])) : materias;
  const usar = lista.length ? lista : materias;
  return {
    ok: true,
    resultado: usar.length ? usar.map(subjectLine).join("\n\n") : "No hay notas cargadas.",
    tarjeta: { tipo: "notas", items: usar.slice(0, 12).map((m) => ({ materia: m.materia, promedio: m.promedio, necesita: m.necesita, estado: m.estado, pesoEvaluado: m.pesoEvaluado, pendientes: m.evals.filter((e) => e.nota === null).length })) },
  };
}

async function hExamen({ a, hoy }: Ctx & { a: any }): Promise<Hecho> {
  const fecha = fechaOk(a.fecha);
  const nombre = s(a.materia, 60);
  if (!fecha || !nombre) return { ok: false, resultado: `Para anotar el examen falta ${!nombre ? "la materia" : "la fecha"}: pregúntaselo.` };
  const { sem } = await cargarSemestre();
  let m = materiaParecida(sem.materias, nombre);
  const nueva = !m;
  if (!m) {
    m = { id: nuevoId(), nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1), color: CLAVES_COLOR[sem.materias.length % CLAVES_COLOR.length], icono: iconoPara(nombre, sem.materias.length) };
    sem.materias.push(m);
  }
  const ev = { id: nuevoId(), materiaId: m.id, titulo: s(a.titulo, 60) || "Examen", peso: entero(a.peso, 0, 100, 0), nota: null, fecha, hora: horaOk(a.hora), temas: s(a.temas, 400) || undefined };
  sem.evaluaciones.push(ev);
  await guardarSemestre(sem);
  const faltan = diasEntre(hoy, fecha);
  return {
    ok: true,
    resultado: `Anoté «${ev.titulo}» de ${m.nombre}${nueva ? " (materia nueva)" : ""} el ${fecha}${ev.hora ? ` a las ${ev.hora}` : ""}, vale ${ev.peso} %${ev.peso ? "" : " (no dijo cuánto vale: pregúntale)"}. Faltan ${faltan} días; desde 7 días antes Cinnabot le prepara preguntas solo.`,
    tarjeta: { tipo: "examen", titulo: ev.titulo, materia: m.nombre, icono: m.icono, color: COLORES[m.color]?.texto, fecha, hora: ev.hora, peso: ev.peso, temas: ev.temas, faltan, materiaNueva: nueva },
  };
}

async function hRecordatorio({ a }: { a: any }): Promise<Hecho> {
  const fecha = fechaOk(a.fecha);
  const texto = s(a.texto || a.tema, 200);
  if (!fecha || !texto) return { ok: false, resultado: `Para el recordatorio falta ${!texto ? "qué recordar" : "la fecha"}: pregúntaselo.` };
  const { sem } = await cargarSemestre();
  const r = { id: nuevoId(), fecha, hora: horaOk(a.hora), texto, hecho: false, repetir: "no" as const };
  sem.recordatorios.push(r);
  await guardarSemestre(sem);
  return { ok: true, resultado: `Guardé el recordatorio «${texto}» para el ${fecha}${r.hora ? ` a las ${r.hora}` : ""} en Mi semestre.`, tarjeta: { tipo: "recordatorio", texto, fecha, hora: r.hora } };
}

async function hPreparar({ a, hoy }: Ctx & { a: any }): Promise<Hecho> {
  const { sem } = await cargarSemestre();
  const prox = proximosExamenes(sem, hoy, 120);
  const q = normalize(s(a.materia || a.tema, 60));
  const ex = (q && prox.find((e) => normalize(`${e.materia?.nombre} ${e.titulo}`).includes(q) || q.includes(normalize(e.materia?.nombre || "~")))) || (!q ? prox[0] : undefined);
  if (!ex)
    return {
      ok: false,
      resultado: prox.length ? `No encontré ese examen. Próximos: ${prox.map((e) => `${e.titulo} de ${e.materia?.nombre} (${e.fecha})`).join(", ")}.` : "No tiene exámenes con fecha en Mi semestre. Ofrécele anotarlo (materia, fecha y %).",
    };
  const r = await prepararExamen(ex.id, hoy, { sem });
  if (r.error && !r.dias.includes(hoy)) throw new Error(r.error);
  return {
    ok: true,
    resultado: `Preparé material para ${ex.titulo} de ${ex.materia?.nombre} (faltan ${ex.faltan} días): guía de estudio y ${r.preguntas} preguntas en el banco «📅 Prep». Fuentes: ${r.fuentes.join(", ")}.`,
    tarjeta: { tipo: "prep", examen: ex.titulo, materia: ex.materia?.nombre, faltan: ex.faltan, bancoId: r.bancoId, preguntas: r.preguntas, guia: (r.guia || "").slice(0, 4000), fuentes: r.fuentes },
  };
}

async function hArticulos({ a }: { a: any }): Promise<Hecho> {
  const q = s(a.consulta || a.tema, 150);
  const r = await libraryTask({ query: q, lang: "all" } as any);
  const items = (r.items || []).slice(0, 6).map((i) => ({ title: i.title, year: i.year, journal: i.journal, url: i.url, pdf: i.pdfUrl || i.fullTextUrl, abierto: i.isOpenAccess, abstract: s(i.abstract, 600) }));
  return {
    ok: true,
    resultado: items.length ? `Artículos encontrados:\n${items.map((i, n) => `${n + 1}. ${i.title} (${i.journal}, ${i.year}): ${i.abstract.slice(0, 300)}`).join("\n")}` : `No encontré artículos para «${q}».`,
    tarjeta: { tipo: "articulos", consulta: q, items },
  };
}

async function hImagen({ a, b }: Ctx & { a: any }): Promise<Hecho> {
  const desc = s(a.descripcion || a.tema, 400);
  const r = await generateImageTask({ prompt: desc, topic: s(b.topic, 80) || "Medicina" });
  return { ok: true, resultado: `Generé una ilustración de «${desc}» (está en la tarjeta). Recuérdale que es una ilustración de IA: puede tener detalles anatómicos imprecisos.`, tarjeta: { tipo: "imagen", url: r.url, prompt: desc } };
}

async function hMemoria({ a }: { a: any }): Promise<Hecho> {
  if (/olvid|borr/.test(normalize(String(a.accion || "")))) {
    const que = s(a.que, 200);
    if (!que) return { ok: false, resultado: "Pregúntale qué quiere que olvides." };
    const quitados = await olvidar(que);
    return { ok: true, resultado: quitados.length ? `Olvidé: ${quitados.join("; ")}.` : `No tenía nada guardado sobre «${que}».`, tarjeta: { tipo: "memoria", texto: quitados.length ? `🧹 Olvidé:\n${quitados.map((q) => `• ${q}`).join("\n")}` : `No tenía nada sobre «${que}».` } };
  }
  const t = await queSabes();
  return { ok: true, resultado: t, tarjeta: { tipo: "memoria", texto: t } };
}

async function hMalla({ a }: { a: any }): Promise<Hecho> {
  const p = await cargarProgreso();
  const r = resumenCarrera(p);
  const pedido = String(a.semestre ?? "").toLowerCase();
  const n = /sig|prox|viene/.test(pedido) ? (p.actual || 0) + 1 : /^\d+$/.test(pedido) ? Number(pedido) : p.actual || 1;
  const s = MALLA.find((x) => x.numero === Math.min(13, Math.max(1, n)))!;
  const items = s.asignaturas.map((x) => ({ nombre: x.nombre, creditos: x.creditos, area: x.area, icono: AREAS[x.area].icono, color: AREAS[x.area].color, estado: estadoDe(p, x.id), nota: p.estados[x.id]?.nota }));
  return {
    ok: true,
    resultado: `${contextoMalla(p) || "Todavía no marcó en qué semestre va (sección Malla curricular)."}\nSemestre ${s.numero} (${creditosDe(s)} créditos): ${items.map((i) => `${i.nombre} (${i.creditos} cr, ${i.estado})`).join("; ")}.`,
    tarjeta: { tipo: "malla", numero: s.numero, actual: p.actual, creditos: creditosDe(s), items, aprobados: r.aprobados, total: r.total },
  };
}

const EJECUTAR: Record<string, (c: Ctx & { a: any }) => Promise<Hecho>> = {
  ver_malla: hMalla,
  crear_apunte: (c) => hCrearApunte(c, false),
  agregar_a_apunte: (c) => hCrearApunte(c, true),
  buscar_apunte: hBuscarApunte,
  crear_cuaderno: hCrearCuaderno,
  apunte_medico: hApunteMedico,
  buscar_biblioteca: hBiblioteca,
  crear_preguntas: hPreguntas,
  flashcards: hFlashcards,
  ver_horario: hHorario,
  ver_notas: hNotas,
  agregar_examen: hExamen,
  agregar_recordatorio: hRecordatorio,
  preparar_examen: hPreparar,
  articulos: hArticulos,
  generar_imagen: hImagen,
  memoria: hMemoria,
};

/* ------------------------------ respuesta ------------------------------ */
export const PROMPT_ACCIONES = `
[CHAT DE CINNABOT CON ACCIONES]
Estás en el chat del portal. Ya ejecutaste estas acciones por Sophia (las tarjetas con el detalle aparecen en el chat, encima de tu respuesta).
Responde breve y cálida (2-5 líneas): confirma qué quedó hecho y dónde, menciona lo que falló o falta (si falta un dato, pregúntalo),
y sugiere UN siguiente paso útil para su estudio. No repitas el contenido de las tarjetas (ni las preguntas, ni las flashcards, ni el apunte entero).`;

/** Cómo enseña Cinnabot en el chat: como una doctora que es profesora (Ale lo pidió así para Sophia). */
export const PROMPT_PROFESORA = `
[CÓMO ENSEÑAS EN ESTE CHAT]
Aquí eres como una doctora que además es una profesora excelente: explicas a Sophia con paciencia, paso a paso, sin saltarte nada,
como en una buena clase de medicina. Cálida pero precisa. Si la pregunta es corta o simple, responde corto y directo (no armes una clase).
Para explicar un tema o un mecanismo, sigue esta estructura:
1. **La idea en una frase** (qué es y por qué importa).
2. **Paso a paso**: una lista numerada; cada paso con su causa → consecuencia. Define cada término técnico la primera vez.
3. **Visual** cuando ayude (elige lo que sirva, máximo 2):
   - Un ESQUEMA ANIMADO que Sophia puede ver paso a paso, en un bloque así (el chat lo dibuja):
\`\`\`esquema
# Título corto
1. Primer paso
2. Segundo paso
3. Tercer paso
## Recuadro 1
- dato clave
- dato clave
## Recuadro 2
- dato clave
> La idea para recordar
\`\`\`
     (los pasos numerados se unen con flechas; hasta 7 pasos y 4 recuadros; textos cortos). Úsalo para procesos, fases, cascadas y algoritmos.
   - Un diagrama \`\`\`mermaid para relaciones con ramas; una tabla para comparar; un bloque \`\`\`imagen para ver cómo se ve algo real.
4. **🩺 Ejemplo clínico** corto que lo aterrice.
5. **> 💡 Perla de examen** y **⚠️ error frecuente**.
6. Termina con UNA pregunta corta para que Sophia compruebe que entendió (y ofrece seguir: más profundo, preguntas o flashcards).
`;
export const PROMPT_PROFESORA_CORTO = `Enseña como doctora-profesora, paso a paso: idea en una frase, pasos numerados (causa → consecuencia), un esquema si ayuda (bloque \`\`\`esquema con "# Título", pasos "1. …", recuadros "## …" con "- …", y "> idea"), ejemplo clínico, perla de examen y una pregunta para comprobar. Si la pregunta es simple, responde corto.`;

/** Ruta /api/cinnabot. Devuelve {provider, model} al terminar; todo lo demás va por `enviar`. */
export async function agenteTask(body: any, enviar: Enviar, o: { now?: Date } = {}): Promise<{ provider: string; model: string; acciones: string[] }> {
  const b: PedidoAgente = {
    messages: Array.isArray(body?.messages) ? body.messages.slice(-24) : [],
    topic: s(body?.topic, 120) || "Medicina General",
    highThinking: !!body?.highThinking,
    reference: typeof body?.reference === "string" ? body.reference : undefined,
    herramienta: s(body?.herramienta, 40) || undefined,
    adjunto: body?.adjunto?.nombre ? { nombre: s(body.adjunto.nombre, 160), tipo: s(body.adjunto.tipo, 100), size: Number(body.adjunto.size) || undefined } : undefined,
  };
  if (!b.messages.length) throw Object.assign(new Error("Falta el mensaje."), { status: 400 });
  const ahora = localNow(o.now);
  const hoy = ahora.date;

  // 1. ¿qué hay que hacer?
  let acciones: Accion[] = [];
  try {
    const u = ultimoUsuario(b);
    const necesita = !!b.herramienta || !!b.adjunto || PIDE_ACCION.test(normalize(s(u?.content, 1500)));
    if (necesita) {
      const [ix, sem] = await Promise.all([loadIndice().catch(() => ({ materias: [], apuntes: [] })), cargarSemestre().then((r) => r.sem).catch(() => null)]);
      acciones = await planificar(b, { hoy, dia: DIAS[ahora.day], cuadernos: ix.materias.map((m) => m.nombre), materias: (sem?.materias || []).map((m) => m.nombre) });
    }
  } catch {
    acciones = []; // si el planificador falla, Cinnabot igual responde
  }

  // 2. hacerlo
  const informes: string[] = [];
  for (const [i, ac] of acciones.entries()) {
    const h = POR_ID.get(ac.h)!;
    const id = `p${i}`;
    if (h.donde === "cliente") {
      enviar({ cliente: { h: ac.h, a: ac.a } });
      informes.push(`- ${ac.h}: lo hace el portal en el navegador de Sophia ahora mismo (aparece una tarjeta con el resultado).`);
      continue;
    }
    enviar({ paso: { id, texto: h.paso, estado: "haciendo" } });
    try {
      const r = await EJECUTAR[ac.h]({ b, a: ac.a || {}, hoy, enviar });
      if (r.tarjeta) enviar({ tarjeta: r.tarjeta });
      enviar({ paso: { id, texto: h.paso, estado: r.ok ? "listo" : "falta" } });
      informes.push(`- ${ac.h}: ${r.resultado}`);
    } catch (e: any) {
      const msg = s(e?.message || e, 200) || "error";
      enviar({ paso: { id, texto: h.paso, estado: "error", detalle: msg } });
      informes.push(`- ${ac.h}: FALLÓ (${msg}).`);
    }
  }

  // 3. responder en vivo
  const req: AiRequest = chatRequest({ ...b, messages: b.messages });
  if (informes.length) {
    req.system = `${req.system}\n${PROMPT_ACCIONES}\n\nACCIONES:\n${informes.join("\n")}`;
    req.systemCompact = `${req.systemCompact || ""}\n${PROMPT_ACCIONES}\n\nACCIONES:\n${informes.join("\n")}`;
    if (!b.highThinking) {
      req.maxTokens = 700;
      req.prefer = "groq";
    }
  }
  if (!informes.length) {
    req.system = `${req.system}\n${PROMPT_PROFESORA}`;
    req.systemCompact = `${req.systemCompact || ""}\n${PROMPT_PROFESORA_CORTO}`;
    req.maxTokens = Math.max(req.maxTokens || 0, b.highThinking ? 5000 : 3600);
  }
  req.system = `${req.system}\n\nAhora: ${ahora.label}.`;
  const r = await generateStream(await conMemoria(req), (d) => enviar({ d }));
  return { provider: r.provider, model: r.model, acciones: acciones.map((x) => x.h) };
}
