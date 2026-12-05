/**
 * Cosas para romper y para esquivar, sacadas de dos juegos:
 *  - De Donkey Kong Bananza: las ROCAS DE ORO. Romper tiene que sentirse bien: cada golpe arranca un
 *    pedazo que sale volando y suelta una moneda, la roca tiembla y suena más agudo a medida que se
 *    rompe, y al final revienta en pedazos y oro. Algunas guardan un corazón o un cristal adentro.
 *  - De Crash Bandicoot: las BOLAS DE GRANIZO que bajan rodando por una cuesta, una detrás de otra, y
 *    hay que esquivarlas escondiéndose en los recovecos de los lados. (Y las cajas TNT, en objetos.ts.)
 * Los escombros (pedazos de roca, hielo) los maneja `Escombros`: saltan, rebotan en el suelo y se
 * achican hasta desaparecer.
 */
import * as THREE from "three";
import { azar, plastico } from "./geometrias";
import { planoOjos } from "./enemigos";
import type { P3, RocaDef, RodaderoDef } from "./tipos";

/* ============================ escombros ============================ */
interface Pedazo {
  m: THREE.Object3D;
  v: THREE.Vector3;
  giro: THREE.Vector3;
  t: number;
  vida: number;
  escala: number;
}
/** Pedazos que salen volando, rebotan en el suelo y se achican hasta desaparecer. */
export class Escombros {
  private lista: Pedazo[] = [];
  constructor(
    private escena: THREE.Object3D,
    private suelo: (x: number, z: number, y: number) => number | null,
  ) {}
  /** Lanza un objeto (que ya está en la escena) como escombro. */
  lanzar(m: THREE.Object3D, v: THREE.Vector3, vida = 2) {
    // al mundo, conservando dónde estaba
    const p = new THREE.Vector3(),
      q = new THREE.Quaternion(),
      s = new THREE.Vector3();
    m.updateMatrixWorld(true);
    m.matrixWorld.decompose(p, q, s);
    this.escena.add(m);
    m.position.copy(p);
    m.quaternion.copy(q);
    m.scale.copy(s);
    this.lista.push({ m, v, giro: new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12), t: 0, vida, escala: s.x });
  }
  actualizar(dt: number) {
    for (let i = this.lista.length - 1; i >= 0; i--) {
      const e = this.lista[i];
      e.t += dt;
      e.v.y -= 26 * dt;
      e.m.position.addScaledVector(e.v, dt);
      e.m.rotation.x += e.giro.x * dt;
      e.m.rotation.y += e.giro.y * dt;
      e.m.rotation.z += e.giro.z * dt;
      const piso = this.suelo(e.m.position.x, e.m.position.z, e.m.position.y + 0.5);
      if (piso != null && e.m.position.y < piso + 0.1 && e.v.y < 0) {
        // rebota y se frena
        e.m.position.y = piso + 0.1;
        e.v.y *= -0.35;
        e.v.x *= 0.6;
        e.v.z *= 0.6;
        e.giro.multiplyScalar(0.6);
      }
      const resta = e.vida - e.t;
      if (resta < 0.5) e.m.scale.setScalar(Math.max(0.001, e.escala * (resta / 0.5)));
      if (e.t >= e.vida) {
        e.m.removeFromParent();
        this.lista.splice(i, 1);
      }
    }
  }
}

