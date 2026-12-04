/**
 * Capítulo 5 · Castillo Celeste (rescatar a Lucero). Reino del Castillo Celeste: cada isla es una torre de
 * ladrillos que flota, las plataformas sueltas son losas de ladrillo, y al fondo está el castillo gigante.
 *
 * Recorrido (hacia −z):
 *   A. El Patio (inicio, con el BOTÓN AZUL) → islita → losa VIAJERA → islita.
 *   B. La Galería (bandera 1) con las BALDOSAS MUSICALES → puente → el Torreón.
 *   C. La Muralla: ENREDADERA por el muro → losas que se caen → las Almenas (bandera 2), con un cañón a la
 *      Torre del Tesoro (secreta) y otro para volver.
 *   D. Puente → losa viajera de lado → el Gran Salón con el ARCO (bandera 3) → puente → la arena del
 *      Caballero Trueno.
 */
import { anillo, arco, linea, orilla, vuelo } from "./ayudasNivel";
import type { NivelDef, PlataformaDef } from "./tipos";

const PATIO: PlataformaDef = { x: 0, y: 0, z: 0, w: 20, d: 16, tipo: "pasto", alto: 3 };
const GALERIA: PlataformaDef = { x: 7, y: 0, z: -38, w: 16, d: 12, tipo: "pasto", alto: 3 };
const TORREON: PlataformaDef = { x: 7, y: 0, z: -61, w: 12, d: 12, tipo: "pasto", alto: 3 };
const MURALLA: PlataformaDef = { x: 7, y: 6, z: -70, w: 10, d: 9, tipo: "pasto", alto: 7.5 };
const ALMENA: PlataformaDef = { x: 2, y: 6, z: -93, w: 12, d: 8, tipo: "pasto", alto: 3 };
const SALON: PlataformaDef = { x: -4, y: 6, z: -131, w: 16, d: 12, tipo: "pasto", alto: 3 };
const ENR = orilla(MURALLA, Math.PI / 2);

