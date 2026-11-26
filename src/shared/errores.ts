/**
 * Registro de errores del Portal Sophia y de Cinnabot.
 *
 * Llegan de varios lados (origen): la página (navegador), el servidor (Edge Function), Discord, la voz del PC,
 * Cinnabot 3D y el respaldo externo. Los errores iguales se juntan en uno solo (huella) y cuentan cuántas veces pasó.
 *  - Se guardan en Netlify Blobs (almacén «errores», un solo archivo con los últimos MAX).
 *  - Se ven en el panel de admin → 🐞 Errores (con el PIN).
 *  - Avisan en Discord, en el canal DISCORD_CANAL_LOG (#log-cinnabot), cuando el error es nuevo,
 *    cuando vuelve después de marcarse como resuelto o, si sigue pasando, como mucho una vez cada AVISO_CADA horas.
 *
 * Nunca se guardan los datos que se estaban enviando (preguntas, apuntes, archivos): solo el mensaje del error,
 * dónde pasó y la pila (stack), recortados.
 */
import { getEnv } from "./ai/ai";
import type { BlobStore } from "./biblioteca";
import { memoryStore } from "./biblioteca";

export type Origen = "portal" | "servidor" | "discord" | "voz-pc" | "cinnabot3d" | "respaldo" | "prueba";
export type Nivel = "error" | "aviso";
export interface ErrorItem {
  id: string; // huella
  origen: Origen;
  nivel: Nivel;
  mensaje: string;
  donde?: string; // sección, ruta o comando
  detalle?: string; // pila / contexto técnico
  dispositivo?: string;
  version?: string;
  veces: number;
  primera: string;
  ultima: string;
  resuelto?: string; // fecha en que se marcó como resuelto
  avisado?: string; // última vez que se avisó en Discord
}
export interface Reporte {
  origen: Origen;
  nivel?: Nivel;
  mensaje: string;
  donde?: string;
  detalle?: string;
  dispositivo?: string;
  version?: string;
}

export const MAX = 300;
export const AVISO_CADA = 6; // horas
export const CANAL_LOG_DEFECTO = "1575557397135622235"; // #log-cinnabot
const ORIGENES: Origen[] = ["portal", "servidor", "discord", "voz-pc", "cinnabot3d", "respaldo", "prueba"];
const KEY = "lista.json";

/* ------------------------------ almacén ------------------------------ */
let store: BlobStore | null = null;
/** Para pruebas. */
export const setErroresStore = (s: BlobStore | null) => (store = s);
async function almacen(): Promise<BlobStore> {
  if (store) return store;
  if (typeof (globalThis as any).Netlify === "undefined" && !getEnv("NETLIFY_BLOBS_CONTEXT")) return (store = memoryStore());
  const { getStore } = await import("@netlify/blobs");
  // como en la biblioteca: un almacén nuevo en cada operación (el permiso vence)
  const s = () => getStore({ name: "errores", consistency: "strong" });
  return {
    getBytes: async () => null,
    setBytes: async () => {},
    getJSON: async (k) => ((await s().get(k, { type: "json" })) as any) ?? null,
    setJSON: async (k, d) => void (await s().setJSON(k, d)),
    delete: async (k) => void (await s().delete(k)),
  };
}
async function leer(): Promise<ErrorItem[]> {
  return ((await (await almacen()).getJSON<ErrorItem[]>(KEY)) || []).filter(Boolean);
}
async function guardar(l: ErrorItem[]) {
  // los más recientes primero; si sobran, se van primero los resueltos y los más viejos
  l.sort((a, b) => (a.resuelto ? 1 : 0) - (b.resuelto ? 1 : 0) || b.ultima.localeCompare(a.ultima));
  await (await almacen()).setJSON(KEY, l.slice(0, MAX).sort((a, b) => b.ultima.localeCompare(a.ultima)));
}

/* ------------------------------ limpiar lo que llega ------------------------------ */
const corta = (s: unknown, n: number) => String(s ?? "").replace(/\s+$/g, "").slice(0, n);
/** Quita lo que cambia entre repeticiones del mismo error (números, ids, direcciones) para agruparlo. */
export function normalizar(m: string) {
  return m
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, "<url>")
    .replace(/[0-9a-f]{8,}/g, "<id>")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}
