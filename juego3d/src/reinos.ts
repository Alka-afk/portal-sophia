/**
 * El decorado gigante de cada reino (lo que se ve alrededor y al fondo, muy lejos de las islas):
 *  - arboles: árboles gigantes que salen del mar de nubes y lo atraviesan, con copas enormes;
 *  - castillo: el Castillo Celeste al fondo (torres con techos de colores, banderas y ventanas encendidas)
 *    y torrecitas de ladrillo que flotan a los lados;
 *  - montanas: montañas nevadas alrededor, con las puntas blancas;
 *  - arcoiris: arcoíris enormes que cruzan el cielo y nubecitas de colores;
 *  - volcan: un volcán humeando al fondo con ríos de lava, volcancitos a los lados y un mar de lava abajo;
 *  - estrellas: el espacio, con un planeta con anillos, una luna, asteroides de cristal y estrellas fugaces;
 *  - templos: montañas altas y redondas entre la niebla (como pilares) con pagodas en la punta, una gran puerta
 *    roja, bosques de bambú, cerezos en flor y faroles de papel que suben despacito.
 * El reino «nubes» usa la Fortaleza Tormenta (mundo.ts).
 * Todo usa materiales «lejanos» (perspectiva aérea: se mezclan con el color del cielo según la distancia).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { azar, geoBolaNube, geoNube, ruido } from "./geometrias";
import { lejano } from "./mundo";
import { tema, type Fondo } from "./tema";

export interface Decorado {
  readonly grupo: THREE.Group;
  actualizar(dt: number, t: number): void;
}

const BRILLA = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false, fog: false });

/** zFin: hasta dónde llega el capítulo (la arena del jefe); el decorado principal va más allá. */
export function crearDecorado(fondo: Fondo, zFin: number): Decorado | null {
  switch (fondo) {
    case "arboles":
      return new ArbolesGigantes(zFin);
    case "castillo":
      return new CastilloCeleste(zFin);
    case "montanas":
      return new Montanas(zFin);
    case "arcoiris":
      return new Arcoiris(zFin);
    case "volcan":
      return new Volcan(zFin);
    case "estrellas":
      return new Espacio(zFin);
    case "templos":
      return new Templos(zFin);
    default:
      return null;
  }
}

/** Bruma según qué tan lejos está algo (para la perspectiva aérea). */
const bruma = (x: number, z: number) => Math.min(0.62, 0.12 + Math.hypot(x * 0.6, z - 0) / 700);

