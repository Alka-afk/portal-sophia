/**
 * El mapa del mundo: ocho reinos, de tres niveles cada uno. Los dos primeros son niveles de camino
 * (generador.ts): un viaje largo por tierra firme, sección por sección, que termina en la Puerta Estrella; el tercero es el del jefe del reino (nivel1 … nivel8),
 * donde se rescata a un amigo. Al derrotar al jefe se abren las nubes del mapa y aparece el reino siguiente.
 * `NIVELES` es la lista de todos en orden: el número de cada uno es su posición + 1 (lo que va en ?nivel=).
 */
import type { NivelDef } from "./tipos";
import { armarNivel, type ReinoGen } from "./generador";
import { NIVEL_1 } from "./nivel1";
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
