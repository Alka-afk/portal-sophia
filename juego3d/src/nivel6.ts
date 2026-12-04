/**
 * Capítulo 6 · Volcán Brasa (rescatar a Ascua). Reino del Volcán Brasa: un volcán humeando al fondo, un mar
 * de lava abajo, nubes de ceniza, brasas que suben y árboles encendidos.
 *
 * Recorrido (hacia −z):
 *   A. La Base (inicio) → islita → el Campo de LLAMARADAS (bocas que soplan fuego a ratos: pasar en la calma).
 *   B. Rocas que se caen → el Cráter (bandera 1): una CORRIENTE de aire caliente sube a la islita del cristal.
 *   C. ASCENSOR que sube → la Cornisa → roca que se cae → el Río de Fuego (bandera 2), con más llamaradas y
 *      un GÉISER que lanza a la islita secreta.
 *   D. Puente → islita → roca viajera → el mirador (bandera 3) → puente → la arena del Duque Magma.
 */
import { anillo, arco, linea } from "./ayudasNivel";
import type { NivelDef, PlataformaDef } from "./tipos";

const BASE: PlataformaDef = { x: 0, y: 0, z: 0, w: 18, d: 14, tipo: "pasto", alto: 3 };
const CAMPO: PlataformaDef = { x: 0, y: 0, z: -24, w: 14, d: 14, tipo: "pasto", alto: 3 };
const CRATER: PlataformaDef = { x: 0, y: 0, z: -58, w: 16, d: 14, tipo: "pasto", alto: 3 };
const RIO: PlataformaDef = { x: 0, y: 6, z: -104, w: 16, d: 14, tipo: "pasto", alto: 3 };
const MIRADOR: PlataformaDef = { x: 3, y: 6, z: -151, w: 14, d: 12, tipo: "pasto", alto: 3 };

