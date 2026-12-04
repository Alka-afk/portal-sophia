/**
 * Ambientación de cada capítulo: colores del cielo, la luz, el pasto, la roca, los árboles y las flores, y
 * qué cosas flotan en el aire. El juego elige el tema del capítulo antes de armar el mundo (`usarTema`) y
 * cada parte (cielo, islas, pradera, nubes) lee de `tema`.
 *
 *  - primavera (capítulo 1, Pradera Pompón): pastel, cielo azul y pétalos.
 *  - otono (capítulo 2, Bosque de Algodón): árboles naranjos y dorados, luz de tarde y hojas que caen.
 *  - atardecer (capítulo 3, Lago del Rocío): cielo rosado y violeta, pasto menta, luciérnagas y cristales.
 */
export type NombreTema = "primavera" | "otono" | "atardecer";
export type Ambiente = "petalos" | "hojas" | "luciernagas";
export type Adorno = "hongoGrande" | "farol" | "cristales" | "juncos" | "tronco";

export interface Tema {
  cielo: { arriba: number; medio: number; horizonte: number; abajo: number };
  niebla: number;
  sol: { color: number; intensidad: number };
  relleno: { cielo: number; suelo: number; intensidad: number };
  borde: number;
  pasto: { centro: number; orilla: number; lado: number; hoja: number; punta: number };
  roca: { musgo: number; piedra: number; crema: number; hondo: number };
  copas: number[];
  tronco: number;
  flores: number[];
  arbusto: [number, number, number];
  nubes: { luz: [number, number, number]; sombra: [number, number, number] };
  ambiente: Ambiente;
  /** Adornos que se reparten por las islas (además de flores, arbustos, piedras y hongos). */
  adornos: Adorno[];
}

export const TEMAS: Record<NombreTema, Tema> = {
  primavera: {
    cielo: { arriba: 0x3a86f5, medio: 0x8cc4ff, horizonte: 0xdcecff, abajo: 0x7fb0f2 },
    niebla: 0xcfe0ff,
    sol: { color: 0xffe6bf, intensidad: 2.7 },
    relleno: { cielo: 0xd2e6ff, suelo: 0x7fa860, intensidad: 0.42 },
    borde: 0xc8dcff,
    pasto: { centro: 0xb6ee8e, orilla: 0x84d06a, lado: 0x6cbf5a, hoja: 0x5fb85a, punta: 0xd0f6a0 },
    roca: { musgo: 0x9ee08a, piedra: 0xf6d9c6, crema: 0xfbe9d8, hondo: 0xc4b2ea },
    copas: [0xd3b4ff, 0xffb0d4, 0xffe27a, 0xffc4dd, 0xb9eb94],
    tronco: 0xc89a7c,
    flores: [0xff8fc0, 0xffd04a, 0xb99bff, 0xff7a7a, 0x8fc8ff, 0xffffff],
    arbusto: [0x9be08a, 0x86d47a, 0x6cbf6a],
    nubes: { luz: [1.0, 0.99, 0.97], sombra: [0.58, 0.67, 0.9] },
    ambiente: "petalos",
    adornos: ["farol"],
  },
  otono: {
    cielo: { arriba: 0x3f86de, medio: 0x9cc6ec, horizonte: 0xffd29e, abajo: 0xc8937a },
    niebla: 0xf0d9c0,
    sol: { color: 0xffc98a, intensidad: 2.8 },
    relleno: { cielo: 0xffe2c4, suelo: 0xa88a4a, intensidad: 0.45 },
    borde: 0xffd2a0,
    pasto: { centro: 0x93b35a, orilla: 0x7e9e4a, lado: 0x708f40, hoja: 0x5f8430, punta: 0xc4ad5c },
    roca: { musgo: 0xc9d878, piedra: 0xebc4a2, crema: 0xf6dfc4, hondo: 0xaf8fb8 },
    copas: [0xff9a52, 0xffc94a, 0xe8604c, 0xffb08f, 0xf3d465],
    tronco: 0xa8714f,
    flores: [0xff8a3d, 0xffd04a, 0xe8504a, 0xffffff, 0xc77dff],
    arbusto: [0xd9a84a, 0xbf9a3c, 0x9e8a34],
    nubes: { luz: [1.0, 0.92, 0.82], sombra: [0.66, 0.55, 0.66] },
    ambiente: "hojas",
    adornos: ["hongoGrande", "tronco", "farol"],
  },
  atardecer: {
    cielo: { arriba: 0x5b4fd0, medio: 0xb592e8, horizonte: 0xffb3c4, abajo: 0x7d6fd2 },
    niebla: 0xe2c4ea,
    sol: { color: 0xffae9a, intensidad: 2.3 },
    relleno: { cielo: 0xd9c4ff, suelo: 0x5fa89a, intensidad: 0.5 },
    borde: 0xffb0e0,
    pasto: { centro: 0xa6ecd0, orilla: 0x72d2b4, lado: 0x5cbfa4, hoja: 0x3fa88a, punta: 0xc8f8e0 },
    roca: { musgo: 0x8fdcc0, piedra: 0xddcaf2, crema: 0xf0e2ff, hondo: 0x8a86d8 },
    copas: [0x9fc8ff, 0xc8a8ff, 0xffb8e8, 0x8fe8e0, 0xf0b0ff],
    tronco: 0x9c84b8,
    flores: [0x8fc8ff, 0xb99bff, 0xffffff, 0xff9fd8, 0x7fe8d0],
    arbusto: [0x7fdcc0, 0x66c8ac, 0x52b098],
    nubes: { luz: [1.0, 0.9, 0.95], sombra: [0.56, 0.5, 0.82] },
    ambiente: "luciernagas",
    adornos: ["cristales", "juncos", "farol"],
  },
};

/** El tema que se está usando (lo fija el juego antes de armar el mundo). */
export let tema: Tema = TEMAS.primavera;
export function usarTema(nombre: NombreTema | undefined) {
  tema = TEMAS[nombre ?? "primavera"];
}
