/**
 * La isla gigante del mapa del mundo: relieve, biomas, ríos, lagos, el camino de los niveles y los colores.
 *
 * Se calcula una vez sobre una grilla (cada 0,4 unidades) y de ahí salen la malla del suelo y todo lo demás:
 *  - la forma de la isla: costa irregular con penínsulas y bahías; afuera cae en acantilado (la isla flota);
 *  - los BIOMAS no son zonas con bordes rectos: cada uno es una «mancha» con su centro y su radio, deformada
 *    con ruido, y en los bordes se mezclan suavemente (pesos que suman 1);
 *  - el relieve: lomas en las Nubes, el bosque y el Arcoíris; montañas con crestas en el centro (Nieve), la
 *    colina del castillo, el volcán con su cráter y la meseta escalonada del reino Estelar;
 *  - el camino: una curva suave que pasa por los 21 niveles; el suelo se aplana bajo él y se pinta de tierra
 *    (adoquines en el castillo, piedra oscura en el volcán, polvo brillante en las estrellas);
 *  - dos ríos que bajan de las montañas hasta la orilla (y caen en cascada), lagos y ríos de lava;
 *  - colores: los de cada bioma, roca en las pendientes, nieve en lo alto, arena en las playas, y sombra
 *    suave en los valles (oclusión ambiental calculada con el relieve).
 */
import * as THREE from "three";

/* ---------------------------- ruido ---------------------------- */
/** Tablas para el ruido (mucho más rápido que usar senos). */
const PERM = new Uint8Array(512);
const VAL = new Float32Array(256);
{
  let s = 1234567;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  for (let i = 0; i < 256; i++) VAL[i] = azar();
}
/** Número «al azar» fijo (0…1) para un par de enteros. */
export function h2(x: number, y: number) {
  return VAL[PERM[(x & 255) + PERM[y & 255]]];
}
function ruido(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  const fx = x - ix,
    fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx),
    uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy),
    b = h2(ix + 1, iy),
    c = h2(ix, iy + 1),
    d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function fbm(x: number, y: number, oct = 4) {
  let s = 0,
    a = 0.5,
    f = 1,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += ruido(x * f + i * 17.3, y * f - i * 9.1) * a;
    n += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / n;
}
/** Ruido de crestas (para montañas con filo). */
function crestas(x: number, y: number) {
  let s = 0,
    a = 0.55,
    f = 1;
  for (let i = 0; i < 4; i++) {
    const n = 1 - Math.abs(ruido(x * f + i * 31.7, y * f + i * 7.7) * 2 - 1);
    s += n * n * a;
    a *= 0.5;
    f *= 2.1;
  }
  return s;
}
const suave = THREE.MathUtils.smoothstep;
const mezcla = THREE.MathUtils.lerp;

/* ---------------------------- el mundo ---------------------------- */
/** Cuántos biomas hay (uno por reino). */
export const NB = 8;
/** Tamaño de la isla: todo el plano (biomas, niveles, ríos…) se agranda con esto; las alturas, casi no. */
export const ESCALA = 3;
/** Cuánto se estira el relieve hacia arriba (montañas, volcán, meseta). */
export const ALTO = 1.5;
const E = (p: [number, number]): [number, number] => [p[0] * ESCALA, p[1] * ESCALA];
/** Centro y radio de cada bioma (en el orden de los reinos). */
export const BIOMAS: { x: number; z: number; r: number }[] = (
  [
  { x: 2, z: 27, r: 15 }, // 0 Nubes (sur)
  { x: -27, z: 15, r: 15 }, // 1 Árboles Gigantes (suroeste)
  { x: -32, z: -12, r: 13 }, // 2 Arcoíris (noroeste)
  { x: -6, z: -4, r: 15 }, // 3 Cumbres Nevadas (centro)
  { x: 24, z: 10, r: 14 }, // 4 Castillo Celeste (este)
  { x: 28, z: -20, r: 14 }, // 5 Volcán Brasa (noreste)
  { x: -2, z: -31, r: 13 }, // 6 Estelar (norte)
  { x: -46, z: -39, r: 14 }, // 7 Cerezos (noroeste, en la punta nueva)
  ] as { x: number; z: number; r: number }[]
).map((b) => ({ x: b.x * ESCALA, z: b.z * ESCALA, r: b.r * ESCALA }));
/** Los 21 niveles (tres por reino), en el orden del camino. */
export const NIVELES_MAPA: [number, number][] = (
  [
  [9, 31],
  [2, 32],
  [-6, 29],
  [-18, 23],
  [-26, 19],
  [-31, 11],
  [-35, -1],
  [-33, -10],
  [-26, -15],
  [-16, -9],
  [-8, -3],
  [1, 1],
  [12, 6],
  [20, 11],
  [28, 7],
  [34, -4],
  [31, -12],
  [21, -15],
  [11, -24],
  [2, -29],
  [-8, -31],
  [-26, -35],
  [-38, -40],
  [-51, -37],
  ] as [number, number][]
).map(E);
/** Dónde están el volcán, la colina del castillo y la meseta estelar. */
export const VOLCAN = { x: 29 * ESCALA, z: -22 * ESCALA, r: 12 * ESCALA, alto: 22 };
export const COLINA = { x: 26 * ESCALA, z: 13 * ESCALA, r: 6 * ESCALA, alto: 2.5 };
export const MESETA = { x: -2 * ESCALA, z: -33 * ESCALA, r: 11 * ESCALA };
/** La forma de la isla: un óvalo grande y redondeado (superelipse) que abarca los ocho reinos. */
export const OVALO = { x: -10 * ESCALA, z: -8 * ESCALA, rx: 72 * ESCALA, rz: 60 * ESCALA, p: 2.2 };
/** Montañas-pilar del Reino de los Cerezos (altas, de paredes empinadas y punta redonda). */
export const PILARES: { x: number; z: number; r: number; alto: number }[] = (
  [
    [-55, -40, 3, 40],
    [-49, -46, 2.4, 30],
    [-42, -48, 3.2, 46],
    [-32, -46, 2.4, 26],
    [-61, -30, 2.8, 34],
    [-47, -29, 2.2, 22],
    [-63, -37, 2, 20],
    [-35, -49, 2, 18],
    [-57, -46, 1.8, 24],
    [-49, -51, 2, 28],
  ] as [number, number, number, number][]
).map(([x, z, r, alto]) => ({ x: x * ESCALA, z: z * ESCALA, r: r * ESCALA, alto }));
/** Lagos (el de lava está en el volcán; el de estrellas, en la meseta). */
type Lago = { x: number; z: number; r: number; tipo: "agua" | "hielo" | "lava" | "estrellas" };
export const LAGOS: Lago[] = (
  [
  { x: -3, z: 21, r: 3.2, tipo: "agua" },
  { x: -36, z: -19, r: 3, tipo: "agua" },
  { x: -3, z: -14, r: 2.6, tipo: "hielo" },
  { x: 20, z: -24, r: 2.2, tipo: "lava" },
  { x: 5, z: -37, r: 2.4, tipo: "estrellas" },
    { x: 30, z: 22, r: 2, tipo: "agua" },
    { x: -26, z: 27, r: 2.2, tipo: "agua" },
    { x: -40, z: -44.5, r: 2.4, tipo: "agua" }, // estanques de carpas (Cerezos)
    { x: -57, z: -35, r: 2, tipo: "agua" },
  ] as Lago[]
).map((l) => ({ ...l, x: l.x * ESCALA, z: l.z * ESCALA, r: l.r * 2 }));
/** Ríos: bajan de las montañas a la orilla. */
const RIOS: [number, number][][] = (
  [
  [
    [-10, -10],
    [-14, -2],
    [-12, 6],
    [-16, 14],
    [-12, 22],
    [-16, 31],
    [-20, 40],
    [-22, 50],
  ],
  [
    [2, -8],
    [7, -2],
    [6, 8],
    [12, 17],
    [15, 24],
    [18, 33],
    [22, 42],
    [25, 52],
  ],
    // arroyos que salen de los lagos o bajan a la orilla y caen en cascada al vacío
    [
      [-36, 17],
      [-41, 19],
      [-47, 21],
      [-56, 23],
    ],
    [
      [-28.5, 28],
      [-33, 31],
      [-38, 34],
      [-46, 39],
    ],
    [
      [-38.5, -19],
      [-44, -18],
      [-50, -17],
      [-58, -16],
    ],
    [
      [-3, 24.5],
      [-2.5, 30],
      [-1.5, 36],
      [-1, 42],
      [0, 51],
    ],
    [
      [33, 21],
      [39, 20],
      [46, 21],
      [57, 23],
    ],
    [
      [-13, -38],
      [-14, -43],
      [-15, -48],
      [-16, -57],
    ],
    [
      [-41, -47],
      [-44, -51],
      [-47, -55],
      [-50, -62],
    ],
  ] as [number, number][][]
).map((r) => r.map(E));
/** Ríos de lava que bajan del cráter. */
const LAVA: [number, number][][] = (
  [
  [
    [28, -21.5],
    [25, -22.5],
    [21, -24],
  ],
  [
    [30.5, -21.5],
    [38, -18],
    [45, -13],
    [54, -8],
  ],
  [
    [29, -23.5],
    [28.5, -33],
    [27, -42],
  ],
  ] as [number, number][][]
).map((r) => r.map(E));