/* ============================ rocas de oro ============================ */
const ROCA_COLORES = [0xa8929a, 0xb59f9f, 0x9a8794];
/** Una roca de oro: un montón de piedras con pepitas doradas. Se rompe a golpes, pedazo a pedazo. */
export class RocaOro {
  readonly grupo = new THREE.Group();
  readonly radio: number;
  readonly vidaMax: number;
  vida: number;
  rota = false;
  private piezas: THREE.Mesh[] = [];
  private sacude = 0;
  private cuerpo = new THREE.Group();
  constructor(readonly def: RocaDef, semilla: number) {
    const grande = !!def.grande;
    this.radio = grande ? 1.45 : 0.9;
    this.vidaMax = this.vida = grande ? 7 : 3;
    const rnd = azar(semilla + 3.7);
    const n = grande ? 10 : 6;
    const piedra = (i: number) => plastico(ROCA_COLORES[i % ROCA_COLORES.length], { rugosidad: 0.85 });
    const oro = plastico(0xffd24a, { emisivo: 0xffa800, brillo: 0.5, metal: 0.8, rugosidad: 0.25 });
    for (let i = 0; i < n; i++) {
      // piedras facetadas, más grandes abajo, apiladas en un montoncito asimétrico
      const r = this.radio * (i === 0 ? 0.7 : 0.32 + rnd() * 0.24);
      const geo = new THREE.DodecahedronGeometry(r, 0);
      geo.scale(1 + rnd() * 0.3, 0.75 + rnd() * 0.35, 1 + rnd() * 0.3);
      const m = new THREE.Mesh(geo, piedra(i));
      const a = rnd() * Math.PI * 2;
      const d = i === 0 ? 0 : this.radio * (0.35 + rnd() * 0.45);
      m.position.set(Math.cos(a) * d, i === 0 ? r * 0.7 : r * 0.6 + rnd() * this.radio * 0.9, Math.sin(a) * d);
      m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      m.castShadow = true;
      m.receiveShadow = true;
      // pepitas de oro que asoman
      const pepitas = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < pepitas; k++) {
        const pe = new THREE.Mesh(new THREE.OctahedronGeometry(r * (0.26 + rnd() * 0.16), 0), oro);
        const u = rnd() * Math.PI * 2,
          w = (rnd() - 0.3) * Math.PI * 0.8;
        pe.position.set(Math.cos(u) * Math.cos(w) * r * 0.85, Math.sin(w) * r * 0.7, Math.sin(u) * Math.cos(w) * r * 0.85);
        pe.rotation.set(rnd() * 3, rnd() * 3, 0);
        m.add(pe);
      }
      this.cuerpo.add(m);
      this.piezas.push(m);
    }
    // una veta de oro brillante arriba (se ve de lejos)
    const brillo = new THREE.Mesh(new THREE.OctahedronGeometry(this.radio * 0.28, 0), plastico(0xffe680, { emisivo: 0xffc21a, brillo: 0.9, metal: 0.6 }));
    brillo.position.set(0, this.radio * 1.35, 0);
    brillo.scale.y = 1.6;
    this.cuerpo.add(brillo);
    this.piezas.push(brillo);
    this.grupo.add(this.cuerpo);
    this.grupo.position.set(def.x, def.y, def.z);
    this.grupo.rotation.y = rnd() * 6.28;
  }
  get x() {
    return this.def.x;
  }
  get y() {
    return this.def.y;
  }
  get z() {
    return this.def.z;
  }
  /**
   * Un golpe (fuerte vale el doble; la bomba, más). Devuelve los pedazos que se desprenden (para
   * lanzarlos como escombros) y si se rompió del todo.
   */
  golpear(dano: number): { pedazos: THREE.Mesh[]; rota: boolean } {
    if (this.rota) return { pedazos: [], rota: false };
    this.vida -= dano;
    this.sacude = 0.25;
    if (this.vida <= 0) {
      this.rota = true;
      const todos = [...this.piezas];
      this.piezas = [];
      return { pedazos: todos, rota: true };
    }
    // se desprende un pedazo por golpe (los de arriba primero)
    const sueltas = Math.min(this.piezas.length - 2, dano);
    const pedazos: THREE.Mesh[] = [];
    for (let i = 0; i < sueltas; i++) {
      let k = 1;
      for (let j = 1; j < this.piezas.length; j++) if (this.piezas[j].position.y > this.piezas[k].position.y) k = j;
      pedazos.push(this.piezas.splice(k, 1)[0]);
    }
    return { pedazos, rota: false };
  }
  /** Qué tan rota está (0 entera … 1 rota), para el tono del golpe. */
  get dano() {
    return 1 - this.vida / this.vidaMax;
  }
  actualizar(dt: number) {
    if (this.sacude > 0) {
      this.sacude -= dt;
      const k = this.sacude / 0.25;
      this.cuerpo.position.set(Math.sin(this.sacude * 90) * 0.08 * k, 0, Math.cos(this.sacude * 70) * 0.06 * k);
      this.cuerpo.scale.setScalar(1 + k * 0.06);
    } else {
      this.cuerpo.position.set(0, 0, 0);
      this.cuerpo.scale.setScalar(1);
    }
  }
}

/* ============================ bolas de granizo rodantes ============================ */
interface Bola {
  g: THREE.Group;
  rueda: THREE.Mesh;
  s: number;
  vel: number;
}
/**
 * Una cuesta por la que bajan rodando bolas de granizo enojadas, una cada `cada` segundos. Antes de
 * cada una, la cima retumba (aviso). Al llegar abajo, se revientan en hielo.
 */
