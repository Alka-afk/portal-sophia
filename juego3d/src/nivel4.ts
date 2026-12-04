/**
 * Capítulo 4 · Cumbres Escarcha (rescatar a Pompón). Reino de las Cumbres Nevadas: montañas blancas
 * alrededor, nieve que cae, pinos y carámbanos.
 *
 * Recorrido (hacia −z):
 *   A. Aldea Nevada (inicio, dos casitas) → islita → LAGO CONGELADO (¡resbala!) con Erizos que ruedan.
 *   B. Islitas con VENTARRÓN de lado → Prado de los Pinos (bandera 1). Al lado, un cañón al Pico Secreto.
 *   C. La cumbre: ENREDADERA hasta la terraza alta (cristal) → nubes que se caen → otro lago congelado con
 *      un Escudero y Erizos (bandera 2) → ascensor que baja.
 *   D. El Valle Blanco con el ARCO (gol) → puente → mirador (bandera 3) → puente con ventarrón → la arena
 *      del Búho Escarcha.
 */
import { anillo, arco, linea, orilla, vuelo } from "./ayudasNivel";
import type { NivelDef, PlataformaDef } from "./tipos";

const ALDEA: PlataformaDef = { x: 0, y: 0, z: 0, w: 20, d: 16, tipo: "pasto", alto: 3 };
const LAGO: PlataformaDef = { x: 0, y: 0, z: -24, w: 16, d: 12, tipo: "pasto", alto: 3, hielo: true, flores: 0 };
const PRADO: PlataformaDef = { x: 0, y: 1.5, z: -57, w: 18, d: 14, tipo: "pasto", alto: 3 };
const TERRAZA: PlataformaDef = { x: 0, y: 7.5, z: -66, w: 12, d: 10, tipo: "pasto", alto: 7.5 };
const LAGO2: PlataformaDef = { x: 0, y: 7.5, z: -98, w: 16, d: 14, tipo: "pasto", alto: 3, hielo: true, flores: 0 };
const VALLE: PlataformaDef = { x: 0, y: 1.5, z: -121, w: 16, d: 12, tipo: "pasto", alto: 3 };
const ENR = orilla(TERRAZA, Math.PI / 2);

