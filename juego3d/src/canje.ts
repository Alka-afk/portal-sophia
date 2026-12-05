/**
 * El canje de cristales (desde el PR #66): los Cristales Arcoíris de los niveles se juntan en una
 * billetera, y cada 6 se canjean por una **ficha** para la Máquina de la Suerte de Cinnaria (maquina.ts).
 * Cada ficha es un tiro de la garra; la esfera que se atrapa trae un premio de la colección.
 *
 *  - Cada cristal cuenta una sola vez (por nivel y por cristal): volver a jugar un nivel no da más.
 *    De antes de que se guardaran uno por uno solo se sabe si se juntaron todos los de un nivel (su
 *    misión «cristales»): esos niveles cuentan completos.
 *  - Un premio repetido devuelve 2 cristales.
 *  - Los premios por ahora son de la colección del juego (figuritas). Más adelante podrán sumarse premios
 *    canjeables en la vida real (tipo «vidaReal»): la máquina ya los sabe sortear igual.
 *
 * No usa three.js ni el DOM (corre en las pruebas); lo guardado pasa por un `Almacen`.
 */

export const CRISTALES_POR_FICHA = 6;
/** Cristales que devuelve un premio repetido. */
export const DEVUELVE_REPETIDO = 2;

export type Rareza = "comun" | "rara" | "epica" | "legendaria";

export const RAREZAS: Record<Rareza, { nombre: string; peso: number; color: number; css: string; agarre: number }> = {
  comun: { nombre: "Común", peso: 60, color: 0x9fe3ff, css: "#3a9df5", agarre: 1 },
  rara: { nombre: "Rara", peso: 28, color: 0xff9ec8, css: "#e0679f", agarre: 0.92 },
  epica: { nombre: "Épica", peso: 10, color: 0xb9a2ff, css: "#8a5cf0", agarre: 0.8 },
  legendaria: { nombre: "Legendaria", peso: 2, color: 0xffd65a, css: "#e8a400", agarre: 0.65 },
};

export interface Premio {
  id: string;
  nombre: string;
  rareza: Rareza;
  /** Un emoji para la colección. */
  icono: string;
  texto: string;
  /** «coleccion»: una figurita del juego. «vidaReal»: para más adelante (un regalo canjeable de verdad). */
  tipo: "coleccion" | "vidaReal";
}

export const PREMIOS: Premio[] = [
  // comunes: pegatinas de cosas del reino
  { id: "nube", nombre: "Nube Pompón", rareza: "comun", icono: "☁️", texto: "Suavecita y siempre de buen humor.", tipo: "coleccion" },
  { id: "moneda", nombre: "Moneda de la suerte", rareza: "comun", icono: "🪙", texto: "Brilla más cuando la miras de reojo.", tipo: "coleccion" },
  { id: "cristal", nombre: "Cristal Arcoíris", rareza: "comun", icono: "💎", texto: "Un pedacito de luz de colores.", tipo: "coleccion" },
  { id: "algodon", nombre: "Algodón de azúcar", rareza: "comun", icono: "🍬", texto: "Del Bosque de Algodón, recién hilado.", tipo: "coleccion" },
  { id: "estrella", nombre: "Estrellita fugaz", rareza: "comun", icono: "⭐", texto: "Pide un deseo antes de que se apague.", tipo: "coleccion" },
  { id: "flor", nombre: "Flor de cerezo", rareza: "comun", icono: "🌸", texto: "Cayó del árbol de Kumo.", tipo: "coleccion" },
  { id: "gota", nombre: "Gota de rocío", rareza: "comun", icono: "💧", texto: "Del Lago del Rocío, al amanecer.", tipo: "coleccion" },
  { id: "helice", nombre: "Orejas hélice", rareza: "comun", icono: "🌀", texto: "Para planear un ratito más.", tipo: "coleccion" },
  // raras: figuritas de los amigos
  { id: "copito", nombre: "Copito", rareza: "rara", icono: "🤍", texto: "El primer amigo que rescataste.", tipo: "coleccion" },
  { id: "brisa", nombre: "Brisa", rareza: "rara", icono: "🍃", texto: "Huele a algodón de azúcar y a viento.", tipo: "coleccion" },
  { id: "gotita", nombre: "Gotita", rareza: "rara", icono: "🫧", texto: "Le encanta la fuente de la plaza.", tipo: "coleccion" },
  { id: "pompon", nombre: "Pompón", rareza: "rara", icono: "❄️", texto: "Ya dejó de tiritar.", tipo: "coleccion" },
  { id: "lucero", nombre: "Lucero", rareza: "rara", icono: "✨", texto: "Prepara una fiesta de luces.", tipo: "coleccion" },
  { id: "ascua", nombre: "Ascua", rareza: "rara", icono: "🔥", texto: "Extraña un poquito el volcán.", tipo: "coleccion" },
  { id: "nebula", nombre: "Nébula", rareza: "rara", icono: "🌙", texto: "Ya contó mil estrellas.", tipo: "coleccion" },
  { id: "kumo", nombre: "Kumo", rareza: "rara", icono: "🌷", texto: "Plantó un cerezo en el jardín.", tipo: "coleccion" },
  // épicas: los del cielo y los de la tormenta
  { id: "ballena", nombre: "Ballena estelar", rareza: "epica", icono: "🐋", texto: "Nada por el cielo de noche, llena de estrellas.", tipo: "coleccion" },
  { id: "dragon", nombre: "Dragón de los cerezos", rareza: "epica", icono: "🐉", texto: "Vuela como una cinta entre las nubes.", tipo: "coleccion" },
  { id: "trueno", nombre: "Capitán Trueno", rareza: "epica", icono: "⚡", texto: "El secuaz del Barón. En figurita no asusta tanto.", tipo: "coleccion" },
  { id: "nubarron", nombre: "Nubarrón", rareza: "epica", icono: "🌩️", texto: "Gruñón, pero blandito.", tipo: "coleccion" },
  // legendarias
  { id: "dorado", nombre: "Cinnabot dorado", rareza: "legendaria", icono: "🏆", texto: "¡El más brillante de todo el Reino Nublar!", tipo: "coleccion" },
  { id: "cristalCinnaria", nombre: "Cristal de Cinnaria", rareza: "legendaria", icono: "🔮", texto: "Una réplica del poder oculto de la ciudad.", tipo: "coleccion" },
];

