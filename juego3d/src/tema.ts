/**
 * Los reinos: la ambientación de cada capítulo. Además de los colores (cielo, luz, pasto, roca, árboles,
 * flores y nubes), cada reino elige:
 *  - `fondo`: el decorado gigante de alrededor (ver reinos.ts): nubes con la Fortaleza Tormenta, árboles
 *    gigantes que atraviesan las nubes, un castillo en el cielo, montañas nevadas, arcoíris, un volcán o
 *    el espacio con planetas;
 *  - `isla`: de qué están hechas las islas: roca de caramelo, nieve con carámbanos, torres de ladrillo,
 *    roca volcánica con brasas o roca de cristal;
 *  - `arbol`: árboles de algodón, pinos nevados, árboles de brasa o árboles de cristal;
 *  - `ambiente`: lo que flota en el aire (pétalos, hojas, luciérnagas, nieve, brasas, estrellitas, chispas).
 * El juego elige el reino antes de armar el mundo (`usarTema`) y cada parte lee de `tema`.
 */
export type NombreTema = "primavera" | "otono" | "atardecer" | "nieve" | "castillo" | "volcan" | "estelar" | "oriente";
export type Ambiente = "petalos" | "hojas" | "luciernagas" | "nieve" | "brasas" | "estrellas" | "chispas";
export type Adorno = "hongoGrande" | "farol" | "cristales" | "juncos" | "tronco" | "munecoNieve" | "pinito" | "banderin" | "maceta" | "rocaBrasa" | "estrellita";
export type Fondo = "nubes" | "arboles" | "castillo" | "montanas" | "arcoiris" | "volcan" | "estrellas" | "templos";
export type EstiloIsla = "roca" | "nieve" | "ladrillo" | "lava" | "cristal";
export type EstiloArbol = "algodon" | "pino" | "brasa" | "cristal";

export interface Tema {
  /** Nombre del reino (se muestra al empezar el capítulo). */
  reino: string;
  cielo: { arriba: number; medio: number; horizonte: number; abajo: number };
  /** Cuánto se ven las estrellas en el cielo (0 = nada, 1 = noche estrellada). */
  estrellas: number;
  niebla: number;
  sol: { color: number; intensidad: number };
  relleno: { cielo: number; suelo: number; intensidad: number };
  borde: number;
  pasto: { centro: number; orilla: number; lado: number; hoja: number; punta: number };
  /** Cuánto pasto y cuántas flores (1 = pradera tupida). */
  pastoDensidad: number;
  floresDensidad: number;
  roca: { musgo: number; piedra: number; crema: number; hondo: number };
  /** Lo que brilla en las islas (carámbanos, brasas, cristales) y en los adornos. */
  brillo: number;
  /** Plataformas que no son islas de pasto (nubes, ascensores, nubes que caen). */
  plataforma: { tapa: number; nube: number };
  copas: number[];
  tronco: number;
  flores: number[];
  arbusto: [number, number, number];
  nubes: { luz: [number, number, number]; sombra: [number, number, number] };
  ambiente: Ambiente;
  adornos: Adorno[];
  fondo: Fondo;
  isla: EstiloIsla;
  arbol: EstiloArbol;
  /** Las islas grandes tienen cascada de agua, de lava o ninguna. */
  cascada: "agua" | "lava" | "ninguna";
  /** El mar de abajo: nubes, o lava que brilla bajo las nubes de ceniza. */
  mar: "nubes" | "lava";
}

const BASE = { estrellas: 0, pastoDensidad: 1, floresDensidad: 1, brillo: 0xbfa8ff, plataforma: { tapa: 0xeef0fd, nube: 0xffffff }, arbol: "algodon", cascada: "agua", mar: "nubes", isla: "roca" } as const;

