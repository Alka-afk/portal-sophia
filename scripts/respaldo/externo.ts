/**
 * Respaldo externo del Portal Sophia: una copia FUERA de Firebase y de Netlify, en Cloudflare R2.
 *
 * Qué copia (lo corre GitHub Actions todos los días, ver .github/workflows/respaldo-externo.yml):
 *  1. Firestore completo (horario, apuntes, cuadernos, cartas, lector, calculadora…), comprimido:
 *       firestore/<fecha>.json.gz  ·  se guardan los últimos 30 y uno por cada mes.
 *  2. La biblioteca de documentos (Netlify Blobs, almacén «biblioteca»), archivo por archivo:
 *       biblioteca/objetos/<clave>  ·  solo se copia lo nuevo o lo que cambió (según su etag).
 *       biblioteca/manifiesto.json   ·  qué hay copiado. Lo que se borra en Netlify NO se borra aquí: queda marcado.
 *       biblioteca/indices/<fecha>.json · el índice de la biblioteca de cada día (para recuperar archivos borrados).
 *
 * Este archivo no depende de dónde corre: recibe el almacén R2, la biblioteca y la foto de Firestore (así se prueba).
 */
import { gunzipSync, gzipSync } from "node:zlib";
import type { Snapshot } from "../../src/shared/backup.ts";

