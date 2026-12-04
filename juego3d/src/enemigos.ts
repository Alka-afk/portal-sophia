/**
 * El ejército del Barón Granizo (capítulo 1):
 *  - Nubarrón: nube gruñona que pasea y te persigue si te ve. Se derrota pisándola o golpeándola.
 *  - Chispín: bolita eléctrica con pinchos que salta de un lado a otro. ¡No se pisa! Golpe, giro o chispas
 *    del planeo.
 *  - Granicero: nube cañón que lanza granizos en curva (mira la sombra para esquivarlos).
 *  - Capitán Trueno (jefe): salta hacia ti y al caer suelta ondas que hay que saltar. Tras varios saltos queda
 *    mareado: ¡ese es el momento de pegarle!
 */
import * as THREE from "three";
import type { Sonido } from "./audio";
import type { Ondas, Particulas } from "./efectos";
import { geoBolaNube, geoNube, plastico, plasticoUnico, texturaOjosEnojados } from "./geometrias";
import { ALTURA, RADIO, type Jugador } from "./jugador";
import type { Ataque } from "./tipos";

export interface Mundo {
  escena: THREE.Scene;
  jugador: Jugador;
  particulas: Particulas;
  ondas: Ondas;
  sonido: Sonido;
  t: number;
  /** Altura del suelo bajo (x, z) cerca de la altura `y` (null si hay vacío). */
  alturaSuelo(x: number, z: number, y: number): number | null;
  soltarMonedas(x: number, y: number, z: number, n: number): void;
  sacudir(fuerza: number): void;
  pausaGolpe(s: number): void;
  jefeVida(nombre: string, vida: number, max: number): void;
  jefeDerrotado(x: number, y: number, z: number): void;
  /** Texto 3D que salta y se desvanece («¡AHORA!»). */
  texto3D(texto: string, x: number, y: number, z: number, color?: string, tam?: number): void;
  /** Un rayo que cae del cielo en (x, y, z), con destello. */
  rayo(x: number, y: number, z: number): void;
}

const texOjos = { abiertos: null as THREE.CanvasTexture | null, cerrados: null as THREE.CanvasTexture | null };
/** Ojos enojados en un plano frente a la cara, con parpadeo propio. */
class Ojos {
  readonly malla: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  private proximo = 1 + Math.random() * 3;
  private cerrado = 0;
  constructor(ancho: number) {
    texOjos.abiertos ??= texturaOjosEnojados();
    texOjos.cerrados ??= texturaOjosEnojados("#2b2350", true);
    this.mat = new THREE.MeshBasicMaterial({ map: texOjos.abiertos, transparent: true, depthWrite: false });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho / 2), this.mat);
  }
  actualizar(dt: number, forzarCerrados = false) {
    this.proximo -= dt;
    if (this.proximo <= 0) {
      this.cerrado = 0.13;
      this.proximo = 2 + Math.random() * 3.5;
    }
    this.cerrado -= dt;
    const map = forzarCerrados || this.cerrado > 0 ? texOjos.cerrados! : texOjos.abiertos!;
    if (this.mat.map !== map) {
      this.mat.map = map;
      this.mat.needsUpdate = true;
    }
  }
}
function planoOjos(ancho: number, guardar?: (o: Ojos) => void): THREE.Mesh {
  const o = new Ojos(ancho);
  guardar?.(o);
  return o.malla;
}
function pie(r: number, color = 0x56618f): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), plastico(color));
  m.scale.set(1, 0.7, 1.25);
  m.castShadow = true;
  return m;
}

export abstract class Enemigo {
  x: number;
  y: number;
  z: number;
  vivo = true;
  radio = 0.7;
  altura = 1.3;
  pinchudo = false;
  /** Si es false, tocarlo no hace daño (por ejemplo, mientras el jefe está mareado). */
  peligroso = true;
  readonly grupo = new THREE.Group();
  dir = 0;
  protected muerte = -1;
  protected vMuerte = new THREE.Vector3();
  private golpesVistos = new Set<number>();
  readonly sombra: THREE.Mesh;

  constructor(x: number, y: number, z: number) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.grupo.position.set(x, y, z);
    this.sombra = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x3b3f7a, transparent: true, opacity: 0.22, depthWrite: false }));
    this.sombra.rotation.x = -Math.PI / 2;
  }

  get muriendo() {
    return this.muerte >= 0;
  }
  get activo() {
    return this.vivo && !this.muriendo;
  }

  abstract actualizar(dt: number, m: Mundo): void;

  /** ¿Lo alcanza este ataque? (cada ataque le pega una sola vez) */
  alcanza(a: Ataque): boolean {
    if (this.golpesVistos.has(a.id)) return false;
    const dx = a.x - this.x,
      dz = a.z - this.z;
    const d = Math.hypot(dx, dz);
    let ok: boolean;
    if (a.tipo === "planeo") ok = d < a.radio + this.radio * 0.8 && this.y + this.altura < a.y + 0.2 && this.y + this.altura > a.y - (a.bajo ?? 2);
    else ok = d < a.radio + this.radio && a.y > this.y - 0.4 && a.y < this.y + this.altura + 0.6;
    if (ok) this.golpesVistos.add(a.id);
    if (this.golpesVistos.size > 60) this.golpesVistos.clear();
    return ok;
  }

  /** Le pegaron con un ataque. Por defecto: derrotado. */
  recibir(_a: Ataque, m: Mundo) {
    this.derrotar(m, m.jugador.pos.x, m.jugador.pos.z);
    m.pausaGolpe(0.06);
  }
  /** Lo pisaron. Por defecto: derrotado y el jugador rebota. */
  pisado(m: Mundo) {
    m.jugador.rebotar(m.jugador.bombaCayendo ? 9 : 13);
    m.sonido.tocar("pisoton");
    this.grupo.scale.set(1.5, 0.3, 1.5);
    this.derrotar(m, this.x, this.z + 0.001, true);
  }

  derrotar(m: Mundo, desdeX: number, desdeZ: number, aplastado = false) {
    if (!this.activo) return;
    this.muerte = 0;
    const dx = this.x - desdeX,
      dz = this.z - desdeZ;
    const l = Math.hypot(dx, dz) || 1;
    this.vMuerte.set(aplastado ? 0 : (dx / l) * 9, aplastado ? 0 : 9, aplastado ? 0 : (dz / l) * 9);
    if (!aplastado) m.sonido.tocar("golpe");
    m.particulas.emitir(this.x, this.y + this.altura * 0.5, this.z, { n: 16, color: [0xffffff, 0xffe27a, 0xd7defa], vel: 5, arriba: 3, tam: 0.35, vida: 0.5 });
  }

  /** Animación de derrota: sale volando girando, se achica y hace «puf». */
  protected animarMuerte(dt: number, m: Mundo): boolean {
    if (this.muerte < 0) return false;
    this.muerte += dt;
    if (this.vMuerte.lengthSq() > 0) {
      this.vMuerte.y -= 30 * dt;
      this.x += this.vMuerte.x * dt;
      this.y += this.vMuerte.y * dt;
      this.z += this.vMuerte.z * dt;
      this.grupo.rotation.x += dt * 14;
      this.grupo.rotation.z += dt * 9;
    }
    this.grupo.position.set(this.x, this.y, this.z);
    const k = Math.max(0, 1 - this.muerte / 0.45);
    this.grupo.scale.multiplyScalar(0.92);
    this.sombra.visible = false;
    if (k <= 0) {
      this.vivo = false;
      this.grupo.visible = false;
      m.particulas.emitir(this.x, this.y + 0.5, this.z, { n: 22, color: [0xffffff, 0xeef2ff], vel: 4, arriba: 1, tam: 0.6, vida: 0.6, gravedad: -1 });
      m.soltarMonedas(this.x, Math.max(this.y, m.jugador.ultimoSueloY) + 0.5, this.z, 2);
    }
    return true;
  }

  protected ponerSombra(m: Mundo, tam: number) {
    const s = m.alturaSuelo(this.x, this.z, this.y + 0.5);
    if (s == null) {
      this.sombra.visible = false;
      return;
    }
    this.sombra.visible = true;
    this.sombra.position.set(this.x, s + 0.03, this.z);
    const alto = Math.max(0, this.y - s);
    this.sombra.scale.setScalar(tam * Math.max(0.4, 1 - alto * 0.08));
  }

  /** ¿El jugador está lo bastante cerca (en altura) como para interesarle? */
  protected veA(j: Jugador, distancia: number) {
    return Math.hypot(j.pos.x - this.x, j.pos.z - this.z) < distancia && Math.abs(j.pos.y - this.y) < 2.6;
  }
}