export const TEMAS: Record<NombreTema, Tema> = {
  primavera: {
    ...BASE,
    reino: "Reino de las Nubes",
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
    fondo: "nubes",
  },
  otono: {
    ...BASE,
    reino: "Reino de los Árboles Gigantes",
    cielo: { arriba: 0x3f86de, medio: 0x9cc6ec, horizonte: 0xffd29e, abajo: 0xc8937a },
    niebla: 0xf0d9c0,
    sol: { color: 0xffc98a, intensidad: 2.8 },
    relleno: { cielo: 0xffe2c4, suelo: 0xa88a4a, intensidad: 0.45 },
    borde: 0xffd2a0,
    pasto: { centro: 0x93b35a, orilla: 0x7e9e4a, lado: 0x708f40, hoja: 0x5f8430, punta: 0xc4ad5c },
    roca: { musgo: 0xc9d878, piedra: 0xebc4a2, crema: 0xf6dfc4, hondo: 0xaf8fb8 },
    brillo: 0xffd58a,
    copas: [0xff9a52, 0xffc94a, 0xe8604c, 0xffb08f, 0xf3d465],
    tronco: 0xa8714f,
    flores: [0xff8a3d, 0xffd04a, 0xe8504a, 0xffffff, 0xc77dff],
    arbusto: [0xd9a84a, 0xbf9a3c, 0x9e8a34],
    nubes: { luz: [1.0, 0.92, 0.82], sombra: [0.66, 0.55, 0.66] },
    ambiente: "hojas",
    adornos: ["hongoGrande", "tronco", "farol"],
    fondo: "arboles",
  },
  atardecer: {
    ...BASE,
    reino: "Reino Arcoíris",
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
    ambiente: "chispas",
    adornos: ["cristales", "juncos", "farol"],
    fondo: "arcoiris",
  },
  nieve: {
    ...BASE,
    reino: "Reino de las Cumbres Nevadas",
    cielo: { arriba: 0x3f7fd8, medio: 0x9cc8f2, horizonte: 0xeef6ff, abajo: 0xaecbec },
    niebla: 0xe2ecf8,
    sol: { color: 0xfff2e2, intensidad: 2.5 },
    relleno: { cielo: 0xdceaff, suelo: 0xaec0de, intensidad: 0.62 },
    borde: 0xd4eaff,
    pasto: { centro: 0xfdfeff, orilla: 0xe6f0fb, lado: 0xcfdff2, hoja: 0xdcebf7, punta: 0xffffff },
    pastoDensidad: 0.3,
    floresDensidad: 0.25,
    roca: { musgo: 0xffffff, piedra: 0xb4c2de, crema: 0xd6e0f0, hondo: 0x7d8cc6 },
    brillo: 0xb8ecff,
    plataforma: { tapa: 0xffffff, nube: 0xe6f2ff },
    copas: [0x4f9c84, 0x5fae90, 0x468c78],
    tronco: 0x8f6a58,
    flores: [0x8fd8ff, 0xffffff, 0xc8b8ff],
    arbusto: [0xeaf3fc, 0xdae7f6, 0xcadcf0],
    nubes: { luz: [1.0, 1.0, 1.0], sombra: [0.68, 0.76, 0.95] },
    ambiente: "nieve",
    adornos: ["munecoNieve", "pinito", "cristales", "pinito"],
    fondo: "montanas",
    isla: "nieve",
    arbol: "pino",
    cascada: "ninguna",
  },
  castillo: {
    ...BASE,
    reino: "Reino del Castillo Celeste",
    cielo: { arriba: 0x2f7ff0, medio: 0x86c0ff, horizonte: 0xffeef6, abajo: 0x9cc2f5 },
    niebla: 0xefe6fa,
    sol: { color: 0xfff0d0, intensidad: 2.8 },
    relleno: { cielo: 0xe8e4ff, suelo: 0xc8a890, intensidad: 0.45 },
    borde: 0xffe0f0,
    pasto: { centro: 0xbfe89a, orilla: 0x9cd882, lado: 0x86c870, hoja: 0x6cbf5a, punta: 0xdff8b0 },
    pastoDensidad: 0.55,
    floresDensidad: 0.8,
    roca: { musgo: 0xf4e6d6, piedra: 0xe6ad94, crema: 0xfff2e4, hondo: 0x8f86c8 },
    brillo: 0xffe08a,
    plataforma: { tapa: 0xf6e8da, nube: 0xe6ad94 },
    copas: [0x8fd47a, 0x7cc86e, 0xffb8d8, 0x9cdc86],
    tronco: 0xa8806a,
    flores: [0xff6f9a, 0xffd04a, 0xff9fd0, 0xffffff, 0x8fb8ff],
    arbusto: [0x8fd47a, 0x7cc86e, 0x6cbf6a],
    nubes: { luz: [1.0, 0.98, 0.98], sombra: [0.7, 0.68, 0.92] },
    ambiente: "chispas",
    adornos: ["banderin", "maceta", "farol", "maceta"],
    fondo: "castillo",
    isla: "ladrillo",
  },
  volcan: {
    ...BASE,
    reino: "Reino del Volcán Brasa",
    cielo: { arriba: 0x2a1838, medio: 0x6e3050, horizonte: 0xff9a5a, abajo: 0x3a1a2a },
    estrellas: 0.2,
    niebla: 0x7a4250,
    sol: { color: 0xffb488, intensidad: 2.4 },
    relleno: { cielo: 0xffa48a, suelo: 0x6a2a3a, intensidad: 0.62 },
    borde: 0xff7a48,
    pasto: { centro: 0x7a6a70, orilla: 0x655760, lado: 0x54464e, hoja: 0x9a8656, punta: 0xf0c070 },
    pastoDensidad: 0.22,
    floresDensidad: 0.2,
    roca: { musgo: 0x6a5862, piedra: 0x45363e, crema: 0x5a4650, hondo: 0x2e2228 },
    brillo: 0xff7a2a,
    plataforma: { tapa: 0x8a7078, nube: 0x6a5460 },
    copas: [0xff7a3a, 0xffb04a, 0xff5a4a],
    tronco: 0x3e3034,
    flores: [0xffb04a, 0xff6a3a, 0xffe27a],
    arbusto: [0x6a5a50, 0x5a4a44, 0x4a3a3a],
    nubes: { luz: [0.46, 0.37, 0.42], sombra: [0.92, 0.38, 0.2] },
    ambiente: "brasas",
    adornos: ["rocaBrasa", "cristales", "rocaBrasa"],
    fondo: "volcan",
    isla: "lava",
    arbol: "brasa",
    cascada: "lava",
    mar: "lava",
  },
  estelar: {
    ...BASE,
    reino: "Reino Estelar",
    cielo: { arriba: 0x07082a, medio: 0x1c1858, horizonte: 0x7a48b8, abajo: 0x120c38 },
    estrellas: 1,
    niebla: 0x2c2466,
    sol: { color: 0xf2eeff, intensidad: 2.2 },
    relleno: { cielo: 0xc8c2ff, suelo: 0x4a3c7a, intensidad: 0.5 },
    borde: 0xc08aff,
    pasto: { centro: 0xa29ed6, orilla: 0x8a84c2, lado: 0x7068aa, hoja: 0xa4aee0, punta: 0xf0eeff },
    pastoDensidad: 0.7,
    floresDensidad: 0.8,
    roca: { musgo: 0xa4a8e8, piedra: 0x6a5aaa, crema: 0x8a74c4, hondo: 0x3a2a72 },
    brillo: 0x9ae8ff,
    plataforma: { tapa: 0xb8c0ff, nube: 0x7a70e0 },
    copas: [0xff9ae8, 0x9ae8ff, 0xffe08a, 0xc8a8ff],
    tronco: 0x7a6ac0,
    flores: [0xfff27a, 0x9ae8ff, 0xff9ae8, 0xffffff],
    arbusto: [0xa298dc, 0x8c82cc, 0x7a70bc],
    nubes: { luz: [0.58, 0.54, 0.95], sombra: [0.24, 0.2, 0.55] },
    ambiente: "estrellas",
    adornos: ["cristales", "estrellita", "farol"],
    fondo: "estrellas",
    isla: "cristal",
    arbol: "cristal",
    cascada: "ninguna",
  },
  oriente: {
    ...BASE,
    reino: "Reino de los Cerezos",
    cielo: { arriba: 0x4f8ee8, medio: 0xa8cef6, horizonte: 0xffe6dc, abajo: 0x9cc0ea },
    niebla: 0xf0e6e8,
    sol: { color: 0xffe2c8, intensidad: 2.6 },
    relleno: { cielo: 0xffe6ee, suelo: 0x7aa86a, intensidad: 0.45 },
    borde: 0xffc8d8,
    pasto: { centro: 0xa8dc8a, orilla: 0x86c470, lado: 0x6aaa5c, hoja: 0x5a9e52, punta: 0xd8f0b0 },
    roca: { musgo: 0x9ad08a, piedra: 0xd8d0c8, crema: 0xeee6dc, hondo: 0xb0a0c8 },
    brillo: 0xffb8d0,
    copas: [0xffb8d0, 0xffc8dc, 0xff9fc0, 0xffd8e6, 0xf8a8c8],
    tronco: 0x6a4a42,
    flores: [0xffb8d0, 0xffffff, 0xff6f8f, 0xffd04a],
    arbusto: [0x7ec46a, 0x6ab45c, 0x5aa050],
    nubes: { luz: [1.0, 0.97, 0.96], sombra: [0.74, 0.76, 0.9] },
    ambiente: "petalos",
    adornos: ["farol", "juncos", "maceta"],
    fondo: "templos",
  },
};

/** El reino que se está usando (lo fija el juego antes de armar el mundo). */
export let tema: Tema = TEMAS.primavera;
export function usarTema(nombre: NombreTema | undefined) {
  tema = TEMAS[nombre ?? "primavera"];
}