/* ============================ árboles gigantes ============================ */
function troncoGigante(r: number, alto: number, semilla: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.75, r * 1.15, alto, 28, 18);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const a = Math.atan2(z, x);
    const t = (y + alto / 2) / alto;
    // surcos de la corteza y una curva suave
    const k = 1 + 0.06 * Math.sin(a * 11 + ruido(t * 4, a, semilla) * 2) + 0.05 * ruido(a * 2, t * 6, semilla);
    p.setXYZ(i, x * k + Math.sin(t * 2.4 + semilla) * r * 0.5, y, z * k + Math.cos(t * 1.7 + semilla) * r * 0.3);
  }
  g.computeVertexNormals();
  return g;
}
function copaGigante(r: number, semilla: number): THREE.BufferGeometry {
  const rnd = azar(semilla);
  const partes: THREE.BufferGeometry[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd();
    const rr = i === 0 ? 0 : r * (0.55 + rnd() * 0.25);
    const b = new THREE.IcosahedronGeometry(r * (i === 0 ? 0.85 : 0.5 + rnd() * 0.2), 3);
    b.scale(1, 0.78, 1);
    b.translate(Math.cos(a) * rr, (rnd() - 0.4) * r * 0.4 + (i === 0 ? r * 0.25 : 0), Math.sin(a) * rr);
    partes.push(b.toNonIndexed());
  }
  const g = mergeGeometries(partes)!;
  // más oscura abajo (como la sombra de la copa)
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = 0.62 + 0.38 * Math.min(1, Math.max(0, (p.getY(i) + r * 0.6) / (r * 1.3)));
    col.set([k, k, k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

class ArbolesGigantes implements Decorado {
  readonly grupo = new THREE.Group();
  private copas: THREE.Mesh[] = [];
  constructor(zFin: number) {
    const rnd = azar(77);
    const largo = 60 - zFin + 140;
    const lugares: { x: number; z: number; r: number; alto: number }[] = [];
    // filas a los dos lados del camino
    for (let i = 0; i < 18; i++) {
      const lado = i % 2 ? 1 : -1;
      lugares.push({ x: lado * (34 + rnd() * 46), z: 50 - (i / 18) * largo + (rnd() - 0.5) * 12, r: 4 + rnd() * 4, alto: 6 + rnd() * 38 });
    }
    // y un bosque al fondo
    for (let i = 0; i < 7; i++) lugares.push({ x: (i - 3) * 34 + (rnd() - 0.5) * 12, z: zFin - 90 - rnd() * 70, r: 7 + rnd() * 5, alto: 25 + rnd() * 40 });
    lugares.forEach((l, i) => {
      const b = bruma(l.x, l.z - zFin * 0.3);
      const base = -90;
      const alto = l.alto - base;
      const tronco = new THREE.Mesh(troncoGigante(l.r, alto, i + 3), lejano(new THREE.Color(tema.tronco).multiplyScalar(0.85).getHex(), b * 0.8));
      tronco.position.set(l.x, base + alto / 2, l.z);
      this.grupo.add(tronco);
      // dos ramas con su copa
      for (let k = 0; k < 2; k++) {
        const lado = k ? 1 : -1;
        const largoR = l.r * (2.2 + rnd() * 1.2);
        const rama = new THREE.Mesh(new THREE.CylinderGeometry(l.r * 0.18, l.r * 0.32, largoR, 10), tronco.material);
        const y = l.alto - 8 - k * (6 + rnd() * 10);
        rama.position.set(l.x + lado * largoR * 0.45, y, l.z);
        rama.rotation.z = -lado * (0.9 + rnd() * 0.3);
        this.grupo.add(rama);
        const c = new THREE.Mesh(copaGigante(l.r * 1.6, i * 7 + k), lejano(tema.copas[(i + k + 1) % tema.copas.length], b * 0.75, { vertices: true }));
        c.position.set(l.x + lado * largoR * 0.9, y + l.r * 0.8, l.z);
        this.copas.push(c);
        this.grupo.add(c);
      }
      const copa = new THREE.Mesh(copaGigante(l.r * 2.6, i * 13), lejano(tema.copas[i % tema.copas.length], b * 0.75, { vertices: true }));
      copa.position.set(l.x + Math.sin(1 + i) * l.r * 0.5, l.alto + l.r * 1.2, l.z);
      this.copas.push(copa);
      this.grupo.add(copa);
      // anillo de nubes donde el tronco atraviesa las nubes
      const nube = new THREE.Mesh(geoNube(l.r * 5, l.r * 1.4, i + 9, 1), lejano(0xffffff, b * 0.6, { rugosidad: 1 }));
      nube.position.set(l.x, -6 - rnd() * 8, l.z);
      nube.rotation.y = rnd() * 3;
      this.grupo.add(nube);
    });
  }
  actualizar(_dt: number, t: number) {
    // las copas se mecen apenas
    this.copas.forEach((c, i) => (c.rotation.z = Math.sin(t * 0.35 + i) * 0.015));
  }
}

/* ============================ castillo celeste ============================ */
function torre(r: number, alto: number, techo: number, piedra: THREE.Material, mTecho: THREE.Material, oro: THREE.Material, ventana: THREE.Material, bandera: THREE.Material): { g: THREE.Group; bandera: THREE.Mesh } {
  const g = new THREE.Group();
  const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, alto, 20), piedra);
  cuerpo.position.y = alto / 2;
  const anillo = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 0.95, r * 0.35, 20), piedra);
  anillo.position.y = alto;
  const cono = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, techo, 20), mTecho);
  cono.position.y = alto + r * 0.17 + techo / 2;
  const bola = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 10, 8), oro);
  bola.position.y = alto + techo + r * 0.2;
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.03, r * 0.03, r * 1.4, 5), oro);
  palo.position.y = alto + techo + r * 0.9;
  const bg = new THREE.PlaneGeometry(r * 1.1, r * 0.55, 6, 1);
  bg.translate(r * 0.55, 0, 0);
  const b = new THREE.Mesh(bg, bandera);
  b.position.y = alto + techo + r * 1.35;
  g.add(cuerpo, anillo, cono, bola, palo, b);
  // ventanas encendidas
  for (let k = 0; k < 3; k++) {
    const v = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.09, r * 0.18, 2, 6), ventana);
    const a = 0.3 + k * 0.9;
    v.position.set(Math.sin(a) * r * 0.95, alto * (0.35 + k * 0.2), Math.cos(a) * r * 0.95);
    g.add(v);
  }
  return { g, bandera: b };
}

