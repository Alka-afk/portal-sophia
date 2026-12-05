/**
 * Física y movimientos de Cinnabot. Inspirado en lo que hace geniales a Astro Bot y Super Mario Odyssey:
 *
 *  De Astro Bot  → pocos botones y todo responde al instante: salto, PLANEO manteniendo el salto (aquí las
 *                  orejas giran como hélice y sueltan chispas que dañan a los enemigos de abajo), golpe al
 *                  tocar y GIRO al mantener y soltar.
 *  De Odyssey    → movimiento con impulso: triple salto encadenado al correr, voltereta hacia atrás
 *                  (agacharse + saltar), salto largo (correr + agacharse + saltar), Bomba de nube en el aire
 *                  (agacharse) y salto bomba (saltar justo al caer de la bomba: el más alto).
 *
 * Unidades: Cinnabot mide ~1,35. La física corre en pasos fijos de 1/120 s (estable en cualquier pantalla).
 */
import * as THREE from "three";
import type { EstadoAnim, Pose } from "./cinnabot";
import type { Mandos } from "./entrada";
import { puntoArco, type Ataque, type P3, type Suelo } from "./tipos";
import { ESCALON } from "./terreno";

export const RADIO = 0.42;
export const ALTURA = 1.3;

const G = 38;
const CAIDA_MAX = 22;
const VMAX = 7.6;
const ACEL_SUELO = 60;
const ACEL_AIRE = 28;
const FRENO = 42;
const SALTOS = [12.6, 14.6, 17.2]; // triple salto
const VOLTERETA = 16.6;
const SALTO_BOMBA = 17.6;
const SALTO_LATERAL = 15.6;
const RUEDA = 11.5;
const TIRON = 24;
const SUELTA_H = 10.5;
const SUELTA_Y = 8.5;
const LARGO_V = 15;
const LARGO_Y = 10.2;
const REBOTE = 22;
const PLANEO_MAX = 0.75;
const VEL_PLANEO = 5;
const BOMBA_PAUSA = 0.24;
const BOMBA_V = 30;
const COYOTE = 0.1;
const BUFFER = 0.13;
const VENTANA_COMBO = 0.2;
const CARGA_GIRO = 0.42;
/** Pared (de Super Mario Odyssey): se desliza lento por la pared y salta de ella. */
const PARED_CAIDA = 3.4;
const PARED_SALTO_H = 8;
const PARED_SALTO_Y = 13.6;
/**
 * Cornisa: si al caer contra una pared le faltó poquito para subir (el borde queda entre 0,35 y 0,62 sobre
 * los pies), se agarra con las manos en vez de rebotar. Es una ayuda, no un atajo: lo que pide voltereta o
 * salto bomba sigue pidiéndolo.
 */
/** Planchazo: la picada termina deslizándose de panza (Mario Odyssey); saltar ahí da un saltito con voltereta. */
const PANZA_MIN = 6.5;
const PANZA_FRENO = 9;
const SALTO_PANZA_H = 9;
const SALTO_PANZA_Y = 9.5;
/** Salto rodante: saltar mientras rueda (rápido, largo y bajito; Odyssey y el salto deslizante de Crash). */
const SALTO_RUEDA_H = 12.5;
const SALTO_RUEDA_Y = 10.8;
/** Tobogán: agachado en una bajada de la tierra firme, se sienta y se desliza cuesta abajo. */
const TOBOGAN_PEND = 0.12;
const TOBOGAN_ACEL = 24;
const TOBOGAN_MAX = 14;
const CORNISA_MIN = 0.35;
const CORNISA_MAX = 0.62;
const CORNISA_SUBE = 0.32;

export type EventoJugador =
  | { tipo: "salto"; n: 1 | 2 | 3 }
  | { tipo: "voltereta" }
  | { tipo: "largo" }
  | { tipo: "saltoBomba" }
  | { tipo: "aterriza"; fuerza: number; suelo: Suelo }
  | { tipo: "bomba"; x: number; y: number; z: number }
  | { tipo: "rebote"; suelo: Suelo }
  | { tipo: "golpe"; n: number }
  | { tipo: "picada" }
  | { tipo: "giro" }
  | { tipo: "planeo" }
  | { tipo: "herido" }
  | { tipo: "paso"; x: number; y: number; z: number }
  | { tipo: "rueda" }
  | { tipo: "suelta" }
  | { tipo: "llega" }
  | { tipo: "agarra" }
  | { tipo: "cima" }
  | { tipo: "pared" }
  | { tipo: "saltoPared" }
  | { tipo: "cornisa" }
  | { tipo: "subeCornisa" }
  | { tipo: "panza" }
  | { tipo: "saltoPanza" }
  | { tipo: "saltoRueda" }
  | { tipo: "tobogan" };

/** Una enredadera para trepar: plano vertical en (x, z) que mira hacia afuera (nx, nz), de y0 a y1. */
export interface Trepable {
  x: number;
  z: number;
  y0: number;
  y1: number;
  nx: number;
  nz: number;
  ancho: number;
}

export class Jugador {
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  dir = 0; // hacia dónde mira (0 = hacia la cámara, +z)
  enSuelo = false;
  suelo: Suelo | null = null;
  /** Altura del último suelo pisado (la cámara y la «caída al vacío» se guían por ella). */
  ultimoSueloY = 0;
  estado: EstadoAnim = "quieto";
  tEstado = 0;
  vidas = 3;
  vidasMax = 3;
  invulnerable = 0;
  /** Congelado (escenas, celebraciones). */
  quieto = false;

  private coyote = 0;
  private buffer = 0;
  private saltoPrev = false;
  private golpePrev = false;
  private agachaPrev = false;
  private saltoSostenido = false;
  private corteHecho = false;
  private combo = 0;
  private tDesdeAterrizaje = 9;
  private planeoResta = PLANEO_MAX;
  private tPlaneo = 0;
  private velPlaneo = VEL_PLANEO;
  private ventanaBomba = 0;
  private tGolpe = 0;
  private enfriaGolpe = 0;
  private carga = 0;
  private tGiro = 0;
  private giroAireUsado = false;
  private golpePendiente = false;
  private giroPendiente = false;
  private agachaPendiente = false;
  private idAtaque = 1;
  private idGolpe = 0;
  private idGiro = 0;
  private idBomba = 0;
  private pasoT = 0;
  /** El último salto del triple salto (1, 2 o 3): cada uno tiene su pose. */
  private ultimoSalto = 1;
  /** Cuántos golpes lleva (se alternan los brazos). */
  golpes = 0;
  /** Paso del combo de golpes en el suelo: 1 y 2 son puñetazos, 3 es el remate (vuelta y golpe fuerte). */
  comboGolpe = 0;
  private tUltimoGolpe = -9;
  private reloj = 0;
  /** En el aire, el primer golpe es una picada (una vez por salto). */
  private picadaUsada = false;
  private tPicada = 0;
  /** Con los Guantes Resorte el golpe lo lanza el juego (puño a distancia): aquí no hay golpe cuerpo a cuerpo. */
  conGuantes = false;
  /** Punto al que lo tira el guante enganchado a una argolla. */
  private enganche: THREE.Vector3 | null = null;
  private idRueda = 0;
  /** Corriente de aire de este cuadro (0 = nada): sube mucho si planea dentro. */
  viento = 0;
  /** Empuje lateral de afuera (ventarrones, el soplo del Sargento Ventisca), en unidades por segundo. */
  readonly empuje = new THREE.Vector2();
  readonly ataques: Ataque[] = [];
  alEvento: (e: EventoJugador) => void = () => {};