/* ---------------------------- la grilla ---------------------------- */
export const X0 = -290,
  Z0 = -244,
  PASO = 0.7,
  NX = 747,
  NZ = 630;
/** Hasta dónde baja el acantilado de la orilla (más abajo sigue la roca de la isla). */
export const FONDO = -24;

/** Un camino muestreado (puntos en el plano) con búsqueda rápida de la distancia (celdas de 3×3). */
const CELDA = 8,
  CX = 76,
  CZ = 68; // celdas: x de -304 a 304, z de -272 a 272
class Curva {
  readonly pts: THREE.Vector2[];
  private celdas: number[][] = Array.from({ length: CX * CZ }, () => []);
  private caja = new THREE.Box2();
  constructor(pts: THREE.Vector2[]) {
    this.pts = pts;
    this.caja.setFromPoints(pts).expandByScalar(CELDA * 2);
    pts.forEach((p, i) => {
      const cx = Math.floor(p.x / CELDA) + CX / 2,
        cz = Math.floor(p.y / CELDA) + CZ / 2;
      if (cx >= 0 && cz >= 0 && cx < CX && cz < CZ) this.celdas[cz * CX + cx].push(i);
    });
  }
  static por(control: [number, number][], n: number) {
    const c = new THREE.CatmullRomCurve3(control.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
    return new Curva(c.getSpacedPoints(n).map((p) => new THREE.Vector2(p.x, p.z)));
  }
  /** Distancia y el índice del punto más cercano (si está a menos de 6). */
  cerca(x: number, z: number): [number, number] {
    if (x < this.caja.min.x || z < this.caja.min.y || x > this.caja.max.x || z > this.caja.max.y) return [99, -1];
    let d = 1e9,
      idx = -1;
    const cx = Math.floor(x / CELDA) + CX / 2,
      cz = Math.floor(z / CELDA) + CZ / 2;
    for (let j = Math.max(0, cz - 2); j <= Math.min(CZ - 1, cz + 2); j++)
      for (let i = Math.max(0, cx - 2); i <= Math.min(CX - 1, cx + 2); i++) {
        const lista = this.celdas[j * CX + i];
        for (let q = 0; q < lista.length; q++) {
          const p = this.pts[lista[q]];
          const dx = p.x - x,
            dz = p.y - z;
          const dd = dx * dx + dz * dz;
          if (dd < d) {
            d = dd;
            idx = lista[q];
          }
        }
      }
    return [Math.sqrt(d), idx];
  }
}

export interface Isla {
  /** Altura del suelo (interpolada). */
  altura(x: number, z: number): number;
  /** Bioma que manda en (x, z). */
  bioma(x: number, z: number): number;
  /** Peso del bioma i en (x, z) (0…1). */
  peso(i: number, x: number, z: number): number;
  /** Pendiente (0 = plano). */
  pendiente(x: number, z: number): number;
  /** ¿Es tierra firme? (no costa, no agua) */
  firme(x: number, z: number): boolean;
  /** Distancia al camino. */
  aCamino(x: number, z: number): number;
  /** Distancia a un río o lago. */
  aAgua(x: number, z: number): number;
  suelo: THREE.Mesh;
  agua: THREE.Object3D[];
  cascadas: { x: number; y: number; z: number; ang: number; lava: boolean; ancho: number }[];
  /** Altura del agua de cada lago (en el orden de LAGOS). */
  nivelLago: number[];
  /** Material de lava (para el cráter). */
  lava: THREE.Material;
  /** Puentes: dónde el camino cruza un río. */
  puentes: { x: number; y: number; z: number; ang: number }[];
  /** Puntos del camino (con altura). */
  camino: THREE.Vector3[];
  /** Los niveles con su altura. */
  niveles: THREE.Vector3[];
  /** Contorno de la isla donde termina el acantilado, a la altura FONDO (para la roca de abajo). */
  costa: THREE.Vector2[];
  animar(t: number): void;
  /** Cuánta niebla tapa el bioma i (0 = descubierto, 1 = tapado): blanquea su suelo y su agua. */
  ponerNiebla(i: number, cuanto: number): void;
}
/** Niebla por bioma (compartida por el suelo y el agua). */
const NIEBLA = { nA: { value: new THREE.Vector4() }, nB: { value: new THREE.Vector4() } };
const NIEBLA_GLSL_V = "attribute vec4 wA;\nattribute vec4 wB;\nuniform vec4 nA;\nuniform vec4 nB;\nvarying float vNiebla;\n";
/** Pesos de los biomas de un punto de la grilla como dos vec4 (para la niebla). */
function pesos4(W: Float32Array, k: number, a: number[], b: number[]) {
  a.push(W[k * NB], W[k * NB + 1], W[k * NB + 2], W[k * NB + 3]);
  b.push(W[k * NB + 4], W[k * NB + 5], W[k * NB + 6], W[k * NB + 7]);
}

/** Forma de la isla: > 0 adentro, 0 en la costa, < 0 afuera. */
function forma(x: number, z: number) {
  const dx = (x - OVALO.x) / OVALO.rx,
    dz = (z - OVALO.z) / OVALO.rz;
  const a = Math.atan2(dz, dx);
  const r = Math.pow(Math.pow(Math.abs(dx), OVALO.p) + Math.pow(Math.abs(dz), OVALO.p), 1 / OVALO.p);
  // la costa ondula (bahías y puntas suaves) sin perder la forma redonda
  const ondas = (fbm(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 4) - 0.5) * 0.24 + Math.sin(a * 3 + 1) * 0.03;
  const cerca = (fbm(x * 0.05, z * 0.05) - 0.5) * 0.08 + (fbm(x * 0.15, z * 0.15) - 0.5) * 0.025;
  return 1 - r + ondas + cerca;
}

export { forma };
/** Pausa corta para no congelar el juego mientras se arma la isla (se hace por partes). */
const pausa = () => new Promise<void>((listo) => setTimeout(listo, 0));
let promesa: Promise<Isla> | null = null;
/** La isla se arma una sola vez, por partes, y se guarda (se puede pedir antes de abrir el mapa). */
export function prepararIsla(): Promise<Isla> {
  return (promesa ??= crearIsla());
}
export async function crearIsla(): Promise<Isla> {
  const N = NX * NZ;
  const camino = Curva.por(NIVELES_MAPA, 2600);
  // los ríos (y dos ríos de lava) se alargan en línea recta hasta pasar la orilla, para que caigan en cascada
  const hastaLaOrilla = (c: [number, number][]) => {
    const out = c.map((p) => [...p] as [number, number]);
    for (let k = 0; k < 60 && forma(...out[out.length - 1]) > -0.06; k++) {
      const [ax, az] = out[out.length - 2],
        [bx, bz] = out[out.length - 1];
      const l = Math.hypot(bx - ax, bz - az) || 1;
      out.push([bx + ((bx - ax) / l) * 12, bz + ((bz - az) / l) * 12]);
    }
    return out;
  };
  const rios = RIOS.map((r) => Curva.por(hastaLaOrilla(r), Math.max(160, r.length * 130)));
  const lavas = LAVA.map((r, i) => Curva.por(i === 0 ? r : hastaLaOrilla(r), 340));

  const H = new Float32Array(N); // altura
  const F = new Float32Array(N); // forma (costa)
  const W = new Float32Array(N * NB); // pesos de los biomas
  const DC = new Float32Array(N); // distancia al camino
  const IC = new Int32Array(N); // punto del camino más cercano
  const DR = new Float32Array(N); // distancia a un río
  const IR = new Int32Array(N); // punto del río más cercano
  const QR = new Int8Array(N); // qué río
  const DL = new Float32Array(N); // distancia a lava
  const xz = (i: number, j: number) => [X0 + i * PASO, Z0 + j * PASO];

  // 1. forma, pesos, distancias y altura «cruda»
  let t0 = performance.now();
  const quizasPausa = async () => {
    if (performance.now() - t0 > 14) {
      await pausa();
      t0 = performance.now();
    }
  };
  for (let j = 0; j < NZ; j++) {
    await quizasPausa();
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      const [x, z] = xz(i, j);
      F[k] = forma(x, z);
      // muy afuera de la isla no hay nada que calcular (ahí no se dibuja)
      if (F[k] < -0.08) {
        for (let b = 0; b < NB; b++) W[k * NB + b] = 1 / NB;
        H[k] = FONDO - 1;
        DC[k] = DR[k] = DL[k] = 99;
        IC[k] = IR[k] = -1;
        continue;
      }
      // pesos de los biomas, con la posición deformada por ruido (bordes orgánicos)
      const wx = x + (fbm(x * 0.035, z * 0.035) - 0.5) * 18,
        wz = z + (fbm(x * 0.035 + 40, z * 0.035 + 11) - 0.5) * 18;
      let suma = 0;
      for (let b = 0; b < NB; b++) {
        const B = BIOMAS[b];
        const d = Math.hypot(wx - B.x, wz - B.z) / B.r;
        const w = Math.exp(-d * d * 1.6) + 1e-6;
        W[k * NB + b] = w;
        suma += w;
      }
      for (let b = 0; b < NB; b++) W[k * NB + b] /= suma;
      const [dc, ic] = camino.cerca(x, z);
      DC[k] = Math.min(dc, 99);
      IC[k] = ic;
      DR[k] = 99;
      rios.forEach((r, q) => {
        const [d, idx] = r.cerca(x, z);
        if (d < DR[k]) {
          DR[k] = d;
          IR[k] = idx;
          QR[k] = q;
        }
      });
      DL[k] = Math.min(...lavas.map((r) => r.cerca(x, z)[0]));
      H[k] = alturaCruda(x, z, W, k, DC[k]);
    }
  }

