/**
 * Capítulo 3 · Lago del Rocío (rescatar a Gotita).
 * Islas altas sobre el lago de nubes: ascensores, corriente de aire, una cadena de cañones, una torre con
 * enredadera, otra vez el arco y las baldosas, y el Comandante Granizo (el guardián más difícil).
 *
 * Recorrido (hacia −z):
 *   A. Orilla (inicio, con el BOTÓN AZUL) → islita → ASCENSOR que sube a la isla alta.
 *   B. Puente → Isla del Lago (bandera 1): BALDOSAS MUSICALES, CORRIENTE DE AIRE a una islita alta y un
 *      CAÑÓN que lleva a otro cañón (cadena) hasta el pie de la torre.
 *   C. Torre con enredadera (bandera 2) → islita → ASCENSOR que baja → Prado del ARCO (gol).
 *   D. Mirador (bandera 3).
 *   E. Los Géiseres (PR #64): la cuenca con un GÉISER que te sube a la isla alta, nubes que caen con un
 *      Pajarín vigilando, el prado helado (bandera 4, Escudero y Erizos) y la arena del Comandante Granizo.
 */
import { anillo, linea, orilla, vuelo } from "./ayudasNivel";
import type { NivelDef, PlataformaDef } from "./tipos";

const ORILLA: PlataformaDef = { x: 0, y: 0, z: 0, w: 20, d: 16, tipo: "pasto", alto: 3 };
const LAGO: PlataformaDef = { x: 0, y: 6.5, z: -50, w: 18, d: 14, tipo: "pasto", alto: 3 };
const PIE: PlataformaDef = { x: -5, y: 16, z: -82, w: 10, d: 9, tipo: "pasto", alto: 3 };
const TORRE: PlataformaDef = { x: -5, y: 22, z: -90, w: 9, d: 8, tipo: "pasto", alto: 7.5 };
const PRADO: PlataformaDef = { x: -5, y: 14, z: -114.5, w: 16, d: 12, tipo: "pasto", alto: 3 };
const ENR = orilla(TORRE, Math.PI / 2);

