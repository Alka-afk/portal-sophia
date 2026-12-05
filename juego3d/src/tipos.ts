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
  /** Lago congelado: el suelo resbala (Cinnabot frena y dobla mucho más lento). */
  hielo?: boolean;
}

/** De qué se ve el suelo de la tierra firme (el pasto lleva hierba y flores; el resto, no). */
export type SueloTierra = "pasto" | "sendero" | "piedra" | "arena";

/**
 * Una pieza de la tierra firme de un nivel (ver terreno.ts): las zonas se juntan en un solo continente
 * flotante. La altura en cada punto es la de la zona más alta que lo cubre (así salen mesetas con
 * acantilados); los caminos suben y bajan con sus puntos (rampas), las lomas son colinas suaves y los
 * huecos cortan el suelo (ríos con agua o grietas al vacío).
 */
export type ZonaTierra =
  | { tipo: "llano"; x: number; z: number; w: number; d: number; y: number; forma?: "elipse" | "caja"; giro?: number; suelo?: SueloTierra; hielo?: boolean; /** Cuánto se ondula la orilla (metros). */ orilla?: number }
  | { tipo: "camino"; puntos: P3[]; ancho: number; suelo?: SueloTierra; hielo?: boolean }
  | { tipo: "loma"; x: number; z: number; r: number; y: number; alto: number; suelo?: SueloTierra }
  | { tipo: "hueco"; puntos: { x: number; z: number }[]; ancho: number; agua?: boolean };

export interface RocaDef extends P3 {
  grande?: boolean;
  /** Lo que guarda adentro (el cristal se marca con `oculto: "roca"` en el mismo lugar). */
  guarda?: "corazon" | "cristal";
}
/** Por dónde bajan las bolas de granizo (de arriba hacia abajo) y cada cuánto sale una. */
export interface RodaderoDef {
  puntos: P3[];
  cada: number;
  radio?: number;
  vel?: number;
  desfase?: number;
}