  colocar(x: number, y: number, z: number, dir = 0) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.dir = dir;
    this.enSuelo = false;
    this.suelo = null;
    this.ultimoSueloY = y;
    this.vuelo = null;
    this.trepa = null;
    this.cornisa = null;
    this.contacto = null;
    this.cambiar("aire");
    this.planeoResta = PLANEO_MAX;
    this.carga = 0;
    this.tGiro = 0;
  }

  private cambiar(e: EstadoAnim) {
    if (this.estado !== e) {
      this.estado = e;
      this.tEstado = 0;
    }
  }
  private get frente() {
    return { x: Math.sin(this.dir), z: Math.cos(this.dir) };
  }
  get rapidez() {
    return Math.hypot(this.vel.x, this.vel.z);
  }
  get cargaGiro() {
    return Math.min(1, this.carga / CARGA_GIRO);
  }
  get atacando() {
    return this.ataques.length > 0;
  }
  /** ¿Está cayendo con la Bomba de nube? (rompe cajas grandes y aplasta lo que pise) */
  get bombaCayendo() {
    return this.estado === "bombaCae";
  }

  /** Parado quieto justo en la orilla, mirando al vacío (para la animación de tambaleo). */
  get alBorde(): boolean {
    if (!this.enSuelo || !this.suelo || this.estado !== "quieto") return false;
    const f = this.frente;
    return !this.suelo.contiene(this.pos.x + f.x * 0.55, this.pos.z + f.z * 0.55, 0);
  }

  pose(): Pose {
    return { estado: this.estado, t: this.tEstado, rapidez: this.rapidez, vy: this.vel.y, enSuelo: this.enSuelo, carga: this.cargaGiro, invulnerable: this.invulnerable > 0, alBorde: this.alBorde, lado: this.golpes, salto: this.ultimoSalto, cansado: this.vidas === 1 && this.vidasMax > 1 };
  }

  /** El Guante Resorte se agarró de una argolla: Cinnabot sale tirado hacia ella. */
  engancharA(p: THREE.Vector3) {
    this.enganche = p.clone();
    this.enSuelo = false;
    this.suelo = null;
    this.cambiar("enganche");
  }
  get enganchado() {
    return this.estado === "enganche";
  }

  /* ---- pared y cornisa ---- */
  /** La pared que tocó en el último paso (normal hacia afuera de la pared). */
  private contacto: { nx: number; nz: number } | null = null;
  /** La última pared por la que se deslizó (y hace cuánto la soltó: para saltar justo después). */
  private ultimaPared: { nx: number; nz: number } | null = null;
  private tSinPared = 9;
  private enfriaPared = 0;
  /** El borde del que cuelga: dónde queda parado al subir. */
  private cornisa: { x: number; z: number; top: number; nx: number; nz: number; suelo: Suelo; desde: THREE.Vector3; sube: number } | null = null;
  get colgado() {
    return this.cornisa !== null;
  }

  /** Enredaderas del nivel (las pone el juego). */
  trepables: Trepable[] = [];
  /** La enredadera de la que está colgado (null = no trepa). */
  private trepa: Trepable | null = null;
  private enfriaTrepa = 0;
  get trepando() {
    return this.trepa !== null;
  }

  /** Vuelo de cañón en curso (sin control hasta llegar). */
  private vuelo: { a: P3; b: P3; alto: number; dur: number; t: number } | null = null;
  get volando() {
    return this.vuelo !== null;
  }

  /** Lo dispara un cañón de nube: vuela en arco de `a` a `b` en `dur` segundos. */
  lanzar(a: P3, b: P3, alto: number, dur: number) {
    this.vuelo = { a, b, alto, dur, t: 0 };
    this.idRueda = this.idAtaque++;
    this.pos.set(a.x, a.y, a.z);
    this.enSuelo = false;
    this.suelo = null;
    this.enganche = null;
    this.carga = 0;
    this.tGiro = 0;
    this.dir = Math.atan2(b.x - a.x, b.z - a.z);
    this.cambiar("vuela");
  }

  /** Rebote al pisar un enemigo (o el sombrero del jefe). */
  rebotar(v = 13) {
    this.vel.y = v;
    this.enSuelo = false;
    // que el botón de saltar (si está apretado) no cambie el rebote por un salto normal más bajo
    this.coyote = 0;
    this.buffer = 0;
    this.planeoResta = PLANEO_MAX;
    this.giroAireUsado = false;
    this.cambiar(v > 15 ? "mortal" : "aire");
    this.corteHecho = true;
  }

  /** Recibir daño. Devuelve true si de verdad dolió (no estaba protegido). */
  herir(desde: { x: number; z: number }, dano = 1): boolean {
    if (this.invulnerable > 0 || this.quieto || this.vuelo) return false;
    this.trepa = null;
    this.cornisa = null;
    this.vidas = Math.max(0, this.vidas - dano);
    this.invulnerable = 1.7;
    const dx = this.pos.x - desde.x,
      dz = this.pos.z - desde.z;
    const m = Math.hypot(dx, dz) || 1;
    this.vel.set((dx / m) * 7, 8.5, (dz / m) * 7);
    this.enSuelo = false;
    this.carga = 0;
    this.tGiro = 0;
    this.cambiar("herido");
    this.alEvento({ tipo: "herido" });
    return true;
  }

  /** Lee los botones una vez por cuadro (los «toques» se guardan para el primer paso de física). */
  entrada(m: Mandos) {
    if (m.salto && !this.saltoPrev) this.buffer = BUFFER;
    if (m.golpe && !this.golpePrev) this.golpePendiente = true;
    if (!m.golpe && this.golpePrev && this.carga >= CARGA_GIRO) this.giroPendiente = true;
    if (!m.golpe) this.carga = 0;
    if (m.agacha && !this.agachaPrev) this.agachaPendiente = true;
    this.saltoPrev = m.salto;
    this.golpePrev = m.golpe;
    this.agachaPrev = m.agacha;
  }

  /** Un paso de física. `suelos` son las plataformas activas. */
  paso(h: number, m: Mandos, suelos: Suelo[]) {
    this.ataques.length = 0;
    this.tEstado += h;
    this.invulnerable = Math.max(0, this.invulnerable - h);
    this.coyote -= h;
    this.buffer -= h;
    this.ventanaBomba -= h;
    this.enfriaGolpe -= h;
    this.tDesdeAterrizaje += h;
    if (this.quieto) {
      this.vel.x = this.vel.z = 0;
      this.golpePendiente = this.giroPendiente = this.agachaPendiente = false;
      this.buffer = 0;
    }
    /* ---------------- trepar enredaderas ---------------- */
    this.enfriaTrepa -= h;
    if (this.trepa) {
      const t = this.trepa;
      // hacia el muro = subir; alejarse = bajar; a los lados = moverse por la enredadera
      const sube = m.x * -t.nx + m.z * -t.nz;
      const lat = m.x * -t.nz + m.z * t.nx;
      const tx = -t.nz,
        tz = t.nx;
      let lado = (this.pos.x - t.x) * tx + (this.pos.z - t.z) * tz;
      lado = THREE.MathUtils.clamp(lado + lat * 2.4 * h, -t.ancho / 2 + 0.2, t.ancho / 2 - 0.2);
      this.vel.set(0, Math.abs(sube) > 0.2 ? sube * 3.6 : 0, 0);
      this.pos.y += this.vel.y * h;
      this.pos.x = t.x + t.nx * 0.45 + tx * lado;
      this.pos.z = t.z + t.nz * 0.45 + tz * lado;
      this.dir = Math.atan2(-t.nx, -t.nz);
      this.ultimoSueloY = this.pos.y - 1;
      this.golpePendiente = this.giroPendiente = this.agachaPendiente = false;
      if (this.buffer > 0) {
        // salto hacia atrás, separándose del muro
        this.buffer = 0;
        this.trepa = null;
        this.enfriaTrepa = 0.35;
        this.vel.set(t.nx * 6.5, 11, t.nz * 6.5);
        this.dir = Math.atan2(t.nx, t.nz);
        this.planeoResta = PLANEO_MAX;
        this.saltoSostenido = true;
        this.cambiar("aire");
        this.alEvento({ tipo: "salto", n: 1 });
      } else if (this.pos.y >= t.y1 - 0.5) {
        // llegó arriba: se impulsa y queda parado sobre la isla de arriba
        this.trepa = null;
        this.enfriaTrepa = 0.4;
        this.pos.set(this.pos.x - t.nx * 0.95, t.y1 + 0.05, this.pos.z - t.nz * 0.95);
        this.vel.set(-t.nx * 1.5, 4.5, -t.nz * 1.5);
        this.planeoResta = PLANEO_MAX;
        this.cambiar("aire");
        this.alEvento({ tipo: "cima" });
      } else if (this.pos.y < t.y0) {
        this.pos.y = t.y0;
        this.trepa = null;
        this.enfriaTrepa = 0.5;
        this.cambiar("aire");
      }
      return;
    }
    /* ---------------- colgado de una cornisa ---------------- */
    this.enfriaPared -= h;
    this.tSinPared += h;
    if (this.cornisa) {
      const c = this.cornisa;
      this.vel.set(0, 0, 0);
      this.golpePendiente = this.giroPendiente = false;
      this.ultimoSueloY = c.top - 1;
      this.dir = Math.atan2(-c.nx, -c.nz);
      if (this.estado === "subeCornisa") {
        // se impulsa hacia arriba y queda parado arriba
        c.sube += h / CORNISA_SUBE;
        const k = Math.min(1, c.sube);
        const sube = Math.min(1, k * 1.6);
        const entra = Math.max(0, (k - 0.45) / 0.55);
        this.pos.set(THREE.MathUtils.lerp(c.desde.x, c.x, entra), THREE.MathUtils.lerp(c.desde.y, c.top + 0.02, sube * (2 - sube)), THREE.MathUtils.lerp(c.desde.z, c.z, entra));
        if (k >= 1) {
          this.cornisa = null;
          this.pos.set(c.x, c.top, c.z);
          this.enSuelo = true;
          this.suelo = c.suelo;
          this.ultimoSueloY = c.top;
          this.coyote = COYOTE;
          this.planeoResta = PLANEO_MAX;
          this.cambiar("aterriza");
        }
        return;
      }
      const hacia = m.x * -c.nx + m.z * -c.nz;
      // moverse colgado, a lo largo del borde (si el borde sigue)
      const tx = -c.nz,
        tz = c.nx;
      const lat = m.x * tx + m.z * tz;
      this.vel.set(0, 0, 0);
      if (Math.abs(lat) > 0.35 && Math.abs(hacia) < 0.6 && this.tEstado > 0.15) {
        const d = lat * 1.9 * h;
        const top = this.alturaDe(c.suelo, c.x + tx * d, c.z + tz * d);
        const abajo = this.alturaDe(c.suelo, this.pos.x + tx * d, this.pos.z + tz * d);
        if (top != null && Math.abs(top - c.top) < 0.2 && (abajo == null || abajo < top - 0.6)) {
          c.x += tx * d;
          c.z += tz * d;
          this.pos.x += tx * d;
          this.pos.z += tz * d;
          c.top = top;
          this.pos.y = top - 1.15;
          this.vel.set(tx * lat * 1.9, 0, tz * lat * 1.9);
        }
      }
      if (this.agachaPendiente || (hacia < -0.5 && this.tEstado > 0.15) || !c.suelo.activa) {
        // se suelta
        this.agachaPendiente = false;
        this.cornisa = null;
        this.enfriaPared = 0.35;
        this.vel.set(c.nx * 1.5, 0, c.nz * 1.5);
        this.cambiar("aire");
      } else if (this.buffer > 0 || (hacia > 0.5 && this.tEstado > 0.12)) {
        this.buffer = 0;
        c.desde.copy(this.pos);
        c.sube = 0;
        this.cambiar("subeCornisa");
        this.alEvento({ tipo: "subeCornisa" });
      }
      return;
    }

    if (this.enfriaTrepa <= 0 && this.estado !== "herido" && !this.vuelo)
      for (const t of this.trepables) {
        const dx = this.pos.x - t.x,
          dz = this.pos.z - t.z;
        const fuera = dx * t.nx + dz * t.nz;
        const lado = dx * -t.nz + dz * t.nx;
        if (fuera < -0.2 || fuera > 0.8 || Math.abs(lado) > t.ancho / 2 || this.pos.y < t.y0 - 0.2 || this.pos.y > t.y1 - 0.7) continue;
        const empuja = m.x * -t.nx + m.z * -t.nz;
        if (empuja < 0.45) continue;
        this.trepa = t;
        this.enSuelo = false;
        this.suelo = null;
        this.vel.set(0, 0, 0);
        this.carga = 0;
        this.tGiro = 0;
        this.cambiar("trepa");
        this.alEvento({ tipo: "agarra" });
        return;
      }

    /* ---------------- vuelo de cañón: sigue el arco, sin control ---------------- */
    if (this.vuelo) {
      const v = this.vuelo;
      v.t += h / v.dur;
      this.golpePendiente = this.giroPendiente = this.agachaPendiente = false;
      this.buffer = 0;
      const t = Math.min(1, v.t);
      const p = puntoArco(v.a, v.b, v.alto, t);
      const sig = puntoArco(v.a, v.b, v.alto, Math.min(1, t + 0.01));
      const k = 1 / (0.01 * v.dur);
      this.vel.set((sig.x - p.x) * k, (sig.y - p.y) * k, (sig.z - p.z) * k);
      this.pos.set(p.x, p.y, p.z);
      // la cámara mira el vuelo y la «caída al vacío» no cuenta mientras vuela
      this.ultimoSueloY = Math.min(this.ultimoSueloY + 30 * h, p.y - 1);
      // arrolla lo que encuentre en el camino
      this.ataques.push({ tipo: "golpe", x: p.x, y: p.y + 0.4, z: p.z, radio: 0.8, id: this.idRueda });
      if (v.t >= 1) {
        this.vuelo = null;
        this.vel.x *= 0.25;
        this.vel.z *= 0.25;
        this.vel.y = Math.min(0, this.vel.y);
        this.planeoResta = PLANEO_MAX;
        this.giroAireUsado = false;
        this.saltoSostenido = false;
        this.cambiar("aire");
        this.alEvento({ tipo: "llega" });
      }
      return;
    }
    const f = this.frente;
    const e = this.estado;
    const bloqueado = e === "herido" && this.tEstado < 0.45;
    if (e === "herido" && this.tEstado >= 0.45) this.cambiar(this.enSuelo ? "quieto" : "aire");

    /* ---------------- rodar: agachado + golpe en el suelo ---------------- */
    if (this.golpePendiente && !bloqueado && this.enSuelo && (e === "agachado" || (m.agacha && e === "corre")) && this.enfriaGolpe <= 0) {
      this.golpePendiente = false;
      this.enfriaGolpe = 0.2;
      this.idRueda = this.idAtaque++;
      const r = Math.max(RUEDA, this.rapidez + 2);
      this.vel.x = f.x * r;
      this.vel.z = f.z * r;
      this.cambiar("rueda");
      this.alEvento({ tipo: "rueda" });
    }
    if (this.estado === "rueda") {
      this.ataques.push({ tipo: "golpe", x: this.pos.x, y: this.pos.y + 0.4, z: this.pos.z, radio: 0.75, id: this.idRueda });
      if (this.tEstado > 0.5) this.cambiar(this.enSuelo ? (m.agacha ? "agachado" : "corre") : "aire");
    }
    if (this.estado === "saltoRueda") this.ataques.push({ tipo: "golpe", x: this.pos.x, y: this.pos.y + 0.45, z: this.pos.z, radio: 0.8, id: this.idRueda });
    if (this.estado === "panza") {
      // deslizándose de panza: arrolla lo que encuentra y se va frenando
      this.ataques.push({ tipo: "golpe", x: this.pos.x + this.frente.x * 0.4, y: this.pos.y + 0.3, z: this.pos.z + this.frente.z * 0.4, radio: 0.75, id: this.idGolpe });
      if (this.enSuelo) {
        const r = this.rapidez;
        const nueva = Math.max(0, r - PANZA_FRENO * h);
        if (r > 0) {
          this.vel.x *= nueva / r;
          this.vel.z *= nueva / r;
        }
        if (nueva < 1.6 || this.tEstado > 0.95) this.cambiar("aterriza");
      } else if (this.tEstado > 0.12) this.cambiar("aire");
    }
    if (this.estado === "tobogan") this.ataques.push({ tipo: "golpe", x: this.pos.x, y: this.pos.y + 0.35, z: this.pos.z, radio: 0.75, id: this.idRueda });

    /* ---------------- enganche: el guante lo tira hacia la argolla ---------------- */
    if (this.estado === "enganche" && this.enganche) {
      const d = new THREE.Vector3().subVectors(this.enganche, this.pos);
      d.y -= 0.6; // las manos, no los pies, llegan a la argolla
      const l = d.length();
      if (l < 0.6 || this.tEstado > 1.2) {
        // se suelta con impulso hacia adelante y hacia arriba
        const hx = this.vel.x,
          hz = this.vel.z;
        const hl = Math.hypot(hx, hz) || 1;
        this.vel.set((hx / hl) * SUELTA_H, SUELTA_Y, (hz / hl) * SUELTA_H);
        this.enganche = null;
        this.planeoResta = PLANEO_MAX;
        this.giroAireUsado = false;
        this.saltoSostenido = false;
        this.cambiar("mortal");
        this.alEvento({ tipo: "suelta" });
      } else {
        const v = Math.min(TIRON, l / h);
        this.vel.set((d.x / l) * v, (d.y / l) * v, (d.z / l) * v);
        this.dir = Math.atan2(d.x, d.z);
      }
    }

    /* ---------------- golpe (combo de tres), picada y giro ---------------- */
    this.reloj += h;
    if (this.enSuelo) this.picadaUsada = false;
    if (this.golpePendiente && !bloqueado && !this.enSuelo && !this.picadaUsada && !this.conGuantes && (e === "aire" || e === "mortal" || e === "voltereta" || e === "planeo") && this.tGiro <= 0) {
      // picada: se lanza de cabeza hacia adelante, golpeando lo que encuentre
      this.golpePendiente = false;
      this.picadaUsada = true;
      this.tPicada = 0.34;
      this.idGolpe = this.idAtaque++;
      this.vel.x = f.x * 12;
      this.vel.z = f.z * 12;
      this.vel.y = Math.max(this.vel.y, 3.2);
      this.cambiar("picada");
      this.alEvento({ tipo: "picada" });
    }
    if (this.golpePendiente && !bloqueado && e !== "bomba" && e !== "bombaCae" && e !== "enganche" && e !== "picada" && this.enfriaGolpe <= 0 && this.tGiro <= 0) {
      this.golpePendiente = false;
      // seguir pegando a tiempo encadena el combo: 1, 2… ¡y remate!
      this.comboGolpe = this.enSuelo && this.reloj - this.tUltimoGolpe < 0.5 && this.comboGolpe < 3 ? this.comboGolpe + 1 : 1;
      const remate = this.comboGolpe === 3 && this.enSuelo && !this.conGuantes;
      this.tGolpe = remate ? 0.42 : 0.26;
      this.enfriaGolpe = remate ? 0.5 : 0.22;
      this.idGolpe = this.idAtaque++;
      this.golpes++;
      if (this.enSuelo) {
        const empuje = remate ? 7 : 3.5;
        this.vel.x += f.x * empuje;
        this.vel.z += f.z * empuje;
        if (remate) this.vel.y = 4.5;
      }
      if (e !== "largo" && e !== "planeo") this.cambiar(remate ? "remate" : "golpe");
      this.alEvento({ tipo: "golpe", n: remate ? 3 : this.comboGolpe });
      if (this.conGuantes) this.tGolpe = 0.2;
      if (remate) this.comboGolpe = 0;
    }
    if (this.tPicada > 0) {
      this.tPicada -= h;
      this.ataques.push({ tipo: "golpe", x: this.pos.x + f.x * 0.5, y: this.pos.y + 0.5, z: this.pos.z + f.z * 0.5, radio: 0.95, id: this.idGolpe, fuerte: true });
      if (this.tPicada <= 0 && this.estado === "picada") this.cambiar(this.enSuelo ? "quieto" : "aire");
    }
    this.golpePendiente = false;
    if (this.golpePrev && e !== "bomba" && e !== "bombaCae" && !bloqueado && this.tGiro <= 0) {
      this.carga += h; // mantener el golpe carga el giro
      if (this.carga > 0.2 && this.tGolpe <= 0 && this.estado !== "carga" && this.enSuelo) this.cambiar("carga");
    }
    if (this.giroPendiente && !bloqueado) {
      this.giroPendiente = false;
      this.tGiro = 0.55;
      this.idGiro = this.idAtaque++;
      this.carga = 0;
      if (!this.enSuelo && !this.giroAireUsado) {
        this.vel.y = Math.max(this.vel.y, 5.5); // un saltito en el aire, una vez por salto
        this.giroAireUsado = true;
      }
      this.cambiar("giro");
      this.alEvento({ tipo: "giro" });
    }
    if (this.estado === "carga" && !this.golpePrev) this.cambiar(this.enSuelo ? "quieto" : "aire");
    if (this.tGolpe > 0) {
      this.tGolpe -= h;
      this.tUltimoGolpe = this.reloj;
      if (this.estado === "remate") {
        // remate: una vuelta completa que pega alrededor y adelante, fuerte
        const t = 0.42 - this.tGolpe;
        if (t > 0.08 && t < 0.34) this.ataques.push({ tipo: "golpe", x: this.pos.x + f.x * 0.6, y: this.pos.y + 0.6, z: this.pos.z + f.z * 0.6, radio: 1.3, id: this.idGolpe, fuerte: true });
        if (this.tGolpe <= 0) this.cambiar(this.enSuelo ? "quieto" : "aire");
      } else {
        const t = 0.26 - this.tGolpe;
        if (t > 0.03 && t < 0.2 && !this.conGuantes) this.ataques.push({ tipo: "golpe", x: this.pos.x + f.x * 0.75, y: this.pos.y + 0.65, z: this.pos.z + f.z * 0.75, radio: 0.8, id: this.idGolpe });
        if (this.tGolpe <= 0 && this.estado === "golpe") this.cambiar(this.enSuelo ? "quieto" : "aire");
      }
    }
    if (this.tGiro > 0) {
      this.tGiro -= h;
      this.ataques.push({ tipo: "giro", x: this.pos.x, y: this.pos.y + 0.6, z: this.pos.z, radio: 1.65, id: this.idGiro });
      if (this.tGiro <= 0 && this.estado === "giro") this.cambiar(this.enSuelo ? "quieto" : "aire");
    }

    /* ---------------- control horizontal ---------------- */
    let mx = m.x,
      mz = m.z;
    if (bloqueado || this.quieto) mx = mz = 0;
    const mag = Math.min(1, Math.hypot(mx, mz));
    let vmax = VMAX;
    let acel = this.enSuelo ? ACEL_SUELO : ACEL_AIRE;
    // en el hielo se acelera y se frena mucho más lento (resbala)
    const hielo = this.enSuelo && (this.suelo?.resbalaEn ? this.suelo.resbalaEn(this.pos.x, this.pos.z) : !!this.suelo?.resbala);
    if (hielo) acel *= 0.2;
    const est = this.estado;
    if (est === "agachado") vmax = 2.4;
    if (est === "carga") vmax = 3.2;
    if (est === "golpe" && this.enSuelo) vmax = 4.5;
    if (est === "aterriza") vmax = 2;
    if (est === "planeo") {
      // el planeo conserva el impulso que traía y lo va perdiendo de a poco
      this.velPlaneo = Math.max(VEL_PLANEO, this.velPlaneo - 7 * h);
      vmax = this.velPlaneo;
    }
    const enBomba = est === "bomba" || est === "bombaCae";
    if (this.enSuelo && est === "corre" && this.rapidez > 5.5 && mag > 0.5 && !bloqueado) {
      const r = this.rapidez;
      if ((mx * this.vel.x + mz * this.vel.z) / (mag * r) < -0.55) this.cambiar("derrape");
    }
    if (this.estado === "derrape") acel *= 1.6;
    if (est === "largo") {
      // en el salto largo solo se corrige un poco la dirección
      const r = this.rapidez || 1;
      const giro = mx * Math.cos(this.dir) - mz * Math.sin(this.dir);
      const ang = Math.atan2(this.vel.x, this.vel.z) + giro * 1.2 * h;
      this.vel.x = Math.sin(ang) * r;
      this.vel.z = Math.cos(ang) * r;
      this.dir = ang;
    } else if (enBomba || bloqueado || est === "enganche" || est === "pared") {
      if (enBomba) this.vel.x = this.vel.z = 0;
      if (est === "pared" && this.ultimaPared) {
        // pegado a la pared (empuja un poquito contra ella para seguir tocándola)
        this.vel.x = -this.ultimaPared.nx * 1.2;
        this.vel.z = -this.ultimaPared.nz * 1.2;
        this.dir = Math.atan2(-this.ultimaPared.nx, -this.ultimaPared.nz);
      }
    } else if (est === "tobogan") {
      // cuesta abajo: lo empuja la pendiente; la palanca lo dobla un poco
      const p = this.pendiente();
      this.vel.x += p.x * TOBOGAN_ACEL * h + mx * 9 * h;
      this.vel.z += p.z * TOBOGAN_ACEL * h + mz * 9 * h;
      const r = this.rapidez;
      const tope = Math.min(TOBOGAN_MAX, Math.max(0, r - 1.2 * h));
      if (r > 0) {
        this.vel.x *= tope / r;
        this.vel.z *= tope / r;
      }
      if (r > 0.5) this.dir = Math.atan2(this.vel.x, this.vel.z);
    } else if (est === "rueda" || est === "panza" || est === "saltoRueda") {
      // rodando: se dobla un poco hacia donde apunta la palanca, sin frenar
      const r = this.rapidez || 1;
      const giro = mx * Math.cos(this.dir) - mz * Math.sin(this.dir);
      this.dir = Math.atan2(this.vel.x, this.vel.z) + giro * 2.2 * h;
      this.vel.x = Math.sin(this.dir) * r;
      this.vel.z = Math.cos(this.dir) * r;
    } else {
      const dx = mx * vmax,
        dz = mz * vmax;
      if (mag > 0.05) {
        const ax = dx - this.vel.x,
          az = dz - this.vel.z;
        const l = Math.hypot(ax, az);
        const paso = acel * h;
        if (l > paso) {
          this.vel.x += (ax / l) * paso;
          this.vel.z += (az / l) * paso;
        } else {
          this.vel.x = dx;
          this.vel.z = dz;
        }
      } else if (this.enSuelo) {
        const r = this.rapidez;
        const nueva = Math.max(0, r - FRENO * (hielo ? 0.06 : 1) * h);
        if (r > 0) {
          this.vel.x *= nueva / r;
          this.vel.z *= nueva / r;
        }
      }
      // mirar hacia donde se mueve (en el aire gira más lento)
      if (mag > 0.1 && est !== "golpe" && est !== "voltereta" && this.estado !== "derrape") {
        const meta = Math.atan2(mx, mz);
        let d = meta - this.dir;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.dir += d * (1 - Math.exp(-h * (this.enSuelo ? 20 : 9)));
      }
    }

    /* ---------------- agacharse y Bomba de nube ---------------- */
    if (this.agachaPendiente) {
      this.agachaPendiente = false;
      if (!this.enSuelo && !enBomba && !bloqueado && est !== "herido" && !this.quieto) {
        this.cambiar("bomba");
        this.vel.set(0, 0, 0);
        this.tGiro = 0;
        this.idBomba = this.idAtaque++;
      }
    }
    if (this.enSuelo && !bloqueado) {
      if (m.agacha && (est === "quieto" || est === "corre" || est === "aterriza") && this.rapidez < 4.2) this.cambiar("agachado");
      if (!m.agacha && est === "agachado") this.cambiar("quieto");
      // tobogán: agachado en una bajada (de la tierra firme)
      if (this.suelo?.alturaEn) {
        const p = this.pendiente();
        const pend = Math.hypot(p.x, p.z);
        if (m.agacha && pend > TOBOGAN_PEND && (this.estado === "agachado" || this.estado === "corre") && this.tEstado > 0.08) {
          this.cambiar("tobogan");
          this.idRueda = this.idAtaque++;
          this.alEvento({ tipo: "tobogan" });
        } else if (this.estado === "tobogan" && (!m.agacha || (pend < 0.05 && this.rapidez < 2.5))) this.cambiar(this.rapidez > 0.4 ? "corre" : "quieto");
      }
    }
    if (this.estado === "tobogan" && !this.enSuelo && this.tEstado > 0.15) this.cambiar("aire");

    /* ---------------- saltos ---------------- */
    if (this.buffer > 0 && !bloqueado && !this.quieto) {
      const puedeSaltar = this.enSuelo || this.coyote > 0;
      const paredCerca = !this.enSuelo && this.ultimaPared && (this.estado === "pared" || (this.tSinPared < 0.12 && (this.estado === "aire" || this.estado === "mortal")));
      if (this.enSuelo && est === "panza") {
        // salto de panza: un saltito hacia adelante con voltereta
        this.vel.x = f.x * SALTO_PANZA_H;
        this.vel.z = f.z * SALTO_PANZA_H;
        this.vel.y = SALTO_PANZA_Y;
        this.saltar("mortal");
        this.alEvento({ tipo: "saltoPanza" });
      } else if (puedeSaltar && est === "rueda") {
        // salto rodante: sale hecho bolita, rápido y lejos
        const r = Math.max(this.rapidez, SALTO_RUEDA_H);
        this.vel.x = f.x * r;
        this.vel.z = f.z * r;
        this.vel.y = SALTO_RUEDA_Y;
        this.saltar("saltoRueda");
        this.alEvento({ tipo: "saltoRueda" });
      } else if (paredCerca && this.ultimaPared) {
        // salto de pared: se impulsa hacia afuera y arriba, mirando al otro lado
        const p = this.ultimaPared;
        this.vel.set(p.nx * PARED_SALTO_H, PARED_SALTO_Y, p.nz * PARED_SALTO_H);
        this.dir = Math.atan2(p.nx, p.nz);
        this.saltar("mortal");
        this.corteHecho = true;
        this.enfriaPared = 0.22;
        this.tSinPared = 9;
        this.alEvento({ tipo: "saltoPared" });
      } else if (this.enSuelo && this.ventanaBomba > 0) {
        // salto bomba: saltar justo después de aterrizar con la bomba
        this.vel.y = SALTO_BOMBA;
        this.saltar("mortal");
        this.alEvento({ tipo: "saltoBomba" });
      } else if (this.enSuelo && this.estado === "derrape" && mag > 0.3) {
        // salto lateral: saltar mientras derrapa (alto, hacia el lado nuevo)
        this.dir = Math.atan2(mx, mz);
        this.vel.x = mx * 4;
        this.vel.z = mz * 4;
        this.vel.y = SALTO_LATERAL;
        this.saltar("mortal");
        this.alEvento({ tipo: "voltereta" });
      } else if (puedeSaltar && m.agacha && this.rapidez > 4 && est !== "aterriza") {
        // salto largo
        this.vel.x = f.x * LARGO_V;
        this.vel.z = f.z * LARGO_V;
        this.vel.y = LARGO_Y;
        this.saltar("largo");
        this.alEvento({ tipo: "largo" });
      } else if (puedeSaltar && (m.agacha || est === "agachado")) {
        // voltereta hacia atrás: el salto alto desde quieto
        this.vel.x = -f.x * 3.2;
        this.vel.z = -f.z * 3.2;
        this.vel.y = VOLTERETA;
        this.saltar("voltereta");
        this.alEvento({ tipo: "voltereta" });
      } else if (puedeSaltar) {
        // salto normal / triple salto (al encadenar saltos corriendo)
        if (this.tDesdeAterrizaje < VENTANA_COMBO && this.rapidez > 3.5 && this.combo < 3 && this.combo > 0) this.combo++;
        else this.combo = 1;
        this.vel.y = SALTOS[this.combo - 1];
        this.ultimoSalto = this.combo;
        this.saltar(this.combo === 3 ? "mortal" : "aire");
        this.alEvento({ tipo: "salto", n: this.combo as 1 | 2 | 3 });
        if (this.combo === 3) this.combo = 0;
      }
    }
    // salto variable: soltar el botón pronto corta la subida (solo en el salto normal)
    if (!m.salto && this.saltoSostenido && !this.corteHecho && this.vel.y > 4 && this.estado === "aire") {
      this.vel.y *= 0.5;
      this.corteHecho = true;
    }
    if (!m.salto) this.saltoSostenido = false;

    /* ---------------- planeo (mantener saltar en el aire) ---------------- */
    const puedePlanear = !this.enSuelo && m.salto && this.planeoResta > 0 && this.vel.y < 1.5 && !bloqueado && !this.quieto;
    const estadosPlaneo: EstadoAnim[] = ["aire", "mortal", "voltereta", "largo", "planeo", "golpe", "saltoRueda"];
    if (puedePlanear && estadosPlaneo.includes(this.estado) && this.tGiro <= 0) {
      if (this.estado !== "planeo") {
        this.tPlaneo = 0;
        this.velPlaneo = Math.max(VEL_PLANEO, this.rapidez);
        this.cambiar("planeo");
        this.alEvento({ tipo: "planeo" });
      }
    } else if (this.estado === "planeo") {
      this.cambiar("aire");
    }
    if (this.estado === "planeo") {
      this.tPlaneo += h;
      this.planeoResta -= h;
      if (this.viento > 0) this.planeoResta = Math.max(this.planeoResta, 0.25); // en la corriente no se cansa
      const meta = this.viento > 0 ? 8 * this.viento : this.tPlaneo < 0.3 ? 1.4 : -1.4;
      this.vel.y += (meta - this.vel.y) * (1 - Math.exp(-h * 14));
      this.ataques.push({ tipo: "planeo", x: this.pos.x, y: this.pos.y, z: this.pos.z, radio: 0.85, bajo: 2.6, id: this.idAtaque++ });
    }

    /* ---------------- gravedad ---------------- */
    if (this.estado === "bomba") {
      this.vel.y = 0;
      if (this.tEstado >= BOMBA_PAUSA) {
        this.cambiar("bombaCae");
        this.vel.y = -BOMBA_V;
      }
    } else if (this.estado === "bombaCae") {
      this.vel.y = -BOMBA_V;
      this.ataques.push({ tipo: "bomba", x: this.pos.x, y: this.pos.y, z: this.pos.z, radio: 0.7, id: this.idBomba });
    } else if (this.estado === "pared") {
      // se desliza despacio por la pared
      this.vel.y = Math.max(-PARED_CAIDA, this.vel.y - G * 0.7 * h);
    } else if (this.estado !== "planeo" && this.estado !== "enganche") {
      const g = this.vel.y < 0 ? G * 1.12 : G;
      this.vel.y = Math.max(-CAIDA_MAX, this.vel.y - g * h);
      // la corriente de aire frena la caída aunque no planee
      if (this.viento > 0 && !this.enSuelo && this.vel.y < -2) this.vel.y += G * 0.85 * this.viento * h;
    }

    /* ---------------- moverse y chocar ---------------- */
    const pies0 = this.pos.y;
    const estabaEnSuelo = this.enSuelo;
    const x0 = this.pos.x,
      z0 = this.pos.z;
    // las plataformas móviles llevan a quien está encima (el desplazamiento del cuadro se reparte en pasos)
    this.pos.x += this.vel.x * h;
    this.pos.y += this.vel.y * h;
    this.pos.z += this.vel.z * h;
    if (!this.volando) {
      this.pos.x += this.empuje.x * h;
      this.pos.z += this.empuje.y * h;
    }

    let mejor: Suelo | null = null;
    let mejorTop = -Infinity;
    const ax = this.pos.x,
      az = this.pos.z;
    let choco = false;
    for (const s of suelos) {
      if (!s.activa) continue;
      if (s.alturaEn) {
        // tierra firme: los acantilados son paredes; el suelo sube y baja con el terreno
        if (s.chocar?.(this.pos, x0, z0, this.pos.y, RADIO)) choco = true;
        const top = s.alturaEn(this.pos.x, this.pos.z);
        if (top == null || this.vel.y > 0.001) continue;
        const cruzo = pies0 >= top - 0.06 && this.pos.y <= top + 0.001;
        const escalon = this.pos.y < top && this.pos.y > top - ESCALON;
        // bajadas: sigue pegado al suelo (sin saltitos) si venía caminando
        const bajada = estabaEnSuelo && this.pos.y >= top && this.pos.y - top < 0.4;
        if ((cruzo || escalon || bajada) && top > mejorTop) (mejor = s), (mejorTop = top);
        continue;
      }
      // paredes: si los pies están bajo el borde, el lado de la isla empuja
      if (this.pos.y < s.top - 0.35 && this.pos.y + ALTURA > s.bottom && s.empujar(this.pos, RADIO) && !s.dx && !s.dz && !s.dy) choco = true;
      if (this.vel.y <= 0.001 && s.contiene(this.pos.x, this.pos.z, -0.08)) {
        const cruzo = pies0 >= s.top - 0.06 && this.pos.y <= s.top + 0.001;
        // escalón (caminando) o ayuda de borde (cayendo justo al lado de la orilla): sube a la isla
        const escalon = this.pos.y < s.top && this.pos.y > s.top - (estabaEnSuelo ? 0.36 : 0.32);
        if ((cruzo || escalon) && s.top > mejorTop) (mejor = s), (mejorTop = s.top);
      }
    }
    // seguir pegado al suelo si apenas se despegó (bajadas suaves, plataformas que bajan)
    if (!mejor && estabaEnSuelo && this.vel.y <= 0 && this.suelo && !this.suelo.alturaEn && this.suelo.activa && this.suelo.contiene(this.pos.x, this.pos.z, -0.08) && this.pos.y > this.suelo.top - 0.4) (mejor = this.suelo), (mejorTop = this.suelo.top);

    if (mejor) {
      const impacto = -Math.min(0, this.vel.y);
      this.pos.y = mejorTop;
      this.enSuelo = true;
      this.suelo = mejor;
      this.ultimoSueloY = mejorTop;
      this.coyote = COYOTE;
      if (!estabaEnSuelo) this.aterrizar(mejor, impacto);
      else if (this.vel.y < 0) this.vel.y = 0;
      if (mejor.tipo === "rebote" && this.enSuelo) {
        mejor.pisar();
        const v = this.estado === "aterriza" && this.tEstado < 0.05 ? REBOTE * 1.18 : REBOTE;
        this.vel.y = v;
        this.enSuelo = false;
        this.suelo = null;
        this.planeoResta = PLANEO_MAX;
        this.giroAireUsado = false;
        this.picadaUsada = false;
        this.cambiar("mortal");
        this.alEvento({ tipo: "rebote", suelo: mejor });
      }
    } else {
      if (estabaEnSuelo && this.vel.y <= 0) this.vel.y = Math.min(this.vel.y, 0);
      this.enSuelo = false;
      this.suelo = null;
      if (estabaEnSuelo && (this.estado === "quieto" || this.estado === "corre" || this.estado === "agachado" || this.estado === "aterriza" || this.estado === "derrape" || this.estado === "rueda" || this.estado === "empuja")) this.cambiar("aire");
    }

    /* ---------------- pared y cornisa (en el aire, contra una pared) ---------------- */
    this.contacto = null;
    if (choco) {
      let nx = this.pos.x - ax,
        nz = this.pos.z - az;
      let l = Math.hypot(nx, nz);
      if (l < 1e-6) {
        nx = -this.vel.x;
        nz = -this.vel.z;
        l = Math.hypot(nx, nz);
      }
      if (l > 1e-6) this.contacto = { nx: nx / l, nz: nz / l };
    }
    const enAire: EstadoAnim[] = ["aire", "mortal", "voltereta", "planeo", "picada", "pared"];
    // empujar una pared caminando contra ella (la pose de empujar, como Mario)
    if (this.enSuelo && this.contacto && (this.estado === "quieto" || this.estado === "corre" || this.estado === "empuja")) {
      const hacia = mx * -this.contacto.nx + mz * -this.contacto.nz;
      if (hacia > 0.6) {
        if (this.estado !== "empuja") this.cambiar("empuja");
        this.dir = Math.atan2(-this.contacto.nx, -this.contacto.nz);
      }
    }
    if (this.estado === "empuja") {
      const c = this.contacto;
      if (!this.enSuelo || !c || mx * -c.nx + mz * -c.nz < 0.4) this.cambiar(this.rapidez > 0.4 ? "corre" : "quieto");
    }
    if (!this.enSuelo && this.contacto && this.enfriaPared <= 0 && enAire.includes(this.estado) && !this.quieto) {
      const c = this.contacto;
      const hacia = mx * -c.nx + mz * -c.nz;
      // ¿hay un borde arriba, a la altura de las manos? se agarra
      const bx = this.pos.x - c.nx * (RADIO + 0.4),
        bz = this.pos.z - c.nz * (RADIO + 0.4);
      const arriba = this.vel.y <= 0.5 ? this.sueloEn(suelos, bx, bz, this.pos.y + CORNISA_MIN, this.pos.y + CORNISA_MAX) : null;
      if (arriba && hacia > -0.2) {
        this.cornisa = { x: bx, z: bz, top: arriba.top, nx: c.nx, nz: c.nz, suelo: arriba.s, desde: new THREE.Vector3(), sube: 0 };
        this.pos.y = arriba.top - 1.15;
        this.vel.set(0, 0, 0);
        this.ultimaPared = null;
        this.cambiar("cornisa");
        this.alEvento({ tipo: "cornisa" });
      } else if (this.vel.y < 1.5 && hacia > 0.35) {
        if (this.estado !== "pared") {
          this.cambiar("pared");
          this.alEvento({ tipo: "pared" });
        }
        this.ultimaPared = { ...c };
        this.tSinPared = 0;
      }
    }
    if (this.estado === "pared") {
      // se suelta si deja de tocar la pared, si tira para afuera o si llega al suelo
      const hacia = this.ultimaPared ? mx * -this.ultimaPared.nx + mz * -this.ultimaPared.nz : 0;
      if (this.enSuelo) this.cambiar("quieto");
      else if (!this.contacto || hacia < -0.3) {
        this.cambiar("aire");
        if (hacia < -0.3 && this.ultimaPared) {
          this.vel.x = this.ultimaPared.nx * 2.5;
          this.vel.z = this.ultimaPared.nz * 2.5;
        }
      } else this.tSinPared = 0;
    }

    /* ---------------- estado de suelo ---------------- */
    if (this.enSuelo) {
      const r = this.rapidez;
      const st = this.estado;
      if (st === "aterriza" && this.tEstado > 0.16) this.cambiar("quieto");
      if (st === "derrape" && this.tEstado > 0.24) this.cambiar(r > 0.4 ? "corre" : "quieto");
      if (st === "aire" || st === "planeo" || st === "mortal" || st === "voltereta" || st === "largo" || st === "enganche" || st === "picada" || st === "saltoRueda") this.cambiar(r > 0.4 ? "corre" : "quieto");
      if (this.estado === "quieto" && r > 0.4) this.cambiar("corre");
      if (this.estado === "corre" && r <= 0.4) this.cambiar("quieto");
      if (this.estado === "corre") {
        this.pasoT += h * r;
        if (this.pasoT > 1.6) {
          this.pasoT = 0;
          this.alEvento({ tipo: "paso", x: this.pos.x, y: this.pos.y, z: this.pos.z });
        }
      }
    }
  }

  /** La altura de un suelo en (x, z), o null. */
  private alturaDe(s: Suelo, x: number, z: number): number | null {
    return s.alturaEn ? s.alturaEn(x, z) : s.contiene(x, z, -0.15) ? s.top : null;
  }
  /** Hacia dónde baja la tierra firme bajo los pies (vector cuesta abajo, de largo = la pendiente). */
  private pendiente(): { x: number; z: number } {
    const s = this.suelo;
    if (!s?.alturaEn) return { x: 0, z: 0 };
    const e = 0.45;
    const { x, z } = this.pos;
    const a = s.alturaEn(x + e, z),
      b = s.alturaEn(x - e, z),
      c = s.alturaEn(x, z + e),
      d = s.alturaEn(x, z - e);
    if (a == null || b == null || c == null || d == null) return { x: 0, z: 0 };
    // (las paredes no son bajadas)
    const gx = (b - a) / (2 * e),
      gz = (d - c) / (2 * e);
    if (Math.abs(gx) > 1.2 || Math.abs(gz) > 1.2) return { x: 0, z: 0 };
    return { x: gx, z: gz };
  }

  /** El suelo más alto en (x, z) cuya altura quede entre `min` y `max` (para agarrarse de las cornisas). */
  private sueloEn(suelos: Suelo[], x: number, z: number, min: number, max: number): { s: Suelo; top: number } | null {
    let mejor: { s: Suelo; top: number } | null = null;
    for (const s of suelos) {
      if (!s.activa || s.dx || s.dy || s.dz || s.tipo === "rebote") continue;
      const top = s.alturaEn ? s.alturaEn(x, z) : s.contiene(x, z, -0.15) ? s.top : null;
      if (top == null || top < min || top > max) continue;
      // que haya lugar para pararse arriba (no al borde de otra pared)
      if (s.alturaEn && s.alturaEn(x - 0.0, z) == null) continue;
      if (!mejor || top > mejor.top) mejor = { s, top };
    }
    return mejor;
  }

  private saltar(estado: EstadoAnim) {
    this.enSuelo = false;
    this.suelo = null;
    this.coyote = 0;
    this.buffer = 0;
    this.ventanaBomba = 0;
    this.saltoSostenido = true;
    this.corteHecho = estado !== "aire";
    this.planeoResta = PLANEO_MAX;
    this.giroAireUsado = false;
    this.picadaUsada = false;
    this.cambiar(estado);
  }

  private aterrizar(s: Suelo, impacto: number) {
    s.pisar();
    this.tDesdeAterrizaje = 0;
    this.planeoResta = PLANEO_MAX;
    this.giroAireUsado = false;
    if (this.estado === "bombaCae") {
      this.ventanaBomba = 0.26;
      this.cambiar("aterriza");
      this.alEvento({ tipo: "bomba", x: this.pos.x, y: this.pos.y, z: this.pos.z });
    } else if (this.estado === "picada") {
      // la picada termina en planchazo: se desliza de panza
      this.combo = 0;
      const r = this.rapidez;
      const f = this.frente;
      if (r < PANZA_MIN) {
        this.vel.x = f.x * PANZA_MIN;
        this.vel.z = f.z * PANZA_MIN;
      }
      this.tPicada = 0;
      this.cambiar("panza");
      this.alEvento({ tipo: "panza" });
    } else {
      // el triple salto solo sigue si se venía de un salto normal
      if (this.estado !== "aire") this.combo = 0;
      if (this.estado === "largo" || impacto > 16) this.cambiar("aterriza");
    }
    this.vel.y = 0;
    this.alEvento({ tipo: "aterriza", fuerza: impacto, suelo: s });
  }
}