export const NIVEL_4: NivelDef = {
  numero: 4,
  nombre: "Cumbres Escarcha",
  meta: "Rescata a Pompón",
  tema: "nieve",
  inicio: { x: 0, y: 0, z: 4 },
  plataformas: [
    ALDEA, // 0
    { x: 0, y: 0, z: -12.5, w: 5, d: 5, tipo: "pasto" }, // 1
    LAGO, // 2
    { x: -4, y: 0.5, z: -34.5, w: 4, d: 4, tipo: "pasto" }, // 3
    { x: 1, y: 1, z: -40, w: 4, d: 4, tipo: "pasto" }, // 4
    { x: -2, y: 1.5, z: -46, w: 4, d: 4, tipo: "pasto" }, // 5
    PRADO, // 6
    TERRAZA, // 7
    { x: 0, y: 7.5, z: -74.5, w: 4, d: 4, tipo: "cae" }, // 8
    { x: 3, y: 7.5, z: -80.5, w: 3.6, d: 3.6, tipo: "cae" }, // 9
    { x: 0, y: 7.5, z: -86, w: 4.5, d: 4.5, tipo: "pasto" }, // 10
    LAGO2, // 11
    { x: 0, y: 7.5, z: -108.5, w: 3.6, d: 3.6, tipo: "movil", mueve: { dy: -6, vel: 0.14 } }, // 12 ascensor que baja
    VALLE, // 13
    { x: 0, y: 1.5, z: -132.5, w: 3.2, d: 10, forma: "caja", tipo: "puente", alto: 0.7 }, // 14
    { x: 0, y: 1.5, z: -144, w: 12, d: 10, tipo: "pasto", alto: 3 }, // 15 mirador
    { x: 0, y: 1.5, z: -155, w: 3.2, d: 10, forma: "caja", tipo: "puente", alto: 0.7 }, // 16
    { x: 0, y: 1.5, z: -174, w: 28, d: 28, tipo: "pasto", alto: 3.4, flores: 0.5 }, // 17 arena
    { x: 22, y: 9, z: -57, w: 5, d: 5, tipo: "pasto" }, // 18 Pico Secreto
  ],
  monedas: [
    ...linea({ x: 0, y: 0, z: -3 }, { x: 0, y: 0, z: -7 }, 3),
    ...anillo({ x: -5, y: 0, z: 2 }, 1.6, 6),
    ...arco({ x: 0, y: 0, z: -8.5 }, { x: 0, y: 0, z: -11 }, 3, 1.4),
    ...linea({ x: -5, y: 0, z: -24 }, { x: 5, y: 0, z: -24 }, 6),
    ...arco({ x: -2, y: 0, z: -30 }, { x: -4, y: 0.5, z: -33 }, 3, 1.5),
    ...arco({ x: -4, y: 0.5, z: -36 }, { x: 1, y: 1, z: -39 }, 3, 1.5),
    ...arco({ x: 1, y: 1, z: -41.5 }, { x: -2, y: 1.5, z: -45 }, 3, 1.5),
    ...anillo({ x: 0, y: 1.5, z: -55 }, 2.4, 8),
    ...linea({ x: ENR.x, y: 3, z: ENR.z + 0.6 }, { x: ENR.x, y: 6, z: ENR.z + 0.6 }, 3),
    ...linea({ x: -3, y: 7.5, z: -67 }, { x: 3, y: 7.5, z: -67 }, 4),
    ...linea({ x: 0, y: 7.5, z: -89 }, { x: 0, y: 7.5, z: -93 }, 3),
    ...anillo({ x: 0, y: 7.5, z: -98 }, 3.5, 10),
    ...linea({ x: 0, y: 3, z: -108.5 }, { x: 0, y: 6, z: -108.5 }, 3),
    ...linea({ x: -5, y: 1.5, z: -118 }, { x: 5, y: 1.5, z: -118 }, 5),
    ...linea({ x: 0, y: 1.5, z: -129 }, { x: 0, y: 1.5, z: -136 }, 4),
    ...anillo({ x: 0, y: 1.5, z: -144 }, 2.2, 8),
    ...linea({ x: 0, y: 1.5, z: -151 }, { x: 0, y: 1.5, z: -158 }, 4),
    ...vuelo({ x: 6, y: 1.5, z: -57 }, { x: 22, y: 9, z: -57 }, 6, [0.25, 0.4, 0.55, 0.7, 0.85]),
    ...anillo({ x: 22, y: 9, z: -57 }, 1.4, 6),
  ],
  cristales: [
    { x: 3.5, y: 7.5, z: -68, nombre: "Cristal de la cumbre" },
    { x: 22.5, y: 9, z: -58, nombre: "Cristal del Pico Secreto" },
    { x: 5, y: 7.5, z: -101, nombre: "Cristal del lago helado" },
    { x: 0, y: 1.9, z: -123, nombre: "Cristal del gol", oculto: "gol" },
    { x: 0, y: 1.5, z: -174, nombre: "Cristal del Búho", oculto: "jefe" },
  ],
  nubotines: [
    { x: 7, y: 0, z: -3, nombre: "Copo" },
    { x: -6, y: 0, z: -24, nombre: "Escarchita" },
    { x: -6, y: 1.5, z: -59, nombre: "Pinito" },
    { x: -4, y: 7.5, z: -67.5, nombre: "Carámbano" },
    { x: 4, y: 1.5, z: -146, nombre: "Ventisquero" },
  ],
  corazones: [
    { x: -3, y: 7.5, z: -101 },
    { x: 21, y: 9, z: -56 },
  ],
  cajas: [
    { x: -6, y: 0, z: -3, monedas: 3 },
    { x: 5, y: 0, z: -22, monedas: 3 },
    { x: 5, y: 1.5, z: -59, monedas: 4 },
    { x: -4, y: 7.5, z: -95, monedas: 4 },
    { x: -5, y: 1.5, z: -122, monedas: 3 },
    { x: -3, y: 1.5, z: -142, corazon: true },
  ],
  marcas: [],
  banderas: [
    { x: -4, y: 1.5, z: -53 },
    { x: 4, y: 7.5, z: -94 },
    { x: 3.5, y: 1.5, z: -141 },
  ],
  letreros: [
    { x: 3, y: 0, z: 2, titulo: "Cumbres Escarcha", texto: "El Barón encerró a Pompón en lo alto de las montañas nevadas. ¡Abrígate!", teclas: [] },
    { x: -1.5, y: 0, z: -11.5, titulo: "Lago congelado", texto: "¡El hielo resbala! Cinnabot tarda en frenar y en doblar. Ojo con los Erizos que ruedan.", teclas: ["Suave con la palanca"] },
    { x: -3.5, y: 1.5, z: -52, titulo: "Enredadera helada", texto: "Trepa a la terraza de la cumbre. Al lado, un cañón lleva a un pico secreto.", teclas: ["Hacia el muro = subir"] },
    { x: -4.5, y: 1.5, z: -119.5, titulo: "¡Gol en la nieve!", texto: "Mete la pelota en el arco para ganar un Cristal Arcoíris.", teclas: ["E = patear"] },
    { x: -3.5, y: 1.5, z: -146, titulo: "¡Cuidado!", texto: "El Búho Escarcha lanza plumas de hielo, sopla ventiscas y se lanza en picada. Cuando se clave en la nieve, ¡pégale!", teclas: ["Saltar plumas", "Golpe / bomba"] },
  ],
  enemigos: [
    { tipo: "erizo", x: 3, y: 0, z: -26 },
    { tipo: "erizo", x: -3, y: 0, z: -22 },
    { tipo: "pajarin", x: 1, y: 1, z: -40, color: 0xcfe8ff },
    { tipo: "champi", x: 3, y: 1.5, z: -55, color: 0x8fb0ff },
    { tipo: "nubarron", x: -3, y: 1.5, z: -60, radio: 2.5 },
    { tipo: "granicero", x: 3, y: 7.5, z: -64.5 },
    { tipo: "escudero", x: 0, y: 7.5, z: -100 },
    { tipo: "erizo", x: 4, y: 7.5, z: -96 },
    { tipo: "erizo", x: -4, y: 7.5, z: -100 },
    { tipo: "champi", x: 4, y: 1.5, z: -122, color: 0x8fb0ff },
    { tipo: "chispin", x: 0, y: 1.5, z: -129, hasta: { x: 0, z: -136 } },
    { tipo: "pajarin", x: 0, y: 1.5, z: -145, color: 0xcfe8ff },
  ],
  arboles: [
    { x: -8, y: 0, z: -2 },
    { x: 8, y: 0, z: 2.5 },
    { x: -4.5, y: 0, z: -5 },
    { x: 8.5, y: 0, z: -3.5 },
    { x: -7, y: 1.5, z: -56 },
    { x: 7, y: 1.5, z: -60 },
    { x: -6, y: 1.5, z: -124 },
    { x: 6, y: 1.5, z: -118 },
    { x: -3, y: 1.5, z: -147 },
    { x: -9.5, y: 1.5, z: -176.5 },
    { x: 10, y: 1.5, z: -182.5 },
  ],
  casas: [
    { x: -6, y: 0, z: 4, techo: 0x8fc8ff, giro: 0.4 },
    { x: 6, y: 0, z: -0.5, techo: 0xffb8d8, giro: -0.4 },
  ],
  arena: { x: 0, y: 1.5, z: -174, radio: 13, jefe: "Búho Escarcha", tipo: "ventisca", piel: "escarcha" },
  amigo: { x: 0, y: 1.5, z: -185, nombre: "Pompón" },
  final: ["¡Cinnabot! ¡Tenía las orejas congeladas!", "El Barón se llevó a Lucero a un castillo que flota más arriba de las nubes…", "¡Vamos! Conozco el camino de las torres de ladrillo."],
  enredaderas: [{ x: ENR.x, y: 1.5, z: ENR.z, alto: 6, giro: ENR.giro }],
  arcos: [{ x: 0, y: 1.5, z: -125, giro: 0, cristal: 3 }],
  pelotas: [
    { x: 0, y: 1.5, z: -117, color: 0xffffff },
    { x: -2, y: 0, z: 1.5, color: 0xeaf6ff },
  ],
  canones: [
    { x: 6, y: 1.5, z: -57, hacia: { x: 22, y: 9, z: -57 }, alto: 6, dur: 1.6 },
    { x: 23.5, y: 9, z: -58, hacia: { x: 2, y: 1.5, z: -60 }, alto: 5, dur: 1.6 },
  ],
  ventarrones: [
    { x: -1, y: 0.5, z: -40, w: 14, d: 15, dir: Math.PI / 2, fuerza: 4.2, sopla: 2, calma: 2 },
    { x: 0, y: 1.5, z: -155, w: 8, d: 10, dir: -Math.PI / 2, fuerza: 2.6, sopla: 1.5, calma: 2.5, fase: 1 },
  ],
  arcoiris: [],
};