export type EnemigoDef =
  | { tipo: "nubarron"; x: number; y: number; z: number; radio?: number }
  | { tipo: "chispin"; x: number; y: number; z: number; hasta: { x: number; z: number } }
  | { tipo: "granicero"; x: number; y: number; z: number }
  | { tipo: "pajarin"; x: number; y: number; z: number; color?: number }
  | { tipo: "champi"; x: number; y: number; z: number; color?: number }
  | { tipo: "erizo"; x: number; y: number; z: number }
  | { tipo: "escudero"; x: number; y: number; z: number };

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
  /** Tierra firme (continente flotante) de los niveles de camino: ver terreno.ts. */
  tierra?: ZonaTierra[];
  monedas: P3[];
  cristales: (P3 & { nombre: string; oculto?: "marca" | "jefe" | "boton" | "gol" | "baldosas" | "roca" })[];
  nubotines: (P3 & { nombre: string })[];
  corazones: P3[];
  /** Cajas (al estilo de Crash): las `tnt` cuentan 3 segundos al pisarlas y explotan al golpearlas. */
  cajas: (P3 & { grande?: boolean; monedas?: number; corazon?: boolean; tnt?: boolean })[];
  /** Rocas de oro (al estilo de DK Bananza): se rompen a golpes, sueltan oro y a veces guardan algo. */
  rocas?: RocaDef[];
  /** Bolas de granizo que bajan rodando por una cuesta (al estilo de Crash Bandicoot). */
  rodaderos?: RodaderoDef[];
  /** Marcas «X» en el suelo: con una Bomba de nube sale el cristal indicado. */
  marcas: (P3 & { cristal: number })[];
  banderas: P3[];
  letreros: LetreroDef[];
  enemigos: EnemigoDef[];
  arboles: P3[];
  /** Árboles de adorno de los bosques (muchos, livianos: no se sacuden ni dan monedas). */
  arboleda?: P3[];
  casas: (P3 & { techo: number; giro?: number })[];
  /** Arena del guardián: `estilo` elige su color y su plan de ataques (ver ESTILOS_JEFE). */
  arena?: P3 & { radio: number; jefe: string; estilo?: number; /** Qué guardián: el Capitán Trueno (por defecto), el Sargento Ventisca o el Comandante Granizo. */ tipo?: "trueno" | "ventisca" | "granizo"; /** Versión del guardián (colores y vida): ver PIELES_VENTISCA y PIELES_GRANIZO. */ piel?: string };
  /** Ambientación (colores, luz, adornos y lo que flota en el aire): ver tema.ts. */
  tema?: import("./tema").NombreTema;
  /** Lo que dice el amigo al ser rescatado (tres líneas). */
  final?: [string, string, string];
  /** Los niveles sin jefe terminan en la Puerta Estrella (aquí). */
  puerta?: P3;
  /** En qué reino está (0…6) y qué nivel es dentro de él (1…3; el último tiene al jefe). */
  reino?: number;
  etapa?: number;
  /** Cápsulas de poder (como en Astro Bot): el poder dura hasta tocar la bandera `hasta`. */
  potenciadores?: (P3 & { poder: "guantes"; hasta: number })[];
  /** Argollas de las que se engancha el Guante Resorte. */
  argollas?: P3[];
  /** Columnas de viento: planeando dentro, Cinnabot sube. */
  corrientes?: (P3 & { radio: number; alto: number })[];
  /** Zonas de viento lateral a ratos (empujan a Cinnabot): ver mecanicas.ts. */
  ventarrones?: import("./mecanicas").VentarronDef[];
  /** Géiseres: burbujean y lanzan un chorro que sube a Cinnabot muy alto. */
  geiseres?: import("./mecanicas").GeiserDef[];
  /** Botón de monedas azules: juntarlas todas antes de que se acabe el tiempo da el cristal indicado. */
  botones?: (P3 & { tiempo: number; monedas: P3[]; cristal: number })[];
  /** Cañones de nube: Cinnabot se mete y sale disparado en arco hasta `hacia` (`alto` = cuánto sube el arco). */
  canones?: (P3 & { hacia: P3; alto: number; dur?: number })[];
  /**
   * Enredaderas para trepar: en (x, z) de la orilla de una isla alta, mirando hacia afuera (`giro`, en
   * radianes: 0 = hacia +z). Suben desde `y` (el piso de abajo) hasta `y + alto` (el pasto de arriba).
   */
  enredaderas?: (P3 & { alto: number; giro: number; ancho?: number })[];
  /** Arco de fútbol: meter una pelota da el cristal indicado. `giro` = hacia dónde mira la boca del arco. */
  arcos?: (P3 & { giro: number; cristal: number })[];
  /** Baldosas musicales (como «Simón dice»): repetir la secuencia de luces da el cristal indicado. */
  baldosas?: (P3 & { cristal: number })[];
  /** Arcoíris de adorno (medio aro que nace de dos nubecitas). */
  arcoiris?: (P3 & { radio: number; giro?: number })[];
  /** Pelotas para patear. */
  pelotas?: (P3 & { color?: number })[];
  amigo?: P3 & { nombre: string };
  /** La visita a Cinnaria (nivelCinnaria.ts): lo que se ha rescatado. */
  cinnaria?: import("./nivelCinnaria").AvanceCinnaria;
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
  /** Hielo: resbala. */
  resbala?: boolean;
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
  /**
   * Suelo con relieve (la tierra firme): la altura en (x, z), o null si ahí no hay suelo. Si está, manda
   * sobre `top` y `contiene`, y los acantilados se chocan con `chocar`.
   */
  alturaEn?(x: number, z: number): number | null;
  /** ¿Resbala en (x, z)? (lagos congelados de la tierra firme) */
  resbalaEn?(x: number, z: number): boolean;
  /**
   * Acantilados: si en (p.x, p.z) el suelo queda más arriba que un escalón sobre los pies (`y`), devuelve
   * a Cinnabot hacia (x0, z0) (resbalando por la pared si puede). Devuelve true si empujó.
   */
  chocar?(p: { x: number; z: number }, x0: number, z0: number, y: number, r: number): boolean;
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
  /** Golpe fuerte (el remate del combo o la picada): rompe defensas y lanza más lejos. */
  fuerte?: boolean;
}

/** ¿(x, z) cae dentro de la huella de la plataforma? (`margen` agranda o achica). */
export function dentroDe(p: PlataformaDef, x: number, z: number, margen = 0): boolean {
  const dx = x - p.x,
    dz = z - p.z;
  const forma = p.forma ?? (p.tipo === "puente" || p.tipo === "movil" ? "caja" : "elipse");
  if (forma === "caja") return Math.abs(dx) <= p.w / 2 + margen && Math.abs(dz) <= p.d / 2 + margen;
  const a = p.w / 2 + margen,
    b = p.d / 2 + margen;
  return a > 0 && b > 0 && (dx * dx) / (a * a) + (dz * dz) / (b * b) <= 1;
}

/**
 * Dónde reaparece Cinnabot al tocar una bandera: al lado del mástil, pero corrido hacia el centro de su
 * isla (antes reaparecía en diagonal desde el mástil y, si la bandera estaba cerca de la orilla, caía al vacío).
 */
export function puntoDeBandera(b: P3, plataformas: PlataformaDef[]): P3 {
  const isla = plataformas.find((p) => Math.abs(p.y - b.y) < 0.05 && dentroDe(p, b.x, b.z));
  if (!isla) return { ...b };
  const dx = isla.x - b.x,
    dz = isla.z - b.z;
  const l = Math.hypot(dx, dz) || 1;
  const paso = Math.min(1.4, l);
  return { x: b.x + (dx / l) * paso, y: b.y, z: b.z + (dz / l) * paso };
}
