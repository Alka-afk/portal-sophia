/**
 * Los niveles «de camino» de cada reino (los dos primeros; el tercero es el del jefe, hecho a mano).
 * Cada uno es un viaje largo por tierra firme: un continente flotante (terreno.ts) que se recorre por un
 * sendero, sección por sección:
 *  - pradera: lomas, flores, arboledas, alguna aldea, enemigos y lo propio del reino (lago congelado,
 *    llamaradas, géiseres, corrientes y cañones a islitas secretas);
 *  - río (o grieta): lo corta de lado a lado y cae en cascada por las orillas; se cruza por un puente o
 *    saltando por piedras;
 *  - meseta: se sube por una rampa de piedra (o trepando la enredadera) a un mirador, y se baja por otra;
 *  - bosque: un sendero que serpentea entre muchos árboles, con un claro escondido;
 *  - terrazas: escalones altos que se suben saltando;
 *  - cresta: un lomo de roca angosto sobre el vacío (a veces con ventarrón);
 *  - cuesta: una subida ancha por la que bajan rodando bolas de granizo enormes (como las rocas de Crash
 *    Bandicoot); hay que esconderse en los recovecos de los lados;
 *  - abismos: la tierra se corta y se cruza con islitas, nubes que se caen, plataformas viajeras,
 *    ascensores, un puente colgante o con viento de lado.
 * Por todo el camino hay rocas de oro para romper (DK Bananza) y montoncitos de cajas con alguna TNT al
 * medio (Crash). Termina en la Puerta Estrella. Siempre sale igual (la semilla es fija), y las pruebas recorren el camino
 * de cada nivel (RECORRIDOS: cada tramo a pie o saltando).
 */
import { anillo, arco, linea, M, vuelo } from "./ayudasNivel";
import { TEMAS, type NombreTema } from "./tema";
import { Tierra, distanciaA, ondas } from "./terreno";
import { dentroDe, type EnemigoDef, type NivelDef, type P3, type PlataformaDef, type SueloTierra, type ZonaTierra } from "./tipos";

/** Secciones de un nivel. Las de abismo cortan la tierra y se cruzan saltando. */
export type Seccion = "pradera" | "rio" | "meseta" | "bosque" | "terrazas" | "cresta" | "cuesta" | "islitas" | "caen" | "viajera" | "ascensor" | "bajada" | "puente" | "ventarron";
type Especial = "hielo" | "llamas" | "geiser" | "corriente" | "canon";
type Enemigo = EnemigoDef["tipo"];

export interface ReinoGen {
  tema: NombreTema;
  nombres: [string, string];
  enemigos: Enemigo[];
  /** Secciones de cada nivel (entre el pueblo del inicio y la meta). */
  planes: [Seccion[], Seccion[]];
  /** Lo propio del reino que se pone en las praderas (en orden). */
  especiales: Especial[];
  /** Colores de los enemigos de este reino. */
  color?: number;
}

/** Un tramo del camino principal: a pie (caminando derecho) o saltando (en la orilla, planeando). */
export interface Paso {
  desde: P3;
  hasta: P3;
  modo: "pie" | "salto";
  /** La plataforma `k` está corrida así durante este tramo (las que se mueven, en la punta que toca). */
  mover?: { k: number; dx?: number; dy?: number };
}
/** Lo que las pruebas necesitan para recorrer un nivel armado. */
export interface Recorrido {
  pasos: Paso[];
  secretos: { tipo: "geiser" | "corriente"; k: number; destino: number }[];
  /** Desde la cuesta del granizo hasta cada recoveco (hay que poder esconderse caminando). */
  refugios: Paso[];
  /**
   * Chimeneas: dos pilares altos frente a frente; desde el piso entre ellos (`base`), saltando de pared en
   * pared (primero hacia +z o −z según `hacia`), se llega arriba (`cima`).
   */
  chimeneas: { base: P3; cima: P3; hacia: 1 | -1 }[];
}
export const RECORRIDOS = new Map<NivelDef, Recorrido>();