/** Dónde se guarda (el navegador, o un mapa en las pruebas). */
export interface Almacen {
  leer(clave: string): string | null;
  escribir(clave: string, valor: string): void;
}
export const almacenNavegador: Almacen = {
  leer: (c) => {
    try {
      return localStorage.getItem(c);
    } catch {
      return null;
    }
  },
  escribir: (c, v) => {
    try {
      localStorage.setItem(c, v);
    } catch {
      /* sin almacenamiento */
    }
  },
};

const CLAVE_CRISTALES = "reino:cristales";
const CLAVE_MAQUINA = "reino:maquina";

function leerJson<T>(a: Almacen, clave: string, porDefecto: T): T {
  try {
    const t = a.leer(clave);
    return t ? (JSON.parse(t) as T) : porDefecto;
  } catch {
    return porDefecto;
  }
}

/** Guarda que se tomó un cristal. Devuelve true si es nuevo (cuenta para la billetera). */
export function guardarCristal(nivel: string, indice: number, a: Almacen = almacenNavegador): boolean {
  const todo = leerJson<Record<string, number[]>>(a, CLAVE_CRISTALES, {});
  const lista = todo[nivel] ?? [];
  if (lista.includes(indice)) return false;
  // si ya contaba completo por su misión, este no suma
  const misiones = leerJson<string[]>(a, `reino:misiones:${nivel}`, []);
  todo[nivel] = [...lista, indice];
  a.escribir(CLAVE_CRISTALES, JSON.stringify(todo));
  return !misiones.includes("cristales");
}

/** Cuántos cristales distintos se han juntado en todos los niveles. */
export function cristalesJuntados(niveles: { nombre: string; cristales: unknown[] }[], a: Almacen = almacenNavegador): number {
  const todo = leerJson<Record<string, number[]>>(a, CLAVE_CRISTALES, {});
  let total = 0;
  for (const n of niveles) {
    const misiones = leerJson<string[]>(a, `reino:misiones:${n.nombre}`, []);
    total += misiones.includes("cristales") ? n.cristales.length : Math.min(n.cristales.length, new Set(todo[n.nombre] ?? []).size);
  }
  return total;
}

interface EstadoMaquina {
  /** Cristales ya canjeados por fichas. */
  canjeados: number;
  /** Cristales devueltos por premios repetidos. */
  devueltos: number;
  fichas: number;
  tiros: number;
  /** Tiros seguidos sin premio (para que la garra se apiade). */
  fallos: number;
  /** Cuántas veces salió cada premio. */
  premios: Record<string, number>;
}