/* ============================ Nubarrón ============================ */
type ModoNubarron = "pasea" | "alerta" | "persigue" | "prepara" | "embiste" | "mareado";
export class Nubarron extends Enemigo {
  private home: { x: number; z: number };
  private radioPaseo: number;
  private meta = { x: 0, z: 0 };
  private tMeta = 0;
  private modo: ModoNubarron = "pasea";
  private tModo = 0;
  private enfria = 0;
  private dirEmbiste = { x: 0, z: 0 };
  private cuerpo: THREE.Mesh;
  private brazos: THREE.Mesh[] = [];
  private pies: THREE.Mesh[] = [];
  private alerta: THREE.Mesh;
  private rayito: THREE.Mesh;
  private estrellas = new THREE.Group();
  private ojos!: Ojos;
  private fase = Math.random() * 10;

  constructor(x: number, y: number, z: number, radioPaseo = 2.5, semilla = 1) {
    super(x, y, z);
    this.home = { x, z };
    this.radioPaseo = radioPaseo;
    this.meta = { x, z };
    this.radio = 0.68;
    this.altura = 1.3;
    this.cuerpo = new THREE.Mesh(geoBolaNube(0.58, semilla), plastico(0xa9b1d6));
    this.cuerpo.position.y = 0.72;
    this.cuerpo.castShadow = true;
    const o = planoOjos(0.92, (k) => (this.ojos = k));
    o.position.set(0, 0.05, 0.6);
    this.cuerpo.add(o);
    // mejillas
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), new THREE.MeshBasicMaterial({ color: 0xc7a3d9, transparent: true, opacity: 0.7, depthWrite: false }));
      m.position.set(s * 0.3, -0.16, 0.6);
      this.cuerpo.add(m);
    }
    // bracitos de nube
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), plastico(0xa9b1d6));
      b.scale.set(1, 0.8, 0.9);
      b.position.set(s * 0.66, -0.12, 0.05);
      b.castShadow = true;
      this.brazos.push(b);
      this.cuerpo.add(b);
    }
    // rayito en la cabeza (se prende al perseguir)
    const forma = new THREE.Shape();
    forma.moveTo(0.02, 0.22);
    forma.lineTo(-0.1, 0);
    forma.lineTo(0, 0);
    forma.lineTo(-0.06, -0.2);
    forma.lineTo(0.12, 0.05);
    forma.lineTo(0.02, 0.05);
    forma.closePath();
    this.rayito = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: false }), plastico(0xffe066, { emisivo: 0xffc21a, brillo: 0.5 }));
    this.rayito.position.set(0.08, 0.62, 0);
    this.cuerpo.add(this.rayito);
    this.grupo.add(this.cuerpo);
    for (const px of [-0.25, 0.25]) {
      const p = pie(0.16);
      p.position.set(px, 0.1, 0.05);
      this.pies.push(p);
      this.grupo.add(p);
    }
    // «!» cuando te ve
    this.alerta = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 4, 8), new THREE.MeshBasicMaterial({ color: 0xff5d8f }));
    const punto = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5d8f }));
    punto.position.y = -0.36;
    this.alerta.add(punto);
    this.alerta.position.y = 2;
    this.alerta.visible = false;
    this.grupo.add(this.alerta);
    // estrellitas de mareo (después de embestir)
    for (let i = 0; i < 3; i++) this.estrellas.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 })));
    this.estrellas.position.y = 1.55;
    this.estrellas.visible = false;
    this.grupo.add(this.estrellas);
  }

  private cambiar(m: ModoNubarron) {
    this.modo = m;
    this.tModo = 0;
  }

  actualizar(dt: number, m: Mundo) {
    if (this.animarMuerte(dt, m)) return;
    if (!this.vivo) return;
    const j = m.jugador;
    this.tModo += dt;
    this.fase += dt;
    this.enfria -= dt;
    this.peligroso = this.modo !== "mareado";
    let vel = 0;
    let tx = this.meta.x,
      tz = this.meta.z;
    const dj = Math.hypot(j.pos.x - this.x, j.pos.z - this.z);
    switch (this.modo) {
      case "pasea": {
        this.tMeta -= dt;
        if (this.tMeta <= 0) {
          const a = Math.random() * Math.PI * 2,
            r = Math.random() * this.radioPaseo;
          this.meta = { x: this.home.x + Math.cos(a) * r, z: this.home.z + Math.sin(a) * r };
          this.tMeta = 1.6 + Math.random() * 2;
        }
        vel = 1.3;
        if (this.veA(j, 6.2) && j.invulnerable <= 0) this.cambiar("alerta");
        break;
      }
      case "alerta": {
        tx = j.pos.x;
        tz = j.pos.z;
        if (this.tModo > 0.45) this.cambiar("persigue");
        break;
      }
      case "persigue": {
        vel = 2.8;
        tx = j.pos.x;
        tz = j.pos.z;
        // ¡embestida! cuando está a media distancia
        if (this.enfria <= 0 && dj > 1.6 && dj < 5 && this.tModo > 0.6) {
          this.dirEmbiste = { x: (j.pos.x - this.x) / dj, z: (j.pos.z - this.z) / dj };
          this.cambiar("prepara");
        }
        if (this.tModo > 6 || !this.veA(j, 9.5) || j.invulnerable > 0) {
          this.cambiar("pasea");
          this.tMeta = 0.8;
          this.meta = { ...this.home };
        }
        // nubecita de lluvia mientras persigue
        if (Math.random() < dt * 10) m.particulas.emitir(this.x + (Math.random() - 0.5) * 0.6, this.y + 0.4, this.z + (Math.random() - 0.5) * 0.6, { n: 1, color: 0x9fd0ff, vel: 0.1, arriba: -3, tam: 0.12, vida: 0.3, gravedad: 10 });
        break;
      }
      case "prepara": {
        // se agacha y tiembla avisando
        tx = this.x + this.dirEmbiste.x;
        tz = this.z + this.dirEmbiste.z;
        if (this.tModo > 0.4) this.cambiar("embiste");
        break;
      }
      case "embiste": {
        vel = 7.5;
        tx = this.x + this.dirEmbiste.x * 5;
        tz = this.z + this.dirEmbiste.z * 5;
        if (Math.random() < dt * 30) m.particulas.emitir(this.x, this.y + 0.1, this.z, { n: 1, color: 0xffffff, vel: 0.5, arriba: 0.5, tam: 0.35, vida: 0.35, gravedad: 0 });
        if (this.tModo > 0.55) {
          this.cambiar("mareado");
          this.enfria = 3;
        }
        break;
      }
      case "mareado": {
        if (this.tModo > 1.1) this.cambiar("persigue");
        break;
      }
    }
    this.alerta.visible = this.modo === "alerta";
    this.alerta.position.y = 2 + Math.sin(this.tModo * 30) * 0.05;
    this.estrellas.visible = this.modo === "mareado";
    if (this.estrellas.visible) {
      this.estrellas.rotation.y += dt * 6;
      this.estrellas.children.forEach((e, i) => e.position.set(Math.cos((i / 3) * 6.28) * 0.45, Math.sin(this.fase * 8 + i) * 0.05, Math.sin((i / 3) * 6.28) * 0.45));
    }
    const dx = tx - this.x,
      dz = tz - this.z;
    const d = Math.hypot(dx, dz);
    let anda = false;
    if (d > 0.15 && vel > 0) {
      const nx = this.x + (dx / d) * vel * dt,
        nz = this.z + (dz / d) * vel * dt;
      // no se cae de su isla
      const s = m.alturaSuelo(nx, nz, this.y + 0.5);
      if (s != null && Math.abs(s - this.y) < 0.6) {
        this.x = nx;
        this.z = nz;
        this.y = s;
        anda = true;
      } else if (this.modo === "pasea") this.tMeta = 0;
      else if (this.modo === "embiste") {
        this.cambiar("mareado");
        this.enfria = 3;
      }
    }
    if (d > 0.05 && this.modo !== "mareado") {
      const meta = Math.atan2(dx, dz);
      let a = meta - this.dir;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      this.dir += a * (1 - Math.exp(-dt * (this.modo === "embiste" ? 3 : 10)));
    }
    // animación: rebota al caminar, los pies y los bracitos van y vienen
    const rapido = this.modo === "persigue" || this.modo === "embiste";
    const f = this.fase * (rapido ? 16 : 9);
    let sy = 1 + Math.sin(this.fase * 2.5) * 0.03;
    let incl = 0;
    if (this.modo === "alerta") sy = 1.15;
    if (this.modo === "prepara") {
      sy = 0.78;
      incl = -0.25;
      this.cuerpo.position.x = (Math.random() - 0.5) * 0.06;
    } else this.cuerpo.position.x = 0;
    if (this.modo === "embiste") incl = 0.35;
    if (this.modo === "mareado") this.cuerpo.rotation.z = Math.sin(this.fase * 7) * 0.2;
    else this.cuerpo.rotation.z = 0;
    this.cuerpo.rotation.x = incl;
    this.cuerpo.position.y = 0.72 + (anda ? Math.abs(Math.sin(f)) * 0.12 : Math.sin(this.fase * 2.5) * 0.04);
    this.cuerpo.scale.set(1 + (1 - sy) * 0.5, sy, 1 + (1 - sy) * 0.5);
    this.pies[0].position.z = 0.05 + (anda ? Math.sin(f) * 0.18 : 0);
    this.pies[1].position.z = 0.05 - (anda ? Math.sin(f) * 0.18 : 0);
    const arriba = this.modo === "alerta" || this.modo === "embiste";
    this.brazos[0].position.set(-0.66, arriba ? 0.28 : -0.12 + (anda ? Math.sin(f) * 0.08 : 0), arriba ? 0.2 : 0.05 + (anda ? -Math.sin(f) * 0.12 : 0));
    this.brazos[1].position.set(0.66, arriba ? 0.28 : -0.12 - (anda ? Math.sin(f) * 0.08 : 0), arriba ? 0.2 : 0.05 + (anda ? Math.sin(f) * 0.12 : 0));
    const prendido = this.modo === "persigue" || this.modo === "embiste" || this.modo === "prepara";
    this.rayito.scale.setScalar(prendido ? 1 + Math.sin(this.fase * 30) * 0.15 : 0.6);
    this.rayito.rotation.y += dt * (prendido ? 8 : 1);
    this.ojos.actualizar(dt, this.modo === "mareado");
    this.grupo.position.set(this.x, this.y, this.z);
    this.grupo.rotation.y = this.dir;
    this.grupo.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 12));
    this.ponerSombra(m, 0.75);
  }
}