function semilla(n: number) {
  let s = (n * 7919 + 13) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const ABISMOS = new Set<Seccion>(["islitas", "caen", "viajera", "ascensor", "bajada", "puente", "ventarron"]);
const TECHOS = [0xffc4dd, 0xb9eb94, 0xffe08a, 0xb8d4ff, 0xd9c2ff, 0xffb89a];

interface Cursor {
  x: number;
  /** Altura base del suelo (sin las ondas del terreno). */
  y: number;
  z: number;
}

/** Arma el nivel `etapa` (1 o 2) del reino. */
export function armarNivel(reino: number, etapa: 1 | 2, def: ReinoGen): NivelDef {
  const rnd = semilla(reino * 31 + etapa * 7);
  const dificil = etapa === 2;
  const tema = TEMAS[def.tema];
  const plats: PlataformaDef[] = [];
  const zonas: ZonaTierra[] = [];
  const rec: Recorrido = { pasos: [], secretos: [], refugios: [], chimeneas: [] };
  const n: NivelDef = {
    numero: 0,
    nombre: def.nombres[etapa - 1],
    meta: "Llega a la Puerta Estrella",
    tema: def.tema,
    reino,
    etapa,
    inicio: { x: 0, y: NaN, z: 4 },
    plataformas: plats,
    tierra: zonas,
    monedas: [],
    cristales: [],
    nubotines: [],
    corazones: [],
    cajas: [],
    marcas: [],
    banderas: [],
    letreros: [],
    enemigos: [],
    arboles: [],
    arboleda: [],
    casas: [],
    canones: [],
    geiseres: [],
    corrientes: [],
    ventarrones: [],
    enredaderas: [],
    arcoiris: [],
  };

  /* ------------------------------ ayudas ------------------------------ */
  let tierra: Tierra | null = null;
  const zona = (z: ZonaTierra) => {
    zonas.push(z);
    tierra = null;
  };
  const alt = (x: number, z: number) => (tierra ??= new Tierra(zonas)).alturaEn(x, z);
  /** Un punto sobre la tierra firme (la altura se pone al final, con toda la tierra armada). */
  const T = (x: number, z: number): P3 => ({ x, y: NaN, z });
  const yDe = (p: P3) => (Number.isNaN(p.y) ? alt(p.x, p.z) ?? 0 : p.y);
  const agregar = (p: PlataformaDef) => plats.push(p) - 1;
  /** Un punto dentro de la isla (fx, fz entre −1 y 1; se mantiene lejos de la orilla). */
  const en = (p: PlataformaDef, fx: number, fz: number): P3 => ({ x: p.x + fx * (p.w / 2) * 0.7, y: p.y, z: p.z + fz * (p.d / 2) * 0.7 });
  const centro = (p: PlataformaDef, d?: { dx?: number; dy?: number }): P3 => ({ x: p.x + (d?.dx ?? 0), y: p.y + (d?.dy ?? 0), z: p.z });
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const signo = () => (rnd() < 0.5 ? -1 : 1);
  const enemigo = (tipo: Enemigo, p: P3): EnemigoDef => {
    if (tipo === "chispin") return { tipo, x: p.x, y: p.y, z: p.z, hasta: { x: p.x, z: p.z - 3 } };
    if (tipo === "nubarron") return { tipo, x: p.x, y: p.y, z: p.z, radio: 2 };
    if (tipo === "pajarin" || tipo === "champi") return { tipo, x: p.x, y: p.y, z: p.z, color: def.color };
    return { tipo, x: p.x, y: p.y, z: p.z } as EnemigoDef;
  };
  let enemigoN = 0;
  let especialN = 0;
  let nubotin = 0;
  const nombresNubotin = ["Pipo", "Lalo", "Mimi", "Tuti", "Nino", "Bibi", "Cocó", "Fifí", "Lulú", "Momo"];
  const proximoEnemigo = () => def.enemigos[enemigoN++ % def.enemigos.length];
  const ponerNubotin = (p: P3) => {
    if (nubotin >= 3) return false;
    n.nubotines.push({ ...p, nombre: nombresNubotin[(reino * 3 + etapa * 2 + nubotin++) % nombresNubotin.length] });
    return true;
  };
  const ponerCristal = (p: P3, nombre: string) => {
    if (n.cristales.length >= 3) return false;
    n.cristales.push({ ...p, nombre });
    return true;
  };
  const ponerBandera = (p: P3) => {
    if (n.banderas.length < 6) n.banderas.push(p);
  };
  /** Ya se explicó este letrero (las mecánicas se explican la primera vez). */
  const explicados = new Set<string>();
  const letrero = (p: P3, titulo: string, texto: string, teclas: string[] = []) => {
    if (explicados.has(titulo)) return;
    explicados.add(titulo);
    n.letreros.push({ ...p, titulo, texto, teclas });
  };

  n.rocas = [];
  n.rodaderos = [];
  /** Monedas a cierta altura sobre el suelo (se ubican al final, con la tierra armada). */
  const enElAire: { x: number; z: number; sube: number }[] = [];
  /** Roca de oro (chica o grande); puede guardar un corazón o un cristal. */
  const roca = (p: P3, grande = false, guarda?: "corazon" | "cristal") => n.rocas!.push(guarda ? { ...p, grande, guarda } : { ...p, grande });
  /**
   * Un montoncito de cajas al costado del sendero (perpendicular a él): a veces con una TNT al medio, para
   * reventarlas todas de una (como en Crash).
   */
  const montonCajas = (pts: { x: number; z: number }[], f: number, lado: number, tnt: boolean) => {
    for (const k of [-1, 0, 1]) {
      const p = alLado(pts, f + k * 0.03, lado);
      n.cajas.push(tnt && k === 0 ? { ...p, tnt: true } : { ...p, monedas: 2 });
    }
    if (tnt) letrero(alLado(pts, f - 0.07, lado * 0.6), "Caja TNT", "Si la pisas cuenta 3, 2, 1… ¡y explota! Si la golpeas, revienta al tiro y rompe las cajas de al lado. ¡Aléjate!");
  };

  const llano = (x: number, z: number, w: number, d: number, y: number, o: { forma?: "elipse" | "caja"; giro?: number; suelo?: SueloTierra; hielo?: boolean; orilla?: number } = {}) => zona({ tipo: "llano", x, z, w, d, y, forma: o.forma ?? "caja", giro: o.giro, suelo: o.suelo, hielo: o.hielo, orilla: o.orilla ?? 1.3 });
  const pie = (...pts: P3[]) => {
    for (let i = 1; i < pts.length; i++) rec.pasos.push({ desde: pts[i - 1], hasta: pts[i], modo: "pie" });
  };
  /** Sendero (tierra firme él mismo): sube y baja con sus puntos. Se recorre a pie. */
  const senda = (pts: { x: number; z: number; y: number }[], ancho = 3.4, suelo: SueloTierra = "sendero") => {
    zona({ tipo: "camino", puntos: pts.map((p) => ({ ...p })), ancho, suelo });
    pie(...pts.map((p) => T(p.x, p.z)));
  };
  /** Monedas a lo largo de un sendero, entre las fracciones a y b del largo. */
  const monedasSenda = (pts: { x: number; z: number }[], a: number, b: number, cuantas: number) => {
    const largos = [0];
    for (let i = 1; i < pts.length; i++) largos.push(largos[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const total = largos[largos.length - 1];
    for (let k = 0; k < cuantas; k++) {
      const s = (a + ((b - a) * k) / Math.max(1, cuantas - 1)) * total;
      let i = 1;
      while (i < largos.length - 1 && largos[i] < s) i++;
      const t = (s - largos[i - 1]) / (largos[i] - largos[i - 1] || 1);
      n.monedas.push(T(lerp(pts[i - 1].x, pts[i].x, t), lerp(pts[i - 1].z, pts[i].z, t)));
    }
  };
  /** Un punto del sendero en la fracción f, corrido de lado `lado` metros (a la derecha del avance). */
  const alLado = (pts: { x: number; z: number }[], f: number, lado: number): P3 => {
    const largos = [0];
    for (let i = 1; i < pts.length; i++) largos.push(largos[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const s = f * largos[largos.length - 1];
    let i = 1;
    while (i < largos.length - 1 && largos[i] < s) i++;
    const a = pts[i - 1],
      b = pts[i];
    const t = (s - largos[i - 1]) / (largos[i] - largos[i - 1] || 1);
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    // a la derecha de (dx, dz) es (−dz, dx) mirando desde arriba con −z hacia adelante
    return T(lerp(a.x, b.x, t) + (-(b.z - a.z) / l) * lado, lerp(a.z, b.z, t) + ((b.x - a.x) / l) * lado);
  };
  /** Un lugar libre sobre la tierra, lejos de los senderos dados. */
  const lugar = (cx: number, cz: number, rx: number, rz: number, lejos: { x: number; z: number }[][], d: number, base: number): P3 | null => {
    for (let k = 0; k < 40; k++) {
      const x = cx + (rnd() * 2 - 1) * rx,
        z = cz + (rnd() * 2 - 1) * rz;
      const h = alt(x, z);
      if (h == null || Math.abs(h - base) > 0.3) continue;
      if (lejos.some((p) => distanciaA(p, x, z) < d)) continue;
      return T(x, z);
    }
    return null;
  };
  /** Bosquecito de adorno alrededor de (x, z), lejos de los senderos. */
  const arboleda = (cx: number, cz: number, r: number, cuantos: number, lejos: { x: number; z: number }[][], base: number) => {
    for (let k = 0; k < cuantos; k++) {
      const p = lugar(cx, cz, r, r, lejos, 2.8, base);
      if (p && !n.arboleda!.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 2.2)) n.arboleda!.push(p);
    }
  };
  const meandro = (x: number, cuanto: number) => {
    let s = signo();
    if (x + s * cuanto > 18 || x + s * cuanto < -18) s = -s;
    return Math.max(-18, Math.min(18, x + s * cuanto));
  };
  /** Monedas en arco sobre lo que no tiene suelo entre a y b (el salto de un tramo). */
  const hayPiso = (x: number, z: number) => alt(x, z) != null || plats.some((p) => !p.mueve && dentroDe(p, x, z));
  const arcoSobreHueco = (a: P3, b: P3) => {
    const N = 60;
    let i0 = -1,
      i1 = -1;
    for (let i = 0; i <= N; i++) {
      const x = lerp(a.x, b.x, i / N),
        z = lerp(a.z, b.z, i / N);
      if (!hayPiso(x, z)) {
        if (i0 < 0) i0 = i;
        i1 = i;
      }
    }
    if (i0 < 0) return;
    const ya = yDe(a),
      yb = yDe(b);
    const f0 = Math.max(0, (i0 - 1) / N),
      f1 = Math.min(1, (i1 + 1) / N);
    n.monedas.push(...arco({ x: lerp(a.x, b.x, f0), y: lerp(ya, yb, f0), z: lerp(a.z, b.z, f0) }, { x: lerp(a.x, b.x, f1), y: lerp(ya, yb, f1), z: lerp(a.z, b.z, f1) }, 3, 1.4));
  };
  const salto = (a: P3, b: P3, mover?: Paso["mover"]) => {
    rec.pasos.push(mover ? { desde: a, hasta: b, modo: "salto", mover } : { desde: a, hasta: b, modo: "salto" });
    if (!mover && !plats.some((p, i) => p.mueve && (dentroDe(p, a.x, a.z) || dentroDe(p, b.x, b.z)) && i >= 0)) arcoSobreHueco(a, b);
  };
  /** Dónde se acaba la tierra yendo de (x, z) hacia −z. */
  const orillaHacia = (x: number, z: number) => {
    let e = z;
    while (alt(x, e - 0.2) != null && e > z - 40) e -= 0.2;
    return e;
  };

  /* ------------------------------ el pueblo del inicio ------------------------------ */
  llano(0, -3, 30, 26, 0, { orilla: 1.5 });
  llano(-11, -9, 16, 14, 0, { forma: "elipse" });
  llano(10, 2, 14, 12, 0, { forma: "elipse" });
  const salida = [
    { x: 0, z: 5, y: 0 },
    { x: 0, z: -7, y: 0 },
    { x: 1.5, z: -16, y: 0 },
  ];
  senda(salida, 3.6);
  n.inicio = T(0, 4);
  n.monedas.push(T(0, -1), T(0, -3), T(0, -5), ...anillo({ x: -5, y: NaN, z: 1.5 }, 1.5, 6));
  if (reino === 0 && etapa === 1) {
    // el pueblo de Cinnabot (el primer nivel del juego, donde empieza la historia)
    n.casas.push({ ...T(-7, 2.5), techo: 0xffc4dd, giro: 0.4 }, { ...T(7, -2), techo: 0xb9eb94, giro: -0.4 }, { ...T(-10, -7), techo: 0xffe08a, giro: 0.8 }, { ...T(9, -10), techo: 0xb8d4ff, giro: -0.9 });
  } else n.casas.push({ ...T(-8, 1), techo: TECHOS[(reino + etapa) % TECHOS.length], giro: 0.5 });
  n.arboles.push(T(-6.5, -3.5), T(6.8, 3.5), T(-3, -10), T(11, -4));
  arboleda(-12, -8, 6, 6, [salida], 0);
  arboleda(11, -12, 4, 4, [salida], 0);
  n.cajas.push({ ...T(4.5, -5), monedas: 3 });
  letrero(T(3.2, 2), def.nombres[etapa - 1], `Llega a la Puerta Estrella del final, por el sendero. En el camino hay 3 Cristales Arcoíris y 3 Nubotines escondidos.`);
  let c: Cursor = { x: 1.5, y: 0, z: -16 };

  /* ------------------------------ secciones ------------------------------ */
  const pradera = (c: Cursor): Cursor => {
    const L = 40 + Math.round(rnd() * 8);
    const nx = meandro(c.x, 6 + rnd() * 8);
    const s = signo();
    const mx = Math.max(-20, Math.min(20, (c.x + nx) / 2 + s * (4 + rnd() * 4)));
    const zf = c.z - L;
    const esp = def.especiales[especialN++ % def.especiales.length];
    llano((c.x + nx) / 2, c.z - L / 2, 34 + rnd() * 8, L + 4, c.y, { giro: (rnd() - 0.5) * 0.2 });
    llano(mx - s * 13, c.z - L * 0.35, 16 + rnd() * 6, 14, c.y, { forma: "elipse" });
    llano(mx + s * 11, c.z - L * 0.72, 14, 16 + rnd() * 6, c.y, { forma: "elipse" });
    const pts = [
      { x: c.x, z: c.z, y: c.y },
      { x: lerp(c.x, mx, 0.7), z: c.z - L * 0.28, y: c.y },
      { x: mx, z: c.z - L * 0.52, y: c.y },
      { x: lerp(mx, nx, 0.65), z: c.z - L * 0.78, y: c.y },
      { x: nx, z: zf, y: c.y },
    ];
    // lago congelado: el sendero pasa por encima del hielo (va antes que el sendero)
    if (esp === "hielo") llano(mx, c.z - L * 0.52, 15, 12, c.y + 0.02, { forma: "elipse", hielo: true, orilla: 0.6 });
    senda(pts);
    ponerBandera(alLado(pts, 0.08, -2.4));
    // lomas (colinas suaves) a los lados del sendero
    const lomas: P3[] = [];
    for (let k = 0; k < 3; k++) {
      const r = 5 + rnd() * 3;
      const p = lugar((c.x + nx) / 2, c.z - L / 2, 14, L / 2 - 4, [pts], r + 2.5, c.y);
      if (!p || lomas.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < 10)) continue;
      zona({ tipo: "loma", x: p.x, z: p.z, r, y: c.y, alto: 1.2 + rnd() * 1.6 });
      lomas.push(p);
    }
    // arriba de la primera loma, un Nubotín (o monedas)
    if (lomas[0] && !ponerNubotin(T(lomas[0].x, lomas[0].z))) n.monedas.push(...anillo({ ...lomas[0], y: NaN }, 1.4, 6));
    if (lomas[1]) n.monedas.push(...anillo({ ...lomas[1], y: NaN }, 1.6, 7));
    // enemigos junto al sendero
    const fr = dificil ? [0.32, 0.55, 0.8] : [0.38, 0.72];
    fr.forEach((f, i) => {
      const t = esp === "hielo" && i === 0 ? "erizo" : proximoEnemigo();
      n.enemigos.push(enemigo(t, alLado(pts, f, (i % 2 ? 1 : -1) * 2.6)));
    });
    monedasSenda(pts, 0.12, 0.26, 4);
    monedasSenda(pts, 0.62, 0.7, 3);
    n.cajas.push({ ...alLado(pts, 0.45, s * 3.2), monedas: 3 });
    montonCajas(pts, 0.3, -s * 3.6, rnd() < (dificil ? 0.8 : 0.5));
    roca(alLado(pts, 0.58, -s * 3.8));
    if (lomas[2]) roca(T(lomas[2].x + 1.5, lomas[2].z + 1.5), true, rnd() < 0.5 ? "corazon" : undefined);
    n.arboles.push(alLado(pts, 0.2, s * 4), alLado(pts, 0.86, -s * 4.2));
    arboleda(mx - s * 13, c.z - L * 0.35, 6, 9, [pts], c.y);
    arboleda(mx + s * 11, c.z - L * 0.72, 6, 7, [pts], c.y);
    // a veces, una aldea
    if (rnd() < 0.4) {
      const a = lugar((c.x + nx) / 2 + s * 10, c.z - L * 0.6, 5, 6, [pts], 5, c.y);
      if (a) {
        n.casas.push({ ...a, techo: TECHOS[Math.floor(rnd() * TECHOS.length)], giro: rnd() * 6.28 });
        const b = lugar(a.x, a.z, 5, 5, [pts], 5, c.y);
        if (b && Math.hypot(b.x - a.x, b.z - a.z) > 4.2) n.casas.push({ ...b, techo: TECHOS[Math.floor(rnd() * TECHOS.length)], giro: rnd() * 6.28 });
      }
    }
    // lo propio del reino
    const P = alLado(pts, 0.52, 0);
    if (esp === "hielo") {
      letrero(alLado(pts, 0.36, 2.4), "Lago congelado", "¡Resbala! Cinnabot tarda en frenar y en doblar.");
      n.enemigos.push(enemigo("erizo", alLado(pts, 0.5, -3)));
    }
    if (esp === "llamas") {
      [0.42, 0.52, 0.62].forEach((f, i) => {
        const g = alLado(pts, f, (i % 2 ? 1 : -1) * 0.9);
        n.geiseres!.push({ ...g, fuego: true, periodo: dificil ? 2.6 : 3, fase: i * 1.1 });
      });
      letrero(alLado(pts, 0.34, 2.4), "Llamaradas", "Burbujean con chispas y después soplan fuego: pasa en la calma.");
    }
    if (esp === "geiser" || esp === "corriente" || esp === "canon") {
      const lado = mx > 0 ? -1 : 1;
      const py = yDe(P);
      if (esp === "canon") {
        const s2 = agregar({ x: P.x + lado * 20, y: c.y + 6, z: P.z, w: 5, d: 5, tipo: "pasto" });
        const S = plats[s2];
        const o = T(P.x + lado * 4.5, P.z - 1);
        const oy = yDe(o);
        n.canones!.push({ ...o, hacia: { x: S.x, y: S.y, z: S.z }, alto: 6, dur: 1.6 }, { x: S.x + lado * 1.2, y: S.y, z: S.z - 1, hacia: T(P.x, P.z + 1), alto: 5, dur: 1.6 });
        n.monedas.push(...vuelo({ ...o, y: oy }, S, 6, [0.3, 0.5, 0.7]));
        ponerCristal({ x: S.x - lado * 0.8, y: S.y, z: S.z + 0.8 }, "Cristal de la islita del cañón");
        letrero(alLado(pts, 0.44, -lado * 2.6), "Cañón", "Métete en el cañón: lleva a una islita secreta.", ["Camina adentro"]);
      } else {
        const geiser = esp === "geiser";
        const s2 = agregar({ x: P.x + lado * (geiser ? 10 : 9.5), y: py + (geiser ? 5.5 : 7.5), z: P.z, w: 4.6, d: 4.6, tipo: "pasto" });
        const S = plats[s2];
        const o = T(P.x + lado * 4.5, P.z);
        if (geiser) {
          n.geiseres!.push({ ...o, fuerza: 24, periodo: 3.2, estrellas: def.tema === "estelar" });
          rec.secretos.push({ tipo: "geiser", k: n.geiseres!.length - 1, destino: s2 });
        } else {
          n.corrientes!.push({ ...o, radio: 1.2, alto: 11 });
          rec.secretos.push({ tipo: "corriente", k: n.corrientes!.length - 1, destino: s2 });
        }
        n.monedas.push(...linea({ x: o.x, y: py + 2, z: o.z }, { x: o.x, y: S.y, z: o.z }, 3));
        if (!ponerCristal({ x: S.x, y: S.y, z: S.z - 0.5 }, geiser ? "Cristal del géiser" : "Cristal de la corriente")) n.monedas.push({ x: S.x, y: S.y + M, z: S.z - 0.5 });
        n.corazones.push({ x: S.x + 1, y: S.y, z: S.z + 0.8 });
        letrero(alLado(pts, 0.42, -lado * 2.6), geiser ? "Géiser" : "Corriente", geiser ? "Cuando burbujea, párate encima: te lanza a una islita secreta." : "Planea dentro de la corriente para subir a una islita secreta.", [geiser ? "Esperar las burbujas" : "Mantén Espacio"]);
      }
    }
    return { x: nx, y: c.y, z: zf };
  };

  const rio = (c: Cursor): Cursor => {
    const agua = tema.cascada !== "ninguna";
    const piedras = dificil && agua && rnd() < 0.6;
    const ancho = piedras ? 8.6 : agua ? 5.6 : 4.8;
    const L = 38;
    const zr = c.z - 17;
    const nx = meandro(c.x, 4 + rnd() * 6);
    llano(c.x, c.z - L / 2, 42, L + 4, c.y, { orilla: 1.6 });
    llano(nx, c.z - L + 4, 26, 14, c.y);
    const vuelta = (rnd() - 0.5) * 6;
    zona({
      tipo: "hueco",
      ancho,
      agua,
      puntos: [
        { x: c.x - 38, z: zr + 4 + vuelta },
        { x: c.x - 15, z: zr + 1.5 },
        { x: c.x - 4, z: zr },
        { x: c.x + 4, z: zr },
        { x: c.x + 15, z: zr - 1.5 },
        { x: c.x + 38, z: zr - 4 - vuelta },
      ],
    });
    const zA = zr + ancho / 2 + 2.8,
      zB = zr - ancho / 2 - 2.8;
    const antes = [
      { x: c.x, z: c.z, y: c.y },
      { x: c.x, z: zA, y: c.y },
    ];
    senda(antes);
    const ya = alt(c.x, zA - 0.6) ?? c.y,
      yb = alt(c.x, zB + 0.6) ?? c.y;
    if (piedras) {
      // tres piedras en el agua (en el nivel difícil, la del medio se hunde)
      const ks = [zr + 2.6, zr, zr - 2.6].map((z, i) => agregar({ x: c.x + (i - 1) * 0.6, y: Math.min(ya, yb) - 0.1, z, w: 2.1, d: 2.1, tipo: i === 1 ? "cae" : "pasto", flores: 0 }));
      salto(T(c.x, zA), centro(plats[ks[0]]));
      salto(centro(plats[ks[0]]), centro(plats[ks[1]]));
      salto(centro(plats[ks[1]]), centro(plats[ks[2]]));
      salto(centro(plats[ks[2]]), T(c.x, zB));
      letrero(T(c.x + 2.4, zA + 0.8), "Piedras del río", "Salta de piedra en piedra. ¡La del medio se hunde si te quedas!");
    } else {
      const k = agregar({ x: c.x, y: (ya + yb) / 2, z: zr, w: 3.4, d: ancho + 4.6, forma: "caja", tipo: "puente", alto: 0.7 });
      pie(T(c.x, zA), T(c.x, zB));
      n.monedas.push(...linea({ x: c.x, y: plats[k].y, z: zr + ancho / 2 }, { x: c.x, y: plats[k].y, z: zr - ancho / 2 }, 4));
      if (dificil) n.enemigos.push({ tipo: "chispin", x: c.x, y: plats[k].y, z: zr + 1.6, hasta: { x: c.x, z: zr - 1.6 } });
    }
    const despues = [
      { x: c.x, z: zB, y: c.y },
      { x: lerp(c.x, nx, 0.5), z: zB - 8, y: c.y },
      { x: nx, z: c.z - L, y: c.y },
    ];
    senda(despues);
    const lado = signo();
    n.arboles.push(T(c.x + lado * 5, zA + 2), T(c.x - lado * 6, zB - 3));
    arboleda(c.x - 13, zA + 4, 6, 6, [antes, despues], c.y);
    arboleda(c.x + 13, zB - 6, 6, 6, [antes, despues], c.y);
    n.enemigos.push(enemigo(proximoEnemigo(), alLado(despues, 0.6, lado * 2.6)));
    monedasSenda(antes, 0.2, 0.8, 3);
    monedasSenda(despues, 0.3, 0.8, 3);
    montonCajas(despues, 0.75, -lado * 3.2, true);
    roca(alLado(antes, 0.45, lado * 3.4));
    // a la orilla del río, cerca de la cascada, un corazón o un cristal
    const orillaP = T(c.x - lado * 13, zA - 0.2);
    if (alt(orillaP.x, orillaP.z) != null && !ponerCristal(orillaP, agua ? "Cristal de la cascada" : "Cristal de la grieta")) n.corazones.push(orillaP);
    return { x: nx, y: c.y, z: c.z - L };
  };

  const meseta = (c: Cursor): Cursor => {
    const lado = c.x > 0 ? -1 : 1;
    const arriba = c.y + 5.5;
    const L = 60;
    const px = c.x + lado * 5,
      pz = c.z - 30;
    llano(c.x + lado * 2, c.z - 25, 38, 52, c.y, { orilla: 1.5 });
    llano(px, pz, 20, 18, arriba, { orilla: 0.4 });
    llano(px, c.z - L + 2, 26, 14, c.y);
    const rx = c.x - lado * 7.5;
    const vx0 = px + lado * 4;
    const subida = [
      { x: c.x, z: c.z, y: c.y },
      { x: c.x, z: c.z - 4, y: c.y },
      { x: rx, z: c.z - 9, y: c.y },
      { x: rx, z: c.z - 21, y: arriba },
      { x: px - lado * 6, z: c.z - 25, y: arriba },
    ];
    senda(subida, 3.8, "piedra");
    const cruce = [
      { x: px - lado * 6, z: c.z - 25, y: arriba },
      { x: px, z: c.z - 31, y: arriba },
      { x: px + lado * 3, z: c.z - 36.5, y: arriba },
    ];
    senda(cruce, 3.4);
    const bajada = [
      { x: px + lado * 3, z: c.z - 36.5, y: arriba },
      { x: px + lado * 3, z: c.z - 39.5, y: arriba },
      { x: px + lado * 3, z: c.z - 52, y: c.y },
      { x: px, z: c.z - L, y: c.y },
    ];
    senda(bajada, 3.8, "piedra");
    letrero(T(c.x + lado * 2.4, c.z - 3), "Meseta", "Sube por la rampa de piedra hasta el mirador (o trepa la enredadera del frente).");
    letrero(T(vx0 - lado * 3, c.z - 17), "Pared", "Salta contra la pared: Cinnabot se desliza despacio. ¡Salta otra vez para impulsarte hacia afuera! Y si un borde te queda justo, se agarra solo.", ["Saltar contra la pared", "Saltar otra vez"]);
    // el mirador de arriba
    ponerBandera(T(px - lado * 3, c.z - 27));
    // el cristal del mirador está adentro de una roca de oro grande: hay que romperla
    if (n.cristales.length < 3) {
      n.cristales.push({ ...T(px + lado * 6.5, pz - 4), nombre: "Cristal de la roca", oculto: "roca" });
      roca(T(px + lado * 6.5, pz - 4), true, "cristal");
    } else ponerNubotin(T(px + lado * 6.5, pz - 4));
    n.enemigos.push(enemigo(dificil ? "granicero" : proximoEnemigo(), T(px + lado * 2, pz + 2)));
    n.monedas.push(...anillo({ x: px - lado * 4, y: NaN, z: pz - 4 }, 1.6, 7));
    n.arboles.push(T(px + lado * 7, pz + 5), T(px - lado * 7, pz - 6));
    n.cajas.push({ ...T(px + lado * 6, pz + 1), monedas: 5 });
    monedasSenda(subida, 0.45, 0.85, 4);
    monedasSenda(bajada, 0.3, 0.7, 3);
    // la enredadera del frente de la meseta (un atajo)
    const vx = px + lado * 4;
    let a = pz,
      b = pz + 14;
    for (let i = 0; i < 24; i++) {
      const m = (a + b) / 2;
      if ((alt(vx, m) ?? -99) > (arriba + c.y) / 2) a = m;
      else b = m;
    }
    const pieV = alt(vx, a + 0.8),
      top = alt(vx, a - 0.8);
    if (pieV != null && top != null && top - pieV > 4) {
      n.enredaderas!.push({ x: vx, y: pieV, z: a + 0.05, alto: top - pieV, giro: 0 });
      n.monedas.push(...linea({ x: vx, y: pieV + 1.5, z: a + 0.7 }, { x: vx, y: pieV + 4, z: a + 0.7 }, 3));
    }
    // la chimenea: dos pilares altos frente a frente, para subir saltando de pared en pared (Mario)
    {
      const cx = c.x + lado * 11.5;
      const alto = c.y + 8.5;
      const za = c.z - 5.6,
        zb = c.z - 12.4;
      llano(cx, za, 6, 3.6, alto, { forma: "caja", orilla: 0.05, suelo: "piedra" });
      llano(cx, zb, 6, 3.6, alto, { forma: "caja", orilla: 0.05, suelo: "piedra" });
      rec.chimeneas.push({ base: T(cx, (za + zb) / 2), cima: T(cx, zb - 0.3), hacia: 1 });
      // arriba del pilar del fondo, el premio; en el hueco, monedas subiendo
      if (!ponerNubotin(T(cx + 1.2, zb - 0.4))) n.corazones.push(T(cx + 1.2, zb - 0.4));
      n.monedas.push(...anillo({ x: cx - 1, y: NaN, z: zb }, 0.9, 4));
      for (let k = 0; k < 4; k++) enElAire.push({ x: cx, z: (za + zb) / 2 + (k % 2 ? 0.6 : -0.6), sube: 1.4 + k * 1.8 });
      letrero(T(cx - lado * 4.2, (za + zb) / 2), "Chimenea", "Salta contra un pilar, y mientras te deslizas, salta otra vez hacia el otro. ¡De pared en pared se llega arriba!", ["Saltar contra la pared", "Saltar otra vez"]);
    }
    letrero(T(px + lado * 6, c.z - 38), "Tobogán", "En una bajada, agáchate: Cinnabot se sienta y baja deslizándose (y arrolla lo que encuentra).", ["Agacharse en la bajada"]);
    // abajo, al pie de la meseta, una loma y árboles
    zona({ tipo: "loma", x: c.x - lado * 12, z: c.z - 40, r: 6.5, y: c.y, alto: 2 });
    arboleda(c.x - lado * 13, c.z - 34, 6, 7, [subida, bajada], c.y);
    arboleda(px + lado * 14, c.z - 18, 5, 6, [subida], c.y);
    n.enemigos.push(enemigo(proximoEnemigo(), T(px - lado * 2, c.z - L + 4)));
    return { x: px, y: c.y, z: c.z - L };
  };

  const bosque = (c: Cursor): Cursor => {
    const L = 46;
    const nx = meandro(c.x, 5 + rnd() * 7);
    const s = signo();
    const cx = (c.x + nx) / 2;
    llano(cx, c.z - L / 2, 40, L + 4, c.y, { orilla: 1.5 });
    const pts = [
      { x: c.x, z: c.z, y: c.y },
      { x: c.x + s * 5, z: c.z - 10, y: c.y },
      { x: cx - s * 4, z: c.z - 22, y: c.y },
      { x: nx + s * 4, z: c.z - 34, y: c.y },
      { x: nx, z: c.z - L, y: c.y },
    ];
    senda(pts, 3.2);
    // el claro escondido, con su caminito
    const claro = { x: cx - s * 13, z: c.z - 28 };
    const lleg = alLado(pts, 0.5, 0);
    const ramal = [
      { x: lleg.x, z: lleg.z, y: c.y },
      { x: claro.x, z: claro.z, y: c.y },
    ];
    zona({ tipo: "camino", puntos: ramal, ancho: 2.4, suelo: "sendero" });
    zona({ tipo: "llano", x: claro.x, z: claro.z, w: 9, d: 9, y: c.y, forma: "elipse", orilla: 0.5 });
    if (!ponerNubotin(T(claro.x, claro.z - 1.5))) ponerCristal(T(claro.x, claro.z - 1.5), "Cristal del claro");
    n.monedas.push(...anillo({ x: claro.x, y: NaN, z: claro.z + 1 }, 2, 8));
    n.cajas.push({ ...T(claro.x + 2.5, claro.z - 2), monedas: 5, grande: dificil });
    roca(T(claro.x - 2.6, claro.z - 1.5), false, "corazon");
    montonCajas(pts, 0.86, 2.8, dificil);
    n.arboles.push(alLado(pts, 0.15, 3.2), alLado(pts, 0.4, -3.3), alLado(pts, 0.7, 3.2));
    // muchos árboles, menos en el sendero y en el claro
    for (let z = c.z - 1; z > c.z - L + 1; z -= 3.1)
      for (let x = cx - 19; x < cx + 19; x += 3.1) {
        const tx = x + (rnd() - 0.5) * 2,
          tz = z + (rnd() - 0.5) * 2;
        if (rnd() > 0.78) continue;
        const h = alt(tx, tz);
        if (h == null || Math.abs(h - c.y) > 0.3) continue;
        if (distanciaA(pts, tx, tz) < 3 || distanciaA(ramal, tx, tz) < 2.4 || Math.hypot(tx - claro.x, tz - claro.z) < 5.5) continue;
        n.arboleda!.push(T(tx, tz));
      }
    const fr = dificil ? [0.25, 0.55, 0.8] : [0.3, 0.7];
    fr.forEach((f, i) => n.enemigos.push(enemigo(proximoEnemigo(), alLado(pts, f, (i % 2 ? 1 : -1) * 0.9))));
    monedasSenda(pts, 0.05, 0.2, 3);
    monedasSenda(pts, 0.6, 0.75, 3);
    monedasSenda(pts, 0.88, 0.97, 2);
    ponerBandera(alLado(pts, 0.52, -s * 2.2));
    letrero(alLado(pts, 0.04, 2.6), "Bosque", "Por ahí hay un claro escondido: busca un caminito entre los árboles.");
    return { x: nx, y: c.y, z: c.z - L };
  };

  const terrazas = (c: Cursor): Cursor => {
    const k = dificil ? 4 : 3;
    const sube = c.y < 6;
    const dy = sube ? 1.5 : -1.5;
    llano(c.x, c.z - 3, 22, 10, c.y);
    let prev = T(c.x, c.z);
    let x = c.x,
      y = c.y,
      z = c.z - 4;
    const s = signo();
    for (let i = 1; i <= k; i++) {
      x = Math.max(-18, Math.min(18, x + (i % 2 ? s : -s) * 3));
      y += dy;
      z -= 7;
      llano(x, z, 20 - i, 7.6, y, { orilla: 0.3, suelo: i % 2 ? "pasto" : "pasto" });
      const p = T(x, z);
      if (sube) salto(prev, p);
      else pie(prev, p);
      prev = p;
      n.monedas.push(...linea({ x: x - 2, y: NaN, z }, { x: x + 2, y: NaN, z }, 3));
      if (i === 2) n.enemigos.push(enemigo(proximoEnemigo(), T(x + s * 5, z)));
      if (i === k - 1) n.cajas.push({ ...T(x - s * 6, z), monedas: 3 });
    }
    llano(x, z - 10, 22, 14, y);
    const fin = T(x, z - 9);
    pie(prev, fin);
    letrero(T(c.x + 3, c.z - 2), sube ? "Terrazas" : "Escalones", sube ? "Cada escalón es alto: salta para subir." : "Baja de un salto por los escalones.");
    ponerBandera(T(x + 3, z - 9));
    return { x, y, z: z - 9 };
  };

  const cresta = (c: Cursor, viento: boolean): Cursor => {
    const L = 28 + Math.round(rnd() * 6);
    const nx = meandro(c.x, 4 + rnd() * 4);
    const s = signo();
    const pts = [
      { x: c.x, z: c.z, y: c.y },
      { x: c.x, z: c.z - 4, y: c.y },
      { x: c.x + s * 3, z: c.z - 11, y: c.y + 0.6 },
      { x: nx - s * 2.5, z: c.z - 20, y: c.y + 0.6 },
      { x: nx, z: c.z - L, y: c.y },
    ];
    senda(pts, dificil ? 2.8 : 3.2, "piedra");
    llano(nx, c.z - L - 4, 24, 12, c.y);
    monedasSenda(pts, 0.25, 0.8, 6);
    letrero(T(c.x + 2.2, c.z + 1), "Cresta", viento ? "Un lomo de roca angosto… y sopla ventarrón de lado a ratos: cruza en la calma." : "Un lomo de roca angosto sobre el vacío: ¡no te caigas!");
    if (viento) {
      const mx = (c.x + nx) / 2;
      n.ventarrones!.push({ x: mx, y: c.y, z: c.z - L / 2, w: 22, d: L - 10, dir: s * (Math.PI / 2), fuerza: dificil ? 3 : 2.4, sopla: 1.6, calma: 2.6 });
    }
    if (dificil) {
      const a = alLado(pts, 0.4, 0),
        b = alLado(pts, 0.62, 0);
      n.enemigos.push({ tipo: "chispin", ...a, hasta: { x: b.x, z: b.z } });
    }
    return { x: nx, y: c.y, z: c.z - L };
  };

  /** Cuesta del granizo: una subida ancha por la que bajan rodando bolas de granizo enormes. */
  const cuesta = (c: Cursor): Cursor => {
    const L = dificil ? 50 : 42;
    const sube = 6.5;
    const s = signo();
    const ex = Math.max(-18, Math.min(18, c.x + s * 4));
    const z0 = c.z - 7,
      z1 = z0 - L;
    const arriba = c.y + sube;
    llano(c.x, c.z - 3, 22, 10, c.y);
    // la subida (de piedra) y los recovecos a los lados, a la altura de la subida en ese punto
    const subida = [
      { x: c.x, z: c.z, y: c.y },
      { x: c.x, z: z0, y: c.y },
      { x: ex, z: z1, y: arriba },
      { x: ex, z: z1 - 4, y: arriba },
    ];
    senda(subida, 6.2, "piedra");
    // es un cañón: barrancas de 2,5 a los dos lados, cortadas por los recovecos (alternados)
    const recovecos: P3[] = [];
    const ventanas: { f: number; lado: number }[] = [];
    for (let k = 1; k * 9 < L - 4; k++) ventanas.push({ f: (k * 9) / L, lado: k % 2 ? 1 : -1 });
    const enF = (f: number, off: number, dy = 0) => ({ x: lerp(c.x, ex, f) + off, z: lerp(z0, z1, f), y: lerp(c.y, arriba, f) + dy });
    for (const v of ventanas) {
      const p = enF(v.f, v.lado * 4.4);
      llano(p.x, p.z, 3.6, 3.4, p.y, { orilla: 0.1 });
      const q = T(p.x + v.lado * 0.4, p.z);
      recovecos.push(q);
      n.monedas.push({ ...q, y: NaN });
      rec.refugios.push({ desde: T(enF(v.f, 0).x, p.z), hasta: q, modo: "pie" });
    }
    for (const lado of [-1, 1]) {
      const cortes = ventanas.filter((v) => v.lado === lado).map((v) => v.f);
      let f0 = 0;
      for (const fc of [...cortes, 1.08]) {
        // (los extremos del camino son redondos, de radio 3,2: el corte deja 2 m libres a cada lado)
        const f1 = fc - 5.2 / L;
        if (f1 > f0 + 0.02) zona({ tipo: "camino", puntos: [enF(f0, lado * 6.3, 2.5), enF(Math.min(1, f1), lado * 6.3, 2.5)], ancho: 6.4, suelo: "pasto" });
        f0 = fc + 5.2 / L;
      }
    }
    llano(ex, z1 - 9, 24, 14, arriba);
    // las bolas: salen de arriba y bajan por el medio de la subida
    n.rodaderos!.push({ puntos: [T(ex, z1 - 3), T(ex, z1), T(c.x, z0 + 1.5)], cada: dificil ? 3.4 : 4.2, radio: 2.2, vel: dificil ? 10.5 : 9, desfase: 2 });
    letrero(T(c.x + 3.2, c.z - 2), "Cuesta del Granizo", "¡Bajan bolas de granizo rodando! Sube y escóndete en los recovecos de los lados cuando retumbe.");
    ponerBandera(T(ex - 3, z1 - 8));
    monedasSenda(subida, 0.15, 0.3, 3);
    if (!ponerNubotin(T(ex + 6, z1 - 10))) roca(T(ex + 6, z1 - 10), true, "corazon");
    return { x: ex, y: arriba, z: z1 - 4 };
  };

  /** La tierra sigue más allá del abismo: una explanada con la orilla a `hueco` de la última plataforma. */
  const tierraDespues = (k: number, mover?: { dx?: number; dy?: number }): Cursor => {
    const P = plats[k];
    const desde = centro(P, mover);
    const borde = desde.z - P.d / 2 - (dificil ? 2.5 : 2.2);
    const y = desde.y;
    llano(desde.x, borde - 6, 22, 12, y, { orilla: 0.25 });
    const llegada = T(desde.x, borde - 3.5);
    salto(desde, llegada, mover ? { k, ...mover } : undefined);
    return { x: desde.x, y, z: borde - 3.5 };
  };

  const abismo = (c: Cursor, tipo: Seccion): Cursor => {
    // el sendero llega a un mirador en la orilla
    senda(
      [
        { x: c.x, z: c.z, y: c.y },
        { x: c.x, z: c.z - 5, y: c.y },
      ],
      3.6,
      "piedra",
    );
    const ez = orillaHacia(c.x, c.z - 5);
    const desde = T(c.x, c.z - 5);
    const y = yDe(T(c.x, ez + 0.6));
    const borde: PlataformaDef = { x: c.x, y, z: ez, w: 4, d: 0 };
    const hueco = () => (dificil ? 2.6 : 2.2) + rnd() * 0.5;
    const despues = (a: PlataformaDef, w: number, d: number, extra: Partial<PlataformaDef> = {}, dx = 0, h?: number): PlataformaDef => {
      const x = Math.max(-20, Math.min(20, a.x + dx));
      return { x, y: a.y, z: a.z - a.d / 2 - (h ?? hueco()) - d / 2, w, d, tipo: "pasto", ...extra };
    };
    switch (tipo) {
      case "islitas":
      case "caen":
      case "ventarron": {
        const cuantas = dificil ? 4 : 3;
        let prev: PlataformaDef = borde;
        let prevP: P3 = desde;
        let prevK = -1;
        const primera = plats.length;
        for (let i = 0; i < cuantas; i++) {
          const caen = tipo === "caen" && i > 0 && i < cuantas - 1;
          const p = despues(prev, caen ? 3.6 : 4.4, caen ? 3.6 : 4.4, { ...(caen ? { tipo: "cae" as const } : {}), y: y + (tipo === "islitas" ? [0, 0.6, 1.2, 0.6][i] : 0) }, (i % 2 ? 1 : -1) * (1 + rnd() * 1.2));
          const k = agregar(p);
          salto(prevP, centro(plats[k]));
          prev = plats[k];
          prevP = centro(prev);
          prevK = k;
        }
        ponerCristal({ x: prev.x + 1, y: prev.y, z: prev.z - 0.5 }, tipo === "caen" ? "Cristal de las nubes" : "Cristal de las islitas");
        if (tipo === "caen") letrero(T(c.x + 2.4, c.z - 2), "Nubes que se caen", "Tiemblan y se caen al pisarlas: ¡no te quedes quieto!");
        if (tipo === "ventarron") {
          const z0 = plats[primera].z + plats[primera].d / 2,
            z1 = prev.z - prev.d / 2;
          n.ventarrones!.push({ x: plats[primera].x, y, z: (z0 + z1) / 2, w: 16, d: z0 - z1, dir: signo() * (Math.PI / 2), fuerza: dificil ? 4 : 3.2, sopla: 1.8, calma: 2.2 });
          letrero(T(c.x + 2.4, c.z - 2), "Ventarrón", "Más adelante sopla viento de lado a ratos. Salta en la calma.");
        }
        return tierraDespues(prevK);
      }
      case "viajera": {
        const dx = c.x > 0 ? -7 : 7;
        const m = agregar({ x: c.x, y, z: ez - 1.8 - 1.8, w: 3.6, d: 3.6, tipo: "movil", mueve: { dx, vel: 0.15 } });
        salto(desde, centro(plats[m]));
        const b = agregar(despues({ ...plats[m], x: c.x + dx }, 5, 5, {}, 0, 2.3));
        salto(centro(plats[m], { dx }), centro(plats[b]), { k: m, dx });
        n.monedas.push(...linea({ x: c.x + Math.sign(dx), y, z: plats[m].z }, { x: c.x + dx - Math.sign(dx), y, z: plats[m].z }, 4));
        letrero(T(c.x + 2.4, c.z - 2), "Plataforma viajera", "Súbete y espera a que llegue al otro lado.");
        return tierraDespues(b);
      }
      case "ascensor":
      case "bajada": {
        const dy = tipo === "ascensor" ? 6 : -5;
        const m = agregar({ x: c.x, y, z: ez - 1.8 - 1.8, w: 3.6, d: 3.6, tipo: "movil", mueve: { dy, vel: 0.14 } });
        salto(desde, centro(plats[m]));
        n.monedas.push(...linea({ x: c.x, y: y + Math.min(0, dy) + 1.5, z: plats[m].z }, { x: c.x, y: y + Math.max(0, dy) - 1.5, z: plats[m].z }, 3));
        letrero(T(c.x + 2.4, c.z - 2), tipo === "ascensor" ? "Ascensor" : "Bajada", tipo === "ascensor" ? "La nube sube y baja: súbete y salta arriba." : "La nube baja: súbete y salta abajo.");
        return tierraDespues(m, { dy });
      }
      case "puente": {
        const largo = dificil ? 18 : 14;
        const by = y;
        const k = agregar({ x: c.x, y: by, z: ez - largo / 2 + 1.2, w: 3.2, d: largo, forma: "caja", tipo: "puente", alto: 0.7 });
        const lejos = ez - largo + 1.2;
        // la tierra del otro lado, a la altura del puente
        const ny = by - ondas(c.x, lejos - 1.5);
        llano(c.x, lejos - 6.8, 22, 14, ny, { orilla: 0.2 });
        pie(T(c.x, c.z - 5), T(c.x, lejos - 3));
        n.monedas.push(...linea({ x: c.x, y: by, z: ez - 2 }, { x: c.x, y: by, z: lejos + 2 }, 5));
        n.enemigos.push({ tipo: "chispin", x: c.x, y: by, z: plats[k].z + 3, hasta: { x: c.x, z: plats[k].z - 3 } });
        letrero(T(c.x + 2.4, c.z - 2), "Puente colgante", "Cruza con cuidado: por el puente pasea un Chispín.");
        return { x: c.x, y: ny, z: lejos - 3 };
      }
    }
    return c;
  };

  /* ------------------------------ el viaje ------------------------------ */
  for (const sec of def.planes[etapa - 1]) {
    if (ABISMOS.has(sec)) c = abismo(c, sec);
    else if (sec === "pradera") c = pradera(c);
    else if (sec === "rio") c = rio(c);
    else if (sec === "meseta") c = meseta(c);
    else if (sec === "bosque") c = bosque(c);
    else if (sec === "terrazas") c = terrazas(c);
    else if (sec === "cresta") c = cresta(c, dificil || def.planes[etapa - 1].includes("ventarron"));
    else if (sec === "cuesta") c = cuesta(c);
  }

  /* ------------------------------ la meta: la Puerta Estrella ------------------------------ */
  llano(c.x, c.z - 12, 26, 26, c.y, { forma: "elipse", orilla: 1 });
  const llegada = [
    { x: c.x, z: c.z, y: c.y },
    { x: c.x, z: c.z - 10, y: c.y },
  ];
  senda(llegada, 3.6);
  n.puerta = T(c.x, c.z - 14);
  ponerBandera(T(c.x - 4.5, c.z - 6));
  n.arboles.push(T(c.x - 7, c.z - 15), T(c.x + 7, c.z - 15));
  arboleda(c.x, c.z - 14, 9, 6, [llegada, [{ x: c.x, z: c.z - 14 }]], c.y);
  n.monedas.push(T(c.x, c.z - 4), T(c.x, c.z - 6), T(c.x, c.z - 8));
  // si faltan cristales o nubotines, en la meta
  while (n.cristales.length < 3) n.cristales.push({ ...T(c.x + (n.cristales.length % 2 ? 4 : -4), c.z - 11 - n.cristales.length), nombre: "Cristal de la meta" });
  while (n.nubotines.length < 3) n.nubotines.push({ ...T(c.x + 5, c.z - 8 - n.nubotines.length * 1.6), nombre: nombresNubotin[(reino + nubotin++) % nombresNubotin.length] });
  if (!n.corazones.length) n.corazones.push(T(c.x + 2.5, c.z - 6));
  // en la plaza de la meta, una roca de oro para romper al llegar
  roca(T(c.x + 6, c.z - 13), n.rocas!.length % 2 === 0);

  /* ------------------------------ alturas: todo sobre la tierra ------------------------------ */
  const final = new Tierra(zonas);
  const sobreTierra = <Q extends P3>(p: Q, extra = 0): Q | null => {
    if (!Number.isNaN(p.y)) return p;
    // si cayó en un hueco (o justo en la orilla), se corre un poco hasta tener suelo firme alrededor
    for (let r = 0; r <= 3; r += 0.5)
      for (let a = 0; a < (r ? 12 : 1); a++) {
        const x = p.x + Math.cos((a / 12) * Math.PI * 2) * r,
          z = p.z + Math.sin((a / 12) * Math.PI * 2) * r;
        if (final.contiene(x, z, -0.5)) return { ...p, x, z, y: final.alturaEn(x, z)! + extra };
      }
    return null;
  };
  const fijar = <Q extends P3>(lista: Q[], extra = 0, obligatorio = true): Q[] =>
    lista.flatMap((p) => {
      const q = sobreTierra(p, extra);
      if (!q && obligatorio) throw new Error(`${n.nombre}: sin suelo en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      return q ? [q] : [];
    });
  n.inicio = fijar([n.inicio])[0];
  n.puerta = fijar([n.puerta])[0];
  n.monedas = fijar(n.monedas, M, false);
  for (const a of enElAire) {
    const h = final.alturaEn(a.x, a.z);
    if (h != null) n.monedas.push({ x: a.x, y: h + a.sube, z: a.z });
  }
  n.cristales = fijar(n.cristales);
  n.nubotines = fijar(n.nubotines);
  n.corazones = fijar(n.corazones);
  n.cajas = fijar(n.cajas);
  n.banderas = fijar(n.banderas);
  n.letreros = fijar(n.letreros);
  n.enemigos = fijar(n.enemigos);
  n.arboles = fijar(n.arboles, 0, false);
  n.arboleda = fijar(n.arboleda!, 0, false);
  n.casas = fijar(n.casas, 0, false);
  n.rocas = fijar(n.rocas!, 0, false);
  for (const r of n.rodaderos!) r.puntos = r.puntos.map((p) => ({ ...p, y: final.alturaEn(p.x, p.z) ?? 0 }));
  n.geiseres = fijar(n.geiseres!);
  n.corrientes = fijar(n.corrientes!);
  n.canones = fijar(n.canones!).map((k) => ({ ...k, hacia: fijar([k.hacia])[0] }));
  for (const ch of rec.chimeneas) for (const q of [ch.base, ch.cima]) q.y = final.alturaEn(q.x, q.z) ?? 0;
  for (const p of [...rec.pasos, ...rec.refugios]) {
    for (const q of [p.desde, p.hasta])
      if (Number.isNaN(q.y)) {
        const h = final.alturaEn(q.x, q.z);
        if (h == null) throw new Error(`${n.nombre}: el camino pasa por donde no hay suelo (${q.x.toFixed(1)}, ${q.z.toFixed(1)})`);
        q.y = h;
      }
  }
  RECORRIDOS.set(n, rec);
  return n;
}