export const NIVEL_5: NivelDef = {
  numero: 5,
  nombre: "Castillo Celeste",
  meta: "Rescata a Lucero",
  tema: "castillo",
  inicio: { x: 0, y: 0, z: 4 },
  plataformas: [
    PATIO, // 0
    { x: 0, y: 0, z: -12, w: 5, d: 5, tipo: "pasto" }, // 1
    { x: 0, y: 0, z: -18.5, w: 3.6, d: 3.6, tipo: "movil", mueve: { dx: 7, vel: 0.16 } }, // 2 losa viajera
    { x: 7, y: 0, z: -26, w: 6, d: 6, tipo: "pasto" }, // 3
    GALERIA, // 4
    { x: 7, y: 0, z: -49.5, w: 3.2, d: 10, forma: "caja", tipo: "puente", alto: 0.7 }, // 5
    TORREON, // 6
    MURALLA, // 7
    { x: 7, y: 6, z: -78, w: 3.6, d: 3.6, tipo: "cae" }, // 8
    { x: 4, y: 6, z: -84, w: 3.6, d: 3.6, tipo: "cae" }, // 9
    ALMENA, // 10
    { x: 2, y: 6, z: -102.5, w: 3.2, d: 11, forma: "caja", tipo: "puente", alto: 0.7 }, // 11
    { x: 2, y: 6, z: -112, w: 3.6, d: 3.6, tipo: "movil", mueve: { dx: -10, vel: 0.15 } }, // 12 losa de lado
    { x: -8, y: 6, z: -119, w: 5, d: 5, tipo: "pasto" }, // 13
    SALON, // 14
    { x: -4, y: 6, z: -142.5, w: 3.2, d: 11, forma: "caja", tipo: "puente", alto: 0.7 }, // 15
    { x: -4, y: 6, z: -162, w: 28, d: 28, tipo: "pasto", alto: 3.4, flores: 0.6 }, // 16 arena
    { x: 24, y: 12, z: -93, w: 5, d: 5, tipo: "pasto" }, // 17 Torre del Tesoro (secreta)
  ],
  monedas: [
    ...linea({ x: 0, y: 0, z: -2 }, { x: 0, y: 0, z: -6 }, 3),
    ...linea({ x: 1, y: 0, z: -18.5 }, { x: 6, y: 0, z: -18.5 }, 4),
    ...anillo({ x: 7, y: 0, z: -26 }, 1.6, 6),
    ...linea({ x: 2, y: 0, z: -34 }, { x: 12, y: 0, z: -34 }, 5),
    ...linea({ x: 7, y: 0, z: -46 }, { x: 7, y: 0, z: -53 }, 4),
    ...anillo({ x: 7, y: 0, z: -60 }, 2.4, 8),
    ...linea({ x: ENR.x, y: 1.5, z: ENR.z + 0.6 }, { x: ENR.x, y: 4.5, z: ENR.z + 0.6 }, 3),
        ...arco({ x: 6.5, y: 6, z: -80 }, { x: 4.5, y: 6, z: -82.5 }, 3, 1.4),
    ...linea({ x: -2, y: 6, z: -92 }, { x: 6, y: 6, z: -92 }, 5),
    ...vuelo({ x: 6, y: 6, z: -94 }, { x: 24, y: 12, z: -93 }, 6, [0.25, 0.4, 0.55, 0.7, 0.85]),
    ...anillo({ x: 24, y: 12, z: -93 }, 1.4, 6),
    ...linea({ x: 2, y: 6, z: -99 }, { x: 2, y: 6, z: -106 }, 4),
    ...linea({ x: 0, y: 6, z: -112 }, { x: -6, y: 6, z: -112 }, 4),
    ...anillo({ x: -4, y: 6, z: -130 }, 3.2, 10),
    ...linea({ x: -4, y: 6, z: -139 }, { x: -4, y: 6, z: -146 }, 4),
  ],
  cristales: [
    { x: 4, y: 0, z: 4, nombre: "Cristal de las monedas azules", oculto: "boton" },
    { x: 7, y: 0.4, z: -39, nombre: "Cristal de la melodía", oculto: "baldosas" },
    { x: 24.5, y: 12, z: -94, nombre: "Cristal de la Torre del Tesoro" },
    { x: -4, y: 6.4, z: -134.5, nombre: "Cristal del gol", oculto: "gol" },
    { x: -4, y: 6, z: -162, nombre: "Cristal del Caballero", oculto: "jefe" },
  ],
  nubotines: [
    { x: 7, y: 0, z: -3, nombre: "Ladrillito" },
    { x: 12.5, y: 0, z: -40, nombre: "Corona" },
    { x: 10, y: 6, z: -71.5, nombre: "Almenita" },
    { x: -3, y: 6, z: -94.5, nombre: "Pendón" },
    { x: 2, y: 6, z: -133, nombre: "Trono" },
  ],
  corazones: [
    { x: 4, y: 6, z: -68.5 },
    { x: 23, y: 12, z: -92 },
  ],
  cajas: [
    { x: -6, y: 0, z: -3.5, monedas: 3 },
    { x: 1.5, y: 0, z: -37, monedas: 3 },
    { x: 10, y: 0, z: -63, monedas: 4 },
    { x: 6.5, y: 6, z: -95, monedas: 3 },
    { x: -9, y: 6, z: -129, monedas: 4 },
    { x: 1, y: 6, z: -129.5, corazon: true },
  ],
  marcas: [],
  banderas: [
    { x: 11.5, y: 0, z: -35.5 },
    { x: -1.5, y: 6, z: -91.5 },
    { x: 0, y: 6, z: -127.5 },
  ],
  letreros: [
    { x: 3, y: 0, z: 1.5, titulo: "Castillo Celeste", texto: "Lucero está encerrado en el castillo que flota sobre las nubes. ¡Primero: el botón azul tiene un premio!", teclas: [] },
    { x: 1.4, y: 0, z: -11, titulo: "Losas viajeras", texto: "Estas losas de ladrillo van y vienen. Súbete cuando estén cerca.", teclas: [] },
    { x: 3, y: 0, z: -41, titulo: "Baldosas musicales", texto: "Pisa una baldosa para empezar y repite la melodía.", teclas: ["Pisar = tocar"] },
    { x: 3.5, y: 0, z: -58, titulo: "La muralla", texto: "Trepa la enredadera del muro. Arriba, las losas se caen: ¡no te quedes quieto!", teclas: ["Hacia el muro = subir"] },
    { x: -8, y: 6, z: -128.5, titulo: "¡Cuidado!", texto: "El Caballero Trueno salta, embiste y llama muchos rayos. Mira las marcas del suelo y pégale cuando quede mareado.", teclas: ["Mirar las marcas", "Golpe / bomba"] },
  ],
  enemigos: [
    { tipo: "champi", x: 3, y: 0, z: -40, color: 0xff8fb8 },
    { tipo: "escudero", x: 11, y: 0, z: -40 },
    { tipo: "chispin", x: 7, y: 0, z: -46, hasta: { x: 7, z: -53 } },
    { tipo: "escudero", x: 7, y: 0, z: -60 },
    { tipo: "nubarron", x: 4, y: 0, z: -62.5, radio: 2 },
    { tipo: "granicero", x: 9, y: 6, z: -71.5 },
    { tipo: "pajarin", x: 4, y: 6, z: -93, color: 0xffd08a },
    { tipo: "chispin", x: 2, y: 6, z: -99, hasta: { x: 2, z: -106 } },
    { tipo: "erizo", x: -8, y: 6, z: -119 },
    { tipo: "escudero", x: -6, y: 6, z: -133 },
    { tipo: "champi", x: 0, y: 6, z: -133, color: 0xff8fb8 },
  ],
  arboles: [
    { x: -8, y: 0, z: -1 },
    { x: 8, y: 0, z: 2.5 },
    { x: -4.5, y: 0, z: -5 },
    { x: 13, y: 0, z: -37 },
    { x: 1.5, y: 0, z: -39.5 },
    { x: 3, y: 0, z: -64 },
    { x: -10, y: 6, z: -130 },
    { x: -9, y: 6, z: -134.5 },
    { x: -13.5, y: 6, z: -164.5 },
    { x: 6, y: 6, z: -170.5 },
  ],
  casas: [],
  arena: { x: -4, y: 6, z: -162, radio: 13, jefe: "Caballero Trueno", estilo: 4 },
  amigo: { x: -4, y: 6, z: -173, nombre: "Lucero" },
  final: ["¡Cinnabot! ¡Sabía que vendrías por las torres!", "El Barón tiene a Ascua junto al volcán. Dicen que allá hasta las nubes queman…", "¡Yo ilumino el camino!"],
  enredaderas: [{ x: ENR.x, y: 0, z: ENR.z, alto: 6, giro: ENR.giro }],
  arcos: [{ x: -4, y: 6, z: -135, giro: 0, cristal: 3 }],
  baldosas: [{ x: 7, y: 0, z: -39, cristal: 1 }],
  botones: [
    {
      x: 4,
      y: 0,
      z: 4,
      tiempo: 10,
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
    { x: -4, y: 6, z: -128 },
    { x: -1.5, y: 0, z: 1.5, color: 0xffe0f0 },
  ],
  canones: [
    { x: 6, y: 6, z: -94, hacia: { x: 24, y: 12, z: -93 }, alto: 6, dur: 1.6 },
    { x: 25.5, y: 12, z: -94, hacia: { x: 0, y: 6, z: -92 }, alto: 5, dur: 1.6 },
  ],
  arcoiris: [],
};