export const NIVEL_3: NivelDef = {
  numero: 3,
  nombre: "Lago del Rocío",
  meta: "Rescata a Gotita",
  tema: "atardecer",
  inicio: { x: 0, y: 0, z: 4 },
  plataformas: [
    ORILLA, // 0
    { x: 0, y: 0.5, z: -11.5, w: 5, d: 5, tipo: "pasto" }, // 1
    { x: 0, y: 0.5, z: -17.5, w: 3.6, d: 3.6, tipo: "movil", mueve: { dy: 6, vel: 0.14 } }, // 2 ascensor
    { x: 0, y: 6.5, z: -25.5, w: 10, d: 8, tipo: "pasto", alto: 3 }, // 3
    { x: 0, y: 6.5, z: -35, w: 3.2, d: 10, forma: "caja", tipo: "puente", alto: 0.7 }, // 4
    LAGO, // 5
    { x: 10.5, y: 15.2, z: -55.5, w: 4.6, d: 4.6, tipo: "pasto" }, // 6 islita del viento
    { x: -20, y: 12, z: -64, w: 6, d: 6, tipo: "pasto" }, // 7 cañón del medio
    PIE, // 8
    TORRE, // 9
    { x: -5, y: 20, z: -99.5, w: 5, d: 5, tipo: "pasto" }, // 10
    { x: -5, y: 20, z: -104.5, w: 3.6, d: 3.6, tipo: "movil", mueve: { dy: -6, vel: 0.14 } }, // 11 ascensor que baja
    PRADO, // 12
    { x: -5, y: 14, z: -125, w: 3.2, d: 9, forma: "caja", tipo: "puente", alto: 0.7 }, // 13
    { x: -5, y: 14, z: -135.5, w: 14, d: 12, tipo: "pasto", alto: 3 }, // 14 mirador
    { x: -5, y: 14, z: -146, w: 3.2, d: 9.4, forma: "caja", tipo: "puente", alto: 0.7 }, // 15
    { x: -5, y: 17, z: -228, w: 28, d: 28, tipo: "pasto", alto: 3.4, flores: 0.6 }, // 16 arena
    // E. los Géiseres
    { x: -5, y: 14, z: -158, w: 14, d: 14, tipo: "pasto", alto: 3.4 }, // 17 cuenca
    { x: -5, y: 19, z: -171, w: 6, d: 6, tipo: "pasto", alto: 7 }, // 18 isla alta (solo con el géiser)
    { x: -5, y: 19, z: -179.5, w: 3.6, d: 3.6, tipo: "cae" }, // 19
    { x: -1, y: 19, z: -186, w: 4.5, d: 4.5, tipo: "pasto" }, // 20
    { x: -5, y: 17, z: -197.5, w: 14, d: 11, tipo: "pasto", alto: 3 }, // 21 prado helado
    { x: -5, y: 17, z: -208.5, w: 3.2, d: 11, forma: "caja", tipo: "puente", alto: 0.7 }, // 22
    { x: 8, y: 22.5, z: -197.5, w: 4.5, d: 4.5, tipo: "pasto" }, // 23 islita secreta (géiser)
  ],
  monedas: [
    ...linea({ x: 0, y: 0, z: -2 }, { x: 0, y: 0, z: -6 }, 3),
    ...linea({ x: 0, y: 2, z: -17.5 }, { x: 0, y: 5, z: -17.5 }, 3),
    ...linea({ x: -3, y: 6.5, z: -25 }, { x: 3, y: 6.5, z: -25 }, 4),
    ...linea({ x: 0, y: 6.5, z: -31.5 }, { x: 0, y: 6.5, z: -38.5 }, 4),
    ...anillo({ x: -1, y: 6.5, z: -47 }, 4.2, 10),
    ...linea({ x: 6, y: 9, z: -50 }, { x: 6, y: 14, z: -50 }, 3),
    ...anillo({ x: 10.5, y: 15.2, z: -55.5 }, 1.4, 6),
    ...vuelo({ x: -5, y: 6.5, z: -52 }, { x: -20, y: 12, z: -64 }, 6, [0.25, 0.4, 0.55, 0.7, 0.85]),
    ...vuelo({ x: -21.5, y: 12, z: -65.5 }, { x: -5, y: 16, z: -82 }, 6, [0.25, 0.4, 0.55, 0.7, 0.85]),
    ...linea({ x: ENR.x, y: 17.5, z: ENR.z + 0.6 }, { x: ENR.x, y: 20.5, z: ENR.z + 0.6 }, 3),
    ...linea({ x: -8, y: 22, z: -90 }, { x: -2, y: 22, z: -90 }, 4),
    ...linea({ x: -5, y: 15.5, z: -104.5 }, { x: -5, y: 19.5, z: -104.5 }, 3),
    ...linea({ x: -11, y: 14, z: -110.5 }, { x: 1, y: 14, z: -110.5 }, 6),
    ...linea({ x: -5, y: 14, z: -121.5 }, { x: -5, y: 14, z: -128.5 }, 4),
    ...anillo({ x: -5, y: 14, z: -135.5 }, 2.5, 8),
    ...linea({ x: -5, y: 14, z: -142.5 }, { x: -5, y: 14, z: -149.5 }, 4),
    ...anillo({ x: -5, y: 14, z: -155 }, 2.4, 8),
    ...linea({ x: -5, y: 16, z: -163 }, { x: -5, y: 22, z: -163 }, 4),
    ...linea({ x: -5, y: 19, z: -174.5 }, { x: -5, y: 19, z: -177 }, 2),
    ...linea({ x: -4, y: 19, z: -182 }, { x: -2, y: 19, z: -184 }, 2),
    ...linea({ x: -9, y: 17, z: -194 }, { x: -1, y: 17, z: -194 }, 5),
    ...linea({ x: 0.5, y: 19, z: -197.5 }, { x: 0.5, y: 22.5, z: -197.5 }, 4),
    ...linea({ x: -5, y: 17, z: -205 }, { x: -5, y: 17, z: -212 }, 4),
  ],
  cristales: [
    { x: 4, y: 0, z: 4, nombre: "Cristal de las monedas azules", oculto: "boton" },
    { x: 10.5, y: 15.2, z: -56, nombre: "Cristal del viento" },
    { x: -5, y: 14.4, z: -117, nombre: "Cristal del gol", oculto: "gol" },
    { x: -2, y: 6.9, z: -54, nombre: "Cristal de la melodía", oculto: "baldosas" },
    { x: -5, y: 17, z: -228, nombre: "Cristal del Comandante", oculto: "jefe" },
    { x: 8, y: 22.5, z: -198, nombre: "Cristal del géiser" },
  ],
  nubotines: [
    { x: 7, y: 0, z: -3, nombre: "Gotín" },
    { x: 11.7, y: 15.2, z: -54.5, nombre: "Rocío" },
    { x: -18.5, y: 12, z: -62.5, nombre: "Burbuja" },
    { x: 1, y: 14, z: -116.5, nombre: "Charquito" },
    { x: -9.5, y: 14, z: -137.5, nombre: "Llovizna" },
    { x: -6.5, y: 19, z: -172.5, nombre: "Vapor" },
  ],
  corazones: [
    { x: -2, y: 22, z: -92 },
    { x: -1, y: 14, z: -137.5 },
    { x: 9, y: 22.5, z: -196.5 },
  ],
  cajas: [
    { x: -6, y: 0, z: -3.5, monedas: 3 },
    { x: 3, y: 6.5, z: -27, monedas: 3 },
    { x: 6.5, y: 6.5, z: -54.5, monedas: 4 },
    { x: -8.5, y: 16, z: -80.5, monedas: 3 },
    { x: -11, y: 14, z: -116.5, monedas: 4 },
    { x: -1, y: 14, z: -133, corazon: true },
    { x: -10, y: 14, z: -154, monedas: 4 },
    { x: -9.5, y: 17, z: -199.5, monedas: 4 },
  ],
  marcas: [],
  banderas: [
    { x: 4, y: 6.5, z: -45 },
    { x: -7.5, y: 22, z: -88.5 },
    { x: -1.5, y: 14, z: -131.5 },
    { x: -9, y: 17, z: -193.5 },
  ],
  letreros: [
    { x: 3, y: 0, z: 1.5, titulo: "Lago del Rocío", texto: "Gotita está al otro lado del lago de nubes. Primero: ¡el botón azul tiene un premio!", teclas: [] },
    { x: 1.3, y: 0.5, z: -10.8, titulo: "Ascensor", texto: "Esta plataforma sube y baja sola. Súbete y espera a que llegue arriba.", teclas: [] },
    { x: -4, y: 6.5, z: -46.5, titulo: "Baldosas musicales", texto: "Pisa una baldosa para empezar y repite la melodía. ¡Esta vez son más rápidas!", teclas: ["Pisar = tocar"] },
    { x: 3.5, y: 6.5, z: -51.5, titulo: "Corriente de aire", texto: "Planea dentro del viento para subir a la islita de arriba.", teclas: ["Mantén Espacio"] },
    { x: -7.5, y: 6.5, z: -48.5, titulo: "Cadena de cañones", texto: "Este cañón te deja en otro cañón… ¡y ese en el pie de la torre!", teclas: ["Camina adentro"] },
    { x: -1, y: 16, z: -80, titulo: "La torre", texto: "Trepa la enredadera. Arriba hay una bandera.", teclas: ["Hacia el muro = subir"] },
    { x: -9, y: 14, z: -111.5, titulo: "¡Otro gol!", texto: "Mete la pelota en el arco para ganar un Cristal Arcoíris.", teclas: ["E = patear"] },
    { x: -8.5, y: 14, z: -153.5, titulo: "Géiser", texto: "Cuando burbujea, párate encima: el chorro te lanza muy alto. ¡Planea hacia la isla de arriba!", teclas: ["Esperar las burbujas", "Mantén Espacio"] },
    { x: -8.5, y: 17, z: -200.5, titulo: "¡Cuidado!", texto: "El Comandante Granizo flota fuera de alcance. Sus bombas de hielo quedan en el suelo con la mecha prendida: ¡golpéalas para devolvérselas! Si le pegan, cae mareado.", teclas: ["E = devolver la bomba", "Golpe / bomba"] },
  ],
  enemigos: [
    { tipo: "nubarron", x: 2, y: 6.5, z: -24, radio: 2 },
    { tipo: "chispin", x: 0, y: 6.5, z: -32, hasta: { x: 0, z: -38 } },
    { tipo: "champi", x: 3, y: 6.5, z: -47, color: 0x8fb0ff },
    { tipo: "granicero", x: -3, y: 16, z: -84 },
    { tipo: "erizo", x: -5, y: 22, z: -91 },
    { tipo: "nubarron", x: -1, y: 14, z: -113.5, radio: 2.5 },
    { tipo: "escudero", x: -9, y: 14, z: -113.5 },
    { tipo: "pajarin", x: -5, y: 14, z: -126, color: 0xb8e0ff },
    { tipo: "chispin", x: -5, y: 14, z: -122, hasta: { x: -5, z: -128 } },
    { tipo: "granicero", x: -9, y: 14, z: -138.5 },
    { tipo: "erizo", x: -1, y: 14, z: -155 },
    { tipo: "champi", x: -9, y: 14, z: -159, color: 0x8fb0ff },
    { tipo: "pajarin", x: -1, y: 19, z: -186, color: 0xb8e0ff },
    { tipo: "escudero", x: -3, y: 17, z: -198 },
    { tipo: "erizo", x: -8, y: 17, z: -199.5 },
    { tipo: "granicero", x: -11, y: 17, z: -196 },
  ],
  arboles: [
    { x: -8, y: 0, z: -1 },
    { x: 8, y: 0, z: 2.5 },
    { x: -4.5, y: 0, z: -5 },
    { x: 3.5, y: 6.5, z: -23.5 },
    { x: -7, y: 6.5, z: -54 },
    { x: 7.5, y: 6.5, z: -47 },
    { x: -21.5, y: 12, z: -62 },
    { x: -1.5, y: 16, z: -83 },
    { x: 1.5, y: 14, z: -112.5 },
    { x: -11.5, y: 14, z: -113 },
    { x: -0.5, y: 14, z: -136 },
    { x: -14.5, y: 17, z: -231 },
    { x: 5, y: 17, z: -225 },
    { x: -9.5, y: 14, z: -161.5 },
    { x: 0.5, y: 14, z: -160.5 },
    { x: -2, y: 17, z: -201.5 },
  ],
  casas: [
    { x: -6.5, y: 0, z: 3.5, techo: 0x9fd4ff, giro: 0.4 },
    { x: 6.5, y: 0, z: -1.5, techo: 0xffd6a0, giro: -0.4 },
  ],
  arena: { x: -5, y: 17, z: -228, radio: 13, jefe: "Comandante Granizo", estilo: 3, tipo: "granizo" },
  amigo: { x: -5, y: 17, z: -239, nombre: "Gotita" },
  final: ["¡Cinnabot, Copito, Brisa! ¡Qué alegría verlos!", "Pompón y Lucero siguen en manos del Barón… dicen que la Fortaleza está cada vez más cerca.", "¡Somos un equipo! Sigamos juntos."],
  enredaderas: [{ x: ENR.x, y: 16, z: ENR.z, alto: 6, giro: ENR.giro }],
  arcos: [{ x: -5, y: 14, z: -119.5, giro: 0, cristal: 2 }],
  baldosas: [{ x: -1, y: 6.5, z: -53.5, cristal: 3 }],
  corrientes: [{ x: 6, y: 6.5, z: -51, radio: 1.2, alto: 11 }],
  botones: [
    {
      x: 4,
      y: 0,
      z: 4,
      tiempo: 11,
      cristal: 0,
      monedas: [
        { x: 8, y: 0.9, z: 4.5 },
        { x: 8.5, y: 0.9, z: -2 },
        { x: 3, y: 0.9, z: -6.5 },
        { x: -3.5, y: 0.9, z: -6 },
        { x: -8.5, y: 0.9, z: -3 },
        { x: -8.5, y: 0.9, z: 3 },
        { x: -2, y: 0.9, z: 6.5 },
        { x: 2, y: 0.9, z: 7 },
      ],
    },
  ],
  pelotas: [
    { x: -5, y: 14, z: -113 },
    { x: -1.5, y: 0, z: 1.5, color: 0xeaf6ff },
  ],
  canones: [
    { x: -5, y: 6.5, z: -52, hacia: { x: -20, y: 12, z: -64 }, alto: 6, dur: 1.6 },
    { x: -21.5, y: 12, z: -65.5, hacia: { x: -5, y: 16, z: -82 }, alto: 6, dur: 1.8 },
  ],
  arcoiris: [{ x: 10.5, y: 14.9, z: -58, radio: 3 }],
  geiseres: [
    { x: -5, y: 14, z: -163, fuerza: 22, periodo: 3.2 },
    { x: 0.5, y: 17, z: -197.5, fuerza: 23, periodo: 3.6, fase: 1.5 },
  ],
};
