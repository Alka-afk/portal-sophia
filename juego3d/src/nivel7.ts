/**
 * Capítulo 7 · Reino Estelar (rescatar a Nébula). Más allá del cielo: noche estrellada, un planeta con
 * anillos, una luna, asteroides de cristal y estrellas fugaces. Las islas son de roca violeta con cristales.
 *
 * Recorrido (hacia −z):
 *   A. El Muelle Estelar (inicio) → islitas (una se cae) → la Nebulosa (bandera 1), con un GÉISER de polvo
 *      de estrellas que lanza a la Isla Alta.
 *   B. Isla Alta → nube que se cae → plataforma viajera → islita → el Anillo (bandera 2), con una CORRIENTE
 *      a la islita secreta.
 *   C. ASCENSOR que baja → islita → puente con VIENTO SOLAR → islitas → mirador (bandera 3) → puente → la
 *      arena del Gran Nebulón.
 */
import { anillo, arco, linea } from "./ayudasNivel";
import type { NivelDef, PlataformaDef } from "./tipos";

const MUELLE: PlataformaDef = { x: 0, y: 0, z: 0, w: 18, d: 14, tipo: "pasto", alto: 3 };
const NEBULOSA: PlataformaDef = { x: 0, y: 1, z: -35, w: 16, d: 14, tipo: "pasto", alto: 3 };
const ALTA: PlataformaDef = { x: 0, y: 7, z: -49, w: 8, d: 7, tipo: "pasto", alto: 7 };
const ANILLO: PlataformaDef = { x: 0, y: 7, z: -82, w: 16, d: 14, tipo: "pasto", alto: 3 };
const MIRADOR: PlataformaDef = { x: 0, y: 1, z: -145, w: 14, d: 12, tipo: "pasto", alto: 3 };

