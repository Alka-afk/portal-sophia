/**
 * El mapa del mundo: ocho reinos, de tres niveles cada uno. Los dos primeros son niveles de camino
 * (generador.ts): un viaje largo por tierra firme, sección por sección, que termina en la Puerta Estrella; el tercero es el del jefe del reino (nivel1 … nivel8),
 * donde se rescata a un amigo. Al derrotar al jefe se abren las nubes del mapa y aparece el reino siguiente.
 * `NIVELES` es la lista de todos en orden: el número de cada uno es su posición + 1 (lo que va en ?nivel=).
 */
import type { NivelDef } from "./tipos";
import { armarNivel, type ReinoGen } from "./generador";
import { NIVEL_1 } from "./nivel1";
import { dentroDe } from "./tipos";
import { NIVEL_2 } from "./nivel2";
import { NIVEL_3 } from "./nivel3";
import { NIVEL_4 } from "./nivel4";
import { NIVEL_5 } from "./nivel5";
import { NIVEL_6 } from "./nivel6";
import { NIVEL_7 } from "./nivel7";
import { NIVEL_8 } from "./nivel8";
import { TEMAS } from "./tema";

const REINOS_GEN: ReinoGen[] = [
  {
    tema: "primavera",
    nombres: ["Colinas de Algodón", "Saltos del Viento"],
    enemigos: ["nubarron", "champi", "nubarron", "granicero"],
    planes: [
      ["pradera", "rio", "islitas", "bosque", "meseta", "viajera", "pradera"],
      ["pradera", "caen", "meseta", "cuesta", "rio", "bosque", "puente", "terrazas", "viajera"],
    ],
    especiales: ["canon"],
  },
  {
    tema: "otono",
    nombres: ["Raíces Doradas", "Ramas del Cielo"],
    enemigos: ["champi", "pajarin", "nubarron", "escudero"],
    planes: [
      ["bosque", "pradera", "terrazas", "rio", "caen", "cuesta", "pradera"],
      ["bosque", "ventarron", "meseta", "cresta", "pradera", "caen", "rio", "puente", "bosque"],
    ],
    especiales: ["corriente", "corriente"],
    color: 0xffb06a,
  },
  {
    tema: "atardecer",
    nombres: ["Valle de los Colores", "Puentes de Caramelo"],
    enemigos: ["champi", "pajarin", "erizo", "champi"],
    planes: [
      ["pradera", "rio", "viajera", "bosque", "meseta", "pradera"],
      ["pradera", "caen", "cuesta", "viajera", "rio", "cresta", "pradera", "caen", "bosque"],
    ],
    especiales: ["corriente", "geiser"],
    color: 0xff9fd8,
  },
  {
    tema: "nieve",
    nombres: ["Pinar Nevado", "Paso de la Ventisca"],
    enemigos: ["erizo", "pajarin", "champi", "escudero"],
    planes: [
      ["pradera", "bosque", "cuesta", "ventarron", "meseta", "rio", "pradera"],
      ["bosque", "ventarron", "pradera", "cuesta", "meseta", "cresta", "caen", "puente", "bosque"],
    ],
    especiales: ["hielo", "canon", "hielo"],
    color: 0xcfe8ff,
  },
  {
    tema: "castillo",
    nombres: ["Jardines del Castillo", "Torres Altas"],
    enemigos: ["escudero", "champi", "pajarin", "granicero"],
    planes: [
      ["pradera", "islitas", "terrazas", "rio", "viajera", "pradera", "puente"],
      ["pradera", "meseta", "caen", "cuesta", "ascensor", "bosque", "viajera", "pradera"],
    ],
    especiales: ["canon"],
    color: 0xff8fb8,
  },
  {
    tema: "volcan",
    nombres: ["Campos de Ceniza", "Ríos de Lava"],
    enemigos: ["champi", "erizo", "escudero", "granicero"],
    planes: [
      ["pradera", "rio", "caen", "cuesta", "meseta", "pradera"],
      ["caen", "pradera", "terrazas", "ascensor", "bosque", "caen", "rio", "pradera", "puente"],
    ],
    especiales: ["llamas", "corriente", "llamas"],
    color: 0xff7a3a,
  },
  {
    tema: "estelar",
    nombres: ["Polvo de Estrellas", "Cinturón de Asteroides"],
    enemigos: ["pajarin", "escudero", "erizo", "champi"],
    planes: [
      ["pradera", "islitas", "cuesta", "meseta", "viajera", "rio", "pradera"],
      ["ventarron", "pradera", "caen", "terrazas", "cresta", "bajada", "bosque", "viajera", "pradera"],
    ],
    especiales: ["geiser", "geiser"],
    color: 0xb8a8ff,
  },
  {
    tema: "oriente",
    nombres: ["Bosque de Bambú", "Escalera de los Templos"],
    enemigos: ["pajarin", "champi", "escudero", "erizo"],
    planes: [
      ["bosque", "pradera", "terrazas", "rio", "viajera", "pradera"],
      ["bosque", "ventarron", "terrazas", "cuesta", "meseta", "caen", "ascensor", "puente", "bosque"],
    ],
    especiales: ["corriente", "canon", "corriente"],
    color: 0xffb8d0,
  },
];
const JEFES = [NIVEL_1, NIVEL_2, NIVEL_3, NIVEL_4, NIVEL_5, NIVEL_6, NIVEL_7, NIVEL_8];

/**
 * Los capítulos hechos a mano también reciben lo nuevo: rocas de oro en los costados de las islas grandes
 * de pasto (lejos de todo lo demás y del camino) y una caja TNT junto a alguna caja. Así tienen las mismas
 * misiones que los niveles de camino.
 */