function primeraLinea(stack = "") {
  return (stack.split("\n").find((l) => /\bat\b|@/.test(l)) || "").replace(/\?[^:)]*/g, "").replace(/:\d+:\d+/g, "").trim().slice(0, 160);
}
export function huella(r: Pick<Reporte, "origen" | "mensaje" | "donde" | "detalle">) {
  const s = `${r.origen}|${normalizar(r.mensaje)}|${normalizar(r.donde || "").replace(/\/<id>.*/, "")}|${primeraLinea(r.detalle)}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
export function limpiar(r: any): Reporte | null {
  if (!r || typeof r !== "object") return null;
  const mensaje = corta(r.mensaje, 500).trim();
  if (!mensaje) return null;
  return {
    origen: ORIGENES.includes(r.origen) ? r.origen : "portal",
    nivel: r.nivel === "aviso" ? "aviso" : "error",
    mensaje,
    donde: corta(r.donde, 200) || undefined,
    detalle: corta(r.detalle, 3000) || undefined,
    dispositivo: corta(r.dispositivo, 160) || undefined,
    version: corta(r.version, 60) || undefined,
  };
}
/** Ruido del navegador que no es del portal (extensiones, avisos inofensivos). */
export function esRuido(r: Reporte) {
  return (
    /^script error\.?$/i.test(r.mensaje) ||
    /resizeobserver loop/i.test(r.mensaje) ||
    /chrome-extension:|moz-extension:|safari-extension:/i.test(r.detalle || "") ||
    /^(cancel|abort)|aborterror|the user aborted|the operation was aborted/i.test(r.mensaje)
  );
}

/* ------------------------------ registrar ------------------------------ */
export async function registrarError(entrada: Reporte, opts: { avisar?: boolean } = {}): Promise<{ item: ErrorItem; nuevo: boolean; avisado: boolean } | null> {
  const r = limpiar(entrada);
  if (!r || esRuido(r)) return null;
  const id = huella(r);
  const ahora = new Date().toISOString();
  const l = await leer();
  let item = l.find((x) => x.id === id);
  const nuevo = !item;
  const volvio = !!item?.resuelto;
  if (!item) {
    item = { id, ...r, nivel: r.nivel || "error", veces: 0, primera: ahora, ultima: ahora };
    l.unshift(item);
  }
  Object.assign(item, { veces: item.veces + 1, ultima: ahora, mensaje: r.mensaje, detalle: r.detalle || item.detalle, dispositivo: r.dispositivo || item.dispositivo, version: r.version || item.version, donde: r.donde || item.donde });
  delete item.resuelto;
  const toca = nuevo || volvio || !item.avisado || Date.now() - Date.parse(item.avisado) > AVISO_CADA * 3600_000;
  let avisado = false;
  if (toca && opts.avisar !== false) {
    avisado = await avisarDiscord(item, nuevo ? "nuevo" : volvio ? "volvio" : "sigue").catch(() => false);
    if (avisado) item.avisado = ahora;
  }
  await guardar(l);
  return { item, nuevo, avisado };
}

/* ------------------------------ Discord (#log-cinnabot) ------------------------------ */
const ICONO: Record<Origen, string> = { portal: "🌐", servidor: "🖥️", discord: "💬", "voz-pc": "📞", cinnabot3d: "🧸", respaldo: "🛟", prueba: "🧪" };
export function textoAviso(e: ErrorItem, tipo: "nuevo" | "volvio" | "sigue") {
  const cab = tipo === "nuevo" ? "Error nuevo" : tipo === "volvio" ? "Volvió un error que estaba resuelto" : `Sigue pasando (${e.veces} veces)`;
  const portal = (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "");
  const l = [
    `${e.nivel === "aviso" ? "⚠️" : "🐞"} **${cab}** · ${ICONO[e.origen]} ${e.origen}${e.donde ? ` · \`${e.donde.slice(0, 80)}\`` : ""}`,
    `> ${e.mensaje.slice(0, 300).replace(/\n+/g, " ")}`,
  ];
  if (e.detalle) l.push("```\n" + e.detalle.split("\n").slice(0, 6).join("\n").slice(0, 600).replace(/```/g, "ˋˋˋ") + "\n```");
  l.push(`-# ${[e.dispositivo, e.version].filter(Boolean).join(" · ")}${e.dispositivo || e.version ? " · " : ""}Panel de admin → 🐞 Errores · ${portal}`);
  return l.join("\n").slice(0, 1950);
}
export async function avisarDiscord(e: ErrorItem, tipo: "nuevo" | "volvio" | "sigue"): Promise<boolean> {
  const token = getEnv("DISCORD_BOT_TOKEN");
  const canal = getEnv("DISCORD_CANAL_LOG") || CANAL_LOG_DEFECTO;
  if (!token || !canal) return false;
  const base = (getEnv("DISCORD_API_BASE") || "https://discord.com/api/v10").replace(/\/+$/, "");
  const r = await fetch(`${base}/channels/${canal}/messages`, {
    method: "POST",
    headers: { authorization: `Bot ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ content: textoAviso(e, tipo), allowed_mentions: { parse: [] } }),
  });
  if (!r.ok) console.warn("No pude avisar en #log-cinnabot:", r.status, (await r.text()).slice(0, 200));
  return r.ok;
}

/* ------------------------------ panel de admin ------------------------------ */
export async function listarErrores() {
  return leer();
}
export async function marcarResuelto(id: string, resuelto: boolean) {
  const l = await leer();
  const it = l.find((x) => x.id === id);
  if (!it) return false;
  if (resuelto) it.resuelto = new Date().toISOString();
  else delete it.resuelto;
  await guardar(l);
  return true;
}
export async function borrarErrores(que: { id?: string; resueltos?: boolean; todos?: boolean }) {
  const l = await leer();
  const quedan = que.todos ? [] : l.filter((x) => !(que.id ? x.id === que.id : que.resueltos ? x.resuelto : false));
  await guardar(quedan);
  return l.length - quedan.length;
}

/* ------------------------------ ruta /api/errores ------------------------------ */
async function sha256Hex(t: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
/** El mismo PIN del panel secreto. En el servidor se compara con ADMIN_PIN_HASH (o VITE_ADMIN_PIN_HASH). */
export const PIN_HASH_DEFECTO = "73016c0b7329f7196f60263bdc1ed2cdd9b50f8d7e96e30499be3334d060a045";
export async function pinOk(pin: string | null) {
  if (!pin) return false;
  const esperado = getEnv("ADMIN_PIN_HASH") || getEnv("VITE_ADMIN_PIN_HASH") || PIN_HASH_DEFECTO;
  return (await sha256Hex(pin.trim())) === esperado;
}
const J = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/**
 * POST (cualquiera; con límite): reportar un error. Responde 204.
 * GET / PATCH / DELETE (con el PIN en x-admin-pin): ver, marcar resuelto y borrar.
 * `esperar` deja que el aviso a Discord termine después de responder (waitUntil).
 */
export async function erroresRoute(req: Request, esperar: (p: Promise<unknown>) => void = (p) => void p.catch(() => {})): Promise<Response> {
  if (req.method === "POST") {
    const len = Number(req.headers.get("content-length") || 0);
    if (len > 12_000) return J({ error: "Demasiado grande" }, 413);
    let body: any;
    try {
      body = JSON.parse((await req.text()).slice(0, 12_000));
    } catch {
      return J({ error: "Pedido inválido" }, 400);
    }
    const r = limpiar(body);
    if (!r) return J({ error: "Falta el mensaje" }, 400);
    if (r.origen === "servidor") r.origen = "portal"; // desde fuera no se puede hacer pasar por el servidor
    if (r.origen === "prueba" && !(await pinOk(req.headers.get("x-admin-pin")))) return J({ error: "PIN incorrecto" }, 401);
    esperar(registrarError(r).catch((e) => console.warn("No pude registrar el error:", e?.message)));
    return new Response(null, { status: 204 });
  }
  if (!(await pinOk(req.headers.get("x-admin-pin")))) return J({ error: "PIN incorrecto" }, 401);
  if (req.method === "GET") {
    const canal = !!getEnv("DISCORD_BOT_TOKEN");
    return J({ errores: await listarErrores(), discord: canal ? getEnv("DISCORD_CANAL_LOG") || CANAL_LOG_DEFECTO : null });
  }
  let body: any = {};
  try {
    body = await req.json();
  } catch {}
  if (req.method === "PATCH") return J({ ok: await marcarResuelto(String(body.id || ""), body.resuelto !== false) });
  if (req.method === "DELETE") return J({ borrados: await borrarErrores({ id: body.id ? String(body.id) : undefined, resueltos: !!body.resueltos, todos: !!body.todos }) });
  return J({ error: "Método no permitido" }, 405);
}

/** Para el servidor: registra sin bloquear la respuesta. */
export function errorDelServidor(donde: string, e: any, esperar?: (p: Promise<unknown>) => void, nivel: Nivel = "error", origen: Origen = "servidor") {
  const p = registrarError({ origen, nivel, donde, mensaje: String(e?.message || e || "Error desconocido"), detalle: e?.stack ? String(e.stack) : undefined }).catch(() => null);
  if (esperar) esperar(p);
  return p;
}