class CastilloCeleste implements Decorado {
  readonly grupo = new THREE.Group();
  private banderas: THREE.Mesh[] = [];
  private flotan: THREE.Group[] = [];
  constructor(zFin: number) {
    const b = 0.32;
    const piedra = lejano(0xfbf2ea, b);
    const piedraSombra = lejano(0xe8d8d0, b);
    const ladrillo = lejano(0xe6ad94, b);
    const techos = [lejano(0xff8fb8, b * 0.9, { rugosidad: 0.45 }), lejano(0x8fb8ff, b * 0.9, { rugosidad: 0.45 }), lejano(0xc3a2ff, b * 0.9, { rugosidad: 0.45 })];
    const oro = lejano(0xffd25a, b * 0.6, { emisivo: 0xffb020, brillo: 0.6, rugosidad: 0.3 });
    const ventana = BRILLA(0xffd27a, 2.2);
    const banderas = [new THREE.MeshBasicMaterial({ color: 0xff6f9a, side: THREE.DoubleSide, fog: false }), new THREE.MeshBasicMaterial({ color: 0x6fa8ff, side: THREE.DoubleSide, fog: false })];
    const castillo = new THREE.Group();
    // base de nubes
    for (let i = 0; i < 7; i++) {
      const n = new THREE.Mesh(geoNube(70, 18, i + 20, 1), lejano(0xffffff, b * 0.8, { rugosidad: 1 }));
      n.position.set((i - 3) * 30, -8 + (i % 2) * 4, (i % 3) * 14 - 14);
      castillo.add(n);
    }
    // muralla con almenas
    const muro = new THREE.Mesh(new THREE.CylinderGeometry(52, 54, 18, 40, 1, true), piedraSombra);
    (muro.material as THREE.Material).side = THREE.DoubleSide;
    muro.position.y = 9;
    castillo.add(muro);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const al = new THREE.Mesh(new THREE.BoxGeometry(5, 3.4, 2.6), piedra);
      al.position.set(Math.cos(a) * 53, 19.5, Math.sin(a) * 53);
      al.rotation.y = -a;
      castillo.add(al);
    }
    // portón
    const porton = new THREE.Mesh(new THREE.CapsuleGeometry(6, 8, 4, 12), lejano(0x8a5a6a, b));
    porton.position.set(0, 6, 54);
    porton.scale.z = 0.3;
    castillo.add(porton);
    // torres
    const torres: [number, number, number, number, number][] = [
      [0, -6, 13, 96, 46],
      [-26, 8, 9, 66, 32],
      [26, 6, 9, 70, 32],
      [-46, 26, 7, 40, 24],
      [46, 24, 7, 42, 24],
      [-14, -34, 8, 58, 28],
      [16, -36, 8, 54, 28],
      [-48, -22, 6, 34, 20],
      [48, -24, 6, 36, 20],
    ];
    torres.forEach(([x, z, r, alto, techo], i) => {
      const t = torre(r, alto, techo, i === 0 ? piedra : i % 2 ? piedra : ladrillo, techos[i % 3], oro, ventana, banderas[i % 2]);
      t.g.position.set(x, 0, z);
      castillo.add(t.g);
      this.banderas.push(t.bandera);
    });
    castillo.position.set(0, -6, zFin - 160);
    castillo.scale.setScalar(1.15);
    this.grupo.add(castillo);
    // torrecitas de ladrillo que flotan a los lados (islas-torre, con su techo de punta para abajo)
    const rnd = azar(5);
    for (let i = 0; i < 12; i++) {
      const lado = i % 2 ? 1 : -1;
      const x = lado * (40 + rnd() * 45),
        z = 40 - (i / 12) * (100 - zFin) + (rnd() - 0.5) * 10;
      const bb = bruma(x, z - zFin * 0.3);
      const g = new THREE.Group();
      const r = 3 + rnd() * 3,
        alto = 8 + rnd() * 12;
      const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, alto, 16), lejano(0xe6ad94, bb));
      const debajo = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, r * 2.4, 16), lejano(0x9a8ad0, bb));
      debajo.rotation.x = Math.PI;
      debajo.position.y = -alto / 2 - r * 1.2;
      const techo = new THREE.Mesh(new THREE.ConeGeometry(r * 1.3, r * 2.2, 16), techos[i % 3]);
      techo.position.y = alto / 2 + r * 1.1;
      const vent = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.15, r * 0.3, 2, 6), ventana);
      vent.position.set(0, alto * 0.15, r * 0.92);
      g.add(cuerpo, debajo, techo, vent);
      g.position.set(x, -4 + rnd() * 22, z);
      g.rotation.y = rnd() * 6;
      g.userData.y0 = g.position.y;
      g.userData.f = rnd() * 6;
      this.flotan.push(g);
      this.grupo.add(g);
    }
  }
  actualizar(_dt: number, t: number) {
    // las banderas flamean
    this.banderas.forEach((b, i) => {
      const p = b.geometry.getAttribute("position") as THREE.BufferAttribute;
      if (!b.userData.x0) b.userData.x0 = Float32Array.from({ length: p.count }, (_, k) => p.getX(k));
      const x0 = b.userData.x0 as Float32Array;
      for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(t * 4 + x0[k] * 0.8 + i) * x0[k] * 0.12);
      p.needsUpdate = true;
    });
    for (const g of this.flotan) g.position.y = g.userData.y0 + Math.sin(t * 0.4 + g.userData.f) * 1.2;
  }
}

/* ============================ montañas nevadas ============================ */
function montana(r: number, alto: number, semilla: number): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, alto, 48, 24);
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const roca = new THREE.Color(0x8a96c4),
    rocaClara = new THREE.Color(0xb4bede),
    nieve = new THREE.Color(0xffffff),
    sombra = new THREE.Color(0xdbe6fb);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const t = (y + alto / 2) / alto; // 0 abajo … 1 punta
    const a = Math.atan2(z, x);
    // crestas (aristas) y bultos
    const cresta = Math.abs(Math.sin(a * 3 + semilla)) * 0.16 + ruido(a * 3, t * 5, semilla) * 0.12;
    const k = 1 + cresta * (1 - t);
    p.setXYZ(i, x * k, y + ruido(a * 4, t * 3, semilla + 1) * alto * 0.04 * (1 - t), z * k);
    // nieve arriba (baja por las crestas)
    const limite = 0.5 - cresta * 0.9 + ruido(a * 6, 0, semilla) * 0.08;
    const n = THREE.MathUtils.smoothstep(t, limite, limite + 0.06);
    c.copy(roca).lerp(rocaClara, ruido(a * 8, t * 10, semilla) * 0.5 + 0.5);
    c.lerp(n > 0.5 ? nieve : sombra, n);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
class Montanas implements Decorado {
  readonly grupo = new THREE.Group();
  constructor(zFin: number) {
    const rnd = azar(31);
    const sitios: [number, number, number, number][] = [];
    for (let i = 0; i < 12; i++) {
      const lado = i % 2 ? 1 : -1;
      sitios.push([lado * (80 + rnd() * 50), 40 - (i / 12) * (110 - zFin), 35 + rnd() * 25, 90 + rnd() * 60]);
    }
    for (let i = 0; i < 7; i++) sitios.push([(i - 3) * 60 + (rnd() - 0.5) * 20, zFin - 150 - rnd() * 80, 50 + rnd() * 30, 130 + rnd() * 70]);
    sitios.forEach(([x, z, r, alto], i) => {
      const m = new THREE.Mesh(montana(r, alto, i * 3.1), lejano(0xffffff, bruma(x, z - zFin * 0.3) * 0.9, { vertices: true }));
      m.position.set(x, -55 + alto / 2, z);
      m.rotation.y = rnd() * 6;
      this.grupo.add(m);
    });
    // nubes que abrazan la falda de las montañas
    for (let i = 0; i < 14; i++) {
      const [x, z] = sitios[i % sitios.length];
      const n = new THREE.Mesh(geoNube(60, 12, i + 50, 1), lejano(0xffffff, 0.35, { rugosidad: 1 }));
      n.position.set(x + (rnd() - 0.5) * 30, -14 + rnd() * 8, z + (rnd() - 0.5) * 20);
      this.grupo.add(n);
    }
  }
  actualizar() {}
}

