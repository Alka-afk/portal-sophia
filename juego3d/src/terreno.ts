/**
 * La tierra firme de los niveles de camino: un continente flotante hecho de zonas (ver ZonaTierra en
 * tipos.ts) que se juntan en un solo suelo con relieve. Aquí está solo la forma (sin three.js), para que la
 * usen igual el juego, el generador de niveles y las pruebas:
 *  - la altura en cada punto es la de la zona más alta que lo cubre, más unas ondas suaves del terreno;
 *  - las orillas se ondulan (no son elipses perfectas);
 *  - los caminos suben y bajan siguiendo sus puntos (rampas y senderos);
 *  - las lomas son colinas suaves que se pueden subir caminando;
 *  - los huecos cortan el suelo: ríos (con agua, que bota a Cinnabot si se cae) o grietas al vacío.
 * Como Suelo, Cinnabot camina por las subidas y bajadas y choca con los acantilados (lo que sube más que un
 * escalón).
 */
import type { P3, Suelo, SueloTierra, ZonaTierra } from "./tipos";

/* ------------------------------ ruido suave (determinista) ------------------------------ */
function hash(i: number, j: number, s: number) {
  let h = (i * 374761393 + j * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Ruido de valores suave entre −1 y 1. */
export function ruido2(x: number, z: number, s = 0): number {
  const i = Math.floor(x),
    j = Math.floor(z);
  const fx = x - i,
    fz = z - j;
  const u = fx * fx * (3 - 2 * fx),
    v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j, s),
    b = hash(i + 1, j, s),
    c = hash(i, j + 1, s),
    d = hash(i + 1, j + 1, s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

/** Las ondas del terreno (se suman a todas las zonas, así las juntas calzan). */
export function ondas(x: number, z: number): number {
  return 0.12 * ruido2(x * 0.08, z * 0.08, 5) + 0.04 * ruido2(x * 0.21, z * 0.21, 9);
}

/** Lo que sube un escalón: más que esto ya es una pared (acantilado). */
export const ESCALON = 0.4;
/** El agua de los ríos queda así de abajo de la orilla. */
export const HONDO_AGUA = 1.25;

/* ------------------------------ distancia a una línea quebrada ------------------------------ */
interface Cerca {
  d: number;
  /** Índice del tramo y posición en él (0..1). */
  k: number;
  t: number;
}
function cercaDe(pts: { x: number; z: number }[], x: number, z: number): Cerca {
  let mejor: Cerca = { d: Infinity, k: 0, t: 0 };
  if (pts.length === 1) return { d: Math.hypot(x - pts[0].x, z - pts[0].z), k: 0, t: 0 };
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k],
      b = pts[k + 1];
    const vx = b.x - a.x,
      vz = b.z - a.z;
    const l2 = vx * vx + vz * vz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / l2));
    const d = Math.hypot(x - (a.x + vx * t), z - (a.z + vz * t));
    if (d < mejor.d) mejor = { d, k, t };
  }
  return mejor;
}

/** Distancia de (x, z) a una línea quebrada. */
export function distanciaA(pts: { x: number; z: number }[], x: number, z: number): number {
  return cercaDe(pts, x, z).d;
}