/* ============================ Chispín ============================ */
let geoPinchos: THREE.BufferGeometry | null = null;
export class Chispin extends Enemigo {
  private a: { x: number; z: number };
  private b: { x: number; z: number };
  private k = 0;
  private sentido = 1;
  private nucleo: THREE.Group;
  private salto = 0;
  private ojos!: Ojos;
  /** Ciclo de la descarga: carga (brilla) y suelta un anillo eléctrico alrededor. */
  private tDescarga = 1.5 + Math.random() * 2;
  private bola!: THREE.Mesh;

  constructor(x: number, y: number, z: number, hasta: { x: number; z: number }) {
    super(x, y, z);
    this.a = { x, z };
    this.b = hasta;
    this.radio = 0.55;
    this.altura = 1.1;
    this.pinchudo = true;
    this.nucleo = new THREE.Group();
    const bola = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), plasticoUnico(0xffde59));
    (bola.material as THREE.MeshStandardMaterial).emissive.setHex(0xffc21a);
    (bola.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45;
    this.bola = bola;
    bola.castShadow = true;
    this.nucleo.add(bola);
    if (!geoPinchos) {
      const dirs = new THREE.IcosahedronGeometry(1, 0).getAttribute("position");
      const vistos = new Set<string>();
      const partes: THREE.BufferGeometry[] = [];
      for (let i = 0; i < dirs.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(dirs, i).normalize();
        const k = v.toArray().map((n) => n.toFixed(2)).join();
        if (vistos.has(k)) continue;
        vistos.add(k);
        const c = new THREE.ConeGeometry(0.11, 0.34, 6).toNonIndexed();
        c.deleteAttribute("uv");
        c.translate(0, 0.52, 0);
        c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
        partes.push(c);
      }
      geoPinchos = partes.reduce((acc, g) => {
        const pos = new Float32Array([...(acc.getAttribute("position").array as Float32Array), ...(g.getAttribute("position").array as Float32Array)]);
        const nor = new Float32Array([...(acc.getAttribute("normal").array as Float32Array), ...(g.getAttribute("normal").array as Float32Array)]);
        const r = new THREE.BufferGeometry();
        r.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        r.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
        return r;
      });
    }
    const pinchos = new THREE.Mesh(geoPinchos, plastico(0xff9f1c, { emisivo: 0xff7b00, brillo: 0.3 }));
    pinchos.castShadow = true;
    this.nucleo.add(pinchos);
    const o = planoOjos(0.62, (k) => (this.ojos = k));
    o.position.set(0, 0.05, 0.44);
    this.nucleo.add(o);
    this.nucleo.position.y = 0.55;
    this.grupo.add(this.nucleo);
  }

  actualizar(dt: number, m: Mundo) {
    if (this.animarMuerte(dt, m)) return;
    if (!this.vivo) return;
    const largo = Math.hypot(this.b.x - this.a.x, this.b.z - this.a.z) || 1;
    this.k += (this.sentido * 2.2 * dt) / largo;
    if (this.k >= 1) (this.k = 1), (this.sentido = -1);
    if (this.k <= 0) (this.k = 0), (this.sentido = 1);
    const e = this.k * this.k * (3 - 2 * this.k);
    this.x = this.a.x + (this.b.x - this.a.x) * e;
    this.z = this.a.z + (this.b.z - this.a.z) * e;
    this.salto += dt * 5.5;
    const h = Math.abs(Math.sin(this.salto)) * 0.55;
    this.nucleo.position.y = 0.55 + h;
    this.nucleo.rotation.y += dt * 4;
    this.nucleo.children[1].rotation.x += dt * 3;
    const sq = 1 - Math.max(0, 0.12 - h) * 1.5;
    this.nucleo.scale.set(1 / sq, sq, 1 / sq);
    this.dir = Math.atan2(this.b.x - this.a.x, this.b.z - this.a.z) * this.sentido;
    this.grupo.position.set(this.x, this.y, this.z);
    this.grupo.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 12));
    if (Math.random() < dt * 3) m.particulas.emitir(this.x, this.y + this.nucleo.position.y, this.z, { n: 2, color: [0xfff27a, 0x9ef0ff], vel: 3, arriba: 1, tam: 0.18, vida: 0.25, gravedad: 0 });
    // descarga eléctrica: avisa brillando y temblando, y suelta un anillo que hay que esquivar
    this.tDescarga -= dt;
    const mat = this.bola.material as THREE.MeshStandardMaterial;
    const cargando = this.tDescarga < 0.75 && this.veA(m.jugador, 9);
    mat.emissiveIntensity = cargando ? 0.6 + Math.sin(m.t * 50) * 0.35 : 0.45;
    if (cargando) {
      this.nucleo.position.x = (Math.random() - 0.5) * 0.08;
      if (Math.random() < dt * 25) m.particulas.emitir(this.x, this.y + 0.6, this.z, { n: 1, color: 0x9ef0ff, vel: 3.5, arriba: 0.5, tam: 0.16, vida: 0.2, gravedad: 0, radio: 0.9 });
    } else this.nucleo.position.x = 0;
    if (this.tDescarga <= 0) {
      if (this.veA(m.jugador, 9)) {
        m.sonido.tocar("zap");
        m.ondas.lanzar(this.x, this.y + 0.2, this.z, 1.9, 0xfff27a, 0.3);
        m.particulas.emitir(this.x, this.y + 0.6, this.z, { n: 18, color: [0xfff27a, 0x9ef0ff, 0xffffff], vel: 7, arriba: 1, tam: 0.2, vida: 0.3, gravedad: 0, plano: true });
        const j = m.jugador;
        if (Math.hypot(j.pos.x - this.x, j.pos.z - this.z) < 1.9 && Math.abs(j.pos.y - this.y) < 1.2) j.herir({ x: this.x, z: this.z });
      }
      this.tDescarga = 3 + Math.random() * 0.8;
    }
    this.ojos.actualizar(dt);
    this.ponerSombra(m, 0.55);
  }
}