/* ------------------------------ piezas que se inyectan ------------------------------ */
export interface Bucket {
  put(key: string, data: Uint8Array, type?: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  list(prefix: string): Promise<string[]>;
  delete(key: string): Promise<void>;
}
export interface Biblioteca {
  list(): Promise<{ key: string; etag: string }[]>;
  get(key: string): Promise<Uint8Array | null>;
  set(key: string, data: Uint8Array): Promise<void>;
}
export interface Manifiesto {
  [key: string]: { etag: string; size: number; copiado: string; borrado?: string };
}
export interface Resumen {
  fecha: string;
  firestore?: { archivo: string; documentos: number; bytes: number; borrados: string[] };
  biblioteca?: { total: number; copiados: number; bytesCopiados: number; marcadosBorrados: number; errores: string[] };
  alertas: string[];
}

const txt = (s: string) => new TextEncoder().encode(s);
const json = <T>(b: Uint8Array | null): T | null => (b ? (JSON.parse(new TextDecoder().decode(b)) as T) : null);
/** 2026-11-26T07-17-03Z: sirve como nombre de archivo y se ordena bien. */
export const sello = (d = new Date()) => d.toISOString().replace(/\.\d+Z$/, "Z").replace(/:/g, "-");

/* ------------------------------ retención ------------------------------ */
/** De una lista de archivos con sello, cuáles borrar: se quedan los `ultimos` más nuevos y el más nuevo de cada mes. */
export function sobrantes(archivos: string[], ultimos = 30): string[] {
  const ord = [...archivos].sort().reverse();
  const quedan = new Set(ord.slice(0, ultimos));
  const mes = new Map<string, string>();
  for (const a of ord) {
    const m = /(\d{4}-\d{2})-\d{2}T/.exec(a)?.[1];
    if (m && !mes.has(m)) mes.set(m, a);
  }
  for (const a of mes.values()) quedan.add(a);
  return ord.filter((a) => !quedan.has(a));
}

/* ------------------------------ 1. Firestore ------------------------------ */
export async function respaldarFirestore(r2: Bucket, foto: () => Promise<Snapshot>, resumen: Resumen) {
  const snap = await foto();
  const n = Object.keys(snap.docs).length;
  if (!n) throw new Error("La foto de Firestore salió vacía: no se pudo leer la nube (¿cambiaron las reglas o las claves?).");
  const gz = gzipSync(txt(JSON.stringify(snap)), { level: 9 });
  const archivo = `firestore/${resumen.fecha}.json.gz`;
  // ¿se perdió algo? se compara con el respaldo anterior antes de guardar el nuevo
  const prev = json<{ documentos: number; archivo: string }>(await r2.get("firestore/ultimo.json"));
  if (prev && n < prev.documentos * 0.7)
    resumen.alertas.push(`Firestore tiene ${n} documentos y el respaldo anterior tenía ${prev.documentos}. Si nadie borró cosas a propósito, puede haberse perdido información: el respaldo anterior es ${prev.archivo}.`);
  await r2.put(archivo, gz, "application/gzip");
  await r2.put("firestore/ultimo.json", txt(JSON.stringify({ archivo, documentos: n, bytes: gz.length, fecha: snap.createdAt })), "application/json");
  const borrar = sobrantes((await r2.list("firestore/")).filter((k) => k.endsWith(".json.gz")));
  for (const k of borrar) await r2.delete(k);
  resumen.firestore = { archivo, documentos: n, bytes: gz.length, borrados: borrar };
}

export async function leerFirestore(r2: Bucket, archivo: string): Promise<Snapshot> {
  if (archivo === "ultimo") archivo = json<{ archivo: string }>(await r2.get("firestore/ultimo.json"))?.archivo || "";
  if (!archivo.startsWith("firestore/")) archivo = `firestore/${archivo}`;
  if (!archivo.endsWith(".json.gz")) archivo += ".json.gz";
  const b = await r2.get(archivo);
  if (!b) throw new Error(`No existe ${archivo} en el respaldo externo.`);
  return JSON.parse(new TextDecoder().decode(gunzipSync(b)));
}

/* ------------------------------ 2. Biblioteca ------------------------------ */
const MANIFIESTO = "biblioteca/manifiesto.json";
export async function leerManifiesto(r2: Bucket): Promise<Manifiesto> {
  return json<Manifiesto>(await r2.get(MANIFIESTO)) || {};
}

export async function respaldarBiblioteca(r2: Bucket, bib: Biblioteca, resumen: Resumen, opts: { guardarCada?: number; log?: (m: string) => void } = {}) {
  const man = await leerManifiesto(r2);
  const blobs = await bib.list();
  const ahora = new Date().toISOString();
  const r = { total: blobs.length, copiados: 0, bytesCopiados: 0, marcadosBorrados: 0, errores: [] as string[] };
  let pendientes = 0;
  for (const { key, etag } of blobs) {
    const prev = man[key];
    if (prev && prev.etag === etag && !prev.borrado) continue;
    try {
      const data = await bib.get(key);
      if (!data) continue; // se borró mientras se copiaba
      await r2.put(`biblioteca/objetos/${key}`, data);
      man[key] = { etag, size: data.length, copiado: ahora };
      r.copiados++;
      r.bytesCopiados += data.length;
      opts.log?.(`  copiado ${key} (${data.length} bytes)`);
      // se guarda el manifiesto cada tanto: si el trabajo se corta, lo copiado no se vuelve a copiar
      if (++pendientes >= (opts.guardarCada ?? 40)) {
        await r2.put(MANIFIESTO, txt(JSON.stringify(man)), "application/json");
        pendientes = 0;
      }
    } catch (e: any) {
      r.errores.push(`${key}: ${e?.message || e}`);
    }
  }
  const vivos = new Set(blobs.map((b) => b.key));
  for (const [k, v] of Object.entries(man))
    if (!vivos.has(k) && !v.borrado) {
      v.borrado = ahora; // se conserva la copia: así se puede recuperar un archivo borrado por error
      r.marcadosBorrados++;
    }
  await r2.put(MANIFIESTO, txt(JSON.stringify(man)), "application/json");
  // el índice de hoy (lista de documentos con nombre y materia) también queda fechado
  const ix = vivos.has("index.json") ? await bib.get("index.json") : null;
  if (ix) {
    await r2.put(`biblioteca/indices/${resumen.fecha}.json`, ix, "application/json");
    for (const k of sobrantes((await r2.list("biblioteca/indices/")).filter((k) => k.endsWith(".json")))) await r2.delete(k);
  }
  if (r.errores.length) resumen.alertas.push(`No se pudieron copiar ${r.errores.length} archivos de la biblioteca (se reintenta mañana): ${r.errores.slice(0, 3).join(" · ")}`);
  if (blobs.length === 0 && Object.keys(man).some((k) => !man[k].borrado || man[k].borrado === ahora))
    resumen.alertas.push("La biblioteca de Netlify aparece vacía, pero el respaldo tenía archivos. Si nadie la vació a propósito, revisa: las copias siguen en R2.");
  resumen.biblioteca = r;
}

/**
 * Devuelve a Netlify los archivos que faltan.
 *  - indice: fecha del índice a usar (por defecto el actual de Netlify si existe; si no, el último respaldado).
 *  - todo: vuelve a escribir también los que ya están.
 */
export async function restaurarBiblioteca(r2: Bucket, bib: Biblioteca, opts: { indice?: string; todo?: boolean; log?: (m: string) => void } = {}) {
  const man = await leerManifiesto(r2);
  const vivos = new Set((await bib.list()).map((b) => b.key));
  let n = 0;
  for (const k of Object.keys(man)) {
    if (k === "index.json") continue;
    if (vivos.has(k) && !opts.todo) continue;
    const data = await r2.get(`biblioteca/objetos/${k}`);
    if (!data) continue;
    await bib.set(k, data);
    n++;
    opts.log?.(`  devuelto ${k}`);
  }
  let indice: string | null = null;
  if (opts.indice || !vivos.has("index.json")) {
    const ixs = (await r2.list("biblioteca/indices/")).sort();
    indice = opts.indice ? ixs.find((k) => k.includes(opts.indice!)) || null : ixs.at(-1) || null;
    if (opts.indice && !indice) throw new Error(`No hay un índice de la biblioteca con «${opts.indice}». Usa «listar» para ver las fechas.`);
    const data = indice ? await r2.get(indice) : null;
    if (data) await bib.set("index.json", data);
  }
  return { devueltos: n, indice };
}

/* ------------------------------ resumen legible ------------------------------ */
const mb = (b: number) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(1).replace(".", ",")} MB`);
export function textoResumen(r: Resumen): string {
  const l = [`🛟 Respaldo externo ${r.fecha}`];
  if (r.firestore) l.push(`- Firestore: ${r.firestore.documentos} documentos → ${r.firestore.archivo} (${mb(r.firestore.bytes)})${r.firestore.borrados.length ? `; se limpiaron ${r.firestore.borrados.length} respaldos viejos` : ""}`);
  if (r.biblioteca) l.push(`- Biblioteca: ${r.biblioteca.total} objetos en Netlify, ${r.biblioteca.copiados} copiados hoy (${mb(r.biblioteca.bytesCopiados)})${r.biblioteca.marcadosBorrados ? `, ${r.biblioteca.marcadosBorrados} marcados como borrados (la copia se conserva)` : ""}`);
  for (const a of r.alertas) l.push(`⚠️ ${a}`);
  return l.join("\n");
}