export class Rodadero {
  readonly grupo = new THREE.Group();
  readonly bolas: Bola[] = [];
  readonly radio: number;
  private largos: number[] = [0];
  private t = 0;
  private siguiente: number;
  private avisado = false;
  private geo: THREE.BufferGeometry;
  private mat: THREE.Material;
  constructor(
    readonly def: RodaderoDef,
    private suelo: (x: number, z: number) => number,
  ) {
    this.radio = def.radio ?? 1.25;
    for (let i = 1; i < def.puntos.length; i++) this.largos.push(this.largos[i - 1] + Math.hypot(def.puntos[i].x - def.puntos[i - 1].x, def.puntos[i].z - def.puntos[i - 1].z));
    this.siguiente = def.desfase ?? 0;
    // granizo: una bola blanca y celeste, con trozos de hielo pegados
    const base = new THREE.IcosahedronGeometry(this.radio, 2);
    const pos = base.getAttribute("position");
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = Math.sin(v.x * 3.1) * Math.sin(v.y * 2.7) * Math.sin(v.z * 3.3);
      v.multiplyScalar(1 + n * 0.08);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    base.computeVertexNormals();
    this.geo = base;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.35, metalness: 0.05, emissive: new THREE.Color(0x4a7fbf), emissiveIntensity: 0.12, flatShading: true });
  }
  get largo() {
    return this.largos[this.largos.length - 1];
  }
  /** Punto del recorrido a `s` metros de la cima, y la dirección. */
  private punto(s: number): { x: number; z: number; dx: number; dz: number } {
    const p = this.def.puntos;
    let i = 1;
    while (i < this.largos.length - 1 && this.largos[i] < s) i++;
    const t = (s - this.largos[i - 1]) / (this.largos[i] - this.largos[i - 1] || 1);
    const a = p[i - 1],
      b = p[i];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
  }
  get cima(): P3 {
    return this.def.puntos[0];
  }
  private nueva() {
    const g = new THREE.Group();
    const rueda = new THREE.Mesh(this.geo, this.mat);
    rueda.castShadow = true;
    // trozos de hielo pegados (giran con la bola)
    const rnd = azar(this.bolas.length + 7);
    for (let k = 0; k < 7; k++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(this.radio * 0.22, this.radio * 0.5, 5), this.mat);
      const u = rnd() * Math.PI * 2,
        w = (rnd() - 0.5) * Math.PI;
      const d = new THREE.Vector3(Math.cos(u) * Math.cos(w), Math.sin(w), Math.sin(u) * Math.cos(w));
      c.position.copy(d).multiplyScalar(this.radio * 0.95);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      rueda.add(c);
    }
    g.add(rueda);
    // la cara enojada no gira: mira siempre hacia donde baja
    const ojos = planoOjos(this.radio * 1.3);
    ojos.position.set(0, this.radio * 0.25, this.radio * 0.9);
    g.add(ojos);
    this.grupo.add(g);
    const b: Bola = { g, rueda, s: 0, vel: 2 };
    this.bolas.push(b);
    return b;
  }
  /**
   * Avanza. `alAviso` se llama un poco antes de que salga cada bola; `alReventar` cuando una llega
   * abajo (con dónde).
   */
  actualizar(dt: number, alAviso: (p: P3) => void, alReventar: (p: P3) => void) {
    this.t += dt;
    // la próxima bola sale cuando el reloj llega a `siguiente`; un poco antes, la cima retumba
    if (this.t >= this.siguiente - 1.1 && !this.avisado) {
      this.avisado = true;
      alAviso(this.cima);
    }
    if (this.t >= this.siguiente) {
      this.avisado = false;
      this.siguiente += this.def.cada;
      this.nueva();
    }
    const vmax = this.def.vel ?? 9;
    for (let i = this.bolas.length - 1; i >= 0; i--) {
      const b = this.bolas[i];
      b.vel = Math.min(vmax, b.vel + 6 * dt);
      b.s += b.vel * dt;
      if (b.s >= this.largo) {
        alReventar({ x: b.g.position.x, y: b.g.position.y, z: b.g.position.z });
        b.g.removeFromParent();
        this.bolas.splice(i, 1);
        continue;
      }
      const p = this.punto(b.s);
      b.g.position.set(p.x, this.suelo(p.x, p.z) + this.radio * 0.92, p.z);
      b.g.rotation.y = Math.atan2(p.dx, p.dz);
      b.rueda.rotation.x += (b.vel * dt) / this.radio;
    }
  }
}
