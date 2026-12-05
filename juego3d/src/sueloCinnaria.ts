/**
 * El suelo de Cinnaria para entrar caminando (ver visitaCinnaria.ts). La ciudad es la misma del mapa (está
 * hecha a la escala del mapa), agrandada ESC_CINNARIA veces; aquí está su forma para pararse y chocar:
 *  - la isla grande (con su orilla ondulada, igual que la de `islita`), y el lóbulo del lago, más abajo;
 *  - la plaza (un escalón suave);
 *  - las dos terrazas, con su pared de roca un poco más ancha abajo;
 *  - las escaleras (rampas por encima de los peldaños).
 * Todo en coordenadas del juego: la plaza queda en (0, 0) y la tapa de la isla grande a la altura 0.
 * No usa nada de three.js (corre en las pruebas).
 */
import { FORMA_CINNARIA as F, ondaBorde } from "./mapaCinnaria";
import { fbm } from "./mapaIsla";
import { chocarRelieve } from "./terreno";
import type { Suelo } from "./tipos";

/** Cuánto más grande es Cinnaria al entrar (la misma escala de la cinemática). */
export const ESC_CINNARIA = 2.4;
const S = ESC_CINNARIA;

/** Las escaleras de Cinnaria (las mismas de crearCinnaria, en coordenadas relativas al centro). */
export const ESCALERAS_CINNARIA = [
  { desde: [-6, 2], hacia: [-13, -6], sube: 11, ancho: 5 },
  { desde: [22, -14], hacia: [26, -23], sube: 5, ancho: 4 },
  { desde: [36, 18], hacia: [46, 24], sube: -7, ancho: 4.5 },
] as const;

/** Radio de la orilla de una `islita` hacia el ángulo `a` (la tapa se ondula con este mismo ruido). */
function bordeIslita(a: number, radio: number, semilla: number) {
  return radio * (1 + (fbm(Math.cos(a) * 1.5 + semilla, Math.sin(a) * 1.5) - 0.5) * 0.3);
}

/** Altura del suelo en coordenadas de Cinnaria (relativas a su centro y a la tapa), o null si no hay. */
export function alturaRelCinnaria(x: number, z: number): number | null {
  let h: number | null = null;
  const alto = (v: number) => (h = h == null ? v : Math.max(h, v));
  // la isla grande; si no, el lóbulo del lago (más abajo)
  if (Math.hypot(x, z) < bordeIslita(Math.atan2(z, x), F.radio, F.semillaIsla) - 0.15) alto(0);
  else {
    const L = F.lobulo;
    if (Math.hypot(x - L.x, z - L.z) < bordeIslita(Math.atan2(z - L.z, x - L.x), L.r, F.semillaLobulo) - 0.15) alto(-L.baja);
  }
  if (h == null) return null;
  // la plaza: un escalón suave (el disco de piedra es más ancho abajo)
  const P = F.plaza;
  const dp = Math.hypot(x - P.x, z - P.z);
  if (dp < P.r + 0.5) alto(0.3 * Math.min(1, (P.r + 0.5 - dp) / 0.5));
  // las terrazas: la tapa y la pared (inclinada: más ancha abajo, con un margen por sus irregularidades)
  for (const t of F.terrazas) {
    const d = Math.hypot(x - t.x, z - t.z);
    const rt = t.r * ondaBorde(Math.atan2(z - t.z, x - t.x), t.r);
    const rb = rt * 1.075;
    if (d < rt) alto(t.alto);
    else if (d < rb) alto((t.alto * (rb - d)) / (rb - rt));
  }
  // las escaleras: una rampa por encima de los peldaños
  for (const e of ESCALERAS_CINNARIA) {
    const dx = e.hacia[0] - e.desde[0],
      dz = e.hacia[1] - e.desde[1];
    const l2 = dx * dx + dz * dz;
    const f = ((x - e.desde[0]) * dx + (z - e.desde[1]) * dz) / l2;
    if (f < 0 || f > 1) continue;
    const lado = Math.abs((x - e.desde[0]) * dz - (z - e.desde[1]) * dx) / Math.sqrt(l2);
    // (el primer peldaño se sube de a poco: sin escalón al llegar)
    if (lado < e.ancho / 2) alto(e.sube * f + 0.15 * Math.min(1, f * 10));
  }
  return h;
}

/** De coordenadas de Cinnaria (relativas) a las del juego. */
export function aJuego(x: number, z: number, y = 0) {
  return { x: (x - F.plaza.x) * S, y: y * S, z: (z - F.plaza.z) * S };
}
/** De coordenadas del juego a las de Cinnaria (relativas). */
export function aCinnaria(x: number, z: number) {
  return { x: x / S + F.plaza.x, z: z / S + F.plaza.z };
}

/** El suelo de Cinnaria, en coordenadas del juego. */
export function alturaCinnaria(x: number, z: number): number | null {
  const c = aCinnaria(x, z);
  const h = alturaRelCinnaria(c.x, c.z);
  return h == null ? null : h * S;
}

/** Cinnaria como suelo del juego (con relieve: se para y choca como la tierra firme). */
export class SueloCinnaria implements Suelo {
  readonly tipo = "pasto" as const;
  activa = true;
  dx = 0;
  dy = 0;
  dz = 0;
  top = 0;
  bottom = -1e9;
  alturaEn(x: number, z: number): number | null {
    return alturaCinnaria(x, z);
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
    // un escalón más alto que en la tierra firme: las escaleras de Cinnaria son empinadas (45°)
    return chocarRelieve((x, z) => this.alturaEn(x, z), p, x0, z0, y, r, 0.62);
  }
}