/* ============================ Granicero ============================ */
interface Granizo {
  malla: THREE.Mesh;
  marca: THREE.Mesh;
  p: THREE.Vector3;
  v: THREE.Vector3;
  sueloY: number;
}
let geoGranizo: THREE.BufferGeometry | null = null;
export class Granicero extends Enemigo {
  private cuerpo: THREE.Mesh;
  private canon: THREE.Mesh;
  private tDisparo = 1.5 + Math.random();
  private inflando = 0;
  private retroceso = 0;
  private ojos!: Ojos;
  private granizos: Granizo[] = [];

  constructor(x: number, y: number, z: number, semilla = 3) {
    super(x, y, z);
    this.radio = 0.85;
    this.altura = 1.7;
    this.cuerpo = new THREE.Mesh(geoNube(1.9, 0.75, semilla), plastico(0x8e97c4));
    this.cuerpo.position.y = 0.95;
    this.cuerpo.castShadow = true;
    this.grupo.add(this.cuerpo);
    const o = planoOjos(1.0, (k) => (this.ojos = k));
    o.position.set(0, 0.15, 0.62);
    this.cuerpo.add(o);
    this.canon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 14, 1, true), plastico(0x5d6596));
    this.canon.rotation.x = Math.PI / 2;
    this.canon.position.set(0, -0.2, 0.7);
    this.cuerpo.add(this.canon);
    for (const px of [-0.4, 0.4]) {
      const p = pie(0.2, 0x4f5888);
      p.position.set(px, 0.13, 0);
      this.grupo.add(p);
    }
    geoGranizo ??= new THREE.IcosahedronGeometry(0.32, 1);
  }

  actualizar(dt: number, m: Mundo) {
    this.moverGranizos(dt, m);
    if (this.animarMuerte(dt, m)) return;
    if (!this.vivo) return;
    const j = m.jugador;
    const cerca = this.veA(j, 15);
    const dx = j.pos.x - this.x,
      dz = j.pos.z - this.z;
    if (cerca) {
      const meta = Math.atan2(dx, dz);
      let a = meta - this.dir;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      this.dir += a * (1 - Math.exp(-dt * 5));
      this.tDisparo -= dt;
      if (this.tDisparo < 0.65 && this.inflando === 0) this.inflando = 0.001;
      if (this.tDisparo <= 0) {
        this.disparar(m);
        this.tDisparo = 2.5 + Math.random() * 0.6;
        this.inflando = 0;
      }
    }
    const inflar = this.inflando > 0 ? Math.min(1, (0.65 - this.tDisparo) / 0.65) : 0;
    this.retroceso = Math.max(0, this.retroceso - dt * 3);
    const r = Math.sin(this.retroceso * Math.PI) * 0.3;
    this.cuerpo.scale.set(1 + inflar * 0.22 + Math.sin(m.t * 2) * 0.02 - r * 0.3, 1 + inflar * 0.25 - r * 0.4, 1 + inflar * 0.2 + r * 0.4);
    this.cuerpo.position.y = 0.95 + Math.sin(m.t * 2.2) * 0.05;
    this.cuerpo.position.z = -r * 0.8;
    this.cuerpo.rotation.x = -r * 0.6 + inflar * 0.08;
    this.ojos.actualizar(dt, inflar > 0.6);
    this.grupo.position.set(this.x, this.y, this.z);
    this.grupo.rotation.y = this.dir;
    this.grupo.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 12));
    this.ponerSombra(m, 1);
  }

  private disparar(m: Mundo) {
    const j = m.jugador;
    const T = 1.15;
    // apunta adonde vas a estar (un poco)
    const tx = j.pos.x + j.vel.x * 0.45,
      tz = j.pos.z + j.vel.z * 0.45;
    const sueloY = m.alturaSuelo(tx, tz, j.pos.y + 1) ?? j.ultimoSueloY;
    const p = new THREE.Vector3(this.x + Math.sin(this.dir) * 0.8, this.y + 0.9, this.z + Math.cos(this.dir) * 0.8);
    const g = 22;
    const v = new THREE.Vector3((tx - p.x) / T, (sueloY + 0.3 - p.y + 0.5 * g * T * T) / T, (tz - p.z) / T);
    const malla = new THREE.Mesh(geoGranizo!, plastico(0xe8f6ff, { emisivo: 0xbfe6ff, brillo: 0.3 }));
    malla.castShadow = true;
    malla.position.copy(p);
    const marca = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.62, 24), new THREE.MeshBasicMaterial({ color: 0xff5d8f, transparent: true, opacity: 0.6, depthWrite: false }));
    marca.rotation.x = -Math.PI / 2;
    marca.position.set(tx, sueloY + 0.04, tz);
    m.escena.add(malla, marca);
    this.granizos.push({ malla, marca, p, v, sueloY });
    m.sonido.tocar("golpe");
    this.retroceso = 1;
    m.particulas.emitir(p.x, p.y, p.z, { n: 12, color: [0xffffff, 0xd8e3ff], vel: 3, arriba: 1, tam: 0.4, vida: 0.5 });
  }

  private moverGranizos(dt: number, m: Mundo) {
    const j = m.jugador;
    for (let i = this.granizos.length - 1; i >= 0; i--) {
      const g = this.granizos[i];
      g.v.y -= 22 * dt;
      g.p.addScaledVector(g.v, dt);
      g.malla.position.copy(g.p);
      g.malla.rotation.x += dt * 8;
      // la marca del suelo se cierra a medida que el granizo baja (avisa cuándo va a caer)
      const falta = Math.max(0, Math.min(1, (g.p.y - g.sueloY) / 6));
      g.marca.scale.setScalar(0.7 + falta * 0.7);
      (g.marca.material as THREE.MeshBasicMaterial).opacity = 0.85 - falta * 0.45;
      if (Math.random() < dt * 25) m.particulas.emitir(g.p.x, g.p.y, g.p.z, { n: 1, color: 0xeaf6ff, vel: 0.2, arriba: 0, tam: 0.22, vida: 0.25, gravedad: 0 });
      let fin = false;
      // ¿le pega a Cinnabot?
      const dj = Math.hypot(g.p.x - j.pos.x, g.p.z - j.pos.z);
      if (dj < 0.62 && g.p.y > j.pos.y - 0.2 && g.p.y < j.pos.y + ALTURA) {
        if (j.atacando) {
          // un golpe o giro bien puesto lo rompe
          fin = true;
        } else {
          j.herir({ x: g.p.x, z: g.p.z });
          fin = true;
        }
      }
      if (g.p.y <= g.sueloY + 0.2 && g.v.y < 0) fin = true;
      if (g.p.y < g.sueloY - 15) fin = true;
      if (fin) {
        m.particulas.emitir(g.p.x, g.p.y, g.p.z, { n: 12, color: [0xffffff, 0xd8f1ff], vel: 4, arriba: 3, tam: 0.22, vida: 0.45, gravedad: 14 });
        m.escena.remove(g.malla, g.marca);
        (g.marca.material as THREE.Material).dispose();
        this.granizos.splice(i, 1);
      }
    }
  }
}

