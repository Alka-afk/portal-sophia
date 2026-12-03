/** Ayudas para escribir capítulos: filas y arcos de monedas, anillos y puntos de la orilla de una isla. */
import { ALTURA_BOCA, puntoArco, type P3, type PlataformaDef } from "./tipos";

export const M = 0.75; // altura de las monedas sobre el suelo

export function linea(a: P3, b: P3, n: number): P3[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + M, z: a.z + (b.z - a.z) * t };
  });
}
export function arco(a: P3, b: P3, n: number, alto: number): P3[] {
  return linea(a, b, n).map((p, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return { ...p, y: p.y + 4 * alto * t * (1 - t) };
  });
}
export function anillo(c: P3, r: number, n: number): P3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: c.x + Math.cos(a) * r, y: c.y + M, z: c.z + Math.sin(a) * r };
  });
}

/**
 * Punto de la orilla de una isla (elipse) en el ángulo `a` (0 = +x, π/2 = +z) y hacia dónde mira hacia
 * afuera (`giro`, 0 = +z): para poner enredaderas en el borde de una isla alta.
 */
export function orilla(p: PlataformaDef, a: number): { x: number; z: number; giro: number } {
  const nx = Math.cos(a) / (p.w / 2),
    nz = Math.sin(a) / (p.d / 2);
  return { x: p.x + Math.cos(a) * (p.w / 2), z: p.z + Math.sin(a) * (p.d / 2), giro: Math.atan2(nx, nz) };
}

/** Monedas a lo largo del vuelo de un cañón (a la altura de la panza de Cinnabot). */
export function vuelo(canon: P3, hacia: P3, alto: number, ts: number[]): P3[] {
  const a = { x: canon.x, y: canon.y + ALTURA_BOCA, z: canon.z };
  const b = { x: hacia.x, y: hacia.y + 0.5, z: hacia.z };
  return ts.map((t) => {
    const p = puntoArco(a, b, alto, t);
    return { ...p, y: p.y + 0.5 };
  });
}
