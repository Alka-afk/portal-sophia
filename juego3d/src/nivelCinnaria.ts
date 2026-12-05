/**
 * Cinnaria por dentro: la ciudad de Cinnabot como un lugar para visitar (no un nivel). Se entra desde el
 * botón «Cinnaria» del mapa o del título. Ahí viven los amigos que ya rescataste (en ronda, en la plaza) y
 * los Nubotines que liberaste (paseando por las calles); los que faltan esperan en su lugar con un «?».
 * La ciudad está gris porque el Capitán Trueno se llevó el Cristal, y recupera su color con cada amigo.
 *
 * Aquí está lo que no se dibuja: el avance guardado, los amigos y sus frases, y los objetos de la visita
 * (letreros, cañones, pelotas y la Puerta Estrella para volver). Lo que se dibuja está en visitaCinnaria.ts.
 * Las posiciones se eligieron libres de casas y árboles (lo revisa la prueba 26).
 */
import { aJuego } from "./sueloCinnaria";
import type { NivelDef, P3 } from "./tipos";

/** Los ocho amigos, uno por reino (el mismo orden de los reinos), con su color. */
export const AMIGOS = [
  { nombre: "Copito", color: 0xffffff, frase: "¡Gracias por sacarme de esa jaula! Desde aquí arriba se ve toda la Pradera Pompón." },
  { nombre: "Brisa", color: 0xb8f0d8, frase: "Extraño los árboles gigantes… pero en Cinnaria el viento huele a algodón de azúcar." },
  { nombre: "Gotita", color: 0x9fd3ff, frase: "¡Me encanta la fuente de la plaza! Me recuerda al Lago del Rocío." },
  { nombre: "Pompón", color: 0xffb8d9, frase: "Por fin dejé de tiritar. ¿Sabías que desde el palacio se ven las Cumbres Escarcha?" },
  { nombre: "Lucero", color: 0xfff09a, frase: "Cuando volvamos todos, ¡haremos una fiesta con luces en la plaza!" },
  { nombre: "Ascua", color: 0xffb08a, frase: "Uf, aquí no hay lava. Igual extraño un poquito el calorcito del volcán." },
  { nombre: "Nébula", color: 0xc8b8ff, frase: "De noche cuento las estrellas desde la terraza del palacio. ¡Ya llevo mil!" },
  { nombre: "Kumo", color: 0xffc8dc, frase: "Planté un cerezo en el jardín de arriba. ¡Ve a verlo cuando florezca!" },
];

/** Lo que se ha rescatado (se arma en main.ts con lo guardado en el navegador). */
export interface AvanceCinnaria {
  /** Por reino: ¿ya rescataste a su amigo? */
  amigos: boolean[];
  /** Por reino: ¿ya llegaste a ese reino? (si no, el amigo que falta no se nombra) */
  abiertos: boolean[];
  /** Nombres de los reinos (para decir dónde sigue atrapado cada uno). */
  reinos: string[];
  /** Cuántos Nubotines has liberado (en total). */
  nubotines: number;
  /** Cuántos cristales distintos has juntado en los niveles (para la Máquina de la Suerte: canje.ts). */
  cristales: number;
}

/* ---------------- Nubotines liberados (se guardan en el navegador) ---------------- */
const CLAVE_NUBOTINES = "reino:nubotines";
/** Guarda que se liberó un Nubotín (por nivel y nombre: rescatarlo otra vez no cuenta doble). */
export function guardarNubotin(nivel: string, nombre: string) {
  try {
    const todo = JSON.parse(localStorage.getItem(CLAVE_NUBOTINES) ?? "{}") as Record<string, string[]>;
    const lista = new Set(todo[nivel] ?? []);
    lista.add(nombre);
    todo[nivel] = [...lista];
    localStorage.setItem(CLAVE_NUBOTINES, JSON.stringify(todo));
  } catch {
    /* sin almacenamiento */
  }
}
/**
 * Cuántos Nubotines se han liberado. Antes de que se guardaran uno por uno, solo se sabía si se habían
 * rescatado todos los de un nivel (la misión «nubotines»): esos niveles cuentan completos.
 */
export function nubotinesLiberados(niveles: { nombre: string; nubotines: unknown[] }[]): number {
  let total = 0;
  try {
    const todo = JSON.parse(localStorage.getItem(CLAVE_NUBOTINES) ?? "{}") as Record<string, string[]>;
    for (const n of niveles) {
      const sueltos = todo[n.nombre]?.length ?? 0;
      const misiones = JSON.parse(localStorage.getItem(`reino:misiones:${n.nombre}`) ?? "[]") as string[];
      total += misiones.includes("nubotines") ? n.nubotines.length : Math.min(sueltos, n.nubotines.length);
    }
  } catch {
    /* sin almacenamiento */
  }
  return total;
}

