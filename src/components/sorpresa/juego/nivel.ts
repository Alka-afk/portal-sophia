/**
 * Nivel 1 del juego de nubes: «Valle de Nubes».
 * Mundo 3D: x hacia la derecha, y hacia arriba, z hacia la cámara (avanzar = ir hacia z negativo, «hacia el fondo»).
 * La cámara mira desde arriba e inclinada, siempre con el mismo ángulo (no gira): solo sigue a la Nubecita.
 * Cada plataforma es una isla de nubes: (x, z) su centro, `y` la superficie donde se pisa, `w` su ancho (x) y `d` su fondo (z).
 */

export type TipoNube = "nube" | "movil" | "cae" | "rebote";
export interface Plataforma {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  tipo?: TipoNube;
  /** islas que se mueven: cuánto en cada eje y qué tan rápido (vueltas por segundo aprox.) */
  mueve?: { dx?: number; dy?: number; dz?: number; vel: number };
}
export interface Enemigo {
  x: number;
  y: number;
  z: number;
  eje: "x" | "z";
  desde: number;
  hasta: number;
}
export type Punto = { x: number; y: number; z: number };

export interface Nivel {
  nombre: string;
  inicio: Punto;
  meta: Punto;
  caida: number; // bajo esta altura se cae del mundo
  plataformas: Plataforma[];
  estrellas: [number, number, number][];
  enemigos: Enemigo[];
  /** al caer se vuelve al último punto que pasó */
  checkpoints: Punto[];
}

/** Estrellas en línea entre dos puntos (a la altura y de la isla + 1,2). */
function linea(a: [number, number], b: [number, number], y: number, n: number): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return [a[0] + (b[0] - a[0]) * t, y + 1.2, a[1] + (b[1] - a[1]) * t];
  });
}
/** Estrellas en arco (para un salto) entre dos puntos. */
function arco(a: [number, number, number], b: [number, number, number], alto: number, n: number): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / (n + 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 1.2 + Math.sin(t * Math.PI) * alto, a[2] + (b[2] - a[2]) * t];
  });
}
/** Anillo de estrellas sobre una isla. */
function anillo(x: number, y: number, z: number, r: number, n: number): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + 1.2, z + Math.sin((i / n) * Math.PI * 2) * r]);
}

export const NIVEL_1: Nivel = {
  nombre: "Valle de Nubes",
  inicio: { x: 0, y: 0, z: 3 },
  meta: { x: 0, y: 0, z: -94 },
  caida: -10,
  plataformas: [
    { x: 0, y: 0, z: 0, w: 12, d: 12 },
    { x: 0, y: 0.8, z: -10.5, w: 6, d: 5 },
    { x: 6, y: 1.8, z: -16, w: 5, d: 5 },
    { x: 6, y: 1.8, z: -22.5, w: 3.5, d: 3.5, tipo: "movil", mueve: { dx: 3, vel: 0.22 } },
    { x: 0, y: 1, z: -29, w: 9, d: 6 },
    { x: -7.5, y: 1, z: -29, w: 3, d: 3, tipo: "rebote" },
    { x: -7.5, y: 5.5, z: -37, w: 6, d: 5 },
    { x: -2, y: 4, z: -41, w: 3.5, d: 3.5, tipo: "cae" },
    { x: 3, y: 3, z: -45, w: 3.5, d: 3.5, tipo: "cae" },
    { x: 3, y: 1.5, z: -53, w: 10, d: 8 },
    { x: -4, y: 2, z: -59, w: 2.5, d: 2.5 },
    { x: -8, y: 3, z: -63, w: 2.5, d: 2.5 },
    { x: -4, y: 4, z: -67, w: 2.5, d: 2.5 },
    { x: 0, y: 4, z: -73, w: 4, d: 4, tipo: "movil", mueve: { dy: 2, vel: 0.3 } },
    { x: 0, y: 3, z: -80, w: 3.5, d: 3.5, tipo: "cae" },
    { x: 0, y: 0, z: -91, w: 14, d: 12 },
  ],
  estrellas: [
    ...anillo(0, 0, 0, 3, 6),
    ...linea([0, -8.5], [0, -12.5], 0.8, 3),
    ...arco([0, 0.8, -12], [5, 1.8, -14.5], 1.5, 2),
    ...linea([4.5, -16], [7.5, -16], 1.8, 3),
    ...arco([6, 1.8, -19], [6, 1.8, -21], 1.6, 1),
    ...linea([-3, -29], [3, -29], 1, 4),
    ...arco([-7.5, 1, -30], [-7.5, 5.5, -35], 3, 3),
    ...anillo(-7.5, 5.5, -37, 1.6, 5),
    ...arco([-2, 4, -41], [3, 3, -45], 1.5, 2),
    ...anillo(3, 1.5, -53, 3, 6),
    ...arco([-4, 2, -59], [-8, 3, -63], 1.5, 1),
    ...arco([-8, 3, -63], [-4, 4, -67], 1.5, 1),
    ...arco([0, 4, -76], [0, 3, -78], 1, 1),
    ...linea([-4, -88], [4, -88], 0, 5),
  ],
  enemigos: [
    { x: 6, y: 1.8, z: -16, eje: "x", desde: 4.4, hasta: 7.6 },
    { x: 0, y: 1, z: -27.5, eje: "x", desde: -3.5, hasta: 3.5 },
    { x: 1, y: 1.5, z: -51, eje: "x", desde: -1, hasta: 7 },
    { x: 6, y: 1.5, z: -55, eje: "z", desde: -56, hasta: -50 },
    { x: 0, y: 0, z: -90, eje: "x", desde: -5, hasta: 5 },
  ],
  checkpoints: [
    { x: 0, y: 1, z: -30.5 },
    { x: 3, y: 1.5, z: -50 },
    { x: 0, y: 0, z: -86.5 },
  ],
};
