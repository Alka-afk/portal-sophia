/**
 * Mecánicas de nivel nuevas (PR #64):
 *  - Ventarrón: zona donde el viento sopla de lado a ratos. Avisa con unas pocas rayitas, después sopla
 *    fuerte y empuja a Cinnabot (cuidado con las orillas). Se cruza en las pausas o agachado tras un árbol.
 *  - Llamarada (géiser con `fuego`): en el reino del volcán, burbujea con chispas y sopla fuego que quema.
 *  - Géiser: boca de agua tibia que burbujea (aviso) y lanza un chorro alto que te sube como un resorte.
 *    Sirve para llegar a islas altas: hay que pararse encima justo a tiempo.
 */
import * as THREE from "three";
import type { Particulas } from "./efectos";
import { plastico } from "./geometrias";
import type { Jugador } from "./jugador";

export interface VentarronDef {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  /** Hacia dónde sopla (radianes: 0 = +z, π/2 = +x). */
  dir: number;
  fuerza?: number;
  /** Segundos soplando y en calma. */
  sopla?: number;
  calma?: number;
  fase?: number;
}

export class Ventarron {
  readonly grupo = new THREE.Group();
  private rayas: THREE.Mesh[] = [];
  private t: number;
  private sopla: number;
  private calma: number;
  readonly fuerza: number;
  constructor(readonly d: VentarronDef) {
    this.sopla = d.sopla ?? 2.2;
    this.calma = d.calma ?? 1.8;
    this.fuerza = d.fuerza ?? 5;
    this.t = d.fase ?? 0;
    const geo = new THREE.BoxGeometry(0.05, 0.05, 1.8);
    for (let i = 0; i < 16; i++) {
      const r = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      r.userData.sinAO = true;
      r.userData.semilla = Math.random();
      this.rayas.push(r);
      this.grupo.add(r);
    }
    // molinetes en las orillas de donde viene el viento: se ve hacia dónde sopla
    const ax = Math.sin(d.dir),
      az = Math.cos(d.dir);
    const lado = Math.max(d.w, d.d) / 2;
    for (const s of [-1, 1]) {
      const m = molinete();
      const px = -az * s * (Math.min(d.w, d.d) / 2 - 0.6),
        pz = ax * s * (Math.min(d.w, d.d) / 2 - 0.6);
      m.position.set(d.x - ax * (lado - 0.8) + px, d.y, d.z - az * (lado - 0.8) + pz);
      m.rotation.y = d.dir;
      this.grupo.add(m);
    }
  }

  /** 0 en calma … 1 soplando fuerte (con subida y bajada suaves). */
  get intensidad() {
    const ciclo = this.sopla + this.calma;
    const k = ((this.t % ciclo) + ciclo) % ciclo;
    if (k >= this.sopla) return 0;
    return Math.min(1, k / 0.35, (this.sopla - k) / 0.35);
  }
  /** ¿Está por soplar? (aviso de 0.7 s) */
  get aviso() {
    const ciclo = this.sopla + this.calma;
    const k = ((this.t % ciclo) + ciclo) % ciclo;
    return k > ciclo - 0.7;
  }

  dentro(p: THREE.Vector3) {
    const d = this.d;
    return Math.abs(p.x - d.x) < d.w / 2 && Math.abs(p.z - d.z) < d.d / 2 && p.y > d.y - 1 && p.y < d.y + 7;
  }