/* ============================ arcoíris ============================ */
const COLORES_ARCO = [0xff7f9a, 0xffa86b, 0xffe27a, 0x8fe8a0, 0x7fcfff, 0x9a94ff, 0xd09cff];
function arcoGigante(radio: number): THREE.Group {
  const g = new THREE.Group();
  const grosor = radio * 0.035;
  COLORES_ARCO.forEach((c, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.05), transparent: true, opacity: 0.72, depthWrite: false, fog: false });
    const banda = new THREE.Mesh(new THREE.TorusGeometry(radio - i * grosor * 2, grosor, 8, 96, Math.PI), mat);
    g.add(banda);
  });
  // nubes en los pies
  for (const lado of [-1, 1]) {
    const n = new THREE.Mesh(geoNube(radio * 0.5, radio * 0.16, 3 + lado, 1), lejano(0xffffff, 0.3, { rugosidad: 1 }));
    n.position.set(lado * (radio - grosor * 6), radio * 0.02, 0);
    g.add(n);
  }
  return g;
}
class Arcoiris implements Decorado {
  readonly grupo = new THREE.Group();
  private bolas: THREE.Mesh[] = [];
  constructor(zFin: number) {
    const arcos: [number, number, number, number, number][] = [
      [0, -30, zFin - 170, 150, 0],
      [-95, -24, zFin * 0.45, 80, Math.PI / 2.4],
      [100, -24, zFin * 0.7, 90, -Math.PI / 2.6],
      [-80, -20, 20, 60, Math.PI / 2],
      [85, -26, zFin - 60, 70, -Math.PI / 2.2],
    ];
    for (const [x, y, z, r, giro] of arcos) {
      const a = arcoGigante(r);
      a.position.set(x, y, z);
      a.rotation.y = giro;
      this.grupo.add(a);
    }
    // nubecitas de colores e islitas de caramelo que flotan
    const rnd = azar(9);
    const pastel = [0xffd2ea, 0xd8ccff, 0xc8f2ff, 0xfff0c8];
    for (let i = 0; i < 16; i++) {
      const lado = i % 2 ? 1 : -1;
      const x = lado * (40 + rnd() * 60),
        z = 40 - (i / 16) * (120 - zFin);
      const n = new THREE.Mesh(geoNube(14 + rnd() * 16, 5 + rnd() * 3, i + 70, 1), lejano(pastel[i % 4], bruma(x, z - zFin * 0.3) * 0.7, { rugosidad: 1 }));
      n.position.set(x, -6 + rnd() * 26, z);
      n.userData.y0 = n.position.y;
      n.userData.f = rnd() * 6;
      this.bolas.push(n);
      this.grupo.add(n);
    }
    // burbujas brillantes gigantes
    for (let i = 0; i < 10; i++) {
      const lado = i % 2 ? 1 : -1;
      const b = new THREE.Mesh(new THREE.SphereGeometry(2 + rnd() * 3, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: COLORES_ARCO[i % 7], emissiveIntensity: 0.5, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2, fog: false, depthWrite: false }));
      b.position.set(lado * (30 + rnd() * 30), 4 + rnd() * 20, 20 - (i / 10) * (60 - zFin));
      b.userData.y0 = b.position.y;
      b.userData.f = rnd() * 6;
      this.bolas.push(b);
      this.grupo.add(b);
    }
  }
  actualizar(_dt: number, t: number) {
    for (const b of this.bolas) b.position.y = b.userData.y0 + Math.sin(t * 0.5 + b.userData.f) * 1.5;
  }
}

/* ============================ volcán ============================ */
function cerro(rAbajo: number, rArriba: number, alto: number, semilla: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rArriba, rAbajo, alto, 56, 22, true);
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const roca = new THREE.Color(0x3a2c34),
    clara = new THREE.Color(0x5a4450),
    ceniza = new THREE.Color(0x8a7078),
    brasa = new THREE.Color(0xc8502a);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const t = (y + alto / 2) / alto;
    const a = Math.atan2(z, x);
    // curva cóncava de volcán y cárcavas
    const perfil = 1 + 0.25 * Math.sin(t * Math.PI) * -1;
    const k = perfil * (1 + 0.08 * ruido(a * 5, t * 6, semilla) + 0.05 * Math.sin(a * 13));
    p.setXYZ(i, x * k, y, z * k);
    c.copy(roca).lerp(clara, ruido(a * 7, t * 9, semilla) * 0.5 + 0.5);
    if (t > 0.82) c.lerp(ceniza, (t - 0.82) / 0.18);
    // bocas encendidas cerca del cráter
    if (t > 0.9) c.lerp(brasa, (t - 0.9) / 0.1);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** Río de lava que baja por la ladera (cinta que brilla). */
