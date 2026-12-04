/**
 * Los guardianes de los capítulos 2 y 3 (el del capítulo 1 es el Capitán Trueno, en enemigos.ts).
 * Cada uno pelea distinto:
 *  - Sargento Ventisca (capítulo 2): búho de nube. Lanza abanicos de plumas (hay que saltarlas), sopla un
 *    ventarrón que te empuja hacia la orilla (corre en contra) y se lanza en picada sobre una marca. Al caer
 *    queda con el pico enterrado: ¡ese es el momento de pegarle!
 *  - Comandante Granizo (capítulo 3): nube de hielo que flota alto, fuera de alcance. Tira bombas de granizo
 *    que se quedan en el suelo con la mecha prendida: ¡golpéalas para devolvérselas! Si una le pega, cae
 *    mareado al suelo. También hace llover granizo sobre marcas y levanta filas de picos de hielo.
 */
import * as THREE from "three";
import { Enemigo, Marca, type Mundo } from "./enemigos";
import { geoBolaNube, plastico, plasticoUnico, texturaOjosEnojados } from "./geometrias";
import { ALTURA } from "./jugador";
import type { Ataque } from "./tipos";

/** Lo que el motor necesita de cualquier jefe (el Capitán Trueno también lo cumple). */
export interface Jefe extends Enemigo {
  readonly despierto: boolean;
  vida: number;
  despertar(m: Mundo): void;
  reiniciar(m: Mundo): void;
}

let ojosTex: THREE.CanvasTexture | null = null;
function ojos(ancho: number) {
  ojosTex ??= texturaOjosEnojados();
  return new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho / 2), new THREE.MeshBasicMaterial({ map: ojosTex, transparent: true, depthWrite: false }));
}

/** Lo común a los guardianes: dormir, despertar, mareo, recibir golpes, herido y derrota. */
abstract class Guardian extends Enemigo implements Jefe {
  readonly nombre: string;
  vida: number;
  readonly max: number;
  protected centro: { x: number; z: number };
  protected arena: number;
  protected yBase: number;
  protected modo = "dormido";
  protected tModo = 0;
  protected paso = 0;
  protected cuerpo = new THREE.Group();
  protected mats: THREE.MeshStandardMaterial[] = [];
  protected estrellas = new THREE.Group();
  /** Cuánto dura el mareo (la ventana para pegarle). */
  protected durMareo = 3.2;

