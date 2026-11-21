/**
 * Encontrar un apunte de los Cuadernos a partir de una frase («el apunte de fisiología del 12/11»,
 * «mis apuntes de ayer», «el apunte de potencial de acción») y armar su texto para Cinnabot (Discord).
 */
import { getEnv } from "./ai/ai";
import { getDoc } from "./backup";
import { CUADERNOS_INDEX, PAGE_H, altoTexto, deletePagina, fechaCorta, loadIndice, loadPagina, mutateIndice, pageDocId, savePagina, textoDePagina, uid, type Apunte, type Imagen, type Indice, type Item, type Materia, type Texto } from "./cuadernos";
import { boxOf } from "../lib/cuadernoDraw";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ/ ]+/g, " ").replace(/\s+/g, " ").trim();
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const tz = () => getEnv("PORTAL_TZ") || "America/Bogota";

/** Fecha local (YYYY-MM-DD) de un instante. */
export function localDate(d: Date, zone = tz()): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** La fecha que pide la frase. `anyYear` = no dijo el año (se compara solo día y mes). */
export function fechaPedida(q: string, now = new Date()): { date: string; anyYear: boolean } | null {
  const t = norm(q);
  const today = localDate(now);
  if (/\banteayer\b/.test(t)) return { date: addDays(today, -2), anyYear: false };
  if (/\bayer\b/.test(t)) return { date: addDays(today, -1), anyYear: false };
  if (/\bhoy\b/.test(t)) return { date: today, anyYear: false };
  let m = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/.exec(t);
  if (m) {
    const y = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : today.slice(0, 4);
    return { date: `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`, anyYear: !m[3] };
  }
  m = new RegExp(`\\b(\\d{1,2}) de (${MESES.join("|")})(?: (?:de |del )?(\\d{4}))?`).exec(t);
  if (m) return { date: `${m[3] || today.slice(0, 4)}-${String(MESES.indexOf(m[2]) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`, anyYear: !m[3] };
  m = new RegExp(`\\b(${DIAS.join("|")})\\b`).exec(t);
  if (m) {
    // el último de ese día de la semana (hoy incluido)
    const todayDow = new Date(today + "T12:00:00Z").getUTCDay();
    const back = (todayDow - DIAS.indexOf(m[1]) + 7) % 7;
    return { date: addDays(today, -back), anyYear: false };
  }
  return null;
}