  actualizar(dt: number, j: Jugador, part: Particulas) {
    this.t += dt;
    const k = this.intensidad;
    const d = this.d;
    const ax = Math.sin(d.dir),
      az = Math.cos(d.dir);
    if (k > 0 && this.dentro(j.pos)) {
      j.empuje.x += ax * this.fuerza * k;
      j.empuje.y += az * this.fuerza * k;
    }
    // rayitas que cruzan la zona
    const largo = Math.abs(ax) > Math.abs(az) ? d.w : d.d;
    const ancho = Math.abs(ax) > Math.abs(az) ? d.d : d.w;
    const vis = Math.max(k, this.aviso ? 0.25 : 0);
    this.rayas.forEach((r, i) => {
      const s = r.userData.semilla as number;
      const fase = (this.t * (0.9 + s * 0.5) + s) % 1;
      const lat = (((i * 0.618) % 1) - 0.5) * ancho;
      r.position.set(d.x + ax * (fase - 0.5) * largo - az * lat, d.y + 0.4 + ((i * 0.37) % 1) * 3, d.z + az * (fase - 0.5) * largo + ax * lat);
      r.rotation.y = d.dir;
      (r.material as THREE.MeshBasicMaterial).opacity = Math.sin(fase * Math.PI) * 0.75 * vis * (i < 16 * Math.max(vis, 0.3) ? 1 : 0);
      r.visible = vis > 0;
    });
    if (k > 0.5 && Math.random() < dt * 8) {
      const u = Math.random() - 0.5,
        v = Math.random() - 0.5;
      part.emitir(d.x + u * d.w, d.y + 0.5 + Math.random() * 2, d.z + v * d.d, { n: 1, color: [0xa6e8b8, 0xffffff, 0xffc4dd], vel: 0.3, arriba: 0.5, tam: 0.2, vida: 1, gravedad: 0, viento: ax * 6 });
    }
    // molinetes
    this.grupo.children.forEach((c) => {
      const aspas = c.userData.aspas as THREE.Object3D | undefined;
      if (aspas) aspas.rotation.z += dt * (1 + k * 14);
    });
  }
}

function molinete(): THREE.Group {
  const g = new THREE.Group();
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.4, 8), plastico(0xfff3e0));
  palo.position.y = 0.7;
  palo.castShadow = true;
  const aspas = new THREE.Group();
  const colores = [0xff8fb8, 0x8fd8ff, 0xffe066, 0xa6e8b8];
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 3), plastico(colores[i]));
    a.position.set(Math.cos((i * Math.PI) / 2) * 0.22, Math.sin((i * Math.PI) / 2) * 0.22, 0);
    a.rotation.z = (i * Math.PI) / 2 - Math.PI / 2;
    aspas.add(a);
  }
  aspas.position.set(0, 1.4, -0.08);
  g.add(palo, aspas);
  g.userData.aspas = aspas;
  return g;
}

export interface GeiserDef {
  x: number;
  y: number;
  z: number;
  periodo?: number;
  fase?: number;
  /** Velocidad con la que lanza hacia arriba. */
  fuerza?: number;
  /** Llamarada (reino del volcán): en vez de lanzar, quema. Avisa con chispas y humo. */
  fuego?: boolean;
  /** Polvo de estrellas (reino estelar): lanza igual, pero se ve como un chorro de estrellas. */
  estrellas?: boolean;
}