function mejorarCapitulo(n: NivelDef, semilla: number) {
  let s = (semilla * 7919 + 17) % 233280;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const ocupados: { x: number; y: number; z: number; r: number }[] = [
    ...n.cajas.map((c) => ({ ...c, r: 1.6 })),
    ...n.enemigos.map((e) => ({ ...e, r: 2.4 })),
    ...n.arboles.map((a) => ({ ...a, r: 1.8 })),
    ...n.casas.map((c) => ({ ...c, r: 2.6 })),
    ...n.nubotines.map((c) => ({ ...c, r: 1.8 })),
    ...n.cristales.map((c) => ({ ...c, r: 1.8 })),
    ...n.letreros.map((c) => ({ ...c, r: 1.6 })),
    ...n.banderas.map((c) => ({ ...c, r: 1.6 })),
    ...n.marcas.map((c) => ({ ...c, r: 1.8 })),
    ...n.corazones.map((c) => ({ ...c, r: 1.4 })),
    ...(n.geiseres ?? []).map((c) => ({ ...c, r: 2 })),
    ...(n.corrientes ?? []).map((c) => ({ ...c, r: 2.2 })),
    ...(n.canones ?? []).map((c) => ({ ...c, r: 2 })),
    ...(n.enredaderas ?? []).map((c) => ({ ...c, r: 2.2 })),
    ...(n.botones ?? []).map((c) => ({ ...c, r: 1.8 })),
    ...(n.pelotas ?? []).map((c) => ({ ...c, r: 1.8 })),
    ...(n.potenciadores ?? []).map((c) => ({ ...c, r: 1.6 })),
    ...(n.argollas ?? []).map((c) => ({ ...c, r: 1.6 })),
    { ...n.inicio, r: 2.5 },
    ...(n.amigo ? [{ ...n.amigo, r: 3 }] : []),
    ...(n.puerta ? [{ ...n.puerta, r: 3 }] : []),
  ];
  const libre = (x: number, y: number, z: number, r: number) => ocupados.every((o) => Math.abs(o.y - y) > 2 || Math.hypot(o.x - x, o.z - z) > o.r * 0.8 + r);
  n.rocas ??= [];
  const islas = n.plataformas.filter((p) => !p.mueve && (p.tipo ?? "nube") === "pasto" && p.w >= 9 && p.d >= 7);
  for (const p of islas) {
    if (n.rocas.length >= 4) break;
    if (n.arena && Math.hypot(p.x - n.arena.x, p.z - n.arena.z) < n.arena.radio + 6) continue;
    // a un costado de la isla (el camino va por el medio): prueba varios lugares
    const lado = rnd() < 0.5 ? -1 : 1;
    const grande = p.w >= 13 && p.d >= 10 && n.rocas.length % 2 === 1;
    const r = grande ? 1.6 : 1.1;
    let puesta = false;
    for (const fx of [0.34, 0.26, 0.4])
      for (const k of [lado, -lado])
        for (const fz of [0, -0.25, 0.25, -0.4, 0.4]) {
          if (puesta) continue;
          const x = p.x + k * p.w * fx,
            z = p.z + fz * p.d * 0.5;
          if (!dentroDe(p, x, z, -(r + 0.5)) || !libre(x, p.y, z, r)) continue;
          n.rocas.push(grande ? { x, y: p.y, z, grande, guarda: "corazon" } : { x, y: p.y, z });
          ocupados.push({ x, y: p.y, z, r: r + 0.5 });
          puesta = true;
        }
  }
  // una TNT junto a alguna caja chica (donde haya lugar en la misma isla)
  let tnt = 0;
  for (const c of [...n.cajas]) {
    if (tnt >= 2 || c.grande || c.tnt) continue;
    const isla = n.plataformas.find((p) => !p.mueve && Math.abs(p.y - c.y) < 0.01 && dentroDe(p, c.x, c.z));
    if (!isla) continue;
    for (const [dx, dz] of [
      [1.4, 0],
      [-1.4, 0],
      [0, 1.4],
      [0, -1.4],
    ]) {
      const x = c.x + dx,
        z = c.z + dz;
      if (!dentroDe(isla, x, z, -0.9) || !ocupados.every((o) => (o.x === c.x && o.z === c.z) || Math.abs(o.y - c.y) > 2 || Math.hypot(o.x - x, o.z - z) > 1.2)) continue;
      n.cajas.push({ x, y: c.y, z, tnt: true });
      ocupados.push({ x, y: c.y, z, r: 1.4 });
      tnt++;
      break;
    }
  }
}
JEFES.forEach((n, i) => mejorarCapitulo(n, i + 1));

export interface Reino {
  nombre: string;
  tema: NivelDef["tema"];
  niveles: NivelDef[];
}
export const REINOS: Reino[] = REINOS_GEN.map((g, i) => {
  const jefe = JEFES[i];
  jefe.reino = i;
  jefe.etapa = 3;
  return { nombre: TEMAS[g.tema].reino, tema: g.tema, niveles: [armarNivel(i, 1, g), armarNivel(i, 2, g), jefe] };
});

export const NIVELES: NivelDef[] = REINOS.flatMap((r) => r.niveles);
NIVELES.forEach((n, i) => (n.numero = i + 1));

/** Índice (en NIVELES, desde 0) del primer nivel de cada reino. */
export const PRIMERO_DE_REINO = REINOS.map((_, i) => i * 3);