/** Fechas que representa un apunte: el día que se creó y la fecha del título (si el título es una fecha). */
function fechasDe(a: Apunte): string[] {
  const out = [localDate(new Date(a.creado))];
  const m = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/.exec(a.titulo);
  if (m) out.push(`${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  return out;
}

const STOP = new Set("apunte apuntes cuaderno cuadernos de del la el los las mi mis sobre que me hablame habla explicame explica resume resumeme dime cuentame muestrame tengo hay en un una por favor con y o a al lo le es tema dia fecha materia".split(" "));

export function materiaPedida(q: string, materias: Materia[]): Materia | null {
  const t = norm(q);
  let best: Materia | null = null,
    score = 0;
  for (const m of materias) {
    const name = norm(m.nombre);
    let s = 0;
    if (t.includes(name)) s = 100 + name.length;
    else
      for (const w of name.split(" ").filter((w) => w.length > 3))
        if (t.split(" ").some((qw) => qw.length > 3 && (w.startsWith(qw) || qw.startsWith(w.slice(0, 5))))) s += 20 + w.length;
    if (s > score) (best = m), (score = s);
  }
  return best;
}

export interface Encontrado {
  apunte: Apunte | null;
  materia: Materia | null;
  fecha: string | null;
  otros: Apunte[]; // otros apuntes que también calzan (o los de esa materia)
  motivo: "exacto" | "reciente" | "sin-fecha" | "nada";
}

export function buscarApunte(q: string, ix: Indice, now = new Date()): Encontrado {
  const materia = materiaPedida(q, ix.materias);
  const f = fechaPedida(q, now);
  const byDate = (a: Apunte) => !f || fechasDe(a).some((d) => (f.anyYear ? d.slice(5) === f.date.slice(5) : d === f.date));
  let pool = ix.apuntes.filter((a) => !materia || a.materiaId === materia.id);
  const recent = (l: Apunte[]) => [...l].sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  // palabras del tema («el apunte de potencial de acción»)
  const words = norm(q)
    .split(" ")
    .filter((w) => w.length > 3 && !STOP.has(w) && !(materia && norm(materia.nombre).includes(w)) && !MESES.includes(w) && !DIAS.includes(w) && !/^\d/.test(w));
  const topicScore = (a: Apunte) => words.filter((w) => norm(`${a.titulo} ${a.vista || ""}`).includes(w)).length;
  if (f) {
    const hit = recent(pool.filter(byDate)).sort((a, b) => topicScore(b) - topicScore(a));
    if (hit.length) return { apunte: hit[0], materia, fecha: f.date, otros: hit.slice(1, 6), motivo: "exacto" };
    return { apunte: null, materia, fecha: f.date, otros: recent(pool).slice(0, 6), motivo: "sin-fecha" };
  }
  if (words.length) {
    const scored = recent(pool).map((a) => [a, topicScore(a)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
    if (scored.length) return { apunte: scored[0][0], materia, fecha: null, otros: scored.slice(1, 6).map(([a]) => a), motivo: "exacto" };
  }
  if (!pool.length) pool = materia ? [] : ix.apuntes;
  const r = recent(pool);
  return { apunte: r[0] || null, materia, fecha: null, otros: r.slice(1, 6), motivo: r.length ? "reciente" : "nada" };
}

/* ---------------- leer de la nube ---------------- */
const fieldData = (f: any) => {
  try {
    return JSON.parse(f?.data?.stringValue || "null");
  } catch {
    return null;
  }
};
export async function leerIndice(): Promise<Indice> {
  const d = fieldData(await getDoc("horario", "spaces", CUADERNOS_INDEX));
  return { materias: Array.isArray(d?.materias) ? d.materias : [], apuntes: Array.isArray(d?.apuntes) ? d.apuntes : [] };
}
export async function leerPaginas(a: Apunte): Promise<Item[][]> {
  return Promise.all(a.paginas.slice(0, 30).map(async (id) => (fieldData(await getDoc("horario", "spaces", pageDocId(id)).catch(() => null))?.items as Item[]) || []));
}

const portalUrl = () => (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "");
export const apunteUrl = (a: Apunte) => `${portalUrl()}/?cuaderno=${encodeURIComponent(a.id)}`;
const fechaBonita = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
};

/** Bloque de contexto para Cinnabot + enlaces. */
export interface ApunteVisto {
  id: string;
  titulo: string;
  paginas: number;
  tinta: number; // trazos a mano
}
export async function cuadernoContexto(q: string, now = new Date()): Promise<{ text: string; links: { label: string; url: string }[]; apunte?: ApunteVisto }> {
  const ix = await leerIndice();
  if (!ix.apuntes.length) return { text: "[CUADERNOS] Sophia todavía no tiene apuntes en Cuadernos.", links: [] };
  const r = buscarApunte(q, ix, now);
  const matName = (id: string) => ix.materias.find((m) => m.id === id)?.nombre || "sin materia";
  const lista = (l: Apunte[]) => l.map((a) => `- «${a.titulo}» (${matName(a.materiaId)}, ${localDate(new Date(a.creado))})`).join("\n");
  if (!r.apunte) {
    const quePidio = [r.materia ? `de ${r.materia.nombre}` : "", r.fecha ? `del ${fechaBonita(r.fecha)}` : ""].filter(Boolean).join(" ");
    return {
      text: `[CUADERNOS] No hay ningún apunte ${quePidio || "que calce"}.${r.otros.length ? ` Apuntes que sí existen${r.materia ? ` de ${r.materia.nombre}` : ""}:\n${lista(r.otros)}` : ""}\nDíselo con cariño y ofrécele los que sí existen.`,
      links: [],
    };
  }
  const a = r.apunte;
  const pages = await leerPaginas(a);
  let ink = 0;
  const body = pages
    .map((items, n) => {
      ink += items.filter((i) => i.t === "s" && !(i as any).hl).length;
      const pies = items.filter((i): i is Imagen => i.t === "i").map((i) => `[imagen${i.pie ? `: ${i.pie}` : ""}]`);
      const t = [textoDePagina({ items }), ...pies].filter(Boolean).join("\n");
      return t ? `--- Página ${n + 1} ---\n${t}` : "";
    })
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 14000);
  const head = `[APUNTE DE SOPHIA (Cuadernos) — «${a.titulo}», materia ${matName(a.materiaId)}, creado el ${fechaBonita(localDate(new Date(a.creado)))}, ${a.paginas.length} página(s)${a.adjuntos?.length ? `, con PDF adjunto: ${a.adjuntos.map((x) => x.nombre).join(", ")}` : ""}]`;
  const nota =
    (r.motivo === "reciente" ? "\n(No dijo una fecha o tema exacto: es su apunte más reciente" + (r.materia ? ` de ${r.materia.nombre}` : "") + ". Menciónalo.)" : "") +
    (ink ? `\n(Además tiene ${ink} trazo(s) escritos a mano que desde Discord no se pueden leer; si parece que falta contenido, sugiérele usar «Leer letra» en el portal.)` : "") +
    (r.otros.length ? `\nOtros apuntes que también calzan:\n${lista(r.otros)}` : "");
  return {
    text: `${head}\n${body || "(No tiene texto escrito; solo dibujos o escritura a mano.)"}${nota}\nExplícale o respóndele usando este apunte: es lo que ella escribió. Puedes complementar con conocimiento médico, diciendo qué es complemento.`,
    links: [{ label: `📓 ${a.titulo} · ${matName(a.materiaId)}`, url: apunteUrl(a) }],
    apunte: { id: a.id, titulo: a.titulo, paginas: a.paginas.length, tinta: ink },
  };
}

/* ---------------- anotar desde Discord (/apuntar) ---------------- */
const escHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const NUEVO = "__nuevo__";
const recientes = (l: Apunte[]) => [...l].sort((a, b) => b.actualizado.localeCompare(a.actualizado));

/** Opciones para el autocompletado de Discord (máx. 25). */
export function opcionesCuaderno(ix: Indice, escrito: string) {
  const q = norm(escrito);
  return ix.materias
    .filter((m) => !q || norm(m.nombre).includes(q))
    .slice(0, 25)
    .map((m) => ({ name: `${m.icono || "📓"} ${m.nombre}`.slice(0, 100), value: m.id }));
}
export function opcionesApunte(ix: Indice, cuaderno: string, escrito: string, now = new Date()) {
  const mat = ix.materias.find((m) => m.id === cuaderno) || materiaPedida(cuaderno || "", ix.materias);
  const q = norm(escrito);
  const lista = recientes(ix.apuntes.filter((a) => (!mat || a.materiaId === mat.id) && (!q || norm(a.titulo).includes(q))));
  const hoy = fechaCorta(new Date(localDate(now) + "T12:00:00Z"));
  return [{ name: `＋ Apunte nuevo (${hoy})`, value: NUEVO }, ...lista.slice(0, 24).map((a) => ({ name: `${a.titulo} · ${a.paginas.length} pág.`.slice(0, 100), value: a.id }))];
}

export interface Anotado {
  apunte: Apunte;
  materia: Materia;
  pagina: number;
  creado: boolean;
  url: string;
}

/**
 * Agrega el texto al final del apunte (2–3 renglones más abajo de lo último escrito), subrayado en morado
 * con una etiqueta «Discord · quién · hora». Si no cabe, empieza una página nueva.
 * Sin apunte elegido: el último que se usó de ese cuaderno (o uno nuevo con la fecha de hoy si no hay).
 */
export async function agregarNota(o: { cuaderno: string; apunte?: string; texto: string; autor: string; now?: Date }): Promise<Anotado> {
  const now = o.now || new Date();
  const texto = o.texto.trim().slice(0, 1800);
  if (!texto) throw new Error("Escribe el texto que quieres anotar.");
  let ix = await loadIndice();
  const mat = ix.materias.find((m) => m.id === o.cuaderno) || materiaPedida(o.cuaderno, ix.materias);
  if (!mat) throw new Error(ix.materias.length ? `No encontré el cuaderno «${o.cuaderno}». Tus cuadernos: ${ix.materias.map((m) => m.nombre).join(", ")}.` : "Todavía no tienes cuadernos. Crea uno en el portal (Cuadernos → Nueva materia).");
  let a = o.apunte && o.apunte !== NUEVO ? ix.apuntes.find((x) => x.id === o.apunte && x.materiaId === mat.id) : undefined;
  if (o.apunte && o.apunte !== NUEVO && !a) a = recientes(ix.apuntes.filter((x) => x.materiaId === mat.id && norm(x.titulo).includes(norm(o.apunte!))))[0];
  if (!a && o.apunte !== NUEVO) a = recientes(ix.apuntes.filter((x) => x.materiaId === mat.id))[0];
  let creado = false;
  if (!a) {
    const iso = now.toISOString();
    a = { id: uid(), materiaId: mat.id, titulo: fechaCorta(new Date(localDate(now) + "T12:00:00Z")), creado: iso, actualizado: iso, paginas: [uid()], fondo: "lineas", adjuntos: [] };
    const nuevo = a;
    ix = await mutateIndice((i) => void i.apuntes.push(nuevo));
    creado = true;
  }
  const hora = new Intl.DateTimeFormat("es-CL", { timeZone: tz(), day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).replace(",", "");
  const html =
    `<span style="color:#7c3aed">💬 Discord · ${escHtml(o.autor.slice(0, 40))} · ${hora}</span><br>` +
    `<span style="color:#312e81;text-decoration:underline;text-decoration-color:#8b5cf6;text-decoration-thickness:2px">${escHtml(texto).replace(/\n/g, "<br>")}</span>`;
  const nota: Texto = { id: uid(), t: "t", x: 70, y: 62, w: 860, fs: 20, html };
  const alto = altoTexto(nota);
  let n = a.paginas.length - 1;
  let pid = a.paginas[n];
  const { pagina } = await loadPagina(pid);
  const est = (id: string) => {
    const t = pagina.items.find((i) => i.id === id) as Texto | undefined;
    return t ? altoTexto(t) : 40;
  };
  const fondo = pagina.items.reduce((m, i) => Math.max(m, ((b) => b.y + b.h)(boxOf(i, est))), 0);
  let items = pagina.items;
  nota.y = pagina.items.length ? Math.round(fondo + 80) : 62; // ≈ 2–3 renglones de separación
  if (nota.y + alto > PAGE_H - 50) {
    // no cabe: página nueva al final
    pid = uid();
    items = [];
    nota.y = 62;
    const id = a.id;
    ix = await mutateIndice((i) => {
      const x = i.apuntes.find((y) => y.id === id);
      if (x) x.paginas.push(pid);
    });
    n = (ix.apuntes.find((y) => y.id === id)?.paginas.length || a.paginas.length + 1) - 1;
  }
  await savePagina(pid, { items: [...items, nota] });
  const id = a.id;
  ix = await mutateIndice((i) => {
    const x = i.apuntes.find((y) => y.id === id);
    if (x) x.actualizado = now.toISOString();
  });
  const final = ix.apuntes.find((y) => y.id === id) || a;
  return { apunte: final, materia: mat, pagina: n + 1, creado, url: apunteUrl(final) };
}

/* ---------------- apunte nuevo (por voz o desde Discord) ---------------- */
const etiqueta = (html: string, y: number): Texto => ({ id: uid(), t: "t", x: 70, y, w: 860, fs: 16, html: `<span style="color:#7c3aed">${html}</span>` });

/**
 * Reparte el texto (con «## títulos» y «- viñetas») en cuadros que quepan en la hoja, desde `y` en la
 * última página de `paginas`; agrega páginas si hace falta. Cada sección va en su propio cuadro.
 */
function repartir(texto: string, paginas: Item[][], y: number): Item[][] {
  const lineas = htmlDeApunte(texto).split("<br>");
  let bloque: string[] = [];
  const cerrar = () => {
    if (!bloque.length || !bloque.some((l) => l.trim())) return void (bloque = []);
    const t: Texto = { id: uid(), t: "t", x: 70, y, w: 860, fs: 20, html: bloque.join("<br>") };
    paginas[paginas.length - 1].push(t);
    y += altoTexto(t) + 12;
    bloque = [];
  };
  for (const l of lineas) {
    if (l.startsWith("<b ") && bloque.length) cerrar();
    const prueba: Texto = { id: "x", t: "t", x: 70, y, w: 860, fs: 20, html: [...bloque, l].join("<br>") };
    if (y + altoTexto(prueba) > PAGE_H - 60) {
      cerrar();
      paginas.push([]);
      y = 62;
    }
    bloque.push(l);
    if (bloque.length >= 24) cerrar();
  }
  cerrar();
  return paginas;
}

/** «## Título» → negrita morada, «- punto» → viñeta; el resto como texto normal. */
export function htmlDeApunte(texto: string): string {
  return texto
    .split(/\n/)
    .map((l) => {
      const t = l.trim();
      if (!t) return "";
      const h = /^#{1,4}\s*(.+)$/.exec(t);
      if (h) return `<b style="color:#4c1d95">${escHtml(h[1].replace(/\*\*/g, ""))}</b>`;
      const li = /^[-•*]\s+(.+)$/.exec(t);
      const cuerpo = escHtml((li ? li[1] : t).replace(/\*\*/g, "")).replace(/\*([^*]+)\*/g, "$1");
      return li ? `• ${cuerpo}` : cuerpo;
    })
    .join("<br>")
    .replace(/(<br>){3,}/g, "<br><br>");
}

/**
 * Crea un apunte nuevo en el cuaderno, con título y (si hay) el texto repartido en las páginas que haga falta.
 * Arriba lleva una etiqueta morada «Creado desde Discord · quién · hora».
 */
export async function crearApunte(o: { cuaderno: string; titulo?: string; texto?: string; autor: string; now?: Date; origen?: string }): Promise<Anotado> {
  const now = o.now || new Date();
  let ix = await loadIndice();
  const mat = ix.materias.find((m) => m.id === o.cuaderno) || materiaPedida(o.cuaderno, ix.materias);
  if (!mat) throw new Error(ix.materias.length ? `No encontré el cuaderno «${o.cuaderno}». Tus cuadernos: ${ix.materias.map((m) => m.nombre).join(", ")}.` : "Todavía no tienes cuadernos. Crea uno en el portal (Cuadernos → Nueva materia).");
  const hora = new Intl.DateTimeFormat("es-CL", { timeZone: tz(), day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).replace(",", "");
  const titulo = (o.titulo || "").replace(/\s+/g, " ").trim().slice(0, 80) || fechaCorta(new Date(localDate(now) + "T12:00:00Z"));
  const paginas = repartir((o.texto || "").slice(0, 20000), [[etiqueta(`${escHtml(o.origen || "💬 Creado desde Discord")} · ${escHtml(o.autor.slice(0, 40))} · ${hora}`, 40)]], 90);
  const ids = paginas.map(() => uid());
  for (let n = 0; n < paginas.length; n++) await savePagina(ids[n], { items: paginas[n] });
  const iso = now.toISOString();
  const a: Apunte = { id: uid(), materiaId: mat.id, titulo, creado: iso, actualizado: iso, paginas: ids, fondo: "lineas", adjuntos: [] };
  ix = await mutateIndice((i) => void i.apuntes.push(a));
  return { apunte: a, materia: mat, pagina: paginas.length, creado: true, url: apunteUrl(a) };
}

/**
 * Agrega un texto largo (por ejemplo, un resumen hecho por Cinnabot) al final de un apunte que ya existe,
 * 2–3 renglones debajo de lo último, con la etiqueta morada; sigue en páginas nuevas si no cabe.
 */
export async function anexarTexto(o: { cuaderno: string; apunte?: string; texto: string; autor: string; now?: Date }): Promise<Anotado> {
  const now = o.now || new Date();
  let ix = await loadIndice();
  const mat = ix.materias.find((m) => m.id === o.cuaderno) || materiaPedida(o.cuaderno, ix.materias);
  if (!mat) throw new Error(`No encontré el cuaderno «${o.cuaderno}».`);
  let a = o.apunte ? ix.apuntes.find((x) => x.id === o.apunte) : undefined;
  if (!a) a = recientes(ix.apuntes.filter((x) => x.materiaId === mat.id))[0];
  if (!a) return crearApunte({ cuaderno: mat.id, texto: o.texto, autor: o.autor, now });
  const hora = new Intl.DateTimeFormat("es-CL", { timeZone: tz(), day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).replace(",", "");
  const ultimaId = a.paginas[a.paginas.length - 1];
  const { pagina } = await loadPagina(ultimaId);
  const est = (id: string) => {
    const t = pagina.items.find((i) => i.id === id) as Texto | undefined;
    return t ? altoTexto(t) : 40;
  };
  const fondo = pagina.items.reduce((m, i) => Math.max(m, ((b) => b.y + b.h)(boxOf(i, est))), 0);
  let y = pagina.items.length ? Math.round(fondo + 80) : 40;
  const paginas: Item[][] = [[...pagina.items]];
  if (y + 120 > PAGE_H - 60) (paginas.push([]), (y = 40));
  paginas[paginas.length - 1].push(etiqueta(`💬 Discord · ${escHtml(o.autor.slice(0, 40))} · ${hora}`, y));
  repartir(o.texto.slice(0, 20000), paginas, y + 40);
  const ids = [ultimaId, ...paginas.slice(1).map(() => uid())];
  for (let n = 0; n < paginas.length; n++) await savePagina(ids[n], { items: paginas[n] });
  const id = a.id;
  ix = await mutateIndice((i) => {
    const x = i.apuntes.find((y2) => y2.id === id);
    if (x) {
      x.paginas.push(...ids.slice(1));
      x.actualizado = now.toISOString();
    }
  });
  const final = ix.apuntes.find((y2) => y2.id === id) || a;
  return { apunte: final, materia: mat, pagina: final.paginas.length, creado: false, url: apunteUrl(final) };
}

/** Borra un apunte y sus páginas (queda en los respaldos automáticos del portal). */
export async function eliminarApunte(id: string): Promise<Apunte | null> {
  const ix = await loadIndice();
  const a = ix.apuntes.find((x) => x.id === id);
  if (!a) return null;
  await mutateIndice((i) => void (i.apuntes = i.apuntes.filter((x) => x.id !== id)));
  for (const p of a.paginas) await deletePagina(p).catch(() => {});
  return a;
}

/** Pasa un apunte a otro cuaderno. */
export async function moverApunte(id: string, materiaId: string): Promise<Apunte | null> {
  let movido: Apunte | null = null;
  await mutateIndice((i) => {
    const x = i.apuntes.find((y2) => y2.id === id);
    if (x && i.materias.some((m) => m.id === materiaId)) {
      x.materiaId = materiaId;
      x.actualizado = new Date().toISOString();
      movido = { ...x };
    }
  });
  return movido;
}
