/**
 * Capítulo 1 · Pradera Pompón.
 * El pueblo de Cinnabot amaneció gris: el Barón Granizo se llevó a sus amigos. El primero, Copito, está
 * encerrado al final de la pradera, vigilado por el Capitán Trueno.
 *
 * Recorrido (de abajo hacia arriba en la pantalla = hacia −z):
 *   A. Pueblo Pompón (inicio): moverse, saltar, golpear la primera jaula.
 *   B. Islitas: saltos cortos y el primer hueco que pide PLANEAR.
 *   C. Prado de los Nubarrones (bandera 1). A un lado, terrazas altas (VOLTERETA) con un Nubotín.
 *   E. Puente de los Chispines → claro del GIRO. Al este, el cristal del SALTO LARGO.
 *   F. Plataforma que va y viene.
 *   G. Campo de los Graniceros (bandera 2): la BOMBA DE NUBE rompe la caja grande y la marca X (cristal).
 *   H. Nube rebote y nubes que se caen; a un lado, el SALTO BOMBA lleva a un Nubotín escondido.
 *   I. Mirador (bandera 3) y puente a la arena del Capitán Trueno, donde espera Copito.
 *
 * Los movimientos básicos (saltar y planear) bastan para el camino principal; los avanzados abren secretos.
 */
import type { NivelDef, P3 } from "./tipos";

const M = 0.75; // altura de las monedas sobre el suelo

function linea(a: P3, b: P3, n: number): P3[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + M, z: a.z + (b.z - a.z) * t };
  });
}
function arco(a: P3, b: P3, n: number, alto: number): P3[] {
  return linea(a, b, n).map((p, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    return { ...p, y: p.y + 4 * alto * t * (1 - t) };
  });
}
function anillo(c: P3, r: number, n: number): P3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: c.x + Math.cos(a) * r, y: c.y + M, z: c.z + Math.sin(a) * r };
  });
}