/* ============================ Capitán Trueno (jefe) ============================ */
let texAnillo: THREE.CanvasTexture | null = null;
/** Textura del anillo de onda: degradado de abajo hacia arriba con zigzag de rayos. */
function texturaAnillo(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 32;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 32, 0, 0);
  g.addColorStop(0, "rgba(255,240,150,1)");
  g.addColorStop(0.6, "rgba(255,200,240,.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 32);
  x.strokeStyle = "rgba(255,255,255,.95)";
  x.lineWidth = 2.5;
  x.beginPath();
  for (let i = 0; i <= 16; i++) x.lineTo(i * 16, i % 2 ? 10 : 24);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 6;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
type ModoJefe = "dormido" | "intro" | "espera" | "salto" | "prepEmbiste" | "embiste" | "choque" | "prepRayos" | "rayos" | "cansado" | "herido" | "derrotado";
type Accion = "salto" | "embiste" | "rayos";

/** Cómo es y cómo pelea cada guardián (uno por capítulo). */
export interface EstiloJefe {
  cuerpo: number;
  gorro: number;
  vida: number;
  /** Plan de ataques según cuántos golpes lleva (0, 1, 2…): al terminar el plan queda mareado. */
  planes: Accion[][];
}
export const ESTILOS_JEFE: Record<number, EstiloJefe> = {
  1: { cuerpo: 0x8584b8, gorro: 0x2f3f7a, vida: 3, planes: [["salto", "salto", "salto"], ["salto", "salto", "embiste"], ["salto", "rayos", "salto", "embiste"]] },
  2: { cuerpo: 0x8fc7e8, gorro: 0x3a6f9a, vida: 3, planes: [["embiste", "salto", "embiste"], ["salto", "embiste", "rayos"], ["rayos", "embiste", "salto", "embiste"]] },
  3: { cuerpo: 0xb08ad8, gorro: 0x5a2f7a, vida: 4, planes: [["salto", "rayos", "salto"], ["embiste", "rayos", "salto"], ["rayos", "salto", "embiste", "rayos"], ["salto", "rayos", "embiste", "rayos", "salto"]] },
  // capítulo 5: el Caballero Trueno del Castillo Celeste (más vida y más rayos)
  4: { cuerpo: 0xc8b8e8, gorro: 0xd04a7a, vida: 4, planes: [["salto", "rayos", "embiste"], ["rayos", "salto", "rayos", "embiste"], ["embiste", "rayos", "salto", "rayos"], ["rayos", "embiste", "rayos", "salto", "rayos"]] },
};

/** Marca en el suelo que avisa dónde va a caer algo (el jefe o un rayo): late y se cierra. */
export class Marca {
  readonly grupo = new THREE.Group();
  private aro: THREE.Mesh;
  private disco: THREE.Mesh;
  constructor(color = 0xff5c8a) {
    this.aro = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    this.disco = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }));
    for (const m of [this.aro, this.disco]) {
      m.rotation.x = -Math.PI / 2;
      m.userData.sinAO = true;
    }
    this.grupo.add(this.disco, this.aro);
    this.grupo.visible = false;
  }
  mostrar(x: number, y: number, z: number, radio: number) {
    this.grupo.position.set(x, y + 0.05, z);
    this.grupo.scale.setScalar(radio);
    this.grupo.visible = true;
  }
  /** k: 0 recién aparece … 1 a punto de caer. */
  latir(k: number, t: number) {
    (this.disco.material as THREE.MeshBasicMaterial).opacity = 0.15 + k * 0.45;
    (this.aro.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(t * 20) * 0.3;
    this.disco.scale.setScalar(Math.max(0.05, k));
  }
  ocultar() {
    this.grupo.visible = false;
  }
}


export class CapitanTrueno extends Enemigo {
  readonly nombre: string;
  readonly estilo: EstiloJefe;
  private centro: { x: number; z: number };
  private arena: number;
  vida: number;
  readonly max: number;
  private modo: ModoJefe = "dormido";
  private tModo = 0;
  /** Paso del plan de ataques actual. */
  private paso = 0;
  private desde = new THREE.Vector3();
  private hasta = new THREE.Vector3();
  private dirEmbiste = new THREE.Vector2();
  private cuerpo!: THREE.Mesh;
  private matCuerpo!: THREE.MeshStandardMaterial;
  private estrellas = new THREE.Group();
  private anillos: { malla: THREE.Mesh; r: number; tocado: boolean }[] = [];
  private geoAnillo = new THREE.CylinderGeometry(1, 1, 0.55, 64, 1, true);
  private yBase: number;
  private ojos!: Ojos;
  private bigote: THREE.Mesh[] = [];
  private anillosPendientes: number[] = [];
  /** Marca del salto y marcas de los rayos (se crean al despertar). */
  private marcaSalto = new Marca();
  private marcasRayo: Marca[] = [new Marca(0xffd23f), new Marca(0xffd23f), new Marca(0xffd23f), new Marca(0xffd23f)];
  private puntosRayo: THREE.Vector3[] = [];
  private tandaRayos = 0;
  private enEscena = false;