/* ------------------------------ cada zona ------------------------------ */
interface Caja2 {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
function cajaDe(z: ZonaTierra): Caja2 {
  const m = 2;
  if (z.tipo === "llano") {
    const r = Math.max(z.w, z.d) / 2 + m + (z.orilla ?? 0.8);
    return { x0: z.x - r, z0: z.z - r, x1: z.x + r, z1: z.z + r };
  }
  if (z.tipo === "loma") return { x0: z.x - z.r - m, z0: z.z - z.r - m, x1: z.x + z.r + m, z1: z.z + z.r + m };
  const pts = z.puntos;
  const r = z.ancho / 2 + m;
  return { x0: Math.min(...pts.map((p) => p.x)) - r, z0: Math.min(...pts.map((p) => p.z)) - r, x1: Math.max(...pts.map((p) => p.x)) + r, z1: Math.max(...pts.map((p) => p.z)) + r };
}

/** Cuánto adentro de la zona está (x, z) en metros (negativo: afuera). Solo para llanos y lomas. */
function adentroLlano(z: Extract<ZonaTierra, { tipo: "llano" }>, x: number, zz: number): number {
  const c = Math.cos(-(z.giro ?? 0)),
    s = Math.sin(-(z.giro ?? 0));
  const dx = x - z.x,
    dz = zz - z.z;
  const lx = dx * c - dz * s,
    lz = dx * s + dz * c;
  const a = z.w / 2,
    b = z.d / 2;
  const ond = (z.orilla ?? 0.8) * ruido2(x * 0.16, zz * 0.16, 3);
  if ((z.forma ?? "elipse") === "caja") {
    // caja con las esquinas redondeadas
    const r = Math.min(2.5, a * 0.4, b * 0.4);
    const qx = Math.abs(lx) - (a - r),
      qz = Math.abs(lz) - (b - r);
    const fuera = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
    return -fuera + ond;
  }
  // elipse: distancia aproximada (radio normalizado por el semieje menor)
  const q = Math.hypot(lx / a, lz / b);
  return (1 - q) * Math.min(a, b) + ond;
}

export interface Sondeo {
  y: number;
  suelo: SueloTierra;
  hielo: boolean;
  /** Qué tan adentro del sendero (0 en la orilla, 1 ya adentro): para que el borde se vea suave. */
  mezcla: number;
}

/* ------------------------------ la tierra ------------------------------ */
const CELDA = 16;

export class Tierra implements Suelo {
  readonly tipo = "pasto" as const;
  activa = true;
  dx = 0;
  dy = 0;
  dz = 0;
  /** (No se usa: la altura sale de alturaEn.) */
  top = 0;
  bottom = -1e9;
  readonly caja: Caja2;
  private celdas: number[][] = [];
  private nx: number;
  private nz: number;

