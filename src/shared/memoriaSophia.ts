/**
 * Lo que Cinnabot sabe de Sophia (sin página de perfil: aprende solo).
 *
 * De dónde aprende:
 *  - lo que ella le pregunta (Discord, chat del portal, voz de la página, 3D y el programa del PC);
 *  - los resultados de la sección Preguntas (en qué temas falla y en cuáles va bien);
 *  - las fichas de la biblioteca (qué materias y temas está estudiando);
 *  - el horario (pruebas que se vienen).
 *
 * Qué guarda (Firestore, proyecto del horario):
 *  - CONVERSACIONES: las últimas 300 preguntas, recortadas a 300 caracteres, con fecha y canal;
 *  - MEMORIA: lo que la IA sacó en limpio de esas preguntas (hechos, preferencias, observaciones).
 *    Se consolida como mucho una vez cada ~20 h, con un modelo chico.
 *
 * Solo cosas de estudio: nada de salud, relaciones ni datos personales sensibles.
 * Sophia puede preguntar «qué sabes de mí» y pedir «olvida …» (en Discord).
 */
import { cargarProgreso, contextoMalla } from "./malla";
import { generate, getEnv, parseJsonLoose } from "./ai/ai";
import { listDocs } from "./biblioteca";
import { readDoc, writeDoc } from "./cuadernos";
import { cargarResultados, estadoPorTema, type Resultados } from "./preguntas";
import { normalize } from "./search";
import { loadSpace, localNow, type Reminder } from "./sophiaData";

export const CONVERSACIONES = "sophia-cinnabot-conversaciones-v1";
export const MEMORIA = "sophia-cinnabot-memoria-v1";
export const CONVERSACIONES_MAX = 300;
const CONSOLIDAR_CADA_MS = 20 * 3600_000;
const MIN_NUEVAS = 3;

export type Canal = "discord" | "chat" | "voz" | "3d" | "pc";
export interface Conversacion {
  f: string; // fecha ISO
  c: Canal;
  t: string; // lo que preguntó (recortado)
}
export interface Memoria {
  hechos: string[]; // qué estudia, en qué está (ej. «está en 3er año», «prepara el certamen de cardio»)
  preferencias: string[]; // cómo le gusta que le expliquen
  observaciones: string[]; // patrones de estudio (ej. «pregunta mucho por mecanismos, poco por dosis»)
  actualizada: string; // última consolidación
  hasta: string; // fecha de la última conversación ya consolidada
}
export const memoriaVacia = (): Memoria => ({ hechos: [], preferencias: [], observaciones: [], actualizada: "", hasta: "" });