  constructor(x: number, y: number, z: number, arena: number, nombre: string, estilo = 1) {
    super(x, y, z);
    this.nombre = nombre;
    this.estilo = ESTILOS_JEFE[estilo] ?? ESTILOS_JEFE[1];
    this.vida = this.max = this.estilo.vida;
    this.centro = { x, z };
    this.arena = arena;
    this.yBase = y;
    this.radio = 1.75;
    this.altura = 3.6;
    this.peligroso = true;
    this.matCuerpo = plasticoUnico(this.estilo.cuerpo);
    this.cuerpo = new THREE.Mesh(geoBolaNube(1.45, 77), this.matCuerpo);
    this.cuerpo.position.y = 1.75;
    this.cuerpo.castShadow = true;
    this.grupo.add(this.cuerpo);
    const o = planoOjos(2.1, (k) => (this.ojos = k));
    o.position.set(0, 0.1, 1.42);
    this.cuerpo.add(o);
    // bigote
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), plastico(0xffffff));
      b.scale.set(1.5, 0.6, 0.8);
      b.position.set(s * 0.42, -0.62, 1.32);
      b.rotation.z = s * -0.35;
      this.bigote.push(b);
      this.cuerpo.add(b);
    }
    // gorro de capitán con un rayo
    const gorro = new THREE.Group();
    const copa = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.8, 24), plastico(this.estilo.gorro));
    copa.position.y = 0.4;
    const ala = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.12, 24), plastico(0x26336a));
    const visera = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), plastico(0x1c2756));
    visera.scale.set(1, 0.25, 0.9);
    visera.position.set(0, 0, 0.75);
    const rayo = new THREE.Shape();
    rayo.moveTo(0.05, 0.38);
    rayo.lineTo(-0.2, -0.02);
    rayo.lineTo(0.0, -0.02);
    rayo.lineTo(-0.1, -0.38);
    rayo.lineTo(0.22, 0.08);
    rayo.lineTo(0.02, 0.08);
    rayo.closePath();
    const emblema = new THREE.Mesh(new THREE.ExtrudeGeometry(rayo, { depth: 0.08, bevelEnabled: false }), plastico(0xffd84a, { emisivo: 0xffc21a, brillo: 0.5 }));
    emblema.position.set(0, 0.42, 0.9);
    gorro.add(copa, ala, visera, emblema);
    for (const p of [copa, ala]) {
      p.castShadow = true;
    }
    gorro.position.set(0, 1.45, 0);
    gorro.rotation.x = -0.12;
    this.cuerpo.add(gorro);
    for (const px of [-0.7, 0.7]) {
      const p = pie(0.42, 0x434b7e);
      p.position.set(px, 0.25, 0.2);
      this.grupo.add(p);
    }
    // estrellitas de mareo
    for (let i = 0; i < 4; i++) {
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
      this.estrellas.add(e);
    }
    this.estrellas.position.y = 3.9;
    this.estrellas.visible = false;
    this.grupo.add(this.estrellas);
  }

  get despierto() {
    return this.modo !== "dormido";
  }
  get mareado() {
    return this.modo === "cansado" || this.modo === "choque";
  }

  private ponerMarcas(m: Mundo) {
    if (this.enEscena) return;
    this.enEscena = true;
    m.escena.add(this.marcaSalto.grupo, ...this.marcasRayo.map((k) => k.grupo));
  }

  despertar(m: Mundo) {
    if (this.modo !== "dormido") return;
    this.ponerMarcas(m);
    this.cambiar("intro");
    this.paso = 0;
    m.sonido.tocar("trueno");
    m.sacudir(0.5);
    m.jefeVida(this.nombre, this.vida, this.max);
    m.texto3D("¡GRRR!", this.x, this.y + 5, this.z, "#5b4bd0", 1.3);
  }

  /** Vuelve al centro, dormido y con toda la vida (cuando Cinnabot pierde y reaparece). */
  reiniciar(m: Mundo) {
    this.vida = this.max;
    this.x = this.centro.x;
    this.z = this.centro.z;
    this.y = this.yBase;
    this.dir = 0;
    this.paso = 0;
    this.matCuerpo.emissiveIntensity = 0;
    this.cuerpo.rotation.set(0, 0, 0);
    this.limpiar(m);
    this.cambiar("dormido");
  }

  private limpiar(m: Mundo) {
    for (const a of this.anillos) {
      m.escena.remove(a.malla);
      (a.malla.material as THREE.Material).dispose();
    }
    this.anillos.length = 0;
    this.anillosPendientes.length = 0;
    this.marcaSalto.ocultar();
    for (const k of this.marcasRayo) k.ocultar();
  }

  private cambiar(mo: ModoJefe) {
    this.modo = mo;
    this.tModo = 0;
  }

  /** Cuántos golpes lleva (se pone más rápido y cambia de plan). */
  private get furia() {
    return Math.min(this.estilo.planes.length - 1, this.max - this.vida);
  }
  private get rapidez() {
    return 1 + (this.max - this.vida) * 0.12;
  }

  recibir(a: Ataque, m: Mundo) {
    if (!this.mareado) {
      // si no está mareado, los golpes rebotan
      if (a.tipo !== "planeo") {
        m.sonido.tocar("pisoton");
        m.particulas.emitir(a.x, a.y, a.z, { n: 6, color: 0xffffff, vel: 3, tam: 0.25, vida: 0.3 });
      }
      return;
    }
    if (a.tipo === "planeo") return;
    this.recibirGolpe(m);
  }
  pisado(m: Mundo) {
    if (this.mareado) {
      m.jugador.rebotar(15);
      this.recibirGolpe(m);
    } else {
      m.jugador.rebotar(14);
      m.sonido.tocar("rebote");
      this.cuerpo.scale.set(1.25, 0.75, 1.25);
    }
  }
  private recibirGolpe(m: Mundo) {
    this.vida--;
    m.sonido.tocar("jefeGolpe");
    m.pausaGolpe(0.14);
    m.sacudir(0.7);
    m.particulas.emitir(this.x, this.y + 2, this.z, { n: 30, color: [0xffe066, 0xffffff, 0xb9a2ff], vel: 7, arriba: 4, tam: 0.4, vida: 0.7 });
    m.jefeVida(this.nombre, this.vida, this.max);
    this.limpiar(m);
    if (this.vida <= 0) {
      this.cambiar("derrotado");
      this.peligroso = false;
      m.sonido.tocar("trueno");
    } else {
      m.texto3D(["¡AUCH!", "¡Ya verás!", "¡GRRR!"][this.vida % 3], this.x, this.y + 5, this.z, "#ff5c8a", 1.1);
      this.cambiar("herido");
      this.paso = 0;
    }
  }

  /** Elige lo que sigue del plan (o queda mareado si terminó). */
  private siguiente(m: Mundo) {
    const plan = this.estilo.planes[this.furia];
    if (this.paso >= plan.length) {
      this.paso = 0;
      this.cambiar("cansado");
      m.texto3D("¡AHORA!", this.x, this.y + 5.2, this.z, "#ffb21a", 1.2);
      return;
    }
    const accion = plan[this.paso++];
    const j = m.jugador;
    if (accion === "salto") {
      this.desde.set(this.x, this.y, this.z);
      // cae donde está Cinnabot (adentro de la arena)
      const p = this.dentro(j.pos.x, j.pos.z, 2.6);
      this.hasta.set(p.x, this.yBase, p.z);
      this.marcaSalto.mostrar(p.x, this.yBase, p.z, 2.2);
      this.cambiar("salto");
    } else if (accion === "embiste") {
      this.cambiar("prepEmbiste");
      m.sonido.tocar("derrape");
    } else {
      this.cambiar("prepRayos");
      this.tandaRayos = 0;
      m.sonido.tocar("zap");
    }
  }

  private dentro(x: number, z: number, margen: number) {
    const dx = x - this.centro.x,
      dz = z - this.centro.z;
    const d = Math.hypot(dx, dz);
    const lim = this.arena - margen;
    return d > lim ? { x: this.centro.x + (dx / d) * lim, z: this.centro.z + (dz / d) * lim } : { x, z };
  }

  actualizar(dt: number, m: Mundo) {
    this.moverAnillos(dt, m);
    if (!this.vivo) return;
    this.tModo += dt;
    const j = m.jugador;
    const t = m.t;
    const v = this.rapidez;
    this.estrellas.visible = this.mareado;
    this.peligroso = !this.mareado && this.modo !== "derrotado" && this.modo !== "dormido" && this.modo !== "herido";
    let respiro = Math.sin(t * 2) * 0.04;
    let inclina = 0;

    switch (this.modo) {
      case "dormido": {
        respiro = Math.sin(t * 1.2) * 0.08;
        if (Math.random() < dt * 1.5) m.particulas.emitir(this.x + 0.8, this.y + 3.2, this.z + 0.5, { n: 1, color: 0xffffff, vel: 0.3, arriba: 1, tam: 0.5, vida: 1.2, gravedad: -0.5 });
        break;
      }
      case "intro": {
        // se despierta, salta en el lugar y se acomoda el gorro
        respiro = Math.sin(this.tModo * 14) * 0.1;
        this.y = this.yBase + Math.max(0, Math.sin(Math.min(1, this.tModo / 0.8) * Math.PI)) * 1.4;
        this.mirar(j.pos.x, j.pos.z, dt);
        if (this.tModo > 1.8) {
          this.y = this.yBase;
          this.cambiar("espera");
        }
        break;
      }
      case "espera": {
        this.mirar(j.pos.x, j.pos.z, dt);
        const pausa = 0.75 / v;
        respiro = -Math.min(1, this.tModo / pausa) * 0.16;
        if (this.tModo > pausa) this.siguiente(m);
        break;
      }
      case "salto": {
        // se agacha (aviso), salta alto, se queda un instante arriba y cae sobre la marca
        const agacha = 0.32 / v,
          vuelo = 1.05 / v;
        if (this.tModo < agacha) {
          respiro = -0.2 * (this.tModo / agacha);
          this.mirar(this.hasta.x, this.hasta.z, dt);
          this.marcaSalto.latir(0, t);
          break;
        }
        const k = Math.min(1, (this.tModo - agacha) / vuelo);
        // el horizontal avanza suave; la altura cuelga un poco arriba (más fácil de leer)
        const kh = k * k * (3 - 2 * k);
        this.x = THREE.MathUtils.lerp(this.desde.x, this.hasta.x, kh);
        this.z = THREE.MathUtils.lerp(this.desde.z, this.hasta.z, kh);
        this.y = this.yBase + 6.5 * Math.pow(Math.sin(k * Math.PI), 0.8);
        this.marcaSalto.latir(k, t);
        respiro = k < 0.5 ? 0.14 : -0.05;
        if (k >= 1) {
          this.y = this.yBase;
          this.marcaSalto.ocultar();
          this.aterrizar(m);
          this.cambiar("espera");
        }
        break;
      }
      case "prepEmbiste": {
        // escarba el suelo y apunta (el aviso dura menos cuanto más enojado)
        const prep = 0.9 / v;
        this.mirar(j.pos.x, j.pos.z, dt * 2);
        respiro = -0.12 + Math.sin(this.tModo * 30) * 0.04;
        inclina = 0.35;
        if (Math.random() < dt * 20) m.particulas.emitir(this.x - Math.sin(this.dir) * 1.4, this.yBase + 0.1, this.z - Math.cos(this.dir) * 1.4, { n: 2, color: [0xffffff, 0xd9d2ff], vel: 2, arriba: 1.5, tam: 0.45, vida: 0.4 });
        if (this.tModo > prep) {
          this.dirEmbiste.set(Math.sin(this.dir), Math.cos(this.dir));
          this.cambiar("embiste");
          m.sonido.tocar("giro");
        }
        break;
      }
      case "embiste": {
        // corre derecho hasta chocar con la orilla de la arena
        const vel = 13 * v;
        this.x += this.dirEmbiste.x * vel * dt;
        this.z += this.dirEmbiste.y * vel * dt;
        inclina = 0.5;
        respiro = Math.sin(this.tModo * 40) * 0.05;
        if (Math.random() < dt * 30) m.particulas.emitir(this.x, this.yBase + 0.3, this.z, { n: 2, color: [0xfff27a, 0x9ef0ff, 0xffffff], vel: 2, arriba: 2, tam: 0.35, vida: 0.4 });
        if (Math.hypot(this.x - this.centro.x, this.z - this.centro.z) > this.arena - 1.8 || this.tModo > 3) {
          const p = this.dentro(this.x, this.z, 1.8);
          this.x = p.x;
          this.z = p.z;
          // ¡pum! contra la orilla: queda mareado un momento
          m.sonido.tocar("bomba");
          m.sacudir(0.8);
          this.cuerpo.scale.set(0.7, 1.2, 1.3);
          m.particulas.emitir(this.x + this.dirEmbiste.x * 1.6, this.yBase + 1.4, this.z + this.dirEmbiste.y * 1.6, { n: 26, color: [0xffffff, 0xffe066], vel: 7, arriba: 4, tam: 0.45, vida: 0.6 });
          m.texto3D("¡PLAF!", this.x, this.y + 5, this.z, "#ff9a3d", 1.1);
          this.paso = 0;
          this.cambiar("choque");
        }
        break;
      }
      case "prepRayos": {
        // levanta los brazos de nube y marca dónde caerán los rayos (alrededor de Cinnabot)
        respiro = 0.1 + Math.sin(this.tModo * 25) * 0.03;
        this.mirar(j.pos.x, j.pos.z, dt);
        if (this.tModo < dt * 1.5 || this.puntosRayo.length === 0) {
          this.puntosRayo = this.marcasRayo.map((_, i) => {
            const a = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
            const r = i === 0 ? 0 : 2.2 + Math.random() * 1.6;
            const p = this.dentro(j.pos.x + Math.cos(a) * r, j.pos.z + Math.sin(a) * r, 1);
            return new THREE.Vector3(p.x, this.yBase, p.z);
          });
          this.puntosRayo.forEach((p, i) => this.marcasRayo[i].mostrar(p.x, p.y, p.z, 1.3));
        }
        const dur = 1.1 / v;
        this.marcasRayo.forEach((k) => k.latir(Math.min(1, this.tModo / dur), t));
        if (this.tModo > dur) {
          // ¡caen los rayos!
          for (const p of this.puntosRayo) {
            m.rayo(p.x, p.y, p.z);
            if (Math.hypot(j.pos.x - p.x, j.pos.z - p.z) < 1.4 && j.pos.y < p.y + 2) j.herir({ x: p.x, z: p.z });
          }
          for (const k of this.marcasRayo) k.ocultar();
          this.puntosRayo = [];
          m.sonido.tocar("trueno");
          m.sacudir(0.5);
          this.tandaRayos++;
          this.cambiar(this.tandaRayos < 2 ? "prepRayos" : "rayos");
        }
        break;
      }
      case "rayos": {
        respiro = -0.05;
        if (this.tModo > 0.5) this.cambiar("espera");
        break;
      }
      case "choque":
      case "cansado": {
        const dur = (this.modo === "choque" ? 2.6 : 3.2) / Math.sqrt(v);
        respiro = Math.sin(t * 3) * 0.05 - 0.1;
        this.estrellas.rotation.y += dt * 4;
        this.estrellas.children.forEach((e, i) => {
          const a = (i / 4) * Math.PI * 2;
          e.position.set(Math.cos(a) * 1.1, Math.sin(t * 6 + i) * 0.12, Math.sin(a) * 1.1);
          e.rotation.y += dt * 6;
        });
        this.cuerpo.rotation.z = Math.sin(t * 3) * 0.12;
        if (this.tModo > dur) {
          this.cuerpo.rotation.z = 0;
          this.paso = 0;
          this.cambiar("espera");
        }
        break;
      }
      case "herido": {
        respiro = Math.sin(this.tModo * 40) * 0.12;
        this.matCuerpo.emissive.setHex(0xffffff);
        this.matCuerpo.emissiveIntensity = Math.max(0, 0.8 - this.tModo);
        // sale despedido hacia atrás y vuelve al centro de un salto
        this.x += (this.centro.x - this.x) * (1 - Math.exp(-dt * 2.5));
        this.z += (this.centro.z - this.z) * (1 - Math.exp(-dt * 2.5));
        this.y = this.yBase + Math.max(0, Math.sin(Math.min(1, this.tModo / 1.1) * Math.PI)) * 2.5;
        this.cuerpo.rotation.z = 0;
        if (this.tModo > 1.2) {
          this.y = this.yBase;
          this.matCuerpo.emissiveIntensity = 0;
          this.cambiar("espera");
        }
        break;
      }
      case "derrotado": {
        respiro = 0;
        this.grupo.rotation.y += dt * (4 + this.tModo * 10);
        const k = Math.max(0, 1 - this.tModo / 1.4);
        this.grupo.scale.setScalar(Math.max(0.01, k));
        this.y = this.yBase + this.tModo * 2;
        if (Math.random() < dt * 30) m.particulas.emitir(this.x, this.y + 2, this.z, { n: 3, color: [0xffffff, 0xffe066, 0xb9a2ff], vel: 6, arriba: 4, tam: 0.45, vida: 0.6 });
        if (k <= 0) {
          this.vivo = false;
          this.grupo.visible = false;
          this.sombra.visible = false;
          m.particulas.emitir(this.x, this.yBase + 2, this.z, { n: 60, color: [0xffffff, 0xffe066, 0xff9fd0, 0x9ef0ff], vel: 9, arriba: 5, tam: 0.55, vida: 1 });
          m.jefeDerrotado(this.centro.x, this.yBase, this.centro.z);
        }
        break;
      }
    }
    // ojos, bigote y brillo de «¡ahora!» mientras está mareado
    this.ojos.actualizar(dt, this.mareado || this.modo === "dormido");
    this.bigote.forEach((b, i) => (b.rotation.z = (i ? 0.35 : -0.35) + Math.sin(t * (this.modo === "espera" || this.modo === "prepEmbiste" ? 12 : 3) + i) * 0.12));
    if (this.mareado) {
      this.matCuerpo.emissive.setHex(0xfff2a8);
      this.matCuerpo.emissiveIntensity = 0.2 + Math.sin(t * 8) * 0.15;
    } else if (this.modo === "prepEmbiste" || this.modo === "prepRayos") {
      this.matCuerpo.emissive.setHex(this.modo === "prepRayos" ? 0xffe066 : 0xff5c8a);
      this.matCuerpo.emissiveIntensity = 0.15 + Math.abs(Math.sin(t * 14)) * 0.25;
    } else if (this.modo !== "herido") this.matCuerpo.emissiveIntensity = 0;
    // anillos dobles cuando se enoja
    for (let i = this.anillosPendientes.length - 1; i >= 0; i--) {
      this.anillosPendientes[i] -= dt;
      if (this.anillosPendientes[i] <= 0) {
        this.anillosPendientes.splice(i, 1);
        this.soltarAnillo(m);
      }
    }
    this.cuerpo.position.y = 1.75 + respiro * 2;
    this.cuerpo.rotation.x += (inclina - this.cuerpo.rotation.x) * (1 - Math.exp(-dt * 10));
    this.cuerpo.scale.lerp(new THREE.Vector3(1 - respiro * 0.6, 1 + respiro, 1 - respiro * 0.6), 1 - Math.exp(-dt * 10));
    this.grupo.position.set(this.x, this.y, this.z);
    if (this.modo !== "derrotado") this.grupo.rotation.y = this.dir;
    this.ponerSombra(m, 1.9);
  }

  private mirar(x: number, z: number, dt: number) {
    const meta = Math.atan2(x - this.x, z - this.z);
    let a = meta - this.dir;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    this.dir += a * (1 - Math.exp(-dt * 6));
  }

  private aterrizar(m: Mundo) {
    m.sonido.tocar("bomba");
    m.sacudir(0.9);
    this.cuerpo.scale.set(1.35, 0.65, 1.35);
    m.particulas.emitir(this.x, this.y + 0.2, this.z, { n: 30, color: [0xffffff, 0xe6ebff], vel: 8, arriba: 1, tam: 0.7, vida: 0.7, plano: true, radio: 1.5 });
    this.soltarAnillo(m);
    if (this.furia >= 1) this.anillosPendientes.push(0.5);
    if (this.furia >= 2) this.anillosPendientes.push(1.0);
    // si cae encima de Cinnabot, duele
    const j = m.jugador;
    if (Math.hypot(j.pos.x - this.x, j.pos.z - this.z) < this.radio + RADIO + 0.2 && j.pos.y < this.y + 2) j.herir({ x: this.x, z: this.z });
  }
  private soltarAnillo(m: Mundo) {
    texAnillo ??= texturaAnillo();
    const malla = new THREE.Mesh(this.geoAnillo, new THREE.MeshBasicMaterial({ map: texAnillo, color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    malla.position.set(this.x, this.yBase + 0.27, this.z);
    m.escena.add(malla);
    this.anillos.push({ malla, r: 1.6, tocado: false });
    m.sonido.tocar("zap");
  }

  private moverAnillos(dt: number, m: Mundo) {
    const j = m.jugador;
    const vel = 8 * this.rapidez;
    for (let i = this.anillos.length - 1; i >= 0; i--) {
      const a = this.anillos[i];
      a.r += vel * dt;
      a.malla.scale.set(a.r, 1, a.r);
      const mat = a.malla.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.8 * Math.max(0, 1 - a.r / (this.arena + 1));
      const cx = a.malla.position.x,
        cz = a.malla.position.z;
      // chispas que corren por el anillo
      if (Math.random() < dt * 40) {
        const ang = Math.random() * Math.PI * 2;
        m.particulas.emitir(cx + Math.cos(ang) * a.r, a.malla.position.y + 0.2, cz + Math.sin(ang) * a.r, { n: 1, color: [0xfff27a, 0x9ef0ff], vel: 1, arriba: 1.5, tam: 0.22, vida: 0.3, gravedad: 4 });
      }
      (a.malla.material as THREE.MeshBasicMaterial).map!.offset.x = (m.t * 2) % 1;
      const d = Math.hypot(j.pos.x - cx, j.pos.z - cz);
      // hay que saltarlo: solo pega si Cinnabot está en el suelo (o casi)
      if (!a.tocado && Math.abs(d - a.r) < 0.55 && j.pos.y < a.malla.position.y + 0.35) {
        a.tocado = true;
        j.herir({ x: cx, z: cz });
      }
      if (a.r > this.arena + 1) {
        m.escena.remove(a.malla);
        mat.dispose();
        this.anillos.splice(i, 1);
      }
    }
  }
}