  constructor(readonly zonas: ZonaTierra[]) {
    const cajas = zonas.map(cajaDe);
    this.caja = {
      x0: Math.min(...cajas.map((c) => c.x0)),
      z0: Math.min(...cajas.map((c) => c.z0)),
      x1: Math.max(...cajas.map((c) => c.x1)),
      z1: Math.max(...cajas.map((c) => c.z1)),
    };
    this.nx = Math.max(1, Math.ceil((this.caja.x1 - this.caja.x0) / CELDA));
    this.nz = Math.max(1, Math.ceil((this.caja.z1 - this.caja.z0) / CELDA));
    for (let i = 0; i < this.nx * this.nz; i++) this.celdas.push([]);
    cajas.forEach((c, k) => {
      const i0 = Math.floor((c.x0 - this.caja.x0) / CELDA),
        i1 = Math.floor((c.x1 - this.caja.x0) / CELDA);
      const j0 = Math.floor((c.z0 - this.caja.z0) / CELDA),
        j1 = Math.floor((c.z1 - this.caja.z0) / CELDA);
      for (let i = Math.max(0, i0); i <= Math.min(this.nx - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(this.nz - 1, j1); j++) this.celdas[j * this.nx + i].push(k);
    });
  }

  private zonasEn(x: number, z: number): number[] | null {
    if (x < this.caja.x0 || x > this.caja.x1 || z < this.caja.z0 || z > this.caja.z1) return null;
    const i = Math.min(this.nx - 1, Math.floor((x - this.caja.x0) / CELDA)),
      j = Math.min(this.nz - 1, Math.floor((z - this.caja.z0) / CELDA));
    return this.celdas[j * this.nx + i];
  }

  /** ¿(x, z) cae en un hueco? Devuelve el hueco (o null). */
  private huecoEn(lista: number[], x: number, z: number): Extract<ZonaTierra, { tipo: "hueco" }> | null {
    for (const k of lista) {
      const zo = this.zonas[k];
      if (zo.tipo !== "hueco") continue;
      const c = cercaDe(zo.puntos, x, z);
      if (c.d < zo.ancho / 2 + 0.3 * ruido2(x * 0.3, z * 0.3, 7)) return zo;
    }
    return null;
  }

  /** Altura, tipo de suelo y hielo en (x, z) (o null si no hay suelo). */
  sondear(x: number, z: number): Sondeo | null {
    const lista = this.zonasEn(x, z);
    if (!lista || !lista.length) return null;
    if (this.huecoEn(lista, x, z)) return null;
    let y = -Infinity;
    let suelo: SueloTierra = "pasto";
    let hielo = false;
    let caminoY = -Infinity;
    let caminoSuelo: SueloTierra | null = null;
    let caminoHielo = false;
    let caminoMezcla = 1;
    for (const k of lista) {
      const zo = this.zonas[k];
      if (zo.tipo === "llano") {
        if (adentroLlano(zo, x, z) <= 0) continue;
        if (zo.y > y + 1e-6) {
          y = zo.y;
          suelo = zo.suelo ?? "pasto";
          hielo = !!zo.hielo;
        }
      } else if (zo.tipo === "loma") {
        const d = Math.hypot(x - zo.x, z - zo.z);
        if (d >= zo.r) continue;
        const h = zo.y + zo.alto * (0.5 + 0.5 * Math.cos((Math.PI * d) / zo.r));
        if (h > y + 1e-6) {
          y = h;
          suelo = zo.suelo ?? "pasto";
          hielo = false;
        }
      } else if (zo.tipo === "camino") {
        const c = cercaDe(zo.puntos, x, z);
        const adentro = zo.ancho / 2 + 0.2 * ruido2(x * 0.4, z * 0.4, 11) - c.d;
        if (adentro <= 0) continue;
        const a = zo.puntos[c.k],
          b = zo.puntos[Math.min(zo.puntos.length - 1, c.k + 1)];
        const h = a.y + (b.y - a.y) * c.t;
        if (h > y + 1e-6) {
          y = h;
          suelo = zo.suelo ?? "sendero";
          hielo = !!zo.hielo;
        }
        // el sendero se dibuja aunque vaya al mismo nivel que el pasto
        if (h > caminoY) {
          caminoY = h;
          caminoSuelo = zo.suelo ?? "sendero";
          caminoHielo = !!zo.hielo;
          caminoMezcla = Math.min(1, adentro / 1.1);
        }
      }
    }
    if (y === -Infinity) return null;
    let mezcla = 1;
    // (el lago congelado tapa el sendero: se patina igual)
    if (caminoSuelo && caminoY >= y - 0.05 && !hielo) {
      // sobre el pasto, la orilla del sendero se funde con el pasto
      if (suelo === "pasto" || caminoY > y - 0.05) mezcla = caminoY > y + 0.05 ? 1 : caminoMezcla;
      suelo = caminoSuelo;
      hielo = caminoHielo;
    }
    return { y: y + ondas(x, z), suelo, hielo, mezcla };
  }

  alturaEn(x: number, z: number): number | null {
    return this.sondear(x, z)?.y ?? null;
  }

  resbalaEn(x: number, z: number): boolean {
    return this.sondear(x, z)?.hielo ?? false;
  }

  /** Nivel del agua si (x, z) cae en un río (o null). */
  aguaEn(x: number, z: number): number | null {
    const lista = this.zonasEn(x, z);
    if (!lista) return null;
    const h = this.huecoEn(lista, x, z);
    if (!h || !h.agua) return null;
    return this.orillaDe(h) - HONDO_AGUA;
  }

  /** Altura de la orilla de un río: la del suelo junto a sus puntos (la más baja). */
  private orillas = new Map<ZonaTierra, number>();
  orillaDe(h: Extract<ZonaTierra, { tipo: "hueco" }>): number {
    let y = this.orillas.get(h);
    if (y != null) return y;
    y = Infinity;
    for (let k = 0; k < h.puntos.length; k++) {
      const a = h.puntos[k],
        b = h.puntos[Math.min(h.puntos.length - 1, k + 1)];
      const vx = b.x - a.x,
        vz = b.z - a.z;
      const l = Math.hypot(vx, vz) || 1;
      for (const lado of [-1, 1]) {
        const px = a.x + (-vz / l) * lado * (h.ancho / 2 + 1.2),
          pz = a.z + (vx / l) * lado * (h.ancho / 2 + 1.2);
        const s = this.alturaEn(px, pz);
        if (s != null) y = Math.min(y, s);
      }
    }
    if (y === Infinity) y = 0;
    this.orillas.set(h, y);
    return y;
  }

  contiene(x: number, z: number, margen = 0): boolean {
    if (this.alturaEn(x, z) == null) return false;
    if (margen >= 0) return true;
    const m = -margen;
    return [
      [m, 0],
      [-m, 0],
      [0, m],
      [0, -m],
    ].every(([a, b]) => this.alturaEn(x + a, z + b) != null);
  }

  empujar(): boolean {
    return false;
  }
  pisar() {}

  chocar(p: { x: number; z: number }, x0: number, z0: number, y: number, r: number): boolean {
    return chocarRelieve((x, z) => this.alturaEn(x, z), p, x0, z0, y, r);
  }
}

/**
 * Acantilados de un suelo con relieve: si en (p.x, p.z) el suelo queda más arriba que un escalón sobre los
 * pies (`y`, un escalón = `escalon`), devuelve a Cinnabot hacia (x0, z0) (resbalando por la pared si puede). Devuelve true si empujó.
 */
export function chocarRelieve(alturaEn: (x: number, z: number) => number | null, p: { x: number; z: number }, x0: number, z0: number, y: number, r: number, escalon = ESCALON): boolean {
  // ¿hay pared en (x, z), mirando solo hacia donde se mueve (desde ax, az)? Así, parado al pie de un
  // acantilado, igual se puede caminar alejándose o a lo largo de él.
  const pared = (x: number, z: number, ax: number, az: number) => {
    const mx = x - ax,
      mz = z - az;
    const k = r * 0.85;
    const muestras = [
      [0, 0],
      [k, 0],
      [-k, 0],
      [0, k],
      [0, -k],
      [k * 0.7, k * 0.7],
      [-k * 0.7, k * 0.7],
      [k * 0.7, -k * 0.7],
      [-k * 0.7, -k * 0.7],
    ];
    for (const [a, b] of muestras) {
      if ((a || b) && a * mx + b * mz <= 1e-9) continue;
      const h = alturaEn(x + a, z + b);
      if (h != null && h > y + escalon) return true;
    }
    return false;
  };
  if (!pared(p.x, p.z, x0, z0)) return false;
  if (!pared(x0, p.z, x0, z0)) p.x = x0;
  else if (!pared(p.x, z0, x0, z0)) p.z = z0;
  else {
    p.x = x0;
    p.z = z0;
  }
  return true;
}

/** Puntos a lo largo de una línea quebrada, cada `paso` metros (para dibujar ríos y monedas). */
export function recorrer<T extends { x: number; z: number }>(pts: T[], paso: number): { x: number; z: number; dx: number; dz: number; i: number; t: number }[] {
  const out: { x: number; z: number; dx: number; dz: number; i: number; t: number }[] = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k],
      b = pts[k + 1];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(l / paso));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / (l || 1), dz: (b.z - a.z) / (l || 1), i: k, t });
    }
  }
  const a = pts[pts.length - 2] ?? pts[0],
    b = pts[pts.length - 1];
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  out.push({ x: b.x, z: b.z, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, i: pts.length - 2, t: 1 });
  return out;
}

export type { P3 };