export const NIVEL_7: NivelDef = {
  numero: 7,
  nombre: "Reino Estelar",
  meta: "Rescata a Nébula",
  tema: "estelar",
  inicio: { x: 0, y: 0, z: 4 },
  plataformas: [
    MUELLE, // 0
    { x: 0, y: 0, z: -11.5, w: 4.5, d: 4.5, tipo: "pasto" }, // 1
    { x: 3, y: 0.5, z: -17, w: 3.6, d: 3.6, tipo: "cae" }, // 2
    { x: 0, y: 1, z: -23, w: 4.5, d: 4.5, tipo: "pasto" }, // 3
    NEBULOSA, // 4
    ALTA, // 5
    { x: 0, y: 7, z: -57.5, w: 4, d: 4, tipo: "cae" }, // 6
    { x: -4, y: 7, z: -63, w: 4, d: 4, tipo: "movil", mueve: { dx: 8, vel: 0.15 } }, // 7 viajera
    { x: 4, y: 7, z: -70, w: 5, d: 5, tipo: "pasto" }, // 8
    ANILLO, // 9
    { x: -12, y: 15, z: -86, w: 4.6, d: 4.6, tipo: "pasto" }, // 10 islita secreta (corriente)
    { x: 0, y: 7, z: -93.5, w: 3.6, d: 3.6, tipo: "movil", mueve: { dy: -6, vel: 0.14 } }, // 11 ascensor que baja
    { x: 0, y: 1, z: -102, w: 10, d: 8, tipo: "pasto", alto: 3 }, // 12
    { x: 0, y: 1, z: -112, w: 3.2, d: 11, forma: "caja", tipo: "puente", alto: 0.7 }, // 13
    { x: 0, y: 1, z: -121.5, w: 4.5, d: 4.5, tipo: "pasto" }, // 14
    { x: -3, y: 1, z: -127.5, w: 3.6, d: 3.6, tipo: "cae" }, // 15
    { x: 0, y: 1, z: -133.5, w: 4.5, d: 4.5, tipo: "pasto" }, // 16
    MIRADOR, // 17
    { x: 0, y: 1, z: -156.5, w: 3.2, d: 11, forma: "caja", tipo: "puente", alto: 0.7 }, // 18
    { x: 0, y: 1, z: -176, w: 28, d: 28, tipo: "pasto", alto: 3.4, flores: 0.6 }, // 19 arena
  ],
  monedas: [
    ...linea({ x: 0, y: 0, z: -2 }, { x: 0, y: 0, z: -6 }, 3),
    ...anillo({ x: -5, y: 0, z: 2 }, 1.6, 6),
    ...arco({ x: 1, y: 0, z: -14 }, { x: 3, y: 0.5, z: -16 }, 3, 1.3),
    ...arco({ x: 2.5, y: 0.5, z: -18.5 }, { x: 0.5, y: 1, z: -21.5 }, 3, 1.3),
    ...anillo({ x: 0, y: 1, z: -33 }, 2.6, 8),
    ...linea({ x: 0, y: 2.5, z: -40 }, { x: 0, y: 6.5, z: -40 }, 3),
    ...linea({ x: -2, y: 7, z: -49 }, { x: 2, y: 7, z: -49 }, 3),
    ...linea({ x: -3, y: 7, z: -63 }, { x: 3, y: 7, z: -63 }, 4),
    ...anillo({ x: 1, y: 7, z: -80 }, 3, 10),
    ...linea({ x: -6, y: 9, z: -84 }, { x: -6, y: 14, z: -84 }, 3),
    ...anillo({ x: -12, y: 15, z: -86 }, 1.4, 6),
    ...linea({ x: 0, y: 2.5, z: -93.5 }, { x: 0, y: 5.5, z: -93.5 }, 3),
    ...linea({ x: -3, y: 1, z: -102 }, { x: 3, y: 1, z: -102 }, 4),
    ...linea({ x: 0, y: 1, z: -108.5 }, { x: 0, y: 1, z: -115.5 }, 4),
    ...arco({ x: -1, y: 1, z: -124 }, { x: -3, y: 1, z: -126 }, 3, 1.3),
    ...arco({ x: -2.5, y: 1, z: -129.5 }, { x: -0.5, y: 1, z: -131.5 }, 3, 1.3),
    ...anillo({ x: 0, y: 1, z: -145 }, 2.4, 8),
    ...linea({ x: 0, y: 1, z: -153 }, { x: 0, y: 1, z: -160 }, 4),
  ],
  cristales: [
    { x: 2.5, y: 7, z: -50, nombre: "Cristal de la Isla Alta" },
    { x: -12, y: 15, z: -86.5, nombre: "Cristal de la corriente" },
    { x: 4.5, y: 7, z: -71, nombre: "Cristal de la viajera" },
    { x: 3, y: 1, z: -104, nombre: "Cristal del viento solar" },
    { x: 0, y: 1, z: -176, nombre: "Cristal del Nebulón", oculto: "jefe" },
  ],
  nubotines: [
    { x: 6, y: 0, z: -3, nombre: "Astrito" },
    { x: -5, y: 1, z: -37, nombre: "Cometa" },
    { x: -2.5, y: 7, z: -50.5, nombre: "Lunita" },
    { x: 5, y: 7, z: -85, nombre: "Saturnino" },
    { x: 3, y: 1, z: -147, nombre: "Polvo de Estrellas" },
  ],
  corazones: [
    { x: -11, y: 15, z: -85 },
    { x: -3, y: 1, z: -100.5 },
  ],
  cajas: [
    { x: -5, y: 0, z: -2.5, monedas: 3 },
    { x: 5, y: 1, z: -32, monedas: 3 },
    { x: -5, y: 7, z: -79, monedas: 4 },
    { x: 3.5, y: 1, z: -100, monedas: 3 },
    { x: -3, y: 1, z: -142, corazon: true },
  ],
  marcas: [],
  banderas: [
    { x: 4, y: 1, z: -30.5 },
    { x: 4.5, y: 7, z: -78.5 },
    { x: 3.5, y: 1, z: -141 },
  ],
  letreros: [
    { x: 3, y: 0, z: 1.5, titulo: "Reino Estelar", texto: "Nébula, la última amiga, está aquí arriba, entre las estrellas. ¡Ya casi!", teclas: [] },
    { x: -4, y: 1, z: -31, titulo: "Géiser de estrellas", texto: "Cuando burbujea, párate encima: el polvo de estrellas te lanza a la Isla Alta.", teclas: ["Esperar las burbujas", "Mantén Espacio"] },
    { x: -4, y: 7, z: -84.5, titulo: "Corriente", texto: "Planea dentro de la corriente para subir a la islita secreta.", teclas: ["Mantén Espacio"] },
    { x: -2.5, y: 1, z: -104, titulo: "Viento solar", texto: "En el puente sopla viento de lado a ratos. ¡Cruza en la calma!", teclas: [] },
    { x: -3.5, y: 1, z: -147.5, titulo: "¡Cuidado!", texto: "El Gran Nebulón flota entre las estrellas y tira bombas de polvo estelar. Devuélvelas a golpes para que caiga.", teclas: ["E = devolver la bomba", "Golpe / bomba"] },
  ],
  enemigos: [
    { tipo: "pajarin", x: 0, y: 0, z: -11.5, color: 0xb8a8ff },
    { tipo: "champi", x: 3, y: 1, z: -37, color: 0x9ae8ff },
    { tipo: "erizo", x: -3, y: 1, z: -33 },
    { tipo: "granicero", x: -2, y: 7, z: -48 },
    { tipo: "escudero", x: 0, y: 7, z: -84 },
    { tipo: "champi", x: 4, y: 7, z: -81, color: 0x9ae8ff },
    { tipo: "erizo", x: -4, y: 7, z: -83 },
    { tipo: "nubarron", x: 0, y: 1, z: -102, radio: 2 },
    { tipo: "chispin", x: 0, y: 1, z: -108.5, hasta: { x: 0, z: -115.5 } },
    { tipo: "pajarin", x: 0, y: 1, z: -133.5, color: 0xb8a8ff },
    { tipo: "escudero", x: 2, y: 1, z: -146 },
  ],
  arboles: [
    { x: -6.5, y: 0, z: -1 },
    { x: 7, y: 0, z: 1.5 },
    { x: -3, y: 0, z: -4.5 },
    { x: 6, y: 1, z: -36 },
    { x: -6.5, y: 1, z: -34 },
    { x: 6.5, y: 7, z: -83 },
    { x: -5.5, y: 1, z: -144 },
    { x: -9.5, y: 1, z: -178.5 },
    { x: 10, y: 1, z: -184.5 },
  ],
  casas: [],
  arena: { x: 0, y: 1, z: -176, radio: 13, jefe: "Gran Nebulón", tipo: "granizo", piel: "estrella" },
  amigo: { x: 0, y: 1, z: -187, nombre: "Nébula" },
  final: ["¡Cinnabot! ¡Viniste hasta las estrellas por mí!", "Ya estamos todos… solo falta la Fortaleza Tormenta del Barón Granizo.", "¡Juntos lo lograremos!"],
  corrientes: [{ x: -6, y: 7, z: -84, radio: 1.2, alto: 11 }],
  geiseres: [{ x: 0, y: 1, z: -40, fuerza: 24, periodo: 3.2, estrellas: true }],
  ventarrones: [{ x: 0, y: 1, z: -112, w: 8, d: 11, dir: Math.PI / 2, fuerza: 2.8, sopla: 1.6, calma: 2.4 }],
  arcoiris: [],
};