export class Geiser {
  readonly grupo = new THREE.Group();
  private chorro: THREE.Mesh;
  private espuma: THREE.Mesh;
  private t: number;
  private periodo: number;
  readonly fuerza: number;
  private lanzo = false;
  private colores: number[];
  constructor(readonly d: GeiserDef) {
    this.periodo = d.periodo ?? 3.4;
    this.t = d.fase ?? 0;
    this.fuerza = d.fuerza ?? 19;
    // anillo de piedritas redondas
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.22 + (i % 3) * 0.04, 10, 8), plastico(d.fuego ? (i % 2 ? 0x45363e : 0x5a4650) : i % 2 ? 0xd8cfe0 : 0xc6bcd2, { rugosidad: 0.7 }));
      p.scale.y = 0.6;
      p.position.set(d.x + Math.cos(a) * 0.85, d.y + 0.08, d.z + Math.sin(a) * 0.85);
      p.castShadow = true;
      this.grupo.add(p);
    }
    const fuego = d.fuego ?? false;
    this.colores = fuego ? [0xff8a3a, 0xffd04a, 0xff5a2a] : d.estrellas ? [0xfff27a, 0x9ae8ff, 0xffb8f0] : [0xffffff, 0xc8f4ff];
    const charco = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), new THREE.MeshBasicMaterial({ color: fuego ? new THREE.Color(0xff6a1a).multiplyScalar(1.8) : d.estrellas ? 0xb8a8ff : 0x8fe3ff, transparent: true, opacity: 0.85, toneMapped: !fuego }));
    charco.rotation.x = -Math.PI / 2;
    charco.position.set(d.x, d.y + 0.04, d.z);
    charco.userData.sinAO = true;
    const g = new THREE.CylinderGeometry(0.45, 0.7, 1, 20, 1, true);
    g.translate(0, 0.5, 0);
    this.chorro = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: fuego ? new THREE.Color(0xff8a2a).multiplyScalar(2) : d.estrellas ? new THREE.Color(0xd8c8ff).multiplyScalar(1.4) : 0xc8f4ff, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, toneMapped: !(fuego || d.estrellas) }));
    this.chorro.position.set(d.x, d.y, d.z);
    this.chorro.userData.sinAO = true;
    this.espuma = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 10), new THREE.MeshBasicMaterial({ color: fuego ? new THREE.Color(0xffc04a).multiplyScalar(2) : 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: !fuego }));
    this.espuma.userData.sinAO = true;
    this.grupo.add(charco, this.chorro, this.espuma);
  }

  /** Fase: 0 … 1 (0–0.25 burbujea, 0.25–0.6 chorro, resto calma). */
  private get k() {
    return (((this.t / this.periodo) % 1) + 1) % 1;
  }
  get activo() {
    const k = this.k;
    return k > 0.25 && k < 0.6;
  }

  actualizar(dt: number, j: Jugador, part: Particulas, alLanzar: () => void) {
    this.t += dt;
    const k = this.k;
    const d = this.d;
    let alto = 0;
    if (k < 0.25) {
      // burbujas de aviso
      if (Math.random() < dt * (10 + k * 60)) part.emitir(d.x + (Math.random() - 0.5) * 0.9, d.y + 0.1, d.z + (Math.random() - 0.5) * 0.9, { n: 1, color: this.colores, vel: 0.3, arriba: 1.5 + k * 6, tam: 0.22, vida: 0.4 });
      alto = k * 1.2;
    } else if (k < 0.6) {
      const s = Math.min(1, (k - 0.25) / 0.05, (0.6 - k) / 0.08);
      alto = 6.5 * s;
      if (Math.random() < dt * 40) part.emitir(d.x, d.y + alto, d.z, { n: 2, color: this.colores, vel: 2.5, arriba: 2, tam: 0.35, vida: 0.6 });
    } else this.lanzo = false;
    this.chorro.visible = alto > 0.05;
    this.chorro.scale.set(1 + Math.sin(this.t * 30) * 0.05, Math.max(0.01, alto), 1 + Math.cos(this.t * 27) * 0.05);
    this.espuma.visible = alto > 0.5;
    this.espuma.position.set(d.x, d.y + alto, d.z);
    this.espuma.scale.setScalar(0.8 + Math.sin(this.t * 22) * 0.15);
    // la llamarada quema a quien esté en el fuego
    if (d.fuego) {
      if (this.activo && Math.hypot(j.pos.x - d.x, j.pos.z - d.z) < 0.95 && j.pos.y > d.y - 0.4 && j.pos.y < d.y + alto) j.herir({ x: d.x, z: d.z + 0.01 });
      return;
    }
    // lanza a Cinnabot si está en el chorro
    if (this.activo && !this.lanzo && Math.hypot(j.pos.x - d.x, j.pos.z - d.z) < 0.95 && j.pos.y > d.y - 0.4 && j.pos.y < d.y + alto && !j.volando) {
      j.rebotar(this.fuerza);
      this.lanzo = true;
      alLanzar();
    }
  }
}