  const muestra = (arr: Float32Array, x: number, z: number) => {
    const fx = Math.min(NX - 1.001, Math.max(0, (x - X0) / PASO)),
      fz = Math.min(NZ - 1.001, Math.max(0, (z - Z0) / PASO));
    const i = Math.floor(fx),
      j = Math.floor(fz);
    const u = fx - i,
      v = fz - j;
    const k = j * NX + i;
    return mezcla(mezcla(arr[k], arr[k + 1], u), mezcla(arr[k + NX], arr[k + NX + 1], u), v);
  };

  const celda = (x: number, z: number) => {
    const i = Math.min(NX - 1, Math.max(0, Math.round((x - X0) / PASO))),
      j = Math.min(NZ - 1, Math.max(0, Math.round((z - Z0) / PASO)));
    return j * NX + i;
  };

  // 2. altura del camino (suave a lo largo) y del agua de los ríos (siempre bajando)
  const altCamino = suavizar(
    camino.pts.map((p) => Math.max(0.6, muestra(H, p.x, p.y))),
    45,
  );
  const altRio = rios.map((r) => {
    const a = suavizar(
      minimo(
        r.pts.map((p) => muestra(H, p.x, p.y)),
        12,
      ),
      18,
    );
    for (let i = 1; i < a.length; i++) a[i] = Math.min(a[i], a[i - 1] - 0.004);
    return a;
  });

