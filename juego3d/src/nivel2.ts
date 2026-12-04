/**
 * Capítulo 2 · Bosque de Algodón (rescatar a Brisa).
 * Un bosque de árboles de algodón en terrazas: aquí se aprende a TREPAR enredaderas.
 *
 * Recorrido (hacia −z):
 *   A. Claro del bosque (inicio) y la primera enredadera hasta la terraza alta.
 *   B. Islitas y una plataforma que va y viene (hay que esperarla).
 *   C. Prado de la pelota: el ARCO DE FÚTBOL (meter un gol da un cristal). Bandera 1.
 *   D. Puente de los Chispines → la isla de las BALDOSAS MUSICALES (repetir la melodía da un cristal).
 *   E. La torre: dos enredaderas seguidas, con Nubarrones en el medio. Arriba, la bandera 2 y un cañón
 *      a la copa del Árbol Gigante (secreta, con un Nubotín).
 *   F. Bajada por nubes que se caen y la nube rebote y el mirador (bandera 3).
 *   G. El Valle del Viento (PR #64): pradera con VENTARRONES y un Escudero, islitas en zigzag con el viento
 *      de lado (saltar en la calma), el prado de los Champis (bandera 4) y la arena del Sargento Ventisca.
 */
import { anillo, arco, linea, orilla } from "./ayudasNivel";
import type { NivelDef, PlataformaDef } from "./tipos";

// las islas que se nombran en las enredaderas y las pruebas
const CLARO: PlataformaDef = { x: 0, y: 0, z: 0, w: 20, d: 18, tipo: "pasto", alto: 3 };
const TERRAZA: PlataformaDef = { x: 0, y: 6, z: -13, w: 12, d: 10, tipo: "pasto", alto: 7.5 };
const PELOTA: PlataformaDef = { x: 7, y: 6, z: -50, w: 16, d: 12, tipo: "pasto", alto: 3 };
const BALDOSAS: PlataformaDef = { x: 7, y: 6.3, z: -76, w: 14, d: 12, tipo: "pasto", alto: 3 };
const TORRE1: PlataformaDef = { x: 7, y: 12.3, z: -86, w: 10, d: 9, tipo: "pasto", alto: 7.5 };
const TORRE2: PlataformaDef = { x: 7, y: 18.3, z: -93.5, w: 9, d: 8, tipo: "pasto", alto: 7.5 };
const COPA: PlataformaDef = { x: 30, y: 21, z: -96, w: 9, d: 8, tipo: "pasto", alto: 2.4 };
const MIRADOR: PlataformaDef = { x: 0, y: 15, z: -123, w: 14, d: 12, tipo: "pasto", alto: 3 };

const ENR1 = orilla(TERRAZA, Math.PI / 2);
const ENR2 = orilla(TORRE1, Math.PI / 2);
const ENR3 = orilla(TORRE2, Math.PI / 2);