function rioLava(rAbajo: number, rArriba: number, alto: number, ang: number, semilla: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 16; k++) {
    const t = 1 - k / 16;
    const r = (rArriba + (rAbajo - rArriba) * (1 - t)) * (1 - 0.25 * Math.sin(t * Math.PI)) * 1.02;
    const a = ang + ruido(t * 3, 0, semilla) * 0.12;
    pts.push(new THREE.Vector3(Math.cos(a) * r, -alto / 2 + t * alto, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, rAbajo * 0.025, 6, false);
}
class Volcan implements Decorado {
  readonly grupo = new THREE.Group();
  private humo: { m: THREE.Mesh; t: number; base: THREE.Vector3; v: number }[] = [];
  private brillo: THREE.PointLight;
  private crater!: THREE.Mesh;
  private mar: THREE.Mesh;
  private bombas: { m: THREE.Mesh; t: number; v: THREE.Vector3; p0: THREE.Vector3 }[] = [];
  private cumbre = new THREE.Vector3();
  constructor(zFin: number) {
    const lava = BRILLA(0xff6a1a, 2.4);
    const volcanes: [number, number, number, number][] = [
      [0, zFin - 170, 120, 150],
      [-120, zFin * 0.6, 55, 80],
      [125, zFin * 0.35, 60, 85],
      [-110, 10, 40, 60],
      [115, zFin - 80, 50, 75],
    ];
    volcanes.forEach(([x, z, rAbajo, alto], i) => {
      const rArriba = rAbajo * 0.16;
      const g = new THREE.Group();
      const b = bruma(x, z - zFin * 0.3) * 0.7;
      g.add(new THREE.Mesh(cerro(rAbajo, rArriba, alto, i * 5.7), lejano(0xffffff, b, { vertices: true })));
      // ríos de lava
      const rios: THREE.BufferGeometry[] = [];
      for (let k = 0; k < (i === 0 ? 5 : 2); k++) rios.push(rioLava(rAbajo, rArriba, alto * (0.55 + (k % 3) * 0.12), 0.9 + k * 0.55 + i, i * 9 + k));
      const r = new THREE.Mesh(mergeGeometries(rios)!, lava);
      r.position.y = alto * 0.22;
      g.add(r);
      // lava en el cráter
      const disco = new THREE.Mesh(new THREE.CircleGeometry(rArriba * 0.95, 24), lava);
      disco.rotation.x = -Math.PI / 2;
      disco.position.y = alto / 2 - 1;
      g.add(disco);
      if (i === 0) this.crater = disco;
      g.position.set(x, -60 + alto / 2, z);
      this.grupo.add(g);
      // columna de humo
      for (let k = 0; k < (i === 0 ? 14 : 5); k++) {
        const m = new THREE.Mesh(geoBolaNube(rArriba * 0.9, k + i * 10), lejano(0x5a4a56, 0.3, { rugosidad: 1 }));
        const base = new THREE.Vector3(x, -60 + alto, z);
        this.humo.push({ m, t: k / (i === 0 ? 14 : 5), base, v: i === 0 ? 0.05 : 0.07 });
        this.grupo.add(m);
      }
      if (i === 0) this.cumbre.set(x, -60 + alto, z);
    });
    this.brillo = new THREE.PointLight(0xff7a3a, 4, 400, 0);
    this.brillo.position.copy(this.cumbre).add(new THREE.Vector3(0, 20, 0));
    this.grupo.add(this.brillo);
    // bombas de lava que salta el volcán
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(2.5, 10, 8), lava);
      this.bombas.push({ m, t: i * 0.9, v: new THREE.Vector3(), p0: this.cumbre.clone() });
      this.grupo.add(m);
    }
    // mar de lava abajo (se ve entre las nubes de ceniza)
    const mat = new THREE.ShaderMaterial({
      fog: false,
      uniforms: { tiempo: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float tiempo; varying vec2 vP;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 p = vP * 0.05 + vec2(tiempo * 0.02, tiempo * 0.01);
          float k = n(p) * 0.6 + n(p * 2.3 - tiempo * 0.03) * 0.3 + n(p * 5.0) * 0.1;
          float grieta = smoothstep(0.46, 0.5, k) - smoothstep(0.5, 0.54, k);
          vec3 costra = mix(vec3(0.12, 0.06, 0.08), vec3(0.22, 0.1, 0.11), n(p * 9.0));
          vec3 c = mix(costra, vec3(1.25, 0.32, 0.08), smoothstep(0.66, 0.82, k));
          c += vec3(1.4, 0.45, 0.1) * grieta;
          float d = length(vP - cameraPosition.xz);
          c = mix(c, vec3(0.45, 0.22, 0.25), smoothstep(80.0, 320.0, d) * 0.6);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mar = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat);
    this.mar.rotation.x = -Math.PI / 2;
    this.mar.position.set(0, -38, zFin * 0.5);
    this.mar.renderOrder = -5;
    this.grupo.add(this.mar);
  }
  actualizar(dt: number, t: number) {
    for (const h of this.humo) {
      h.t = (h.t + dt * h.v) % 1;
      const k = h.t;
      h.m.position.set(h.base.x + Math.sin(k * 4 + h.base.x) * 6 + k * 30, h.base.y + k * 90, h.base.z - k * 10);
      h.m.scale.setScalar(0.6 + k * 2.2);
    }
    (this.mar.material as THREE.ShaderMaterial).uniforms.tiempo.value = t;
    this.brillo.intensity = 3.5 + Math.sin(t * 3) * 0.6 + Math.sin(t * 7.3) * 0.3;
    this.crater.scale.setScalar(1 + Math.sin(t * 2) * 0.03);
    for (const b of this.bombas) {
      b.t -= dt;
      if (b.t <= 0) {
        b.t = 3 + Math.random() * 3;
        b.p0.copy(this.cumbre);
        b.v.set((Math.random() - 0.5) * 30, 45 + Math.random() * 20, (Math.random() - 0.5) * 20 + 8);
        b.m.position.copy(b.p0);
      }
      b.v.y -= 30 * dt;
      b.m.position.addScaledVector(b.v, dt);
      b.m.visible = b.m.position.y > -40;
    }
  }
}

/* ============================ espacio ============================ */
class Espacio implements Decorado {
  readonly grupo = new THREE.Group();
  private planeta: THREE.Group;
  private asteroides: THREE.Mesh[] = [];
  private fugaces: { m: THREE.Mesh; t: number; desde: THREE.Vector3; dir: THREE.Vector3 }[] = [];
  constructor(zFin: number) {
    // planeta con anillos
    this.planeta = new THREE.Group();
    const geo = new THREE.SphereGeometry(42, 48, 32);
    const p = geo.getAttribute("position");
    const col = new Float32Array(p.count * 3);
    const bandas = [new THREE.Color(0xffb4d8), new THREE.Color(0xc8a8ff), new THREE.Color(0xffe0b8), new THREE.Color(0x9ac8ff)];
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 42;
      const k = (y * 3.5 + ruido(p.getX(i) * 0.08, y * 4, 3) * 0.4 + 4) % 4;
      c.copy(bandas[Math.floor(k)]).lerp(bandas[(Math.floor(k) + 1) % 4], k - Math.floor(k));
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const esfera = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, fog: false, emissive: 0x3a2a6a, emissiveIntensity: 0.25 }));
    const anillo = new THREE.Mesh(
      new THREE.RingGeometry(55, 82, 96, 1),
      new THREE.MeshBasicMaterial({ color: 0xffd8f0, transparent: true, opacity: 0.45, side: THREE.DoubleSide, fog: false, depthWrite: false }),
    );
    anillo.rotation.x = -Math.PI / 2 + 0.35;
    this.planeta.add(esfera, anillo);
    this.planeta.position.set(-120, 30, zFin - 140);
    this.planeta.rotation.z = 0.25;
    this.grupo.add(this.planeta);
    // luna que brilla
    const luna = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 20), new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 0.9, roughness: 0.9, fog: false }));
    luna.position.set(110, 55, zFin - 190);
    this.grupo.add(luna);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(26, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.12, fog: false, depthWrite: false }));
    halo.position.copy(luna.position);
    this.grupo.add(halo);
    // planetitas
    const otros: [number, number, number, number, number][] = [
      [140, 10, -40, 10, 0x8fe8d0],
      [-150, 5, zFin * 0.4, 14, 0xffb08a],
      [90, -5, zFin * 0.7, 7, 0xb8a0ff],
    ];
    for (const [x, y, z, r, color] of otros) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), new THREE.MeshStandardMaterial({ color, roughness: 0.6, fog: false, emissive: color, emissiveIntensity: 0.15 }));
      m.position.set(x, y, z);
      this.grupo.add(m);
    }
    // asteroides de cristal que flotan a los lados
    const rnd = azar(13);
    const cristal = new THREE.MeshStandardMaterial({ color: 0x8a7ae8, emissive: 0x5a4ac8, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.1, fog: false, flatShading: true });
    const roca = lejano(0x3a2e6a, 0.25, { plano: true });
    for (let i = 0; i < 22; i++) {
      const lado = i % 2 ? 1 : -1;
      const g = new THREE.IcosahedronGeometry(2 + rnd() * 6, 0);
      const m = new THREE.Mesh(g, i % 3 ? roca : cristal);
      m.position.set(lado * (36 + rnd() * 60), -10 + rnd() * 30, 40 - (i / 22) * (120 - zFin));
      m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      m.userData.v = (rnd() - 0.5) * 0.2;
      m.userData.y0 = m.position.y;
      m.userData.f = rnd() * 6;
      this.asteroides.push(m);
      this.grupo.add(m);
    }
    // estrellas fugaces
    for (let i = 0; i < 3; i++) {
      const g = new THREE.CylinderGeometry(0.0, 0.5, 30, 6);
      g.rotateZ(Math.PI / 2);
      const m = new THREE.Mesh(g, BRILLA(0xfff4d0, 2.5));
      m.visible = false;
      this.fugaces.push({ m, t: 1 + i * 2.5, desde: new THREE.Vector3(), dir: new THREE.Vector3() });
      this.grupo.add(m);
    }
  }
  actualizar(dt: number, t: number) {
    this.planeta.rotation.y += dt * 0.02;
    for (const a of this.asteroides) {
      a.rotation.x += dt * a.userData.v;
      a.rotation.y += dt * a.userData.v * 0.7;
      a.position.y = a.userData.y0 + Math.sin(t * 0.3 + a.userData.f) * 1.5;
    }
    for (const f of this.fugaces) {
      f.t -= dt;
      if (f.t <= 0 && !f.m.visible) {
        f.m.visible = true;
        f.t = 1.2;
        f.desde.set((Math.random() - 0.5) * 300, 60 + Math.random() * 60, -100 - Math.random() * 200);
        f.dir.set(-1, -0.35, 0.1).normalize();
        f.m.lookAt(f.desde.clone().add(f.dir));
      }
      if (f.m.visible) {
        const k = 1.2 - f.t;
        f.m.position.copy(f.desde).addScaledVector(f.dir, k * 160);
        f.m.rotation.set(0, 0, Math.atan2(f.dir.y, f.dir.x));
        if (f.t <= 0) {
          f.m.visible = false;
          f.t = 2 + Math.random() * 4;
        }
      }
    }
  }
}