  // 3. aplanar bajo el camino, cavar los ríos, los lagos y la lava; la costa
  const nivelesLago = LAGOS.map((l) => nivelLago(l));
  for (let k = 0; k < N; k++) {
    if (k % 20000 === 0) await quizasPausa();
    if (F[k] < -0.08) continue;
    const i = k % NX,
      j = Math.floor(k / NX);
    const [x, z] = xz(i, j);
    let h = H[k];
    if (DC[k] < 4.6) h = mezcla(h, altCamino[IC[k]], suave(4.6 - DC[k], 0, 3.4));
    if (DR[k] < 4.8) {
      const nivel = altRio[QR[k]][IR[k]] - 0.35;
      h = mezcla(h, Math.min(h, nivel - 0.6), suave(4.8 - DR[k], 0, 3));
    }
    LAGOS.forEach((l, q) => {
      const d = Math.hypot(x - l.x, z - l.z);
      if (d < l.r + 3.5) h = mezcla(h, Math.min(h, nivelesLago[q] - 0.8), suave(l.r + 3.5 - d, 0, 3.5));
    });
    if (DL[k] < 1.6) h -= (1.6 - DL[k]) * 0.4;
    // costa: playa baja y, afuera, acantilado
    const f = F[k];
    if (f < 0.055) h = mezcla(0.3 + h * 0.2, h, suave(f, 0.02, 0.055));
    if (f < 0.02) h = Math.max(FONDO, h - (0.02 - f) * 260 * ESCALA);
    H[k] = h;
  }
  function nivelLago(l: (typeof LAGOS)[number]) {
    let m = 1e9;
    for (let a = 0; a < 6.28; a += 0.4) m = Math.min(m, alturaRapida(l.x + Math.cos(a) * (l.r + 3.5), l.z + Math.sin(a) * (l.r + 3.5)));
    return m;
  }
  function alturaRapida(x: number, z: number) {
    return muestra(H, x, z);
  }

  // 4. oclusión ambiental: los valles y pozos más oscuros
  await quizasPausa();
  const prom = desenfocar(H, 7);
  await quizasPausa();
  const AO = new Float32Array(N);
  for (let k = 0; k < N; k++) AO[k] = Math.max(0.68, Math.min(1.06, 1 - (prom[k] - H[k]) * 0.12));