/* ---------------- los lugares de la visita (en coordenadas de Cinnaria: ver sueloCinnaria.ts) ---------------- */
/** Dónde está cada cosa: [x, z, altura del suelo] relativos a Cinnaria. */
export const LUGARES_CINNARIA = {
  inicio: [4, 31, 0.3],
  /** Centro y radio de la ronda de los amigos (en la plaza). */
  ronda: [2, 27, 0.3],
  radioRonda: 1.75,
  puerta: [16, 20, 0.3],
  /** La Máquina de la Suerte (maquina.ts), al norte de la plaza, de frente a la plaza. */
  maquina: [6, 10.5, 0.3],
  bienvenida: [7.5, 31, 0.3],
  /** Al final de la escalera del palacio (le falta el último tramo): un cañón sube a la terraza. */
  canonPalacio: [-9.5, -2, 5.65],
  destinoPalacio: [-9, -12, 11],
  letreroCristal: [-20, -31, 11],
  /** Abajo, en el lóbulo del lago: un cañón para volver a la isla grande. */
  canonLobulo: [76, 32, -7],
  destinoLobulo: [56.7, 4.7, 0],
  letreroLobulo: [74, 35, -7],
  pelotas: [
    [9, 15, 0.3],
    [-1, 21, 0.3],
    [14, 17, 0.3],
  ],
} as const;

/** Un punto de un lugar, en coordenadas del juego. */
export function lugar(p: readonly [number, number, number]): P3 {
  const r = aJuego(p[0], p[1], p[2]);
  return { x: r.x, y: r.y, z: r.z };
}

/** Los puntos de un arco de cañón (para dejar monedas en el camino). */
function monedasEnArco(a: P3, b: P3, alto: number, n: number): P3[] {
  const out: P3[] = [];
  for (let k = 1; k <= n; k++) {
    const t = 0.15 + (k / (n + 1)) * 0.7;
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + 1.5 + (b.y - a.y) * t + 4 * alto * t * (1 - t), z: a.z + (b.z - a.z) * t });
  }
  return out;
}

/** La visita a Cinnaria como «nivel» del juego (sin enemigos, sin cristales y sin perder vidas). */
export function nivelCinnaria(avance: AvanceCinnaria): NivelDef {
  const L = LUGARES_CINNARIA;
  const amigos = avance.amigos.filter(Boolean).length;
  const canonPal = lugar(L.canonPalacio),
    destPal = lugar(L.destinoPalacio);
  const canonLob = lugar(L.canonLobulo),
    destLob = lugar(L.destinoLobulo);
  const ALTO_PAL = 7,
    ALTO_LOB = 22;
  const bien = lugar(L.bienvenida);
  const cristal = lugar(L.letreroCristal);
  const lob = lugar(L.letreroLobulo);
  const puerta = lugar(L.puerta);
  return {
    numero: 0,
    nombre: "Cinnaria",
    meta: "Visita a tus amigos",
    inicio: lugar(L.inicio),
    plataformas: [],
    monedas: [...monedasEnArco(canonPal, destPal, ALTO_PAL, 7), ...monedasEnArco(canonLob, destLob, ALTO_LOB, 10)],
    cristales: [],
    nubotines: [],
    corazones: [],
    cajas: [],
    marcas: [],
    banderas: [],
    letreros: [
      {
        ...bien,
        titulo: "Cinnaria",
        texto:
          amigos === 0
            ? "¡Bienvenido a casa! Aquí vendrán los amigos que rescates. La ciudad está gris desde que se llevaron el Cristal… cada amigo que vuelva le devolverá un poco de color."
            : `¡Bienvenido a casa! Ya volvieron ${amigos} de 8 amigos y ${avance.nubotines} Nubotines. Con cada amigo, Cinnaria recupera un poco de su color.`,
        teclas: ["Al fondo de la plaza: la Máquina de la Suerte"],
      },
      { ...cristal, titulo: "El Cristal de Cinnaria", texto: "Aquí arriba flotaba el Cristal, el poder oculto de la ciudad. El Capitán Trueno se lo llevó al Barón Granizo… ¡algún día lo traeremos de vuelta!" },
      { ...lob, titulo: "El lago", texto: "El cañón te devuelve a la ciudad. ¡Pasa por las monedas!" },
      { ...puerta, x: puerta.x + 2.2, z: puerta.z + 1.2, titulo: "Volver a la aventura", texto: "La Puerta Estrella te lleva al último nivel al que llegaste." },
    ],
    enemigos: [],
    arboles: [],
    casas: [],
    puerta,
    canones: [
      { ...canonPal, hacia: destPal, alto: ALTO_PAL, dur: 1.5 },
      { ...canonLob, hacia: destLob, alto: ALTO_LOB, dur: 2.4 },
    ],
    pelotas: L.pelotas.map((p, k) => ({ ...lugar(p), color: [0xff9ec8, 0x8ec8ff, 0xffe08a][k] })),
    cinnaria: avance,
  };
}