/* ============================ Reino de los Cerezos ============================ */
/** Montaña alta y redonda, como un pilar (verde arriba, roca clara en las paredes). */
function pilar(r: number, alto: number, semilla: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.72, r, alto, 40, 20, false);
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const roca = new THREE.Color(0xa8a49a),
    clara = new THREE.Color(0xd4cfc4),
    verde = new THREE.Color(0x5e9a5a),
    verdeClaro = new THREE.Color(0x8cc47a);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const t = (y + alto / 2) / alto;
    const a = Math.atan2(z, x);
    const tapa = Math.abs(y - alto / 2) < 0.01 && Math.hypot(x, z) < r * 0.7;
    // la punta se redondea y el costado tiene bultos
    const k = (1 + 0.1 * ruido(a * 4, t * 5, semilla)) * (t > 0.85 ? 1 - Math.pow((t - 0.85) / 0.15, 2) * 0.35 : 1);
    p.setXYZ(i, x * k, y + (tapa ? r * 0.25 : 0), z * k);
    c.copy(roca).lerp(clara, ruido(a * 7, t * 9, semilla) * 0.5 + 0.5);
    // vegetación: arriba y en manchas por las paredes
    const v = THREE.MathUtils.smoothstep(t + ruido(a * 5, t * 4, semilla + 3) * 0.25, 0.7, 0.85);
    c.lerp(verde.clone().lerp(verdeClaro, ruido(a * 9, t * 7, semilla) * 0.5 + 0.5), Math.max(v, tapa ? 1 : 0));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** Pagoda de varios techos curvos (rojo y verde jade). */