export const NIVEL_1: NivelDef = {
  numero: 1,
  nombre: "Pradera Pompón",
  meta: "Rescata a Copito",
  inicio: { x: 0, y: 0, z: 3.5 },
  plataformas: [
    // A. Pueblo Pompón
    { x: 0, y: 0, z: 0, w: 22, d: 18, tipo: "pasto", alto: 3 },
    // B. islitas
    { x: 0, y: 0, z: -13.5, w: 5, d: 5, tipo: "nube" },
    { x: 3, y: 0.6, z: -19, w: 4.5, d: 4.5, tipo: "nube" },
    { x: 0, y: 1.2, z: -24.5, w: 5, d: 5, tipo: "pasto" },
    // C. prado de los Nubarrones
    { x: 1, y: 1.2, z: -40.5, w: 17, d: 14, tipo: "pasto", alto: 2.6 },
    // D. terrazas (opcional: voltereta)
    { x: -10, y: 2.2, z: -50, w: 6, d: 6, tipo: "pasto" },
    { x: -12.5, y: 5.4, z: -57, w: 5, d: 5, tipo: "pasto" },
    // E. puente de los Chispines y claro del giro
    { x: 2, y: 1.5, z: -57.75, w: 3.2, d: 16.5, forma: "caja", tipo: "puente", alto: 0.7 },
    { x: 4, y: 1.5, z: -73, w: 14, d: 12, tipo: "pasto", alto: 2.4 },
    // islita del cristal del salto largo
    { x: 25, y: 0.6, z: -73, w: 4.5, d: 4.5, tipo: "nube" },
    // F. plataforma que va y viene
    { x: 4, y: 1.5, z: -83.5, w: 3.6, d: 3.6, forma: "caja", tipo: "movil", alto: 0.8, mueve: { dz: -6, vel: 0.22 } },
    // G. campo de los Graniceros
    { x: 0, y: 2, z: -100, w: 20, d: 16, tipo: "pasto", alto: 3 },
    // H. nube rebote, nubes que se caen y el mirador lateral
    { x: 0, y: 2.3, z: -111, w: 2.8, d: 2.8, tipo: "rebote" },
    { x: 0, y: 7.5, z: -116, w: 3.6, d: 3.6, tipo: "cae" },
    { x: -3, y: 7.5, z: -121.5, w: 3.6, d: 3.6, tipo: "cae" },
    { x: 0.5, y: 8, z: -127, w: 3.6, d: 3.6, tipo: "cae" },
    { x: 6.5, y: 7.5, z: -121, w: 4.5, d: 4.5, tipo: "nube" },
    { x: 9.5, y: 11.1, z: -125, w: 4, d: 4, tipo: "pasto" },
    // I. mirador y puente a la arena
    { x: 0, y: 8, z: -135, w: 14, d: 12, tipo: "pasto", alto: 2.6 },
    { x: 0, y: 8, z: -145.5, w: 3.2, d: 9.4, forma: "caja", tipo: "puente", alto: 0.7 },
    // J. arena del Capitán Trueno
    { x: 0, y: 8, z: -164, w: 28, d: 28, tipo: "nube", alto: 3.4, flores: 0.25 },
  ],
  monedas: [
    ...linea({ x: 0, y: 0, z: -2 }, { x: 0, y: 0, z: -8 }, 4),
    ...anillo({ x: -3, y: 0, z: 5 }, 1.6, 6),
    ...linea({ x: 0, y: 0, z: -12.5 }, { x: 0, y: 0, z: -14.5 }, 2),
    ...linea({ x: 3, y: 0.6, z: -18 }, { x: 3, y: 0.6, z: -20 }, 2),
    ...arco({ x: 0.2, y: 1.2, z: -28 }, { x: 0.8, y: 1.2, z: -34 }, 5, 2.2),
    ...linea({ x: -4, y: 1.2, z: -38 }, { x: 4, y: 1.2, z: -38 }, 5),
    ...linea({ x: 2, y: 1.5, z: -51 }, { x: 2, y: 1.5, z: -64 }, 6),
    ...linea({ x: -14, y: 5.4, z: -56 }, { x: -11, y: 5.4, z: -56 }, 3),
    ...anillo({ x: 4, y: 1.5, z: -73 }, 3, 8),
    ...arco({ x: 12, y: 1.5, z: -73 }, { x: 22.5, y: 0.6, z: -73 }, 6, 2.6),
    ...linea({ x: 4, y: 1.5, z: -82 }, { x: 4, y: 1.5, z: -89 }, 4),
    ...linea({ x: -6, y: 2, z: -96 }, { x: 6, y: 2, z: -96 }, 5),
    ...linea({ x: 0, y: 2.3, z: -111 }, { x: 0, y: 6.5, z: -111 }, 4),
    ...linea({ x: 6.5, y: 7.5, z: -120 }, { x: 6.5, y: 7.5, z: -122 }, 2),
    ...linea({ x: -4, y: 8, z: -133 }, { x: 4, y: 8, z: -133 }, 5),
    ...linea({ x: 0, y: 8, z: -142 }, { x: 0, y: 8, z: -149 }, 4),
  ],
  cristales: [
    { x: 25, y: 1.8, z: -73, nombre: "Cristal del salto largo" },
    { x: 5, y: 2, z: -102, nombre: "Cristal escondido", oculto: "marca" },
    { x: 0, y: 8, z: -164, nombre: "Cristal del Capitán", oculto: "jefe" },
  ],
  nubotines: [
    { x: 7.5, y: 0, z: -5.5, nombre: "Pipo" },
    { x: -12.5, y: 5.4, z: -58, nombre: "Nieve" },
    { x: -8.6, y: 2, z: -102, nombre: "Bombón" },
    { x: 9.5, y: 11.1, z: -125.3, nombre: "Lunita" },
    { x: -4.5, y: 8, z: -139.2, nombre: "Tofu" },
  ],
  corazones: [
    { x: 0, y: 1.5, z: -77 },
    { x: 4.5, y: 8, z: -137.5 },
  ],
  cajas: [
    { x: -5.5, y: 1.2, z: -42, monedas: 3 },
    { x: -6.6, y: 1.2, z: -43.2, monedas: 3 },
    { x: -4.6, y: 1.2, z: -43.6, corazon: true },
    { x: 8.5, y: 1.5, z: -76, monedas: 4 },
    { x: -2, y: 2, z: -98, grande: true, monedas: 8 },
    { x: 7.5, y: 2, z: -95.5, monedas: 3 },
    { x: 3.5, y: 8, z: -138.5, monedas: 3 },
  ],
  marcas: [{ x: 5, y: 2, z: -102, cristal: 1 }],
  banderas: [
    { x: 6.5, y: 1.2, z: -35.8 },
    { x: -3.5, y: 2, z: -93.8 },
    { x: 3.5, y: 8, z: -130.6 },
  ],
  letreros: [
    { x: 2.6, y: 0, z: 1.4, titulo: "¡Arriba, Cinnabot!", texto: "Muévete por el pueblo y salta. ¡Tus patitas nuevas corren muy bien!", teclas: ["WASD / flechas", "Espacio = saltar"] },
    { x: 4.6, y: 0, z: -6.2, titulo: "Un Nubotín encerrado", texto: "Golpea la jaula para liberarlo. ¡Hay 5 Nubotines escondidos en la pradera!", teclas: ["J o clic = golpe"] },
    { x: 1.8, y: 1.2, z: -25.6, titulo: "Orejas hélice", texto: "Mantén SALTAR en el aire: tus orejas giran y planeas un ratito. ¡Las chispas de abajo dañan a los enemigos!", teclas: ["Mantén Espacio"] },
    { x: -3.8, y: 1.2, z: -35.6, titulo: "Nubarrones", texto: "Los soldados del Barón Granizo. Písalos desde arriba o dales un golpe.", teclas: ["Saltar encima", "J = golpe"] },
    { x: -8.4, y: 2.2, z: -49.2, titulo: "Voltereta", texto: "Quieto, agáchate y salta: una voltereta hacia atrás altísima. ¡Úsala para subir la terraza!", teclas: ["Shift + Espacio"] },
    { x: 3.8, y: 1.2, z: -45.8, titulo: "Chispines", texto: "¡Pinchan! No los pises: golpéalos, gíralos o planea encima de ellos.", teclas: ["J = golpe"] },
    { x: -0.8, y: 1.5, z: -69.4, titulo: "Giro", texto: "Mantén GOLPE y suelta: Cinnabot gira y barre todo a su alrededor. En el aire te eleva un poquito.", teclas: ["Mantén J y suelta"] },
    { x: 9.6, y: 1.5, z: -70.2, titulo: "Salto largo", texto: "Corre, agáchate y salta para llegar lejísimos. Esa islita del este tiene un Cristal Arcoíris…", teclas: ["Correr + Shift + Espacio"] },
    { x: 2.2, y: 2, z: -94.6, titulo: "Bomba de nube", texto: "En el aire, agáchate: caes con fuerza. Rompe cajas grandes, aplasta enemigos y revela las marcas X.", teclas: ["En el aire: Shift"] },
    { x: 5.6, y: 7.5, z: -120, titulo: "Salto bomba", texto: "Haz una Bomba de nube y salta justo al caer: ¡el salto más alto de todos!", teclas: ["Bomba → Espacio al caer"] },
    { x: -1.6, y: 8, z: -139.6, titulo: "¡Cuidado!", texto: "Adelante duerme el Capitán Trueno. Salta sus ondas y pégale cuando quede mareado.", teclas: ["Saltar las ondas", "Golpe / bomba"] },
  ],
  enemigos: [
    { tipo: "nubarron", x: 3.5, y: 1.2, z: -41, radio: 3 },
    { tipo: "nubarron", x: -2, y: 1.2, z: -44.5, radio: 2.5 },
    { tipo: "chispin", x: 2, y: 1.5, z: -53, hasta: { x: 2, z: -63 } },
    { tipo: "nubarron", x: 6.5, y: 1.5, z: -74.5, radio: 1.6 },
    { tipo: "nubarron", x: 8.2, y: 1.5, z: -72.6, radio: 1.4 },
    { tipo: "nubarron", x: 4.6, y: 1.5, z: -76.6, radio: 1.4 },
    { tipo: "granicero", x: -5.5, y: 2, z: -105 },
    { tipo: "granicero", x: 6.5, y: 2, z: -105.5 },
    { tipo: "nubarron", x: 0, y: 2, z: -103, radio: 3 },
    { tipo: "chispin", x: -1, y: 8, z: -132.5, hasta: { x: 4, z: -136.8 } },
  ],
  arboles: [
    { x: 9.6, y: 0, z: -1.5 },
    { x: -8.8, y: 0, z: -0.8 },
    { x: 8.4, y: 0, z: 4.6 },
    { x: -2.2, y: 0, z: -6.4 },
    { x: 1.2, y: 1.2, z: -24.6 },
    { x: 7.5, y: 1.2, z: -43 },
    { x: -5.5, y: 1.2, z: -38.6 },
    { x: 6.2, y: 1.2, z: -45.2 },
    { x: -11.5, y: 2.2, z: -51.4 },
    { x: 0.2, y: 1.5, z: -68.8 },
    { x: 9.2, y: 1.5, z: -75.6 },
    { x: -1.2, y: 1.5, z: -75.5 },
    { x: -8, y: 2, z: -97.5 },
    { x: 8.5, y: 2, z: -100.5 },
    { x: -2.5, y: 2, z: -106 },
    { x: 10.5, y: 11.1, z: -124 },
    { x: 5.2, y: 8, z: -133.6 },
    { x: -5, y: 8, z: -132.2 },
    { x: -9.5, y: 8, z: -160 },
    { x: 9.8, y: 8, z: -168 },
  ],
  casas: [
    { x: -6, y: 0, z: 3, techo: 0x9cc4ff, giro: 0.4 },
    { x: 6.5, y: 0, z: 1.2, techo: 0xffb8d9, giro: -0.4 },
    { x: -5.4, y: 0, z: -3.4, techo: 0xc8b6ff, giro: 0.15 },
    { x: -4.2, y: 8, z: -136.4, techo: 0xffd6a0, giro: 0.1 },
  ],
  arena: { x: 0, y: 8, z: -164, radio: 13, jefe: "Capitán Trueno" },
  amigo: { x: 0, y: 8, z: -175, nombre: "Copito" },
};
