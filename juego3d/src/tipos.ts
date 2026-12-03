/**
 * Tipos compartidos del juego: cómo se describe un capítulo (datos) y las piezas vivas que comparten
 * el jugador, los enemigos y el motor.
 */

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** Tipos de suelo: cambian el color y cómo reaccionan al pisarlos. */
export type TipoSuelo = "pasto" | "nube" | "puente" | "rebote" | "cae" | "movil";

export interface PlataformaDef {
  /** Centro de la huella. `y` es la altura de la superficie donde se camina. */
  x: number;
  y: number;
  z: number;
  /** Tamaño de la huella: ancho (x) y fondo (z). */
  w: number;
  d: number;
  forma?: "elipse" | "caja";
  /** Grosor (lo que tapa por los lados). */
  alto?: number;
  tipo?: TipoSuelo;
  /** Va y vuelve: desplazamiento total y vueltas por segundo. */
  mueve?: { dx?: number; dy?: number; dz?: number; vel: number; fase?: number };
  /** Cuánto pasto y flores le salen (0 = nada). Por defecto según el tipo. */
  flores?: number;
}

export type EnemigoDef =
  | { tipo: "nubarron"; x: number; y: number; z: number; radio?: number }
  | { tipo: "chispin"; x: number; y: number; z: number; hasta: { x: number; z: number } }
  | { tipo: "granicero"; x: number; y: number; z: number };

export interface LetreroDef extends P3 {
  titulo: string;
  texto: string;
  /** Teclas que se muestran como «chips» (en el PC); en el celular se muestran los botones. */
  teclas?: string[];
}

export interface NivelDef {
  numero: number;
  nombre: string;
  meta: string;
  inicio: P3;
  plataformas: PlataformaDef[];
  monedas: P3[];
  cristales: (P3 & { nombre: string; oculto?: "marca" | "jefe" | "boton" })[];
  nubotines: (P3 & { nombre: string })[];
  corazones: P3[];
  cajas: (P3 & { grande?: boolean; monedas?: number; corazon?: boolean })[];
  /** Marcas «X» en el suelo: con una Bomba de nube sale el cristal indicado. */
  marcas: (P3 & { cristal: number })[];
  banderas: P3[];
  letreros: LetreroDef[];
  enemigos: EnemigoDef[];
  arboles: P3[];
  casas: (P3 & { techo: number; giro?: number })[];
  arena: P3 & { radio: number; jefe: string };
  /** Cápsulas de poder (como en Astro Bot): el poder dura hasta tocar la bandera `hasta`. */
  potenciadores?: (P3 & { poder: "guantes"; hasta: number })[];
  /** Argollas de las que se engancha el Guante Resorte. */
  argollas?: P3[];
  /** Columnas de viento: planeando dentro, Cinnabot sube. */
  corrientes?: (P3 & { radio: number; alto: number })[];
  /** Botón de monedas azules: juntarlas todas antes de que se acabe el tiempo da el cristal indicado. */
  botones?: (P3 & { tiempo: number; monedas: P3[]; cristal: number })[];
  /** Cañones de nube: Cinnabot se mete y sale disparado en arco hasta `hacia` (`alto` = cuánto sube el arco). */
  canones?: (P3 & { hacia: P3; alto: number; dur?: number })[];
  /** Arcoíris de adorno (medio aro que nace de dos nubecitas). */
  arcoiris?: (P3 & { radio: number; giro?: number })[];
  /** Pelotas para patear. */
  pelotas?: (P3 & { color?: number })[];
  amigo: P3 & { nombre: string };
}

/** Altura de la boca de los cañones de nube (desde donde sale volando Cinnabot). */
export const ALTURA_BOCA = 1.5;

/**
 * Punto del vuelo de un cañón en el instante `t` (0..1): avanza parejo y sube en parábola.
 * Lo usan el jugador (para volar) y el nivel (para poner las monedas justo en el camino).
 */
export function puntoArco(a: P3, b: P3, alto: number, t: number): P3 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + 4 * alto * t * (1 - t), z: a.z + (b.z - a.z) * t };
}

/** Lo que el jugador ve de una plataforma para chocar y pararse. */
export interface Suelo {
  top: number;
  bottom: number;
  tipo: TipoSuelo;
  activa: boolean;
  /** Movimiento de este cuadro (para llevar al que está encima). */
  dx: number;
  dy: number;
  dz: number;
  /** ¿(x, z) cae dentro de la huella? `margen` agranda (+) o achica (−) la huella. */
  contiene(x: number, z: number, margen?: number): boolean;
  /** Si el círculo (x, z, r) se mete por el lado, lo saca. Devuelve true si empujó. */
  empujar(p: { x: number; z: number }, r: number): boolean;
  pisar(): void;
}

export type TipoAtaque = "golpe" | "giro" | "bomba" | "planeo";
export interface Ataque {
  tipo: TipoAtaque;
  x: number;
  y: number;
  z: number;
  radio: number;
  /** Para el planeo: hasta cuánto más abajo llegan las chispas. */
  bajo?: number;
  /** Identificador del ataque: un mismo golpe no le pega dos veces a lo mismo. */
  id: number;
}