export function pagoda(pisos: number, ancho: number, mats: { pared: THREE.Material; techo: THREE.Material; oro: THREE.Material; ventana: THREE.Material }): THREE.Group {
  const g = new THREE.Group();
  let y = 0;
  for (let i = 0; i < pisos; i++) {
    const w = ancho * (1 - i * 0.13);
    const alto = ancho * 0.42;
    const pared = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.46, alto, 8), mats.pared);
    pared.position.y = y + alto / 2;
    pared.rotation.y = Math.PI / 8;
    const ventanas = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.425, w * 0.425, alto * 0.35, 8, 1, true), mats.ventana);
    ventanas.position.y = y + alto * 0.55;
    ventanas.rotation.y = Math.PI / 8;
    // techo curvo: un cono bajo con las puntas hacia arriba
    const techo = new THREE.ConeGeometry(w * 0.85, alto * 0.55, 8, 3, true);
    const pt = techo.getAttribute("position");
    for (let k = 0; k < pt.count; k++) {
      const yy = pt.getY(k),
        rr = Math.hypot(pt.getX(k), pt.getZ(k));
      pt.setY(k, yy + Math.pow(rr / (w * 0.85), 3) * alto * 0.35);
    }
    techo.computeVertexNormals();
    const t = new THREE.Mesh(techo, mats.techo);
    t.position.y = y + alto + alto * 0.18;
    t.rotation.y = Math.PI / 8;
    g.add(pared, ventanas, t);
    y += alto + alto * 0.3;
  }
  const punta = new THREE.Mesh(new THREE.CylinderGeometry(ancho * 0.02, ancho * 0.05, ancho * 0.7, 6), mats.oro);
  punta.position.y = y + ancho * 0.3;
  g.add(punta);
  return g;
}
/** Gran puerta roja (dos columnas y dos vigas, la de arriba curva). */
export function puerta(alto: number, mRojo: THREE.Material, mNegro: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const ancho = alto * 1.1;
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(alto * 0.045, alto * 0.055, alto, 12), mRojo);
    col.position.set((s * ancho) / 2, alto / 2, 0);
    g.add(col);
  }
  const viga = new THREE.Mesh(new THREE.BoxGeometry(ancho * 1.05, alto * 0.06, alto * 0.08), mRojo);
  viga.position.y = alto * 0.78;
  const arriba = new THREE.BoxGeometry(ancho * 1.35, alto * 0.07, alto * 0.12, 16, 1, 1);
  const pa = arriba.getAttribute("position");
  for (let k = 0; k < pa.count; k++) pa.setY(k, pa.getY(k) + Math.pow(Math.abs(pa.getX(k)) / (ancho * 0.675), 2.5) * alto * 0.08);
  arriba.computeVertexNormals();
  const viga2 = new THREE.Mesh(arriba, mNegro);
  viga2.position.y = alto;
  const viga3 = new THREE.Mesh(new THREE.BoxGeometry(ancho * 1.2, alto * 0.05, alto * 0.1), mRojo);
  viga3.position.y = alto * 0.95;
  g.add(viga, viga2, viga3);
  return g;
}