/** La billetera de cristales, las fichas y la colección. */
export class Billetera {
  private e: EstadoMaquina;
  constructor(
    private juntados: number,
    private a: Almacen = almacenNavegador,
  ) {
    this.e = { canjeados: 0, devueltos: 0, fichas: 0, tiros: 0, fallos: 0, premios: {}, ...leerJson<Partial<EstadoMaquina>>(a, CLAVE_MAQUINA, {}) };
  }
  private guardar() {
    this.a.escribir(CLAVE_MAQUINA, JSON.stringify(this.e));
  }
  /** Cristales que se pueden canjear ahora. */
  get cristales() {
    return Math.max(0, this.juntados + this.e.devueltos - this.e.canjeados);
  }
  get fichas() {
    return this.e.fichas;
  }
  get tiros() {
    return this.e.tiros;
  }
  get fallos() {
    return this.e.fallos;
  }
  /** Cristales que faltan para la próxima ficha. */
  get faltan() {
    return Math.max(0, CRISTALES_POR_FICHA - this.cristales);
  }
  cuantos(id: string) {
    return this.e.premios[id] ?? 0;
  }
  /** Premios distintos que ya se tienen. */
  get distintos() {
    return PREMIOS.filter((p) => this.cuantos(p.id) > 0).length;
  }
  /** 6 cristales → 1 ficha. */
  canjear(): boolean {
    if (this.cristales < CRISTALES_POR_FICHA) return false;
    this.e.canjeados += CRISTALES_POR_FICHA;
    this.e.fichas++;
    this.guardar();
    return true;
  }
  /** Gasta una ficha (al empezar un tiro). */
  usarFicha(): boolean {
    if (this.e.fichas <= 0) return false;
    this.e.fichas--;
    this.e.tiros++;
    this.guardar();
    return true;
  }
  /** El tiro terminó sin premio. */
  fallar() {
    this.e.fallos++;
    this.guardar();
  }
  /** Se ganó un premio: si es repetido devuelve cristales. */
  ganar(id: string): { nuevo: boolean; devuelve: number } {
    const nuevo = this.cuantos(id) === 0;
    this.e.premios[id] = this.cuantos(id) + 1;
    this.e.fallos = 0;
    const devuelve = nuevo ? 0 : DEVUELVE_REPETIDO;
    this.e.devueltos += devuelve;
    this.guardar();
    return { nuevo, devuelve };
  }
}

/** Una rareza al azar según su peso (para las esferas que van entrando a la máquina). */
export function rarezaAlAzar(r: number): Rareza {
  const total = Object.values(RAREZAS).reduce((s, x) => s + x.peso, 0);
  let acc = 0;
  for (const [k, v] of Object.entries(RAREZAS) as [Rareza, (typeof RAREZAS)[Rareza]][]) {
    acc += v.peso / total;
    if (r < acc) return k;
  }
  return "comun";
}

/**
 * El premio que trae una esfera de cierta rareza. Si faltan premios de esa rareza, casi siempre sale uno
 * nuevo (r2 < 0,75); si no, cualquiera de la rareza.
 */
export function premioDe(rareza: Rareza, b: Billetera, r1: number, r2: number): Premio {
  const todos = PREMIOS.filter((p) => p.rareza === rareza);
  const nuevos = todos.filter((p) => b.cuantos(p.id) === 0);
  const lista = nuevos.length && r2 < 0.75 ? nuevos : todos;
  return lista[Math.min(lista.length - 1, Math.floor(r1 * lista.length))];
}

/** Hasta dónde llegan los dedos de la garra (desde su centro, en metros). */
export const ALCANCE_GARRA = 0.2;

/**
 * ¿La garra agarra la esfera? «firme»: la lleva hasta la salida. «resbala»: la levanta, pero se le cae a
 * medio camino. «nada»: los dedos se cierran sin agarrarla. Depende de qué tan centrada quedó (d: distancia
 * en metros entre el centro de la garra y el de la esfera), de la rareza (las raras resbalan más) y de los
 * tiros fallidos seguidos: desde el segundo fallo, la garra se apiada y agarra firme lo que tenga al alcance.
 */
export function agarra(d: number, rareza: Rareza, fallos: number, r: number): "firme" | "resbala" | "nada" {
  if (d > ALCANCE_GARRA) return "nada";
  if (fallos >= 2) return "firme";
  const p = (1 - (d / ALCANCE_GARRA) * 0.55) * RAREZAS[rareza].agarre;
  return r < p ? "firme" : r < p + 0.25 ? "resbala" : "nada";
}