  // 5. la malla y sus colores
  // malla propia: un vértice por punto de la grilla; se dejan fuera los cuadros que quedan todos en el fondo
  const pos = new Float32Array(N * 3);
  for (let k = 0; k < N; k++) {
    const [x, z] = xz(k % NX, Math.floor(k / NX));
    pos.set([x, H[k], z], k * 3);
  }
  const indices: number[] = [];
  for (let j = 0; j < NZ - 1; j++)
    for (let i = 0; i < NX - 1; i++) {
      const a = j * NX + i,
        b = a + 1,
        c2 = a + NX,
        d = c2 + 1;
      if (Math.max(H[a], H[b], H[c2], H[d]) <= FONDO + 0.01) continue;
      indices.push(a, c2, b, b, c2, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(indices);
  const p = geo.getAttribute("position");
  geo.computeVertexNormals();
  const nrm = geo.getAttribute("normal");
  const col = new Float32Array(p.count * 3);
  const luz = new Float32Array(p.count);
  const c = new THREE.Color(),
    cb = new THREE.Color();
  for (let v = 0; v < p.count; v++) {
    if (v % 15000 === 0) await quizasPausa();
    const k = v,
      i = k % NX,
      j = Math.floor(k / NX);
    if (F[k] < -0.08) continue;
    const [x, z] = xz(i, j);
    const h = H[k];
    const pend = 1 - nrm.getY(v);
    c.setRGB(0, 0, 0);
    let brillo = 0;
    for (let b = 0; b < NB; b++) {
      const w = W[k * NB + b];
      if (w < 0.01) continue;
      brillo += colorBioma(b, x, z, h, pend, cb) * w;
      c.r += cb.r * w;
      c.g += cb.g * w;
      c.b += cb.b * w;
    }
    // camino
    if (DC[k] < 1.7 && F[k] > 0.05) {
      const dom = dominante(W, k);
      cb.copy((dom === 4 || dom === 7) && h2(Math.floor(x * 2.2), Math.floor(z * 2.2)) <= 0.5 ? ADOQUIN2 : TIERRAS[dom]);
      const borde = suave(1.7 - DC[k], 0, 0.5);
      c.lerp(cb, borde);
      if (dom === 6) brillo = Math.max(brillo, 0.35 * borde);
    }
    // lechos de los ríos y lagos (bajo el agua): arena oscura
    if (DR[k] < 2.3) c.lerp(C_LECHO, suave(2.3 - DR[k], 0, 0.8) * 0.7);
    // lava
    if (DL[k] < 1.3 && F[k] > 0.05) {
      c.lerp(C_LAVA, suave(1.3 - DL[k], 0, 0.5));
      brillo = Math.max(brillo, 1.6 * suave(1.3 - DL[k], 0, 0.5));
    }
    // playa y acantilado de la orilla
    const f = F[k];
    if (f < 0.045 && f > 0.0) c.lerp(C_ARENA, suave(0.045 - f, 0, 0.022) * (1 - W[k * NB + 5]) * (1 - W[k * NB + 3] * 0.6) * (1 - W[k * NB + 6]));
    if (f <= 0.02) c.copy(estrato(h, x, z, cb));
    // sombra de los valles
    c.multiplyScalar(AO[k]);
    col.set([c.r, c.g, c.b], v * 3);
    luz[v] = brillo;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("brillo", new THREE.BufferAttribute(luz, 1));
  {
    const a: number[] = [],
      b: number[] = [];
    for (let k = 0; k < N; k++) pesos4(W, k, a, b);
    geo.setAttribute("wA", new THREE.Float32BufferAttribute(a, 4));
    geo.setAttribute("wB", new THREE.Float32BufferAttribute(b, 4));
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, NIEBLA);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float brillo;\nvarying float vBrillo;\n" + NIEBLA_GLSL_V)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBrillo = brillo;\nvNiebla = clamp(dot(wA, nA) + dot(wB, nB), 0.0, 1.0);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vBrillo;\nvarying float vNiebla;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.91, 0.97), smoothstep(0.05, 0.95, vNiebla) * 0.92);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vBrillo * (1.0 - vNiebla);");
  };
  mat.customProgramCacheKey = () => "isla-suelo";
  const suelo = new THREE.Mesh(geo, mat);
  suelo.receiveShadow = true;
  suelo.castShadow = true;
  suelo.name = "suelo";

  // 6. agua: ríos, lagos y cascadas
  const agua: THREE.Object3D[] = [];
  const matAgua = (tipo: number) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { tiempo: { value: 0 }, tipo: { value: tipo }, sol: { value: new THREE.Vector3(-0.55, 0.7, 0.45).normalize() }, ...NIEBLA },
      vertexShader: NIEBLA_GLSL_V + `varying vec3 vP; varying vec2 vUv; void main(){ vUv = uv; vNiebla = clamp(dot(wA, nA) + dot(wB, nB), 0.0, 1.0); vec4 m = modelMatrix * vec4(position,1.0); vP = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`,
      fragmentShader: /* glsl */ `
        uniform float tiempo; uniform int tipo; uniform vec3 sol; varying vec3 vP; varying vec2 vUv; varying float vNiebla;
        float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec3 v = normalize(cameraPosition - vP);
          float o1 = n(vP.xz * 1.3 + vec2(tiempo * 0.35, tiempo * 0.2)), o2 = n(vP.xz * 2.7 - vec2(tiempo * 0.25, -tiempo * 0.3));
          vec3 nrm = normalize(vec3((o1 - 0.5) * 0.35, 1.0, (o2 - 0.5) * 0.35));
          float fres = pow(1.0 - max(dot(nrm, v), 0.0), 3.0);
          float brillo = pow(max(dot(reflect(-sol, nrm), v), 0.0), 60.0);
          vec3 c; float a = 0.88;
          if (tipo == 0) {
            // agua: más honda al centro, clarita y con espuma en la orilla, ondas que brillan
            float orilla = min(vUv.x, 1.0 - vUv.x);
            float centro = smoothstep(0.0, 0.45, orilla);
            c = mix(vec3(0.45,0.82,0.95), vec3(0.1,0.42,0.78), centro);
            c = mix(c, vec3(0.62,0.86,1.0), fres * 0.6);
            c += vec3(0.06,0.1,0.12) * (o1 - 0.5) + vec3(1.0) * smoothstep(0.72, 0.9, o2) * 0.12;
            float espuma = (1.0 - smoothstep(0.0, 0.09, orilla)) * (0.6 + 0.4 * n(vP.xz * 4.0 + tiempo));
            c = mix(c, vec3(0.95,0.98,1.0), espuma * 0.75);
            c += vec3(1.0) * brillo * 1.2;
          }
          else if (tipo == 1) { c = mix(vec3(0.78,0.9,0.98), vec3(1.0), o1 * 0.4 + fres * 0.4); c += vec3(0.8,0.95,1.0) * step(0.985, hh(floor(vP.xz * 5.0))) * 0.6; a = 0.96; }
          else if (tipo == 2) { float k = n(vP.xz * 2.2 + vec2(tiempo * 0.12, tiempo * 0.07)) * 0.6 + n(vP.xz * 5.0 - vec2(tiempo * 0.1)) * 0.4; c = mix(vec3(1.7,0.32,0.05), vec3(2.2,0.75,0.12), o1); c = mix(c, vec3(0.16,0.06,0.07), smoothstep(0.45, 0.62, k) * 0.92); a = 1.0; }
          else { c = mix(vec3(0.15,0.08,0.4), vec3(0.4,0.25,0.85), o1 * 0.6 + fres * 0.4); float e = step(0.975, hh(floor(vP.xz * 4.0))) * (0.5 + 0.5 * sin(tiempo * 4.0 + hh(floor(vP.xz * 4.0)) * 40.0)); c += vec3(1.0,0.95,0.7) * e * 1.6; }
          c = mix(c, vec3(0.9, 0.91, 0.97), smoothstep(0.05, 0.9, vNiebla));
          gl_FragColor = vec4(c, a);
        }`,
    });
  const aguaRio = matAgua(0);
  rios.forEach((r, q) => {
    // cinta de agua a lo largo del río, a su nivel
    const pts = r.pts;
    const pos: number[] = [],
      uv: number[] = [],
      ind: number[] = [],
      wa: number[] = [],
      wb: number[] = [];
    let n = 0;
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)],
        b = pts[Math.min(pts.length - 1, k + 1)];
      const dx = b.x - a.x,
        dz = b.y - a.y;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l,
        nz = dx / l;
      const ancho = (q < 2 ? 1.7 : 1.3) + (k / pts.length) * (q < 2 ? 1.0 : 0.6);
      const y = altRio[q][k] - 0.35;
      if (forma(pts[k].x, pts[k].y) < 0.02) break;
      pos.push(pts[k].x + nx * ancho, y, pts[k].y + nz * ancho, pts[k].x - nx * ancho, y, pts[k].y - nz * ancho);
      uv.push(0, k / 20, 1, k / 20);
      const kk = celda(pts[k].x, pts[k].y);
      pesos4(W, kk, wa, wb);
      pesos4(W, kk, wa, wb);
      if (n > 0) ind.push((n - 1) * 2, (n - 1) * 2 + 1, n * 2, (n - 1) * 2 + 1, n * 2 + 1, n * 2);
      n++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("wA", new THREE.Float32BufferAttribute(wa, 4));
    g.setAttribute("wB", new THREE.Float32BufferAttribute(wb, 4));
    g.setIndex(ind);
    const m = new THREE.Mesh(g, aguaRio);
    m.renderOrder = 2;
    agua.push(m);
  });
  const matsLago = { agua: aguaRio, hielo: matAgua(1), lava: matAgua(2), estrellas: matAgua(3) };
  for (const l of LAGOS) {
    const g = new THREE.CircleGeometry(l.r + 1.2, 48);
    g.rotateX(-Math.PI / 2);
    // uv.x = 0 en el borde, 0,5 en el centro (para la orilla clarita)
    const uvs = g.getAttribute("uv");
    const ps = g.getAttribute("position");
    for (let i = 0; i < uvs.count; i++) uvs.setX(i, 0.5 * (1 - Math.hypot(ps.getX(i), ps.getZ(i)) / (l.r + 1.2)) * 1.6);
    const wa: number[] = [],
      wb: number[] = [];
    for (let i = 0; i < uvs.count; i++) pesos4(W, celda(l.x + ps.getX(i), l.z + ps.getZ(i)), wa, wb);
    g.setAttribute("wA", new THREE.Float32BufferAttribute(wa, 4));
    g.setAttribute("wB", new THREE.Float32BufferAttribute(wb, 4));
    const m = new THREE.Mesh(g, matsLago[l.tipo]);
    m.position.set(l.x, nivelesLago[LAGOS.indexOf(l)] - 0.3, l.z);
    m.renderOrder = 2;
    agua.push(m);
  }
  // cascadas: donde cada río llega a la orilla
  const cascadas: Isla["cascadas"] = [];
  rios.forEach((r, q) => {
    for (let k = 1; k < r.pts.length; k++)
      if (forma(r.pts[k].x, r.pts[k].y) < 0.03) {
        const a = r.pts[k - 1],
          b = r.pts[k];
        cascadas.push({ x: b.x, y: altRio[q][k] - 0.35, z: b.y, ang: Math.atan2(b.x - a.x, b.y - a.y), lava: false, ancho: q < 2 ? 9 : 6.5 });
        break;
      }
  });
  // y las de lava que caen del borde por el lado del volcán
  for (const r of lavas)
    for (let k = 1; k < r.pts.length; k++)
      if (forma(r.pts[k].x, r.pts[k].y) < 0.04) {
        cascadas.push({ x: r.pts[k].x, y: muestra(H, r.pts[Math.max(0, k - 3)].x, r.pts[Math.max(0, k - 3)].y), z: r.pts[k].y, ang: Math.atan2(r.pts[k].x - r.pts[k - 1].x, r.pts[k].y - r.pts[k - 1].y), lava: true, ancho: 4.5 });
        break;
      }
  // puentes: donde el camino cruza un río
  const puentes: Isla["puentes"] = [];
  rios.forEach((r) => {
    let ultimo = -99;
    camino.pts.forEach((p, k) => {
      const [d] = r.cerca(p.x, p.y);
      if (d < 0.8 && k - ultimo > 70) {
        ultimo = k;
        const a = camino.pts[Math.max(0, k - 3)],
          b = camino.pts[Math.min(camino.pts.length - 1, k + 3)];
        puentes.push({ x: p.x, y: altCamino[k], z: p.y, ang: Math.atan2(b.x - a.x, b.y - a.y) });
      }
    });
  });

  // contorno de la costa
  const costa: THREE.Vector2[] = [];
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 90) {
    let r = 20;
    while (r < 340 && forma(OVALO.x + Math.cos(a) * r, OVALO.z + Math.sin(a) * r) > 0.02 + FONDO / (260 * ESCALA)) r += 0.25;
    costa.push(new THREE.Vector2(OVALO.x + Math.cos(a) * r, OVALO.z + Math.sin(a) * r));
  }

  const isla: Isla = {
    altura: (x, z) => muestra(H, x, z),
    bioma: (x, z) => {
      const i = Math.round((x - X0) / PASO),
        j = Math.round((z - Z0) / PASO);
      if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0;
      return dominante(W, j * NX + i);
    },
    peso: (b, x, z) => {
      const i = Math.round((x - X0) / PASO),
        j = Math.round((z - Z0) / PASO);
      if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0;
      return W[(j * NX + i) * NB + b];
    },
    pendiente: (x, z) => {
      const e = 0.5;
      const dx = muestra(H, x + e, z) - muestra(H, x - e, z),
        dz = muestra(H, x, z + e) - muestra(H, x, z - e);
      return Math.hypot(dx, dz) / (2 * e);
    },
    firme: (x, z) => {
      if (forma(x, z) < 0.05) return false;
      return muestra(DR, x, z) > 2.6 && !LAGOS.some((l) => Math.hypot(x - l.x, z - l.z) < l.r + 2);
    },
    aCamino: (x, z) => muestra(DC, x, z),
    aAgua: (x, z) => Math.min(muestra(DR, x, z), ...LAGOS.map((l) => Math.hypot(x - l.x, z - l.z) - l.r)),
    suelo,
    agua,
    cascadas,
    lava: matsLago.lava,
    nivelLago: LAGOS.map((_, q) => nivelesLago[q] - 0.3),
    puentes,
    camino: camino.pts.map((p, k) => new THREE.Vector3(p.x, altCamino[k], p.y)),
    niveles: NIVELES_MAPA.map(([x, z]) => {
      const [, k] = camino.cerca(x, z);
      return new THREE.Vector3(x, altCamino[k], z);
    }),
    costa,
    ponerNiebla: (i, cuanto) => {
      const v = i < 4 ? NIEBLA.nA.value : NIEBLA.nB.value;
      v.setComponent(i % 4, cuanto);
    },
    animar: (t) => {
      for (const m of Object.values(matsLago)) m.uniforms.tiempo.value = t;
    },
  };
  return isla;
}