  constructor(x: number, y: number, z: number, arena: number, nombre: string, vida: number) {
    super(x, y, z);
    this.nombre = nombre;
    this.vida = this.max = vida;
    this.centro = { x, z };
    this.arena = arena;
    this.yBase = y;
    this.peligroso = true;
    this.grupo.add(this.cuerpo);
    for (let i = 0; i < 4; i++) this.estrellas.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 })));
    this.estrellas.visible = false;
    this.grupo.add(this.estrellas);
  }

  get despierto() {
    return this.modo !== "dormido";
  }
  get mareado() {
    return this.modo === "mareado";
  }
  protected get furia() {
    return this.max - this.vida;
  }
  protected get rapidez() {
    return 1 + this.furia * 0.14;
  }
  protected cambiar(mo: string) {
    this.modo = mo;
    this.tModo = 0;
  }
  protected abstract limpiar(m: Mundo): void;
  protected abstract siguiente(m: Mundo): void;
  protected abstract alDespertar(m: Mundo): void;

  despertar(m: Mundo) {
    if (this.modo !== "dormido") return;
    this.alDespertar(m);
    this.cambiar("intro");
    this.paso = 0;
    m.sacudir(0.5);
    m.jefeVida(this.nombre, this.vida, this.max);
  }
  reiniciar(m: Mundo) {
    this.vida = this.max;
    this.x = this.centro.x;
    this.z = this.centro.z;
    this.y = this.yBase;
    this.dir = 0;
    this.paso = 0;
    this.brillo(0x000000, 0);
    this.cuerpo.rotation.set(0, 0, 0);
    this.limpiar(m);
    this.cambiar("dormido");
  }

  recibir(a: Ataque, m: Mundo) {
    if (a.tipo === "planeo") return;
    if (!this.mareado) {
      m.sonido.tocar("pisoton");
      m.particulas.emitir(a.x, a.y, a.z, { n: 6, color: 0xffffff, vel: 3, tam: 0.25, vida: 0.3 });
      return;
    }
    this.recibirGolpe(m);
  }
  pisado(m: Mundo) {
    if (this.mareado) {
      m.jugador.rebotar(15);
      this.recibirGolpe(m);
    } else {
      m.jugador.rebotar(14);
      m.sonido.tocar("rebote");
      this.cuerpo.scale.set(1.2, 0.8, 1.2);
    }
  }
  protected recibirGolpe(m: Mundo) {
    this.vida--;
    m.sonido.tocar("jefeGolpe");
    m.pausaGolpe(0.14);
    m.sacudir(0.7);
    m.particulas.emitir(this.x, this.y + 2, this.z, { n: 30, color: [0xffe066, 0xffffff, 0x9ef0ff], vel: 7, arriba: 4, tam: 0.4, vida: 0.7 });
    m.jefeVida(this.nombre, this.vida, this.max);
    this.limpiar(m);
    if (this.vida <= 0) {
      this.cambiar("derrotado");
      this.peligroso = false;
      m.sonido.tocar("trueno");
    } else {
      m.texto3D(["¡AUCH!", "¡Ya verás!", "¡Grrr!", "¡Uy!"][this.vida % 4], this.x, this.y + 5, this.z, "#ff5c8a", 1.1);
      this.cambiar("herido");
      this.paso = 0;
    }
  }

  protected brillo(color: number, k: number) {
    for (const mt of this.mats) {
      mt.emissive.setHex(color);
      mt.emissiveIntensity = k;
    }
  }
  protected mirar(x: number, z: number, dt: number, rapidez = 6) {
    let a = Math.atan2(x - this.x, z - this.z) - this.dir;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    this.dir += a * (1 - Math.exp(-dt * rapidez));
  }
  /** Un punto dentro de la arena (con margen). */
  protected dentro(x: number, z: number, margen: number) {
    const dx = x - this.centro.x,
      dz = z - this.centro.z;
    const d = Math.hypot(dx, dz);
    const lim = this.arena - margen;
    return d > lim ? { x: this.centro.x + (dx / d) * lim, z: this.centro.z + (dz / d) * lim } : { x, z };
  }

  /** Los modos que comparten todos. Devuelve true si se ocupó del cuadro. */
  protected comunes(dt: number, m: Mundo, alturaFlota: number): boolean {
    const t = m.t;
    this.estrellas.visible = this.mareado;
    switch (this.modo) {
      case "dormido":
        this.cuerpo.position.y = Math.sin(t * 1.2) * 0.08;
        if (Math.random() < dt * 1.5) m.particulas.emitir(this.x + 0.8, this.y + 3.2, this.z + 0.5, { n: 1, color: 0xffffff, vel: 0.3, arriba: 1, tam: 0.5, vida: 1.2, gravedad: -0.5 });
        return true;
      case "intro": {
        // sube a su altura de pelea con un remolino
        const k = Math.min(1, this.tModo / 1.6);
        this.y = this.yBase + alturaFlota * k * k * (3 - 2 * k);
        this.cuerpo.rotation.y = k * Math.PI * 4;
        if (Math.random() < dt * 30) m.particulas.emitir(this.x, this.y + 1, this.z, { n: 2, color: [0xffffff, 0xd8f6ff], vel: 5, arriba: 1, tam: 0.4, vida: 0.5, plano: true });
        if (k >= 1) {
          this.cuerpo.rotation.y = 0;
          this.cambiar("espera");
        }
        return true;
      }
      case "mareado": {
        this.estrellas.rotation.y += dt * 4;
        this.estrellas.children.forEach((e, i) => {
          const a = (i / 4) * Math.PI * 2;
          e.position.set(Math.cos(a) * 1.2, Math.sin(t * 6 + i) * 0.12, Math.sin(a) * 1.2);
        });
        this.brillo(0xfff2a8, 0.2 + Math.sin(t * 8) * 0.15);
        if (this.tModo > this.durMareo / Math.sqrt(this.rapidez)) {
          this.brillo(0, 0);
          this.paso = 0;
          this.cambiar("levanta");
        }
        return true;
      }
      case "herido":
      case "levanta": {
        if (this.modo === "herido") this.brillo(0xffffff, Math.max(0, 0.8 - this.tModo));
        // vuelve al centro y a su altura
        this.x += (this.centro.x - this.x) * (1 - Math.exp(-dt * 2.5));
        this.z += (this.centro.z - this.z) * (1 - Math.exp(-dt * 2.5));
        this.y += (this.yBase + alturaFlota - this.y) * (1 - Math.exp(-dt * 3));
        this.cuerpo.rotation.x *= Math.exp(-dt * 6);
        this.cuerpo.rotation.z = this.modo === "herido" ? Math.sin(this.tModo * 40) * 0.1 : 0;
        if (this.tModo > 1.2) {
          this.brillo(0, 0);
          this.cuerpo.rotation.z = 0;
          this.cambiar("espera");
        }
        return true;
      }
      case "derrotado": {
        this.grupo.rotation.y += dt * (4 + this.tModo * 10);
        const k = Math.max(0, 1 - this.tModo / 1.4);
        this.grupo.scale.setScalar(Math.max(0.01, k));
        this.y += dt * 2;
        if (Math.random() < dt * 30) m.particulas.emitir(this.x, this.y + 2, this.z, { n: 3, color: [0xffffff, 0xffe066, 0xff9fd0, 0x9ef0ff], vel: 6, arriba: 4, tam: 0.45, vida: 0.6 });
        if (k <= 0) {
          this.vivo = false;
          this.grupo.visible = false;
          this.sombra.visible = false;
          m.particulas.emitir(this.x, this.yBase + 2, this.z, { n: 60, color: [0xffffff, 0xffe066, 0xff9fd0, 0x9ef0ff], vel: 9, arriba: 5, tam: 0.55, vida: 1 });
          m.jefeDerrotado(this.centro.x, this.yBase, this.centro.z);
        }
        return true;
      }
    }
    return false;
  }

  protected terminarCuadro(m: Mundo, sombra: number) {
    this.cuerpo.scale.lerp(new THREE.Vector3(1, 1, 1), 0.12);
    this.grupo.position.set(this.x, this.y, this.z);
    if (this.modo !== "derrotado") this.grupo.rotation.y = this.dir;
    this.ponerSombra(m, sombra);
  }
}

/* ============================ Sargento Ventisca ============================ */
interface Pluma {
  malla: THREE.Mesh;
  vx: number;
  vz: number;
  vida: number;
}
/** Colores de cada versión del búho: el sargento (capítulo 2), el búho de escarcha (capítulo 4) y el del templo (capítulo 8). */
export const PIELES_VENTISCA = {
  sargento: { cuerpo: 0xeaf2ff, alas: 0xb7d4f5, gorro: 0x3a6f9a, visera: 0x24496a, pluma: 0xffc4dd },
  escarcha: { cuerpo: 0xffffff, alas: 0xa8dcff, gorro: 0x6fc8ff, visera: 0x3a8fd0, pluma: 0x9ae8ff },
  templo: { cuerpo: 0xfff4ea, alas: 0xffb8d0, gorro: 0xd8323a, visera: 0x7a1e24, pluma: 0xffd04a },
};
const PLANES_VENTISCA = [
  ["plumas", "soplo", "picada"],
  ["plumas", "soplo", "plumas", "picada"],
  ["soplo", "plumas", "soplo", "picada"],
];