export const NIVEL_2: NivelDef = {
  numero: 2,
  nombre: "Bosque de Algodón",
  meta: "Rescata a Brisa",
  tema: "otono",
  inicio: { x: 0, y: 0, z: 4 },
  plataformas: [
    CLARO, // 0
    TERRAZA, // 1
    { x: 0, y: 6, z: -24, w: 5, d: 5, tipo: "pasto" }, // 2
    { x: 0, y: 6, z: -30.5, w: 3.6, d: 3.6, tipo: "movil", mueve: { dx: 7, vel: 0.16 } }, // 3
    { x: 7, y: 6, z: -38, w: 6, d: 6, tipo: "pasto" }, // 4
    PELOTA, // 5
    { x: 7, y: 6.3, z: -63, w: 3.2, d: 10, forma: "caja", tipo: "puente", alto: 0.7 }, // 6
    BALDOSAS, // 7
    TORRE1, // 8
    TORRE2, // 9
    { x: 7, y: 15, z: -102.5, w: 6, d: 6, tipo: "pasto" }, // 10
    { x: 6, y: 15, z: -108, w: 3.6, d: 3.6, tipo: "cae" }, // 11
    { x: 3, y: 15.4, z: -113, w: 3.6, d: 3.6, tipo: "cae" }, // 12
    MIRADOR, // 13
    { x: 0, y: 15, z: -134, w: 3.2, d: 9.4, forma: "caja", tipo: "puente", alto: 0.7 }, // 14
    { x: 0, y: 15, z: -216, w: 28, d: 28, tipo: "pasto", alto: 3.4, flores: 0.6 }, // 15 arena
    COPA, // 16 (secreta)
    // islita lateral de la nube rebote (corazón y monedas)
    { x: -8.5, y: 15, z: -120, w: 2.8, d: 2.8, tipo: "rebote" }, // 17
    { x: -14, y: 21, z: -123, w: 4.5, d: 4.5, tipo: "pasto" }, // 18
    // G. el Valle del Viento
    { x: 0, y: 15, z: -148, w: 12, d: 16, tipo: "pasto", alto: 3.4 }, // 19 pradera ventosa
    { x: 0, y: 15, z: -161, w: 4, d: 4, tipo: "pasto" }, // 20
    { x: -3, y: 15, z: -167.5, w: 3.6, d: 3.6, tipo: "cae" }, // 21
    { x: 1, y: 15, z: -174, w: 4, d: 4, tipo: "pasto" }, // 22
    { x: 0, y: 15, z: -185, w: 14, d: 12, tipo: "pasto", alto: 3 }, // 23 prado de los Champis
    { x: 0, y: 15, z: -196.5, w: 3.2, d: 11, forma: "caja", tipo: "puente", alto: 0.7 }, // 24
  ],
  monedas: [
    ...linea({ x: 0, y: 0, z: -2 }, { x: 0, y: 0, z: -6 }, 3),
    ...anillo({ x: -5, y: 0, z: 3 }, 1.6, 6),
    ...linea({ x: ENR1.x, y: 1.5, z: ENR1.z + 0.6 }, { x: ENR1.x, y: 4.5, z: ENR1.z + 0.6 }, 3),
    ...linea({ x: -3, y: 6, z: -12 }, { x: 3, y: 6, z: -12 }, 4),
    ...arco({ x: 0, y: 6, z: -18.5 }, { x: 0, y: 6, z: -22 }, 3, 1.8),
    ...linea({ x: 1, y: 6, z: -30.5 }, { x: 6, y: 6, z: -30.5 }, 4),
    ...anillo({ x: 7, y: 6, z: -38 }, 1.5, 6),
    ...linea({ x: 2, y: 6, z: -47 }, { x: 12, y: 6, z: -47 }, 5),
    ...linea({ x: 7, y: 6.3, z: -59.5 }, { x: 7, y: 6.3, z: -66.5 }, 4),
    ...linea({ x: ENR2.x, y: 7.5, z: ENR2.z + 0.6 }, { x: ENR2.x, y: 10.5, z: ENR2.z + 0.6 }, 3),
    ...linea({ x: ENR3.x, y: 13.5, z: ENR3.z + 0.6 }, { x: ENR3.x, y: 16.5, z: ENR3.z + 0.6 }, 3),
    ...linea({ x: 4, y: 12.3, z: -86 }, { x: 10, y: 12.3, z: -86 }, 4),
    ...arco({ x: 7, y: 18.3, z: -97.5 }, { x: 7, y: 15, z: -101 }, 4, 1.5),
    ...anillo({ x: 30, y: 21, z: -96 }, 1.6, 8),
    ...linea({ x: -8.5, y: 16.5, z: -120 }, { x: -8.5, y: 19.5, z: -120 }, 3),
    ...linea({ x: -3, y: 15, z: -121 }, { x: 3, y: 15, z: -121 }, 4),
    ...linea({ x: 0, y: 15, z: -130.5 }, { x: 0, y: 15, z: -137.5 }, 4),
    ...linea({ x: -3, y: 15, z: -143 }, { x: -3, y: 15, z: -153 }, 5),
    ...arco({ x: 0, y: 15, z: -156.5 }, { x: 0, y: 15, z: -160 }, 3, 1.6),
    ...arco({ x: 0, y: 15, z: -162.5 }, { x: -3, y: 15, z: -166.5 }, 3, 1.6),
    ...arco({ x: -3, y: 15, z: -168.5 }, { x: 1, y: 15, z: -173 }, 3, 1.6),
    ...anillo({ x: 0, y: 15, z: -185 }, 2.2, 8),
    ...linea({ x: 0, y: 15, z: -193 }, { x: 0, y: 15, z: -200 }, 4),
  ],
  cristales: [
    { x: 7, y: 6.4, z: -52, nombre: "Cristal del gol", oculto: "gol" },
    { x: 7, y: 6.7, z: -77, nombre: "Cristal de la melodía", oculto: "baldosas" },
    { x: 0, y: 15, z: -216, nombre: "Cristal del Sargento", oculto: "jefe" },
    { x: 2.4, y: 15, z: -175.4, nombre: "Cristal del ventarrón" },
    { x: 30.5, y: 21, z: -98, nombre: "Cristal de la copa" },
    { x: -14.5, y: 21, z: -124, nombre: "Cristal del rebote" },
  ],
  nubotines: [
    { x: 7, y: 0, z: -3, nombre: "Ramita" },
    { x: -3.5, y: 6, z: -14, nombre: "Musgo" },
    { x: 12, y: 6.3, z: -73.5, nombre: "Piña" },
    { x: 28, y: 21, z: -94, nombre: "Bellota" },
    { x: -4.5, y: 15, z: -125, nombre: "Hojita" },
    { x: -4, y: 15, z: -188.5, nombre: "Remolino" },
  ],
  corazones: [
    { x: 4, y: 12.3, z: -88 },
    { x: -13, y: 21, z: -122 },
  ],
  cajas: [
    { x: -5.5, y: 0, z: -1.5, monedas: 3 },
    { x: 3, y: 6, z: -15, monedas: 3 },
    { x: 11.5, y: 6, z: -52, monedas: 3 },
    { x: 2, y: 6.3, z: -78, monedas: 4 },
    { x: 9, y: 18.3, z: -93, monedas: 3 },
    { x: 28.5, y: 21, z: -98.5, monedas: 5 },
    { x: 2, y: 15, z: -127, corazon: true },
    { x: 4, y: 15, z: -153, monedas: 4 },
    { x: 4.5, y: 15, z: -182, corazon: true },
  ],
  marcas: [],
  banderas: [
    { x: 11, y: 6, z: -46.5 },
    { x: 4.5, y: 18.3, z: -92 },
    { x: 3.5, y: 15, z: -119.5 },
    { x: -4, y: 15, z: -180.5 },
  ],
  letreros: [
    { x: 3, y: 0, z: 2, titulo: "Bosque de Algodón", texto: "Brisa está encerrada al fondo del bosque. ¡Las terrazas son altas: habrá que trepar!", teclas: ["WASD / flechas"] },
    { x: 2.6, y: 0, z: -5.6, titulo: "Enredaderas", texto: "Camina contra la enredadera para agarrarte. Empuja hacia el muro para subir; salta para soltarte.", teclas: ["Hacia el muro = subir", "Espacio = soltarse"] },
    { x: -1.4, y: 6, z: -23.2, titulo: "Plataforma viajera", texto: "Va y viene. Súbete cuando esté cerca y bájate cuando llegue al otro lado.", teclas: ["Paciencia 😉"] },
    { x: 3.2, y: 6, z: -46, titulo: "¡Gol!", texto: "Patea la pelota hasta el arco (golpe o rodando). Si metes un gol, aparece un Cristal Arcoíris.", teclas: ["E = patear", "Shift + E = rodar"] },
    { x: 3, y: 6.3, z: -72.5, titulo: "Baldosas musicales", texto: "Pisa una baldosa para empezar. Mira las luces y repite la melodía pisando las baldosas en orden. ¡Tres rondas!", teclas: ["Pisar = tocar"] },
    { x: 10.6, y: 6.3, z: -80, titulo: "La torre", texto: "Dos enredaderas seguidas hasta la cima. ¡Cuidado con los Nubarrones del medio!", teclas: [] },
    { x: 10.5, y: 18.3, z: -92.5, titulo: "Cañón de nube", texto: "Este cañón apunta a la copa del Árbol Gigante…", teclas: ["Camina adentro"] },
    { x: -3, y: 15, z: -142.5, titulo: "Ventarrones", texto: "Cuando los molinetes giran rápido, el viento sopla de lado. Camina en contra, o espera la calma para saltar.", teclas: ["Mira los molinetes"] },
    { x: 3, y: 15, z: -143, titulo: "Escudero", texto: "Su escudo para los golpes de frente. Pégale por la espalda, con el giro o la bomba… ¡o salta encima!", teclas: ["Shift + E = giro"] },
    { x: -2.5, y: 15, z: -189, titulo: "¡Cuidado!", texto: "Adelante está el Sargento Ventisca: salta sus plumas, corre contra su soplido y, cuando se clave en el suelo tras la picada, ¡pégale!", teclas: ["Saltar plumas", "Golpe / bomba"] },
  ],
  enemigos: [
    { tipo: "champi", x: 1, y: 6, z: -11 },
    { tipo: "pajarin", x: 7, y: 6, z: -38 },
    { tipo: "nubarron", x: 4, y: 6, z: -52, radio: 2.5 },
    { tipo: "chispin", x: 7, y: 6.3, z: -60, hasta: { x: 7, z: -66 } },
    { tipo: "nubarron", x: 7, y: 12.3, z: -84, radio: 2 },
    { tipo: "erizo", x: 9, y: 12.3, z: -87.5 },
    { tipo: "granicero", x: 5, y: 18.3, z: -95.5 },
    { tipo: "chispin", x: -2, y: 15, z: -124, hasta: { x: 3, z: -126.5 } },
    { tipo: "escudero", x: -1, y: 15, z: -150 },
    { tipo: "nubarron", x: 3, y: 15, z: -145, radio: 2 },
    { tipo: "pajarin", x: 1, y: 15, z: -174, color: 0xffd08a },
    { tipo: "champi", x: -3.5, y: 15, z: -184 },
    { tipo: "champi", x: 3.5, y: 15, z: -187.5, color: 0xffa64a },
    { tipo: "erizo", x: 0, y: 15, z: -183 },
  ],
  arboles: [
    { x: -7.6, y: 0, z: -4.5 },
    { x: 8.5, y: 0, z: 3 },
    { x: -4, y: 0, z: -6.5 },
    { x: 6, y: 0, z: 6 },
    { x: -8.6, y: 0, z: 0.8 },
    { x: -4, y: 6, z: -10 },
    { x: 4.5, y: 6, z: -11 },
    { x: 1.5, y: 6, z: -25 },
    { x: 13, y: 6, z: -50 },
    { x: 0.5, y: 6, z: -51 },
    { x: 12, y: 6.3, z: -79 },
    { x: 2, y: 6.3, z: -74 },
    { x: 10.5, y: 12.3, z: -85 },
    { x: 27.5, y: 21, z: -97.5 },
    { x: 5.5, y: 15, z: -125.5 },
    { x: -9.5, y: 15, z: -218.5 },
    { x: 10, y: 15, z: -224.5 },
    { x: 3.5, y: 15, z: -152.5 },
    { x: -4.5, y: 15, z: -146.5 },
    { x: 4.5, y: 15, z: -188.5 },
  ],
  casas: [
    { x: -6, y: 0, z: 4.5, techo: 0xb9eb94, giro: 0.4 },
    { x: 6, y: 0, z: -0.5, techo: 0xffc4dd, giro: -0.4 },
  ],
  arena: { x: 0, y: 15, z: -216, radio: 13, jefe: "Sargento Ventisca", estilo: 2, tipo: "ventisca" },
  amigo: { x: 0, y: 15, z: -227, nombre: "Brisa" },
  final: ["¡Cinnabot! ¡Qué alto trepaste para encontrarme!", "Escuché al Sargento decir que Gotita está en el Lago del Rocío…", "¡Vamos! Yo conozco un atajo por las nubes."],
  enredaderas: [
    { x: ENR1.x, y: 0, z: ENR1.z, alto: 6, giro: ENR1.giro },
    { x: ENR2.x, y: 6.3, z: ENR2.z, alto: 6, giro: ENR2.giro },
    { x: ENR3.x, y: 12.3, z: ENR3.z, alto: 6, giro: ENR3.giro },
  ],
  arcos: [{ x: 7, y: 6, z: -55, giro: 0, cristal: 0 }],
  baldosas: [{ x: 7, y: 6.3, z: -77, cristal: 1 }],
  pelotas: [
    { x: 7, y: 6, z: -49 },
    { x: -2, y: 0, z: 1, color: 0xeaf6ff },
  ],
  canones: [
    { x: 10, y: 18.3, z: -96, hacia: { x: 30, y: 21, z: -95 }, alto: 4, dur: 1.5 },
    { x: 33, y: 21, z: -96.5, hacia: { x: 7, y: 15, z: -102.5 }, alto: 4, dur: 1.6 },
  ],
  arcoiris: [],
  ventarrones: [
    { x: 0, y: 15, z: -148, w: 12, d: 14, dir: Math.PI / 2, fuerza: 3.8, sopla: 2.4, calma: 1.6, fase: 1 },
    { x: -1, y: 15, z: -167.5, w: 12, d: 18, dir: -Math.PI / 2, fuerza: 5, sopla: 1.8, calma: 2.2 },
  ],
};