class Templos implements Decorado {
  readonly grupo = new THREE.Group();
  private faroles: THREE.Mesh[] = [];
  private petalos: THREE.Points;
  constructor(zFin: number) {
    const rnd = azar(88);
    const b = (x: number, z: number, k = 1) => bruma(x, z - zFin * 0.3) * k;
    // montañas-pilar entre la niebla, a los lados y al fondo
    const sitios: [number, number, number, number][] = [];
    for (let i = 0; i < 16; i++) {
      const lado = i % 2 ? 1 : -1;
      sitios.push([lado * (70 + rnd() * 70), 40 - (i / 16) * (120 - zFin), 10 + rnd() * 12, 70 + rnd() * 70]);
    }
    for (let i = 0; i < 8; i++) sitios.push([(i - 3.5) * 45 + (rnd() - 0.5) * 20, zFin - 120 - rnd() * 90, 14 + rnd() * 12, 90 + rnd() * 80]);
    const mats = (x: number, z: number) => ({
      pared: lejano(0xfff0e0, b(x, z)),
      techo: lejano(rnd() < 0.5 ? 0xd8323a : 0x3a8a6a, b(x, z), { rugosidad: 0.5 }),
      oro: lejano(0xffd04a, b(x, z), { emisivo: 0xffa000, brillo: 0.4 }),
      ventana: lejano(0xffd27a, b(x, z), { emisivo: 0xffb04a, brillo: 0.8 }),
    });
    sitios.forEach(([x, z, r, alto], i) => {
      const m = new THREE.Mesh(pilar(r, alto, i * 2.3), lejano(0xffffff, b(x, z, 0.95), { vertices: true }));
      m.position.set(x, -50 + alto / 2, z);
      this.grupo.add(m);
      // una pagoda (o un pino) en la punta de varias
      if (i % 3 === 0) {
        const p = pagoda(3 + (i % 2), r * 0.9, mats(x, z));
        p.position.set(x, -50 + alto + r * 0.2, z);
        this.grupo.add(p);
      } else if (i % 3 === 1) {
        const pino = new THREE.Mesh(new THREE.ConeGeometry(r * 0.35, r * 0.9, 7), lejano(0x3a7a52, b(x, z)));
        pino.position.set(x + r * 0.2, -50 + alto + r * 0.55, z);
        this.grupo.add(pino);
      }
    });
    // el gran templo al fondo, sobre su montaña, con la puerta roja delante
    {
      const x = 0,
        z = zFin - 200;
      const base = new THREE.Mesh(pilar(40, 120, 7.7), lejano(0xffffff, b(x, z, 0.8), { vertices: true }));
      base.position.set(x, -50 + 60, z);
      const p = pagoda(5, 34, mats(x, z));
      p.position.set(x, -50 + 120 + 8, z);
      const pu = puerta(38, lejano(0xe0343c, b(x, z, 0.7), { rugosidad: 0.6 }), lejano(0x2a2224, b(x, z, 0.7)));
      pu.position.set(x, -50 + 120 + 8, z + 30);
      this.grupo.add(base, p, pu);
    }
    // bosques de bambú y cerezos en flor en las faldas
    const bambu = lejano(0x6ab04a, 0.2, { rugosidad: 0.6 });
    const nudos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 26; i++) {
      const lado = i % 2 ? 1 : -1;
      const cx = lado * (45 + rnd() * 50),
        cz = 30 - (i / 26) * (110 - zFin);
      for (let k = 0; k < 9; k++) {
        const alto = 25 + rnd() * 25;
        const c = new THREE.CylinderGeometry(0.5, 0.65, alto, 6, 1);
        c.translate(cx + (rnd() - 0.5) * 10, -30 + alto / 2, cz + (rnd() - 0.5) * 10);
        nudos.push(c);
      }
    }
    this.grupo.add(new THREE.Mesh(mergeGeometries(nudos)!, bambu));
    const rosa = [0xffb8d0, 0xffc8dc, 0xff9fc0, 0xffe0ea];
    for (let i = 0; i < 18; i++) {
      const lado = i % 2 ? 1 : -1;
      const x = lado * (40 + rnd() * 70),
        z = 20 - (i / 18) * (110 - zFin);
      const copa = new THREE.Mesh(geoNube(16 + rnd() * 10, 7 + rnd() * 4, i + 300, 1), lejano(rosa[i % 4], b(x, z, 0.6), { rugosidad: 1 }));
      copa.position.set(x, -22 + rnd() * 10, z);
      this.grupo.add(copa);
    }
    // bancos de niebla entre las montañas
    for (let i = 0; i < 18; i++) {
      const [x, z] = sitios[i % sitios.length];
      const n = new THREE.Mesh(geoNube(55, 10, i + 400, 1), lejano(0xfff4f6, 0.4, { rugosidad: 1 }));
      n.position.set(x + (rnd() - 0.5) * 30, -20 + rnd() * 20, z + (rnd() - 0.5) * 20);
      this.grupo.add(n);
    }
    // faroles de papel que suben despacito
    const papel = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb46a).multiplyScalar(1.5), toneMapped: false, fog: false });
    const geo = new THREE.CylinderGeometry(0.9, 0.7, 1.6, 10);
    for (let i = 0; i < 40; i++) {
      const f = new THREE.Mesh(geo, papel);
      const lado = i % 2 ? 1 : -1;
      f.position.set(lado * (25 + rnd() * 60), -20 + rnd() * 60, 30 - rnd() * (130 - zFin));
      f.userData.y0 = f.position.y;
      f.userData.v = 1 + rnd() * 1.5;
      f.userData.f = rnd() * 6;
      this.faroles.push(f);
      this.grupo.add(f);
    }
    // pétalos de cerezo flotando por todo el fondo
    const n = 600;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(rnd() - 0.5) * 260, -20 + rnd() * 70, 40 - rnd() * (160 - zFin)], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.petalos = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc8dc, size: 0.9, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
    this.grupo.add(this.petalos);
  }
  actualizar(_dt: number, t: number) {
    for (const f of this.faroles) {
      f.position.y = f.userData.y0 + ((t * f.userData.v) % 70);
      f.position.x += Math.sin(t * 0.5 + f.userData.f) * 0.01;
    }
    this.petalos.position.y = -((t * 1.2) % 20);
    this.petalos.position.x = Math.sin(t * 0.2) * 6;
  }
}