/* ---------------------------- relieve de cada bioma ---------------------------- */
function alturaCruda(x: number, z: number, W: Float32Array, k: number, dCamino: number) {
  const n = fbm(x * 0.06, z * 0.06);
  const fino = fbm(x * 0.22, z * 0.22, 3);
  const alt = [
    // 0 nubes: lomas suaves
    1.6 + n * 3.2 + fino * 0.6,
    // 1 árboles: lomas del bosque
    1.4 + n * 2.6 + fino * 0.8,
    // 2 arcoíris: praderas bajas y onduladas
    1 + n * 1.8 + Math.sin(x * 0.28) * Math.cos(z * 0.24) * 0.6,
    // 3 nieve: montañas con crestas (lejos del camino; en el camino queda un paso)
    2.6 + n * 2 + (crestas(x * 0.035, z * 0.035) * 15 + crestas(x * 0.11 + 3, z * 0.11) * 3) * suave(dCamino, 4, 16),
    // 4 castillo: colinas y la colina del castillo
    1.8 + n * 2 + COLINA.alto * Math.pow(Math.max(0, 1 - Math.hypot(x - COLINA.x, z - COLINA.z) / COLINA.r), 0.7),
    // 5 volcán: el cono con su cráter
    1.2 + n * 1.6 + volcan(x, z),
    // 6 estelar: meseta a escalones
    meseta(x, z, n),
    // 7 cerezos: lomas suaves y montañas-pilar (lejos del camino)
    1.5 + n * 2.4 + fino * 0.5 + pilares(x, z) * suave(dCamino, 5, 14),
  ];
  let h = 0;
  for (let b = 0; b < NB; b++) h += W[k * NB + b] * alt[b];
  return h * ALTO;
}
function pilares(x: number, z: number) {
  let h = 0;
  for (const p of PILARES) {
    const d = Math.hypot(x - p.x, z - p.z) / p.r;
    if (d >= 1.25) continue;
    const borde = d + (fbm(x * 0.12, z * 0.12) - 0.5) * 0.25;
    // paredes empinadas, punta redonda
    const pared = 1 - suave(borde, 0.72, 1.0);
    const punta = Math.sqrt(Math.max(0, 1 - borde * borde));
    h = Math.max(h, (p.alto / ALTO) * pared * (0.82 + 0.18 * punta));
  }
  return h;
}
function volcan(x: number, z: number) {
  const d = Math.hypot(x - VOLCAN.x, z - VOLCAN.z) / VOLCAN.r;
  if (d >= 1) return 0;
  const cono = Math.pow(1 - d, 1.6) * VOLCAN.alto;
  // el cráter: un pozo redondo en la punta
  const crater = 6.5 * (1 - suave(d, 0.08, 0.21));
  return cono - crater + (fbm(x * 0.3, z * 0.3) - 0.5) * 1.2 * (1 - d);
}
function meseta(x: number, z: number, n: number) {
  const d = Math.hypot(x - MESETA.x, z - MESETA.z) / MESETA.r;
  const alto = 7 * suave(1.25 - d + (n - 0.5) * 0.4, 0, 0.45);
  // escalones
  const e = 1.6;
  const q = Math.floor(alto / e) * e;
  return 1.6 + q + suave((alto - q) / e, 0.7, 1) * e + n * 0.6;
}