const lista = (x: unknown, max = 10) =>
  (Array.isArray(x) ? x : [])
    .map((s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, max);
export function memoriaLimpia(d: any): Memoria {
  return {
    hechos: lista(d?.hechos),
    preferencias: lista(d?.preferencias),
    observaciones: lista(d?.observaciones),
    actualizada: String(d?.actualizada || ""),
    hasta: String(d?.hasta || ""),
  };
}
const conversacionesLimpias = (d: any): Conversacion[] => (Array.isArray(d?.lista) ? d.lista.filter((x: any) => x && typeof x.t === "string" && typeof x.f === "string") : []);

export async function cargarMemoria(): Promise<Memoria> {
  return memoriaLimpia((await readDoc(MEMORIA))?.data);
}
export async function cargarConversaciones(): Promise<Conversacion[]> {
  return conversacionesLimpias((await readDoc(CONVERSACIONES))?.data);
}

/** ¿Lo dijo Sophia? (en Discord también escribe Ale: de él no se aprende). */
export function esSophia(quien = "", uid = ""): boolean {
  const ids = getEnv("DISCORD_SOPHIA_ID") || "";
  if (uid && ids && ids.split(",").map((s: string) => s.trim()).includes(uid)) return true;
  return /\bso(ph|f)i(a|i+|ta)?\b|\bsoph\b/i.test(normalize(quien)) || !quien;
}

/** Preguntas que no dicen nada de ella (saludos, «gracias», comandos). */
const RUIDO = /^(hola|holi|gracias|ok|oka|vale|si|no|ya|listo|chao|adios|buenas|jaja\w*|xd)[\s!.?]*$/;

/** Anota una pregunta y, si la memoria está vieja, la consolida. Nunca lanza error. */
/** CINNABOT_MEMORIA=off apaga todo (no aprende ni usa lo aprendido). */
export const memoriaActiva = () => !/^(off|0|no|false)$/i.test(getEnv("CINNABOT_MEMORIA") || "");

export async function aprender(canal: Canal, texto: string, quien = "Sophia", uid = ""): Promise<void> {
  if (!memoriaActiva()) return;
  try {
    const t = String(texto || "").replace(/\s+/g, " ").trim().slice(0, 300);
    if (t.length < 6 || RUIDO.test(normalize(t)) || !esSophia(quien, uid)) return;
    const prev = await cargarConversaciones();
    await writeDoc(CONVERSACIONES, { lista: [...prev, { f: new Date().toISOString(), c: canal, t }].slice(-CONVERSACIONES_MAX) });
    await consolidarMemoria();
  } catch (e: any) {
    console.warn("Memoria de Cinnabot:", e?.message || e);
  }
}

/** Saca el último texto de Sophia del cuerpo de un pedido (chat y voz de la página). */
export const ultimoTexto = (body: any): string => {
  const msgs = Array.isArray(body?.messages) ? body.messages : [];
  const u = [...msgs].reverse().find((m: any) => m?.role !== "assistant");
  return String(u?.content || body?.texto || "");
};

export const PROMPT_MEMORIA = `Eres la memoria de Cinnabot, el asistente de estudio de Sophia (estudiante de medicina).
Recibes lo que ya sabes de ella y sus preguntas recientes. Devuelve la memoria ACTUALIZADA, en JSON:
{"hechos": [...], "preferencias": [...], "observaciones": [...]}
- hechos: qué estudia y en qué está (materias, temas que prepara, pruebas que menciona, año o ramo).
- preferencias: cómo le gusta aprender o que le respondan (ej. «pide ejemplos clínicos», «prefiere respuestas cortas»).
- observaciones: patrones de estudio que se repiten (temas a los que vuelve, tipo de dudas, cuándo pregunta).
Reglas:
- Máximo 10 por lista, cada una de 1 oración corta en español. Junta las parecidas y quita lo viejo o superado.
- SOLO cosas de estudio. Nunca guardes salud, ánimo, relaciones, familia, dinero ni datos personales, aunque aparezcan.
- No inventes: si algo no sale de las preguntas o de la memoria anterior, no lo pongas.
- Si las preguntas no aportan nada nuevo, devuelve la memoria igual.`;

/**
 * Consolida las preguntas nuevas en la memoria (con un modelo chico).
 * Sin `forzar`, solo si la memoria tiene más de 20 h y hay al menos 3 preguntas nuevas.
 */
export async function consolidarMemoria(forzar = false): Promise<{ hecho: boolean; memoria: Memoria }> {
  const [mem, conv] = await Promise.all([cargarMemoria(), cargarConversaciones()]);
  const nuevas = conv.filter((c) => !mem.hasta || c.f > mem.hasta);
  const vieja = !mem.actualizada || Date.now() - Date.parse(mem.actualizada) > CONSOLIDAR_CADA_MS;
  if (!nuevas.length || (!forzar && (!vieja || nuevas.length < MIN_NUEVAS))) return { hecho: false, memoria: mem };
  const r = await generate({
    system: PROMPT_MEMORIA,
    messages: [
      {
        role: "user",
        parts: [
          {
            text:
              `[MEMORIA ACTUAL]\n${JSON.stringify({ hechos: mem.hechos, preferencias: mem.preferencias, observaciones: mem.observaciones })}\n\n` +
              `[PREGUNTAS RECIENTES DE SOPHIA (fecha · canal · pregunta)]\n` +
              nuevas
                .slice(-120)
                .map((c) => `${c.f.slice(0, 16).replace("T", " ")} · ${c.c} · ${c.t}`)
                .join("\n"),
          },
        ],
      },
    ],
    json: true,
    tier: "fast",
    maxTokens: 1200,
    temperature: 0.2,
    timeoutMs: 25000,
  });
  const j = parseJsonLoose<any>(r.text || "", null);
  if (!j || typeof j !== "object") return { hecho: false, memoria: mem };
  const memoria: Memoria = { ...memoriaLimpia(j), actualizada: new Date().toISOString(), hasta: nuevas[nuevas.length - 1].f };
  await writeDoc(MEMORIA, memoria);
  cache = null;
  return { hecho: true, memoria };
}

/** «olvida lo del certamen» → quita de la memoria lo que calce. Devuelve lo que borró. */
export async function olvidar(que: string): Promise<string[]> {
  const pal = normalize(que)
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .split(" ")
    .filter((w) => w.length > 3 && !/^(sobre|todo|esto|eso|que|olvida\w*|borra\w*|memoria|sabes)$/.test(w));
  const mem = await cargarMemoria();
  if (/\b(todo|toda la memoria|todo lo que sabes)\b/.test(normalize(que))) {
    const antes = [...mem.hechos, ...mem.preferencias, ...mem.observaciones];
    await writeDoc(MEMORIA, { ...memoriaVacia(), actualizada: new Date().toISOString(), hasta: new Date().toISOString() });
    await writeDoc(CONVERSACIONES, { lista: [] });
    cache = null;
    return antes;
  }
  if (!pal.length) return [];
  const borradas: string[] = [];
  const filtra = (xs: string[]) =>
    xs.filter((x) => {
      const hit = pal.some((w) => normalize(x).includes(w));
      if (hit) borradas.push(x);
      return !hit;
    });
  const nueva = { ...mem, hechos: filtra(mem.hechos), preferencias: filtra(mem.preferencias), observaciones: filtra(mem.observaciones) };
  if (borradas.length) {
    await writeDoc(MEMORIA, nueva);
    // también las preguntas de donde salió, para que no vuelva a aprenderlo
    const conv = await cargarConversaciones();
    await writeDoc(CONVERSACIONES, { lista: conv.filter((c) => !pal.some((w) => normalize(c.t).includes(w))) });
    cache = null;
  }
  return borradas;
}

/* ------------------------------ lo que se le pasa a la IA ------------------------------ */

const PRUEBA = /\b(prueba|certamen|examen|parcial|quiz|control|solemne|evaluacion|test|exposicion|seminario|entrega)\b/;
/** Pruebas del horario en los próximos `dias` días. */
export function pruebasProximas(rem: Reminder[], hoy: string, dias = 14): { fecha: string; texto: string; faltan: number }[] {
  const t0 = Date.parse(hoy + "T12:00:00Z");
  return rem
    .filter((r) => !r.done && PRUEBA.test(normalize(r.text)))
    .map((r) => ({ fecha: r.date, texto: r.text.slice(0, 80), faltan: Math.round((Date.parse(r.date + "T12:00:00Z") - t0) / 86400_000) }))
    .filter((x) => x.faltan >= 0 && x.faltan <= dias)
    .sort((a, b) => a.faltan - b.faltan)
    .slice(0, 4);
}

/** A qué horas suele estudiar (hora local), según cuándo pregunta y responde. */
export function horasHabituales(fechas: string[], zona?: string): string {
  if (fechas.length < 8) return "";
  const n = [0, 0, 0, 0]; // madrugada, mañana, tarde, noche
  for (const f of fechas) {
    const h = Math.floor(localNow(new Date(f), zona).minutes / 60);
    n[h < 6 ? 0 : h < 12 ? 1 : h < 19 ? 2 : 3]++;
  }
  const nombres = ["de madrugada", "en la mañana", "en la tarde", "en la noche"];
  const orden = n.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
  const [a, b] = orden;
  if (a[0] / fechas.length < 0.4) return "";
  return b[0] / fechas.length >= 0.3 ? `suele estudiar ${nombres[a[1]]} y ${nombres[b[1]]}` : `suele estudiar ${nombres[a[1]]}`;
}

export interface DatosContexto {
  resultados: Resultados | null;
  memoria: Memoria | null;
  conversaciones: Conversacion[];
  docs: { nombre: string; materia: string; temas?: string[]; creado: string }[];
  recordatorios: Reminder[];
  hoy: string;
  preparados?: string[]; // exámenes para los que Cinnabot armó material hoy
  carrera?: string; // en qué va de la malla curricular y qué se le viene (malla.ts)
}

/** Arma el bloque de texto (sin IA, ≤ 1.500 caracteres). Se exporta para probarlo. */
export function armarContexto(d: DatosContexto): string {
  const l: string[] = [];
  if (d.carrera) l.push(d.carrera.slice(0, 520));
  if (d.resultados) {
    const temas = estadoPorTema(d.resultados).filter((t) => t.respondidas >= 3);
    const flojos = temas.filter((t) => t.dominio < 0.6).slice(0, 4);
    const bien = temas.filter((t) => t.dominio >= 0.8).sort((a, b) => b.respondidas - a.respondidas).slice(0, 3);
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    if (flojos.length) l.push(`Le cuesta (bancos de preguntas): ${flojos.map((t) => `${t.tema} (${pct(t.dominio)})`).join(", ")}.`);
    if (bien.length) l.push(`Va bien en: ${bien.map((t) => `${t.tema} (${pct(t.dominio)})`).join(", ")}.`);
    const malas = d.resultados.historial.slice(-30).filter((x) => !x.ok);
    const rec = [...new Set(malas.map((x) => x.t).filter(Boolean))].slice(-3);
    if (rec.length) l.push(`Falló hace poco en: ${rec.join(", ")}.`);
    const ult = d.resultados.historial[d.resultados.historial.length - 1]?.f;
    if (ult) l.push(`Última vez que practicó preguntas: ${ult.slice(0, 10)}.`);
  }
  const docs = [...d.docs].sort((a, b) => b.creado.localeCompare(a.creado)).slice(0, 4);
  if (docs.length) l.push(`Lo último que subió a la biblioteca: ${docs.map((x) => `${x.nombre.replace(/\.[a-z0-9]{2,5}$/i, "").slice(0, 50)}${x.temas?.length ? ` (${x.temas.slice(0, 2).join(", ")})` : x.materia ? ` (${x.materia})` : ""}`).join("; ")}.`);
  const pruebas = pruebasProximas(d.recordatorios, d.hoy);
  if (pruebas.length) l.push(`Se viene: ${pruebas.map((p) => `${p.texto} (${p.faltan === 0 ? "hoy" : p.faltan === 1 ? "mañana" : `en ${p.faltan} días`})`).join("; ")}.`);
  const habito = horasHabituales([...d.conversaciones.map((c) => c.f), ...(d.resultados?.historial || []).map((x) => x.f || "").filter(Boolean)].slice(-200));
  if (habito) l.push(`Hábito: ${habito}.`);
  const m = d.memoria;
  if (m) {
    if (m.hechos.length) l.push(`Lo que sabes: ${m.hechos.slice(0, 6).join(" ")}`);
    if (m.preferencias.length) l.push(`Cómo le gusta aprender: ${m.preferencias.slice(0, 4).join(" ")}`);
    if (m.observaciones.length) l.push(`Has notado: ${m.observaciones.slice(0, 4).join(" ")}`);
  }
  if (!l.length) return "";
  let cuerpo = "";
  for (const x of l) if ((cuerpo + x).length < 1350) cuerpo += (cuerpo ? "\n" : "") + x;
  return (
    `[LO QUE CINNABOT SABE DE SOPHIA — úsalo para adaptar la respuesta, no lo recites]\n${cuerpo}\n` +
    `(Si la pregunta toca un tema que le cuesta, explícalo con más cuidado y, si viene al caso, ofrece al final un repaso corto o unas preguntas. No digas «según mis datos» ni repitas esta lista.)`
  );
}

let cache: { at: number; text: string } | null = null;
const conTiempo = <T>(p: Promise<T>, ms: number, d: T) => Promise.race([p.catch(() => d), new Promise<T>((r) => setTimeout(() => r(d), ms))]);

/** El bloque que se agrega al pedido de la IA en chat, Discord, voz y 3D (caché de 5 min). */
export async function contextoSophia(): Promise<string> {
  if (!memoriaActiva()) return "";
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.text;
  const [resultados, memoria, conversaciones, docs, space, progreso] = await Promise.all([
    conTiempo(cargarResultados(), 2500, null),
    conTiempo(cargarMemoria(), 2500, null),
    conTiempo(cargarConversaciones(), 2500, [] as Conversacion[]),
    conTiempo(listDocs(), 2500, []),
    conTiempo(loadSpace(), 2500, null),
    conTiempo(cargarProgreso(), 2500, null),
  ]);
  const text = armarContexto({ resultados, memoria, conversaciones, docs: docs.filter((x) => !x.desde), recordatorios: space?.reminders || [], hoy: localNow().date, carrera: progreso ? contextoMalla(progreso) : "" });
  cache = { at: Date.now(), text };
  return text;
}
export const limpiarCacheContexto = () => void (cache = null);

/** Respuesta a «qué sabes de mí» (sin IA). */
export async function queSabes(): Promise<string> {
  const [mem, ctx] = await Promise.all([cargarMemoria(), contextoSophia()]);
  const sec = (t: string, xs: string[]) => (xs.length ? `**${t}**\n${xs.map((x) => `- ${x}`).join("\n")}` : "");
  const datos = ctx
    .split("\n")
    .slice(1, -1)
    .filter((x) => !/^(Lo que sabes|Cómo le gusta|Has notado)/.test(x));
  const partes = [sec("De lo que me has preguntado", mem.hechos), sec("Cómo te gusta que te explique", mem.preferencias), sec("Lo que he notado", mem.observaciones), sec("De tus preguntas, la biblioteca y el horario", datos)].filter(Boolean);
  if (!partes.length) return "Todavía no sé mucho de ti 🌸 Voy aprendiendo de lo que me preguntas, de los bancos de preguntas que respondes y de lo que subes a la biblioteca.";
  return `🧠 Esto es lo que sé de cómo estudias:\n\n${partes.join("\n\n")}\n\n-# Solo guardo cosas de estudio. Para borrar algo: «olvida lo de …» (o «olvida todo»).`;
}

/* ------------------------------ resumen diario (Discord, sin IA) ------------------------------ */

/** Texto del resumen del día. Devuelve "" si no hubo nada que contar. Se exporta para probarlo. */
export function textoResumenDiario(d: DatosContexto): string {
  const hoy = d.hoy;
  const esHoy = (f?: string) => !!f && localNow(new Date(f)).date === hoy;
  const l: string[] = [];
  const resp = (d.resultados?.historial || []).filter((x) => esHoy(x.f));
  if (resp.length) {
    const ok = resp.filter((x) => x.ok).length;
    const malos = [...new Set(resp.filter((x) => !x.ok).map((x) => x.t).filter(Boolean))].slice(0, 4);
    l.push(`❓ Respondiste **${resp.length}** preguntas y acertaste **${Math.round((ok / resp.length) * 100)}%**.${malos.length ? ` Costaron: ${malos.join(", ")}.` : " ¡Sin errores! 🎉"}`);
  }
  const conv = d.conversaciones.filter((c) => esHoy(c.f));
  if (conv.length) l.push(`💬 Me hiciste **${conv.length}** pregunta${conv.length === 1 ? "" : "s"}.`);
  const docs = d.docs.filter((x) => esHoy(x.creado));
  if (docs.length) l.push(`📄 Subiste ${docs.slice(0, 3).map((x) => `«${x.nombre.slice(0, 50)}»`).join(", ")}${docs.length > 3 ? ` y ${docs.length - 3} más` : ""}.`);
  const pruebas = pruebasProximas(d.recordatorios, hoy, 7);
  if (pruebas.length) l.push(`📅 Se viene: ${pruebas.map((p) => `${p.texto} (${p.faltan === 0 ? "hoy" : p.faltan === 1 ? "mañana" : `en ${p.faltan} días`})`).join("; ")}.`);
  if (d.preparados?.length) l.push(`📚 Te dejé preguntas nuevas para ${d.preparados.join(", ")} en Preguntas.`);
  if (!l.length) return "";
  if (d.resultados) {
    const flojo = estadoPorTema(d.resultados).find((t) => t.respondidas >= 3 && t.dominio < 0.6);
    if (flojo) l.push(`💡 Para mañana: un repaso corto de **${flojo.tema}** (vas en ${Math.round(flojo.dominio * 100)}%). En Preguntas → «🧠 Repaso inteligente».`);
  }
  return `🌙 **Resumen de hoy**\n${l.join("\n")}`;
}

/** Lo que hace la función programada cada noche: consolida la memoria y manda el resumen (si hay canal). */
export async function tareaNocturna(): Promise<{ memoria: boolean; resumen: boolean }> {
  let memoria = false;
  if (memoriaActiva()) memoria = (await consolidarMemoria().catch(() => ({ hecho: false }))).hecho;
  // «Mi semestre»: material para el examen más cercano de la semana (uno por noche; el resto, al abrir la página)
  const preparados: string[] = [];
  try {
    const { prepararPendientes } = await import("./semestreEstudio");
    const { cargarSemestre } = await import("./semestre");
    const hechos = await prepararPendientes(localNow().date, 1);
    if (hechos.some((h) => h.ok)) {
      const { sem } = await cargarSemestre();
      for (const h of hechos.filter((x) => x.ok)) {
        const e = sem.evaluaciones.find((x) => x.id === h.evalId);
        if (e) preparados.push(`${e.titulo} de ${sem.materias.find((m) => m.id === e.materiaId)?.nombre || ""}`);
      }
    }
  } catch (e: any) {
    console.warn("Preparar exámenes:", e?.message || e);
  }
  const canal = getEnv("DISCORD_CANAL_RESUMEN");
  const token = getEnv("DISCORD_BOT_TOKEN");
  if (!canal || !token) return { memoria, resumen: false };
  const [resultados, conversaciones, docs, space] = await Promise.all([
    cargarResultados().catch(() => null),
    cargarConversaciones().catch(() => [] as Conversacion[]),
    listDocs().catch(() => []),
    loadSpace().catch(() => null),
  ]);
  const texto = textoResumenDiario({ resultados, memoria: null, conversaciones, docs: docs.filter((x) => !x.desde), recordatorios: space?.reminders || [], hoy: localNow().date, preparados });
  if (!texto) return { memoria, resumen: false };
  const base = (getEnv("DISCORD_API_BASE") || "https://discord.com/api/v10").replace(/\/+$/, "");
  const r = await fetch(`${base}/channels/${canal}/messages`, {
    method: "POST",
    headers: { authorization: `Bot ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ content: texto.slice(0, 1990), allowed_mentions: { parse: [] } }),
  });
  if (!r.ok) throw new Error(`Discord respondió ${r.status} al mandar el resumen`);
  return { memoria, resumen: true };
}