export class SargentoVentisca extends Guardian {
  private alas: THREE.Mesh[] = [];
  private plumas: Pluma[] = [];
  private geoPluma: THREE.BufferGeometry;
  private matPluma: THREE.MeshStandardMaterial;
  private marca = new Marca(0x7fd0ff);
  private desde = new THREE.Vector3();
  private hasta = new THREE.Vector3();
  private rafagas: THREE.Mesh[] = [];
  private tiro = 0;
  private enEscena = false;

  constructor(x: number, y: number, z: number, arena: number, nombre: string, piel: keyof typeof PIELES_VENTISCA = "sargento") {
    super(x, y, z, arena, nombre, piel === "sargento" ? 3 : 4);
    const P = PIELES_VENTISCA[piel];
    this.matPluma = plastico(0xffffff, { emisivo: P.pluma, brillo: 0.35 });
    this.radio = 1.7;
    this.altura = 3.2;
    this.durMareo = piel === "sargento" ? 3.4 : 3;
    const cMat = plasticoUnico(P.cuerpo, { rugosidad: 0.55 });
    const bMat = plasticoUnico(P.alas, { rugosidad: 0.5 });
    this.mats.push(cMat, bMat);
    const cuerpo = new THREE.Mesh(geoBolaNube(1.4, 31), cMat);
    cuerpo.position.y = 1.6;
    cuerpo.scale.set(1, 1.08, 0.95);
    cuerpo.castShadow = true;
    const panza = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 16), plastico(0xfff6fb));
    panza.position.set(0, 1.35, 0.6);
    panza.scale.set(1, 1, 0.6);
    const o = ojos(1.9);
    o.position.set(0, 2.05, 1.32);
    const pico = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 12), plastico(0xffb04a));
    pico.rotation.x = Math.PI / 2 + 0.3;
    pico.position.set(0, 1.7, 1.45);
    // orejitas de búho y quepis de sargento con dos galones
    const orejas = [-1, 1].map((s) => {
      const k = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 10), bMat);
      k.position.set(0.75 * s, 2.85, 0.1);
      k.rotation.z = -0.4 * s;
      return k;
    });
    const quepis = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.45, 20), plastico(P.gorro));
    quepis.position.set(0, 3.0, 0);
    const visera = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), plastico(P.visera));
    visera.scale.set(1, 0.25, 0.8);
    visera.position.set(0, 2.8, 0.55);
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.04), plastico(0xffd84a, { emisivo: 0xffc21a, brillo: 0.5 }));
      g.position.set(0, -0.05 + i * 0.13, 0.66);
      g.rotation.z = 0.2;
      quepis.add(g);
    }
    this.cuerpo.add(cuerpo, panza, o, pico, ...orejas, quepis, visera);
    for (const s of [-1, 1]) {
      const g = new THREE.SphereGeometry(0.9, 18, 10);
      g.scale(1.5, 0.3, 0.9);
      g.translate(1.1 * s, 0, 0);
      const ala = new THREE.Mesh(g, bMat);
      ala.position.set(0.8 * s, 1.8, -0.1);
      ala.castShadow = true;
      this.alas.push(ala);
      this.cuerpo.add(ala);
    }
    for (const px of [-0.45, 0.45]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), plastico(0xffb04a));
      p.scale.set(1, 0.5, 1.4);
      p.position.set(px, 0.25, 0.3);
      this.cuerpo.add(p);
    }
    this.estrellas.position.y = 3.7;
    const gp = new THREE.ConeGeometry(0.16, 0.9, 6);
    gp.rotateX(Math.PI / 2);
    this.geoPluma = gp;
    for (let i = 0; i < 10; i++) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      r.visible = false;
      this.rafagas.push(r);
    }
  }

  protected alDespertar(m: Mundo) {
    if (!this.enEscena) {
      this.enEscena = true;
      m.escena.add(this.marca.grupo, ...this.rafagas);
    }
    m.sonido.tocar("planeo");
    m.texto3D("¡FIUUU!", this.x, this.y + 5, this.z, "#3a8fd0", 1.3);
  }

  protected limpiar(m: Mundo) {
    for (const p of this.plumas) m.escena.remove(p.malla);
    this.plumas.length = 0;
    this.marca.ocultar();
    for (const r of this.rafagas) r.visible = false;
  }

  protected siguiente(m: Mundo) {
    const plan = PLANES_VENTISCA[Math.min(PLANES_VENTISCA.length - 1, this.furia)];
    if (this.paso >= plan.length) this.paso = 0;
    const accion = plan[this.paso++];
    const j = m.jugador;
    if (accion === "plumas") {
      this.cambiar("prepPlumas");
      this.tiro = 0;
      m.sonido.tocar("zap");
    } else if (accion === "soplo") {
      this.cambiar("prepSoplo");
      m.sonido.tocar("planeo");
      m.texto3D("¡Fuuuh!", this.x, this.y + 5, this.z, "#3a8fd0", 0.9);
    } else {
      this.desde.set(this.x, this.y, this.z);
      const p = this.dentro(j.pos.x, j.pos.z, 2.4);
      this.hasta.set(p.x, this.yBase, p.z);
      this.marca.mostrar(p.x, this.yBase, p.z, 2.1);
      this.cambiar("sube");
    }
  }

  private lanzarPluma(m: Mundo, ang: number) {
    const malla = new THREE.Mesh(this.geoPluma, this.matPluma);
    malla.position.set(this.x + Math.sin(ang) * 1.4, this.yBase + 0.65, this.z + Math.cos(ang) * 1.4);
    malla.rotation.y = ang;
    malla.castShadow = true;
    m.escena.add(malla);
    const v = 8.5 * this.rapidez;
    this.plumas.push({ malla, vx: Math.sin(ang) * v, vz: Math.cos(ang) * v, vida: 3 });
  }

  private moverPlumas(dt: number, m: Mundo) {
    const j = m.jugador;
    for (let i = this.plumas.length - 1; i >= 0; i--) {
      const p = this.plumas[i];
      p.vida -= dt;
      p.malla.position.x += p.vx * dt;
      p.malla.position.z += p.vz * dt;
      p.malla.rotation.z += dt * 10;
      const pp = p.malla.position;
      if (Math.random() < dt * 20) m.particulas.emitir(pp.x, pp.y, pp.z, { n: 1, color: [0xffffff, 0xffc4dd], vel: 0.3, arriba: 0, tam: 0.2, vida: 0.3, gravedad: 0 });
      const golpea = Math.hypot(j.pos.x - pp.x, j.pos.z - pp.z) < 0.7 && pp.y > j.pos.y - 0.2 && pp.y < j.pos.y + ALTURA;
      if (golpea) j.herir({ x: pp.x - p.vx, z: pp.z - p.vz });
      if (golpea || p.vida <= 0 || Math.hypot(pp.x - this.centro.x, pp.z - this.centro.z) > this.arena + 3) {
        m.escena.remove(p.malla);
        this.plumas.splice(i, 1);
      }
    }
  }

  actualizar(dt: number, m: Mundo) {
    this.moverPlumas(dt, m);
    if (!this.vivo) return;
    this.tModo += dt;
    const j = m.jugador;
    const t = m.t;
    const v = this.rapidez;
    let aleteo = 6;
    this.peligroso = !["mareado", "derrotado", "dormido", "herido"].includes(this.modo);
    for (const r of this.rafagas) if (this.modo !== "soplo") r.visible = false;

    if (!this.comunes(dt, m, 2.4)) {
      switch (this.modo) {
        case "espera": {
          // revolotea alrededor del centro
          const a = t * 0.6;
          const mx = this.centro.x + Math.cos(a) * 3.5,
            mz = this.centro.z + Math.sin(a) * 3.5;
          this.x += (mx - this.x) * (1 - Math.exp(-dt * 1.5));
          this.z += (mz - this.z) * (1 - Math.exp(-dt * 1.5));
          this.y = this.yBase + 2.4 + Math.sin(t * 2.5) * 0.25;
          this.mirar(j.pos.x, j.pos.z, dt);
          if (this.tModo > 0.9 / v) this.siguiente(m);
          break;
        }
        case "prepPlumas": {
          // alas atrás y brillo rosa: ¡vienen plumas!
          aleteo = 0;
          this.alas.forEach((al, i) => (al.rotation.y = (i ? -1 : 1) * Math.min(1, this.tModo / 0.5) * 0.7));
          this.brillo(0xff7fb0, Math.abs(Math.sin(t * 14)) * 0.3);
          this.mirar(j.pos.x, j.pos.z, dt, 8);
          if (this.tModo > 0.6 / v) {
            this.alas.forEach((al) => (al.rotation.y = 0));
            this.brillo(0, 0);
            this.cambiar("plumas");
            this.tiro = 0;
          }
          break;
        }
        case "plumas": {
          // dos o tres abanicos seguidos (cada vez más anchos)
          aleteo = 18;
          const tandas = 2 + Math.min(1, this.furia);
          const cada = 0.55 / v;
          if (this.tiro < tandas && this.tModo > this.tiro * cada) {
            const n = 3 + this.furia + (this.tiro % 2);
            const base = Math.atan2(j.pos.x - this.x, j.pos.z - this.z);
            const abre = 0.22;
            for (let i = 0; i < n; i++) this.lanzarPluma(m, base + (i - (n - 1) / 2) * abre);
            this.tiro++;
            m.sonido.tocar("giro");
            this.cuerpo.scale.set(1.12, 0.92, 1.12);
          }
          this.mirar(j.pos.x, j.pos.z, dt, 4);
          if (this.tModo > tandas * cada + 0.4) this.cambiar("espera");
          break;
        }
        case "prepSoplo": {
          // se infla
          const k = Math.min(1, this.tModo / (0.8 / v));
          this.cuerpo.scale.setScalar(1 + k * 0.2);
          this.mirar(j.pos.x, j.pos.z, dt, 8);
          if (k >= 1) this.cambiar("soplo");
          break;
        }
        case "soplo": {
          // ventarrón: empuja a Cinnabot hacia afuera (que corra en contra)
          aleteo = 26;
          const dur = 2.3;
          const dx = j.pos.x - this.x,
            dz = j.pos.z - this.z;
          const l = Math.hypot(dx, dz) || 1;
          if (Math.abs(j.pos.y - this.yBase) < 4 && Math.hypot(j.pos.x - this.centro.x, j.pos.z - this.centro.z) < this.arena + 1) {
            const f = 4.6 * Math.min(1, this.tModo / 0.3);
            j.empuje.x += (dx / l) * f;
            j.empuje.y += (dz / l) * f;
          }
          this.mirar(j.pos.x, j.pos.z, dt, 3);
          this.cuerpo.scale.set(1.15, 1.05, 1.15);
          // ráfagas visibles
          this.rafagas.forEach((r, i) => {
            const fase = (this.tModo * 1.6 + i / this.rafagas.length) % 1;
            const lado = ((i * 7) % 5) - 2;
            const px = -dz / l,
              pz = dx / l;
            r.visible = true;
            r.position.set(this.x + (dx / l) * fase * 12 + px * lado * 1.1, this.yBase + 0.6 + (i % 3) * 0.7, this.z + (dz / l) * fase * 12 + pz * lado * 1.1);
            r.rotation.y = Math.atan2(dx, dz);
            (r.material as THREE.MeshBasicMaterial).opacity = Math.sin(fase * Math.PI) * 0.7;
          });
          if (this.furia >= 1 && Math.floor(this.tModo / 0.7) !== Math.floor((this.tModo - dt) / 0.7)) this.lanzarPluma(m, Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.5);
          if (this.tModo > dur) {
            for (const r of this.rafagas) r.visible = false;
            this.cambiar("espera");
          }
          break;
        }
        case "sube": {
          // sube alto (aviso) mientras la marca late
          aleteo = 14;
          const k = Math.min(1, this.tModo / (0.7 / v));
          this.y = THREE.MathUtils.lerp(this.desde.y, this.yBase + 6.5, k);
          this.mirar(this.hasta.x, this.hasta.z, dt, 8);
          this.marca.latir(k * 0.5, t);
          if (k >= 1) {
            this.desde.set(this.x, this.y, this.z);
            this.cambiar("picada");
            m.sonido.tocar("derrape");
          }
          break;
        }
        case "picada": {
          aleteo = 0;
          const k = Math.min(1, this.tModo / (0.55 / Math.sqrt(v)));
          this.x = THREE.MathUtils.lerp(this.desde.x, this.hasta.x, k);
          this.z = THREE.MathUtils.lerp(this.desde.z, this.hasta.z, k);
          this.y = THREE.MathUtils.lerp(this.desde.y, this.yBase, k * k);
          this.cuerpo.rotation.x = k * 1.1;
          this.marca.latir(0.5 + k * 0.5, t);
          if (k >= 1) {
            this.marca.ocultar();
            m.sonido.tocar("bomba");
            m.sacudir(0.9);
            m.particulas.emitir(this.x, this.y + 0.2, this.z, { n: 30, color: [0xffffff, 0xd8f6ff], vel: 8, arriba: 1, tam: 0.7, vida: 0.7, plano: true, radio: 1.5 });
            if (Math.hypot(j.pos.x - this.x, j.pos.z - this.z) < 2.6 && j.pos.y < this.y + 1.5) j.herir({ x: this.x, z: this.z });
            // queda con el pico enterrado: ¡ahora!
            this.cambiar("mareado");
            m.texto3D("¡AHORA!", this.x, this.y + 4.5, this.z, "#ffb21a", 1.2);
          }
          break;
        }
      }
    }
    if (this.mareado) {
      // pico enterrado, colita para arriba
      aleteo = 2;
      this.y = this.yBase - 0.2;
      this.cuerpo.rotation.x = 0.9 + Math.sin(t * 3) * 0.05;
      this.cuerpo.rotation.z = Math.sin(t * 3) * 0.12;
    }
    const f = Math.sin(t * aleteo) * (aleteo > 0 ? 0.5 : 0);
    this.alas[0].rotation.z = f;
    this.alas[1].rotation.z = -f;
    this.terminarCuadro(m, 1.8);
  }
}