/* ---------------------------- colores ---------------------------- */
const col = (h: number) => new THREE.Color(h);
const PASTO = [
  [col(0x5fbf44), col(0x93dc5e)], // nubes
  [col(0xd8922f), col(0xf0c04a)], // árboles (otoño)
  [col(0x6fdca8), col(0xa8ec8a)], // arcoíris
  [col(0x7fae86), col(0x9cc8a0)], // nieve (abajo)
  [col(0x4cc048), col(0x7ee06a)], // castillo
  [col(0x5a4a4c), col(0x76605a)], // volcán (ceniza)
  [col(0x3a2c96), col(0x5e4ad0)], // estelar
  [col(0x6cb05a), col(0x9ed27c)], // cerezos
];
const ROCA = [col(0xb8a898), col(0xa88a68), col(0xc8a8c8), col(0x76829e), col(0xd0c0b0), col(0x3a2c32), col(0x2e2468), col(0xb4ac9e)];
const C_LECHO = col(0x8a7a5a),
  C_LAVA = col(0xff6a1a),
  C_ARENA = col(0xf0d49c),
  C_MUSGO = col(0x7a9a3a),
  C_HOJAS = col(0xc8502a),
  C_NIEVE = col(0xf6faff),
  C_NIEVE2 = col(0xc8d8f0),
  C_CENIZA = col(0x2a1e22),
  C_CENIZA2 = col(0x3a2a2e),
  C_ESTRELLA = col(0xfff6c0),
  C_HIELO = col(0xeef4ff),
  C_PURPURA = col(0x8a76c8),
  C_PETALO = col(0xffc4d8),
  C_MUSGO2 = col(0x4e8e48);