export const NIVEL_6: NivelDef = {
  numero: 6,
  nombre: "Volcán Brasa",
  meta: "Rescata a Ascua",
  tema: "volcan",
  inicio: { x: 0, y: 0, z: 4 },
  plataformas: [
    BASE, // 0
    { x: 0, y: 0, z: -11.5, w: 5, d: 5, tipo: "pasto" }, // 1
    CAMPO, // 2
    { x: -3, y: 0, z: -35, w: 4, d: 4, tipo: "cae" }, // 3
    { x: 1, y: 0, z: -40.5, w: 4, d: 4, tipo: "cae" }, // 4
    { x: -1, y: 0, z: -46.5, w: 4.5, d: 4.5, tipo: "pasto" }, // 5
    CRATER, // 6
    { x: 10, y: 8, z: -63, w: 4.6, d: 4.6, tipo: "pasto" }, // 7 islita del cristal (corriente)
    { x: 0, y: 0, z: -69, w: 3.6, d: 3.6, tipo: "movil", mueve: { dy: 6, vel: 0.14 } }, // 8 ascensor
    { x: 0, y: 6, z: -78, w: 10, d: 8, tipo: "pasto", alto: 3 }, // 9 cornisa
    { x: 0, y: 6, z: -86.5, w: 4, d: 4, tipo: "cae" }, // 10
    { x: 3, y: 6, z: -92, w: 4, d: 4, tipo: "pasto" }, // 11
    RIO, // 12
    { x: -11, y: 11.5, z: -104, w: 4.6, d: 4.6, tipo: "pasto" }, // 13 islita secreta (géiser)
    { x: 0, y: 6, z: -116.5, w: 3.2, d: 11, forma: "caja", tipo: "puente", alto: 0.7 }, // 14
    { x: 0, y: 6, z: -126, w: 5, d: 5, tipo: "pasto" }, // 15
    { x: 0, y: 6, z: -132.5, w: 3.6, d: 3.6, tipo: "movil", mueve: { dx: 6, vel: 0.16 } }, // 16 roca viajera
    { x: 6, y: 6, z: -139, w: 5, d: 5, tipo: "pasto" }, // 17
    MIRADOR, // 18
    { x: 3, y: 6, z: -162.5, w: 3.2, d: 11, forma: "caja", tipo: "puente", alto: 0.7 }, // 19
    { x: 3, y: 6, z: -182, w: 28, d: 28, tipo: "pasto", alto: 3.4, flores: 0.5 }, // 20 arena
  ],
  monedas: [
    ...linea({ x: 0, y: 0, z: -2 }, { x: 0, y: 0, z: -6 }, 3),
    ...anillo({ x: 5, y: 0, z: 2 }, 1.6, 6),
    ...linea({ x: 0, y: 0, z: -18 }, { x: 0, y: 0, z: -30 }, 6),
    ...arco({ x: -1.5, y: 0, z: -31 }, { x: -3, y: 0, z: -33.5 }, 3, 1.4),
    ...arco({ x: -3, y: 0, z: -36.5 }, { x: 1, y: 0, z: -39 }, 3, 1.4),
    ...arco({ x: 1, y: 0, z: -42 }, { x: -1, y: 0, z: -44.5 }, 3, 1.4),
    ...anillo({ x: -2, y: 0, z: -56 }, 2.6, 8),
    ...linea({ x: 5, y: 2, z: -60 }, { x: 5, y: 7, z: -60 }, 3),
    ...anillo({ x: 10, y: 8, z: -63 }, 1.4, 6),
    ...linea({ x: 0, y: 1.5, z: -69 }, { x: 0, y: 4.5, z: -69 }, 3),
    ...linea({ x: -3, y: 6, z: -78 }, { x: 3, y: 6, z: -78 }, 4),
    ...arco({ x: 1, y: 6, z: -88.5 }, { x: 3, y: 6, z: -90 }, 3, 1.2),
    ...linea({ x: -5, y: 6, z: -100 }, { x: 5, y: 6, z: -100 }, 5),
    ...linea({ x: -6, y: 8, z: -104 }, { x: -6, y: 11.5, z: -104 }, 3),
    ...anillo({ x: -11, y: 11.5, z: -104 }, 1.4, 6),
    ...linea({ x: 0, y: 6, z: -113 }, { x: 0, y: 6, z: -120 }, 4),
    ...linea({ x: 1, y: 6, z: -132.5 }, { x: 5, y: 6, z: -132.5 }, 3),
    ...anillo({ x: 3, y: 6, z: -151 }, 2.4, 8),
    ...linea({ x: 3, y: 6, z: -159 }, { x: 3, y: 6, z: -166 }, 4),
  ],
  cristales: [
    { x: 10.5, y: 8, z: -63.5, nombre: "Cristal del aire caliente" },
    { x: -11, y: 11.5, z: -104.5, nombre: "Cristal del géiser" },
    { x: 4, y: 6, z: -80, nombre: "Cristal de la cornisa" },
    { x: 7, y: 6, z: -140, nombre: "Cristal de la roca viajera" },
    { x: 3, y: 6, z: -182, nombre: "Cristal del Duque", oculto: "jefe" },
  ],
  nubotines: [
    { x: 6, y: 0, z: -3, nombre: "Chispa" },
    { x: 5, y: 0, z: -27, nombre: "Tizón" },
    { x: -6, y: 0, z: -60, nombre: "Ceniza" },
    { x: 6, y: 6, z: -106, nombre: "Fogata" },
    { x: -2, y: 6, z: -153, nombre: "Humito" },
  ],
  corazones: [
    { x: -3, y: 6, z: -79 },
    { x: -10, y: 11.5, z: -103 },
  ],
  cajas: [
    { x: -5, y: 0, z: -2.5, monedas: 3 },
    { x: -4, y: 0, z: -22, monedas: 3 },
    { x: 5, y: 0, z: -55, monedas: 4 },
    { x: -5, y: 6, z: -108, monedas: 4 },
    { x: 7, y: 6, z: -149, corazon: true },
  ],
  marcas: [],
  banderas: [
    { x: -4, y: 0, z: -54 },
    { x: 4.5, y: 6, z: -99.5 },
    { x: -1, y: 6, z: -147.5 },
  ],
  letreros: [
    { x: 3, y: 0, z: 1.5, titulo: "Volcán Brasa", texto: "Ascua está encerrada junto al volcán. ¡Aquí hasta las nubes queman!", teclas: [] },
    { x: -1.6, y: 0, z: -10.8, titulo: "Llamaradas", texto: "Las bocas burbujean con chispas y después soplan fuego. Pasa cuando estén en calma.", teclas: ["Mira las chispas"] },
    { x: 2.5, y: 0, z: -53, titulo: "Aire caliente", texto: "Planea dentro del aire caliente para subir a la islita del cristal.", teclas: ["Mantén Espacio"] },
    { x: -4.5, y: 6, z: -100.5, titulo: "Géiser", texto: "Este géiser no quema: te lanza hacia una islita escondida.", teclas: ["Esperar las burbujas"] },
    { x: -3, y: 6, z: -150, titulo: "¡Cuidado!", texto: "El Duque Magma flota fuera de alcance. Sus bombas de magma quedan en el suelo: ¡golpéalas para devolvérselas! Si le pegan, cae.", teclas: ["E = devolver la bomba", "Golpe / bomba"] },
  ],
  enemigos: [
    { tipo: "champi", x: -4, y: 0, z: -27, color: 0xff7a3a },
    { tipo: "erizo", x: 4, y: 0, z: -20 },
    { tipo: "pajarin", x: -1, y: 0, z: -46.5, color: 0xffb08a },
    { tipo: "escudero", x: 0, y: 0, z: -61 },
    { tipo: "champi", x: 4, y: 0, z: -58, color: 0xff7a3a },
    { tipo: "granicero", x: 2, y: 6, z: -76 },
    { tipo: "erizo", x: 3, y: 6, z: -107 },
    { tipo: "escudero", x: -2, y: 6, z: -104 },
    { tipo: "chispin", x: 0, y: 6, z: -113, hasta: { x: 0, z: -120 } },
    { tipo: "pajarin", x: 6, y: 6, z: -139, color: 0xffb08a },
    { tipo: "champi", x: 6, y: 6, z: -153, color: 0xff7a3a },
  ],
  arboles: [
    { x: -6.5, y: 0, z: 2 },
    { x: 7, y: 0, z: 1 },
    { x: -3.5, y: 0, z: -4.5 },
    { x: 6, y: 0, z: -26 },
    { x: -6.5, y: 0, z: -57 },
    { x: 6.5, y: 6, z: -102 },
    { x: 8, y: 6, z: -153 },
    { x: -6.5, y: 6, z: -184.5 },
    { x: 13, y: 6, z: -190.5 },
  ],
  casas: [],
  arena: { x: 3, y: 6, z: -182, radio: 13, jefe: "Duque Magma", tipo: "granizo", piel: "magma" },
  amigo: { x: 3, y: 6, z: -193, nombre: "Ascua" },
  final: ["¡Cinnabot! ¡Ya me estaba derritiendo!", "El último amigo, Nébula, está en el Reino Estelar, más allá del cielo…", "¡Subamos hasta las estrellas!"],
  corrientes: [{ x: 5, y: 0, z: -60, radio: 1.2, alto: 11 }],
  geiseres: [
    { x: -3, y: 0, z: -21, fuego: true, periodo: 3, fase: 0 },
    { x: 3, y: 0, z: -24.5, fuego: true, periodo: 3, fase: 1 },
    { x: -2, y: 0, z: -28.5, fuego: true, periodo: 3, fase: 2 },
    { x: 0, y: 6, z: -110, fuego: true, periodo: 2.6, fase: 0.5 },
    { x: -6, y: 6, z: -104, fuerza: 24, periodo: 3.4 },
  ],
  arcoiris: [],
};