/* ============================ Comandante Granizo ============================ */
interface Bomba {
  malla: THREE.Mesh;
  modo: "cae" | "suelo" | "vuelve";
  t: number;
  desde: THREE.Vector3;
  hasta: THREE.Vector3;
  marca: Marca;
}
interface Pico {
  malla: THREE.Mesh;
  marca: Marca;
  t: number;
  x: number;
  z: number;
}
/** Colores de cada versión de la nube comandante: de hielo (capítulo 3), de magma (6) y de estrellas (7). */
export const PIELES_GRANIZO = {
  hielo: { cuerpo: 0xc8dcf2, hielo: 0xd6f2ff, brilloHielo: 0x8fd8ff, bomba: 0xe6f6ff, brilloBomba: 0x6fc8ff, cejas: 0x5a7fb0, grito: "¡BRRR!" },
  magma: { cuerpo: 0x4e3e46, hielo: 0xffa04a, brilloHielo: 0xff5a1a, bomba: 0x3a2c30, brilloBomba: 0xff6a1a, cejas: 0x2a1e24, grito: "¡FSSSH!" },
  estrella: { cuerpo: 0x7a6ad8, hielo: 0xfff4a8, brilloHielo: 0xffd04a, bomba: 0xc8b8ff, brilloBomba: 0x9ae8ff, cejas: 0x3a2a8a, grito: "¡ZUUUM!" },
};
const PLANES_GRANIZO = [
  ["bombas", "lluvia", "bombas"],
  ["picos", "bombas", "lluvia", "bombas"],
  ["lluvia", "picos", "bombas", "picos", "bombas"],
  ["picos", "lluvia", "bombas", "picos", "bombas"],
];
const MECHA = 2.8;