const TIERRAS = [0xe2c08a, 0xe2c08a, 0xe2c08a, 0xe8eef8, 0xf0e2cc, 0x3a3034, 0xc8b8ff, 0xe2dacc].map(col);
const ADOQUIN2 = col(0xdccab0);
const TMP = new THREE.Color();
const FLORES = [0xff8fc0, 0xffe27a, 0xffffff, 0xb99bff, 0xff6f8f, 0xffa04a, 0x5ac8ff, 0xd07aff].map(col);
/** Color del bioma b en (x, z) a la altura h con pendiente pend; devuelve cuánto brilla. */
function colorBioma(b: number, x: number, z: number, h: number, pend: number, out: THREE.Color): number {
  const n = fbm(x * 0.18, z * 0.18, 3);
  out.copy(PASTO[b][0]).lerp(PASTO[b][1], n);
  let brillo = 0;
  if (b === 0 && fbm(x * 0.5 + 3, z * 0.5, 2) > 0.68) out.lerp(FLORES[Math.floor(h2(Math.floor(x * 0.5), Math.floor(z * 0.5)) * 4)], 0.55);
  if (b === 1 && fbm(x * 0.4, z * 0.4 + 7, 2) > 0.62) out.lerp(C_MUSGO, 0.5); // musgo
  if (b === 1 && fbm(x * 0.3 + 2, z * 0.3, 2) < 0.3) out.lerp(C_HOJAS, 0.4); // hojas rojas
  if (b === 2) {
    // manchones de flores de todos los colores (no franjas)
    const m = fbm(x * 0.22 + 11, z * 0.22 - 4, 3);
    if (m > 0.55) out.lerp(FLORES[Math.floor(h2(Math.floor(x * 0.15 + 9), Math.floor(z * 0.15)) * 8)], suave(m, 0.55, 0.68) * 0.7);
  }
  if (b === 3) {
    // nieve (con ondas azuladas por el viento) desde media altura; abajo, pasto frío
    const linea = (4.2 + (fbm(x * 0.15, z * 0.15) - 0.5) * 3) * ALTO;
    const t = suave(h, linea - 1.2, linea + 0.5);
    if (t > 0) out.lerp(TMP.copy(C_NIEVE).lerp(C_NIEVE2, Math.pow(fbm(x * 0.35 + 5, z * 0.35, 3), 2) * 0.9), t);
  }
  if (b === 5 && fbm(x * 0.6, z * 0.6, 2) > 0.66) out.lerp(C_CENIZA, 0.6);
  if (b === 5 && h > 9 * ALTO) out.lerp(C_CENIZA2, 0.6);
  if (b === 7) {
    // alfombras de pétalos de cerezo y musgo
    const p = fbm(x * 0.2 + 21, z * 0.2 - 9, 3);
    if (p > 0.58) out.lerp(C_PETALO, suave(p, 0.58, 0.7) * 0.75);
    if (fbm(x * 0.4 - 5, z * 0.4, 2) < 0.32) out.lerp(C_MUSGO2, 0.45);
  }
  if (b === 6 && pend < 0.25 && h2(Math.floor(x * 3), Math.floor(z * 3)) > 0.965) {
    out.copy(C_ESTRELLA);
    brillo = 1.4;
  }
  // roca en las pendientes fuertes (con algo de nieve encima en las montañas)
  const roca = suave(pend, b === 3 ? 0.36 : 0.28, b === 3 ? 0.62 : 0.5);
  if (roca > 0) {
    // roca con vetas (nunca colores negativos: se escala, no se aleja del blanco)
    const vetas = 0.7 + fbm(x * 0.7, z * 0.7, 2) * 0.45 + Math.sin(h * 2.2 + fbm(x * 0.3, z * 0.3) * 4) * 0.12;
    out.lerp(TMP.copy(ROCA[b]).multiplyScalar(vetas), roca);
    if (b === 3 && h > 9 * ALTO) out.lerp(C_HIELO, 0.3);
    // en las paredes de los pilares cuelga vegetación
    if (b === 7) out.lerp(C_MUSGO2, suave(fbm(x * 0.25 + 4, h * 0.3, 3), 0.48, 0.62) * 0.8);
  }
  return brillo;
}
/** Capas de roca del acantilado de la orilla. */
const ESTRATOS = [col(0xd8b09a), col(0xf0d2b0), col(0xc0907e), col(0xe8c4a8), col(0xa87a70)];
function estrato(h: number, x: number, z: number, out: THREE.Color) {
  const t = h * 0.38 + fbm(x * 0.12, z * 0.12) * 1.6;
  const i = Math.floor(t),
    f = t - i;
  const a = ESTRATOS[((i % 5) + 5) % 5],
    b = ESTRATOS[(((i + 1) % 5) + 5) % 5];
  return out
    .copy(a)
    .lerp(b, suave(f, 0.75, 1))
    .multiplyScalar(0.9 + fbm(x * 0.25, z * 0.25, 2) * 0.18)
    .lerp(C_PURPURA, suave(-h, 2, 15));
}

/* ---------------------------- utilidades ---------------------------- */
function dominante(W: Float32Array, k: number) {
  let m = 0,
    b = 0;
  for (let i = 0; i < NB; i++)
    if (W[k * NB + i] > m) {
      m = W[k * NB + i];
      b = i;
    }
  return b;
}
function minimo(a: number[], ventana: number) {
  return a.map((_, i) => Math.min(...a.slice(Math.max(0, i - ventana), i + ventana + 1)));
}
function suavizar(a: number[], ventana: number) {
  const out = a.slice();
  for (let i = 0; i < a.length; i++) {
    let s = 0,
      n = 0;
    for (let k = -ventana; k <= ventana; k++) {
      const j = i + k;
      if (j < 0 || j >= a.length) continue;
      s += a[j];
      n++;
    }
    out[i] = s / n;
  }
  return out;
}
/** Promedio en una ventana de (2r+1)² (en dos pasadas). */
function desenfocar(H: Float32Array, r: number) {
  const tmp = new Float32Array(H.length),
    out = new Float32Array(H.length);
  for (let j = 0; j < NZ; j++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += H[j * NX + Math.min(NX - 1, Math.max(0, i))];
    for (let i = 0; i < NX; i++) {
      tmp[j * NX + i] = s / (2 * r + 1);
      s += H[j * NX + Math.min(NX - 1, i + r + 1)] - H[j * NX + Math.max(0, i - r)];
    }
  }
  for (let i = 0; i < NX; i++) {
    let s = 0;
    for (let j = -r; j <= r; j++) s += tmp[Math.min(NZ - 1, Math.max(0, j)) * NX + i];
    for (let j = 0; j < NZ; j++) {
      out[j * NX + i] = s / (2 * r + 1);
      s += tmp[Math.min(NZ - 1, j + r + 1) * NX + i] - tmp[Math.max(0, j - r) * NX + i];
    }
  }
  return out;
}