export class ComandanteGranizo extends Guardian {
  private bombas: Bomba[] = [];
  private granizos: Pico[] = [];
  private picos: Pico[] = [];
  private geoBomba = new THREE.IcosahedronGeometry(0.55, 1);
  private geoGranizo = new THREE.IcosahedronGeometry(0.3, 0);
  private geoPico = new THREE.ConeGeometry(0.45, 1.8, 6);
  private matHielo: THREE.MeshStandardMaterial;
  private piel: (typeof PIELES_GRANIZO)[keyof typeof PIELES_GRANIZO];
  private tiro = 0;
  private corona: THREE.Group;

  constructor(x: number, y: number, z: number, arena: number, nombre: string, piel: keyof typeof PIELES_GRANIZO = "hielo") {
    super(x, y, z, arena, nombre, piel === "hielo" ? 4 : 5);
    const P = (this.piel = PIELES_GRANIZO[piel]);
    this.matHielo = plastico(P.hielo, { emisivo: P.brilloHielo, brillo: piel === "hielo" ? 0.35 : 0.8, rugosidad: 0.15 });
    this.radio = 1.8;
    this.altura = 3;
    this.durMareo = piel === "hielo" ? 3.6 : 3.2;
    const cMat = plasticoUnico(P.cuerpo, { rugosidad: 0.4 });
    this.mats.push(cMat);
    const cuerpo = new THREE.Mesh(geoBolaNube(1.55, 53), cMat);
    cuerpo.position.y = 1.6;
    cuerpo.scale.set(1.15, 0.95, 1);
    cuerpo.castShadow = true;
    const o = ojos(2.1);
    o.position.set(0, 1.8, 1.45);
    // cejas de hielo y bigote de carámbanos
    const cejas = [-1, 1].map((s) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.14), plastico(P.cejas));
      c.position.set(0.45 * s, 2.35, 1.4);
      c.rotation.z = 0.35 * s;
      return c;
    });
    const bigote = [-1, 0, 1].map((s) => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 6), this.matHielo);
      c.rotation.x = Math.PI;
      c.position.set(0.32 * s, 1.15, 1.42);
      return c;
    });
    this.corona = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, i % 2 ? 0.7 : 1.05, 6), this.matHielo);
      c.position.set(Math.cos(a) * 0.75, 3.05, Math.sin(a) * 0.75);
      c.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
      c.castShadow = true;
      this.corona.add(c);
    }
    // charreteras de comandante
    const charr = [-1, 1].map((s) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 16), plastico(0xffd84a, { emisivo: 0xffc21a, brillo: 0.4 }));
      c.position.set(1.45 * s, 2.0, 0);
      c.rotation.z = 0.5 * s;
      return c;
    });
    this.cuerpo.add(cuerpo, o, ...cejas, ...bigote, this.corona, ...charr);
    this.estrellas.position.y = 3.8;
  }

  protected alDespertar(m: Mundo) {
    m.sonido.tocar("trueno");
    m.texto3D(this.piel.grito, this.x, this.y + 5, this.z, "#4a8fd0", 1.3);
  }

  protected limpiar(m: Mundo) {
    for (const b of this.bombas) {
      m.escena.remove(b.malla, b.marca.grupo);
    }
    for (const g of [...this.granizos, ...this.picos]) m.escena.remove(g.malla, g.marca.grupo);
    this.bombas.length = 0;
    this.granizos.length = 0;
    this.picos.length = 0;
  }

  /** Las bombas que están en el suelo se pueden golpear: vuelven hacia el comandante. */
  alcanza(a: Ataque): boolean {
    if (a.tipo !== "planeo")
      for (const b of this.bombas) {
        if (b.modo !== "suelo") continue;
        const p = b.malla.position;
        if (Math.hypot(a.x - p.x, a.z - p.z) < a.radio + 0.75 && Math.abs(a.y - p.y) < 1.3) {
          b.modo = "vuelve";
          b.t = 0;
          b.desde.copy(p);
          b.marca.ocultar();
          return false;
        }
      }
    return super.alcanza(a);
  }

  protected siguiente(m: Mundo) {
    const plan = PLANES_GRANIZO[Math.min(PLANES_GRANIZO.length - 1, this.furia)];
    if (this.paso >= plan.length) this.paso = 0;
    const accion = plan[this.paso++];
    this.tiro = 0;
    if (accion === "bombas") {
      this.cambiar("bombas");
      m.texto3D("¡Toma!", this.x, this.y + 4.5, this.z, "#4a8fd0", 0.9);
    } else if (accion === "lluvia") {
      this.cambiar("prepLluvia");
      m.sonido.tocar("trueno");
    } else {
      this.cambiar("prepPicos");
      m.sonido.tocar("derrape");
    }
  }

  private tirarBomba(m: Mundo) {
    const j = m.jugador;
    const p = this.dentro(j.pos.x + (Math.random() - 0.5) * 2, j.pos.z + (Math.random() - 0.5) * 2, 2);
    const malla = new THREE.Mesh(this.geoBomba, plasticoUnico(this.piel.bomba, { emisivo: this.piel.brilloBomba, brillo: 0.3, rugosidad: 0.2 }));
    malla.castShadow = true;
    malla.position.set(this.x, this.y + 1, this.z);
    const marca = new Marca(0x6fc8ff);
    marca.mostrar(p.x, this.yBase, p.z, 1.9);
    m.escena.add(malla, marca.grupo);
    this.bombas.push({ malla, modo: "cae", t: 0, desde: malla.position.clone(), hasta: new THREE.Vector3(p.x, this.yBase + 0.55, p.z), marca });
    m.sonido.tocar("canon");
  }

  private moverBombas(dt: number, m: Mundo) {
    const j = m.jugador;
    for (let i = this.bombas.length - 1; i >= 0; i--) {
      const b = this.bombas[i];
      b.t += dt;
      const mat = b.malla.material as THREE.MeshStandardMaterial;
      if (b.modo === "cae") {
        const k = Math.min(1, b.t / 0.9);
        b.malla.position.lerpVectors(b.desde, b.hasta, k);
        b.malla.position.y += Math.sin(k * Math.PI) * 4;
        b.malla.rotation.x += dt * 6;
        b.marca.latir(k, m.t);
        if (k >= 1) {
          b.modo = "suelo";
          b.t = 0;
          m.sonido.tocar("pisoton");
          m.particulas.emitir(b.hasta.x, this.yBase + 0.1, b.hasta.z, { n: 12, color: [0xffffff, 0xd6f2ff], vel: 4, arriba: 1, tam: 0.35, vida: 0.4, plano: true });
          if (Math.hypot(j.pos.x - b.hasta.x, j.pos.z - b.hasta.z) < 1 && j.pos.y < b.hasta.y + 0.6) j.herir({ x: b.hasta.x, z: b.hasta.z });
        }
      } else if (b.modo === "suelo") {
        // mecha: parpadea cada vez más rápido
        const k = b.t / MECHA;
        mat.emissive.setHex(Math.sin(b.t * (6 + k * 30)) > 0 ? 0xff5c8a : this.piel.brilloBomba);
        mat.emissiveIntensity = 0.3 + k * 0.6;
        b.malla.scale.setScalar(1 + Math.max(0, Math.sin(b.t * (6 + k * 30))) * 0.08 * (1 + k));
        b.marca.latir(1 - k * 0.3, m.t);
        if (b.t > MECHA) {
          this.explotar(b, m);
          this.bombas.splice(i, 1);
        }
      } else {
        // devuelta: vuela hacia el comandante
        const k = Math.min(1, b.t / 0.45);
        const meta = new THREE.Vector3(this.x, this.y + 1.6, this.z);
        b.malla.position.lerpVectors(b.desde, meta, k);
        b.malla.position.y += Math.sin(k * Math.PI) * 1.5;
        b.malla.rotation.x += dt * 20;
        if (Math.random() < dt * 40) m.particulas.emitir(b.malla.position.x, b.malla.position.y, b.malla.position.z, { n: 1, color: [0xffe066, 0xffffff], vel: 0.5, arriba: 0, tam: 0.3, vida: 0.3, gravedad: 0 });
        if (k >= 1) {
          this.explotar(b, m, false);
          this.bombas.splice(i, 1);
          if (["espera", "bombas", "prepLluvia", "lluvia", "prepPicos", "picos", "levanta"].includes(this.modo)) {
            this.limpiar(m);
            m.sacudir(0.8);
            m.texto3D("¡AHORA!", this.x, this.y + 4.5, this.z, "#ffb21a", 1.2);
            this.cambiar("cae");
          }
        }
      }
    }
  }

  private explotar(b: Bomba, m: Mundo, danina = true) {
    const p = b.malla.position;
    m.escena.remove(b.malla, b.marca.grupo);
    (b.malla.material as THREE.Material).dispose();
    m.sonido.tocar("bomba");
    m.particulas.emitir(p.x, p.y, p.z, { n: 26, color: [0xffffff, 0xd6f2ff, 0x9ef0ff], vel: 7, arriba: 3, tam: 0.45, vida: 0.6 });
    if (!danina) return;
    m.sacudir(0.3);
    const j = m.jugador;
    if (Math.hypot(j.pos.x - p.x, j.pos.z - p.z) < 1.9 && Math.abs(j.pos.y - this.yBase) < 1.6) j.herir({ x: p.x, z: p.z });
  }

  private moverGranizos(dt: number, m: Mundo) {
    const j = m.jugador;
    for (let i = this.granizos.length - 1; i >= 0; i--) {
      const g = this.granizos[i];
      g.t += dt;
      if (g.t < 0) continue;
      const k = Math.min(1, g.t / 0.9);
      g.marca.latir(k, m.t);
      g.malla.visible = k > 0.35;
      g.malla.position.set(g.x, this.yBase + 0.3 + (1 - k) * 10, g.z);
      if (k >= 1) {
        m.particulas.emitir(g.x, this.yBase + 0.2, g.z, { n: 8, color: [0xffffff, 0xd6f2ff], vel: 3, arriba: 2, tam: 0.25, vida: 0.4 });
        if (Math.hypot(j.pos.x - g.x, j.pos.z - g.z) < 1 && j.pos.y < this.yBase + 1.2) j.herir({ x: g.x, z: g.z });
        m.escena.remove(g.malla, g.marca.grupo);
        this.granizos.splice(i, 1);
      }
    }
  }

  private moverPicos(dt: number, m: Mundo) {
    const j = m.jugador;
    for (let i = this.picos.length - 1; i >= 0; i--) {
      const p = this.picos[i];
      p.t += dt;
      if (p.t < 0) continue;
      // aviso 0.45 s → sale de golpe → se queda 0.5 s → se hunde
      if (p.t < 0.45) {
        p.marca.latir(p.t / 0.45, m.t);
        p.malla.visible = false;
        continue;
      }
      p.marca.ocultar();
      p.malla.visible = true;
      const s = p.t < 0.55 ? (p.t - 0.45) / 0.1 : p.t < 1.05 ? 1 : Math.max(0, 1 - (p.t - 1.05) / 0.3);
      p.malla.position.set(p.x, this.yBase - 0.9 + s * 1.7, p.z);
      if (p.t >= 0.45 && p.t - dt < 0.45) {
        m.sonido.tocar("pisoton");
        m.particulas.emitir(p.x, this.yBase + 0.2, p.z, { n: 6, color: [0xffffff, 0xd6f2ff], vel: 3, arriba: 3, tam: 0.3, vida: 0.4 });
      }
      if (s > 0.6 && p.t < 1.05 && Math.hypot(j.pos.x - p.x, j.pos.z - p.z) < 0.85 && j.pos.y < this.yBase + 1.4) j.herir({ x: p.x, z: p.z });
      if (p.t > 1.4) {
        m.escena.remove(p.malla, p.marca.grupo);
        this.picos.splice(i, 1);
      }
    }
  }

  private nuevaCaida(m: Mundo, x: number, z: number, retraso: number, pico: boolean) {
    const marca = new Marca(pico ? 0x9ef0ff : 0xffffff);
    marca.mostrar(x, this.yBase, z, pico ? 0.9 : 1);
    const malla = new THREE.Mesh(pico ? this.geoPico : this.geoGranizo, this.matHielo);
    malla.castShadow = true;
    malla.visible = false;
    m.escena.add(malla, marca.grupo);
    (pico ? this.picos : this.granizos).push({ malla, marca, t: -retraso, x, z });
  }

  actualizar(dt: number, m: Mundo) {
    this.moverBombas(dt, m);
    this.moverGranizos(dt, m);
    this.moverPicos(dt, m);
    if (!this.vivo) return;
    this.tModo += dt;
    const j = m.jugador;
    const t = m.t;
    const v = this.rapidez;
    this.peligroso = !["mareado", "derrotado", "dormido", "herido", "cae"].includes(this.modo);
    this.corona.rotation.y += dt * (this.mareado ? 0.3 : 1.2);
    if (!this.comunes(dt, m, 4.2)) {
      switch (this.modo) {
        case "espera": {
          const a = t * 0.45;
          this.x += (this.centro.x + Math.cos(a) * 4 - this.x) * (1 - Math.exp(-dt * 1.2));
          this.z += (this.centro.z + Math.sin(a) * 4 - this.z) * (1 - Math.exp(-dt * 1.2));
          this.y = this.yBase + 4.2 + Math.sin(t * 1.8) * 0.3;
          this.mirar(j.pos.x, j.pos.z, dt);
          if (this.tModo > 1.0 / v) this.siguiente(m);
          break;
        }
        case "bombas": {
          // 2–3 bombas, una tras otra
          const n = 2 + Math.min(1, Math.floor(this.furia / 2));
          const cada = 0.7 / v;
          if (this.tiro < n && this.tModo > 0.3 + this.tiro * cada) {
            this.tirarBomba(m);
            this.tiro++;
            this.cuerpo.scale.set(0.9, 1.15, 0.9);
          }
          this.mirar(j.pos.x, j.pos.z, dt);
          if (this.tModo > 0.3 + n * cada + 0.6) this.cambiar("espera");
          break;
        }
        case "prepLluvia": {
          this.brillo(0x9ef0ff, Math.abs(Math.sin(t * 12)) * 0.35);
          this.y = this.yBase + 4.2 + Math.min(1, this.tModo / 0.6) * 1.2;
          if (this.tModo > 0.7 / v) {
            this.brillo(0, 0);
            // granizo sobre marcas: algunas al azar y siempre una donde está Cinnabot
            const n = 7 + this.furia * 2;
            for (let i = 0; i < n; i++) {
              const a = Math.random() * Math.PI * 2,
                r = Math.sqrt(Math.random()) * (this.arena - 1.5);
              this.nuevaCaida(m, this.centro.x + Math.cos(a) * r, this.centro.z + Math.sin(a) * r, i * 0.12, false);
            }
            const p = this.dentro(j.pos.x, j.pos.z, 1);
            this.nuevaCaida(m, p.x, p.z, 0.1, false);
            this.cambiar("lluvia");
          }
          break;
        }
        case "lluvia": {
          this.cuerpo.rotation.z = Math.sin(t * 20) * 0.05;
          if (this.tModo > 1.8) {
            this.cuerpo.rotation.z = 0;
            this.cambiar("espera");
          }
          break;
        }
        case "prepPicos": {
          this.brillo(0x6fc8ff, Math.abs(Math.sin(t * 14)) * 0.3);
          this.cuerpo.scale.set(1.1, 0.9, 1.1);
          if (this.tModo > 0.6 / v) {
            this.brillo(0, 0);
            // una o dos filas de picos que van desde el comandante hacia Cinnabot
            const filas = this.furia >= 2 ? 2 : 1;
            for (let f = 0; f < filas; f++) {
              const base = Math.atan2(j.pos.x - this.x, j.pos.z - this.z) + (filas > 1 ? (f ? 0.35 : -0.35) : 0);
              for (let i = 1; i <= 9; i++) {
                const p = this.dentro(this.x + Math.sin(base) * i * 1.4, this.z + Math.cos(base) * i * 1.4, 0.8);
                this.nuevaCaida(m, p.x, p.z, i * 0.09, true);
              }
            }
            this.cambiar("picos");
          }
          break;
        }
        case "picos": {
          if (this.tModo > 1.5) this.cambiar("espera");
          break;
        }
        case "cae": {
          // le pegó su propia bomba: cae al suelo mareado
          const k = Math.min(1, this.tModo / 0.5);
          this.y = THREE.MathUtils.lerp(this.y, this.yBase, k);
          this.cuerpo.rotation.z = k * 0.3;
          if (k >= 1) {
            this.y = this.yBase;
            m.sonido.tocar("bomba");
            m.sacudir(0.9);
            m.particulas.emitir(this.x, this.y + 0.2, this.z, { n: 30, color: [0xffffff, 0xd6f2ff], vel: 8, arriba: 1, tam: 0.7, vida: 0.7, plano: true, radio: 1.5 });
            this.cambiar("mareado");
          }
          break;
        }
      }
    }
    if (this.mareado) {
      this.y = this.yBase;
      this.cuerpo.rotation.z = Math.sin(t * 3) * 0.15;
    }
    this.terminarCuadro(m, 2);
  }
}
