/**
 * Adornos de Cinnaria por dentro (desde el PR #66), a la escala del juego (Cinnabot mide 1,35 m): el
 * mosaico de colores de la plaza, jardineras con flores, bancas, puestos (helados, algodón de azúcar y
 * globos) con un Nubotín vendedor, una calesita, banderines y mariposas chiquitas. Los ubica y anima
 * visitaCinnaria.ts; aquí solo se arman.
 */
import * as THREE from "three";
import { caritaFeliz, crearBot } from "./objetos";

export const PASTELES = [0xffb3d4, 0xc9b5ff, 0xa8ecd0, 0xffe28a, 0x9fd8ff, 0xffc8a8];

const mat = (color: number, rug = 0.5, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rug, ...extra });

function lienzo(w: number, h: number) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}
function textura(c: HTMLCanvasElement, repetir = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
function sombra<T extends THREE.Object3D>(o: T): T {
  o.traverse((m) => {
    if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = true;
  });
  return o;
}

/* ---------------- el mosaico de la plaza ---------------- */
/** Un disco con un mosaico de colores (flor al centro, anillos, rayos y borde de baldosas). */
export function mosaicoPlaza(radio: number): THREE.Mesh {
  const l = lienzo(2048, 2048);
  let material: THREE.Material;
  if (l) {
    const { c, g } = l;
    const R = 1024;
    g.translate(R, R);
    // fondo crema
    g.fillStyle = "#fff3e8";
    g.beginPath();
    g.arc(0, 0, R, 0, Math.PI * 2);
    g.fill();
    // rayos de colores (con espacios crema entre ellos)
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + 0.02,
        a1 = ((i + 1) / n) * Math.PI * 2 - 0.02;
      g.fillStyle = css(PASTELES[i % PASTELES.length]);
      g.beginPath();
      g.arc(0, 0, R * 0.84, a0, a1);
      g.arc(0, 0, R * 0.52, a1, a0, true);
      g.closePath();
      g.fill();
    }
    // anillo de baldosas blancas y menta
    for (let i = 0; i < 48; i++) {
      const a0 = (i / 48) * Math.PI * 2,
        a1 = ((i + 1) / 48) * Math.PI * 2;
      g.fillStyle = i % 2 ? "#ffffff" : "#a8ecd0";
      g.beginPath();
      g.arc(0, 0, R * 0.52, a0, a1);
      g.arc(0, 0, R * 0.44, a1, a0, true);
      g.closePath();
      g.fill();
    }
    // la flor del centro: 16 pétalos rosados y lilas
    for (let i = 0; i < 16; i++) {
      g.save();
      g.rotate((i / 16) * Math.PI * 2);
      g.fillStyle = i % 2 ? "#ff9ec8" : "#b9a2ff";
      g.beginPath();
      g.ellipse(0, -R * 0.24, R * 0.07, R * 0.17, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // la estrella amarilla del medio
    g.fillStyle = "#ffd65a";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? R * 0.05 : R * 0.12;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    // el borde: baldosas que alternan, con puntitos blancos
    for (let i = 0; i < 72; i++) {
      const a0 = (i / 72) * Math.PI * 2,
        a1 = ((i + 1) / 72) * Math.PI * 2;
      g.fillStyle = i % 2 ? "#ffb3d4" : "#c9b5ff";
      g.beginPath();
      g.arc(0, 0, R * 0.995, a0, a1 - 0.004);
      g.arc(0, 0, R * 0.89, a1 - 0.004, a0, true);
      g.closePath();
      g.fill();
      g.fillStyle = "#ffffff";
      const am = (a0 + a1) / 2;
      g.beginPath();
      g.arc(Math.cos(am) * R * 0.942, Math.sin(am) * R * 0.942, R * 0.012, 0, Math.PI * 2);
      g.fill();
    }
    // juntas finitas
    g.strokeStyle = "rgba(255,255,255,0.7)";
    g.lineWidth = 3;
    for (const k of [0.44, 0.52, 0.84, 0.89]) {
      g.beginPath();
      g.arc(0, 0, R * k, 0, Math.PI * 2);
      g.stroke();
    }
    material = new THREE.MeshStandardMaterial({ map: textura(c), roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
  } else material = mat(0xffe0ef);
  const m = new THREE.Mesh(new THREE.CircleGeometry(radio, 96), material);
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/* ---------------- jardineras con flores ---------------- */
/** Una jardinera redonda (sin flores: van todas juntas en `flores`). Devuelve dónde van las flores. */
export function jardinera(radio: number, color: number): { grupo: THREE.Group; puntos: THREE.Vector3[] } {
  const g = new THREE.Group();
  const borde = new THREE.Mesh(new THREE.CylinderGeometry(radio, radio * 1.05, 0.55, 28, 1, true), mat(0xffffff, 0.6, { side: THREE.DoubleSide }));
  borde.position.y = 0.27;
  const aro = new THREE.Mesh(new THREE.TorusGeometry(radio, 0.09, 8, 32), mat(color, 0.4));
  aro.rotation.x = Math.PI / 2;
  aro.position.y = 0.55;
  const tierra = new THREE.Mesh(new THREE.CircleGeometry(radio, 28), mat(0x9a7a6a, 0.95));
  tierra.rotation.x = -Math.PI / 2;
  tierra.position.y = 0.48;
  // un arbusto redondito al medio
  const arbusto = new THREE.Group();
  for (const [x, y, z, r] of [
    [0, 0.85, 0, 0.5],
    [0.28, 0.75, 0.15, 0.36],
    [-0.25, 0.78, -0.1, 0.38],
  ]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(0x7fd68f, 0.8, { flatShading: true }));
    b.position.set(x, y, z);
    arbusto.add(b);
  }
  g.add(borde, aro, tierra, arbusto);
  sombra(g);
  const puntos: THREE.Vector3[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.2;
    const r = radio * (0.62 + (i % 3) * 0.1);
    puntos.push(new THREE.Vector3(Math.cos(a) * r, 0.5, Math.sin(a) * r));
  }
  return { grupo: g, puntos };
}

/** Todas las flores juntas (tallos y corolas instanciadas). `puntos` en el mundo. */
export function flores(puntos: THREE.Vector3[]): THREE.Group {
  const g = new THREE.Group();
  const tallos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.025, 0.32, 5).translate(0, 0.16, 0), mat(0x5fb86f, 0.8), puntos.length);
  const coro = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0).scale(1, 0.6, 1).translate(0, 0.34, 0), mat(0xffffff, 0.5, { flatShading: true }), puntos.length);
  const centro = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 6, 4).translate(0, 0.39, 0), mat(0xffd65a, 0.5), puntos.length);
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3();
  const colores = [0xff7fb0, 0xffffff, 0xb08cff, 0xffd65a, 0x8ec8ff, 0xff9a7a];
  const c = new THREE.Color();
  puntos.forEach((p, i) => {
    const k = 0.8 + ((i * 37) % 10) / 20;
    m.compose(p, q.setFromEuler(new THREE.Euler(((i % 5) - 2) * 0.06, i, ((i % 3) - 1) * 0.06)), s.setScalar(k));
    tallos.setMatrixAt(i, m);
    coro.setMatrixAt(i, m);
    centro.setMatrixAt(i, m);
    coro.setColorAt(i, c.setHex(colores[i % colores.length]));
  });
  tallos.castShadow = coro.castShadow = true;
  g.add(tallos, coro, centro);
  return g;
}

/* ---------------- bancas ---------------- */
export function banca(color: number): THREE.Group {
  const g = new THREE.Group();
  const madera = mat(color, 0.6);
  const fierro = mat(0x6b5fa8, 0.4, { metalness: 0.3 });
  for (let i = 0; i < 3; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.14), madera);
    t.position.set(0, 0.45, -0.17 + i * 0.17);
    g.add(t);
  }
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.05), madera);
    t.position.set(0, 0.68 + i * 0.2, -0.27);
    t.rotation.x = -0.15;
    g.add(t);
  }
  for (const x of [-0.75, 0.75]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.5), fierro);
    p.position.set(x, 0.22, -0.02);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), fierro);
    r.position.set(x, 0.72, -0.29);
    r.rotation.x = -0.15;
    g.add(p, r);
  }
  return sombra(g);
}

/* ---------------- puestos ---------------- */
function toldo(colorA: string, colorB: string): THREE.Texture | null {
  const l = lienzo(256, 64);
  if (!l) return null;
  for (let i = 0; i < 8; i++) {
    l.g.fillStyle = i % 2 ? colorA : colorB;
    l.g.fillRect(i * 32, 0, 32, 64);
  }
  return textura(l.c);
}
function letreroTexto(texto: string, fondo: string): THREE.Texture | null {
  const l = lienzo(512, 128);
  if (!l) return null;
  const { c, g } = l;
  g.fillStyle = fondo;
  g.beginPath();
  g.roundRect(6, 6, 500, 116, 40);
  g.fill();
  g.strokeStyle = "#ffffff";
  g.lineWidth = 10;
  g.stroke();
  g.font = "800 64px 'Baloo 2', 'Nunito', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#ffffff";
  g.fillText(texto, 256, 70);
  return textura(c);
}

export type TipoPuesto = "helados" | "algodon" | "globos";
/**
 * Un puesto con toldo a rayas, letrero, sus cosas en el mostrador y un Nubotín vendedor. El frente mira
 * hacia +z. Devuelve lo que se anima (el vendedor y, en el de globos, los globos).
 */
export function puesto(tipo: TipoPuesto): { grupo: THREE.Group; vendedor: ReturnType<typeof crearBot>; globos: THREE.Object3D[] } {
  const g = new THREE.Group();
  const [colA, colB, base, nombre] =
    tipo === "helados" ? ["#ff9ec8", "#ffffff", 0xffd1e4, "Helados"] : tipo === "algodon" ? ["#b9a2ff", "#ffffff", 0xe4dcff, "Algodón de azúcar"] : ["#8ec8ff", "#fff07a", 0xd6ecff, "Globos"];
  const mostrador = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 0.9), mat(base, 0.5));
  mostrador.position.y = 0.5;
  const tapa = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 1.0), mat(0xffffff, 0.4));
  tapa.position.y = 1.04;
  const franja = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.18, 0.92), mat(new THREE.Color(colA).getHex(), 0.4));
  franja.position.y = 0.78;
  g.add(mostrador, tapa, franja);
  for (const x of [-1.05, 1.05])
    for (const z of [-0.4, 0.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), mat(0xffffff, 0.4));
      p.position.set(x, 1.25, z);
      g.add(p);
    }
  // el toldo a rayas, inclinado hacia adelante, con su borde de festón
  const tex = toldo(colA, colB);
  const toldoM = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 1.5), tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }) : mat(0xffb3d4));
  toldoM.position.set(0, 2.55, 0.15);
  toldoM.rotation.x = 0.22;
  g.add(toldoM);
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(new THREE.Color(i % 2 ? colA : colB).getHex(), 0.6));
    f.position.set(-1.12 + i * 0.373, 2.39, 0.88);
    g.add(f);
  }
  // el letrero arriba
  const lt = letreroTexto(nombre, colA);
  const letrero = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), lt ? new THREE.MeshBasicMaterial({ map: lt, transparent: true }) : mat(0xffffff));
  letrero.position.set(0, 3.05, -0.05);
  g.add(letrero);
  // lo que vende
  const globos: THREE.Object3D[] = [];
  if (tipo === "helados")
    for (let i = 0; i < 4; i++) {
      const cono = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 10).rotateX(Math.PI), mat(0xe8b27a, 0.7));
      const bola = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), mat(PASTELES[i], 0.5));
      cono.position.set(-0.7 + i * 0.45, 1.22, 0.25);
      bola.position.set(-0.7 + i * 0.45, 1.38, 0.25);
      g.add(cono, bola);
    }
  else if (tipo === "algodon")
    for (let i = 0; i < 4; i++) {
      const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 5), mat(0xffffff));
      const nube = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), mat(i % 2 ? 0xffb3d4 : 0xc9b5ff, 0.9));
      palo.position.set(-0.7 + i * 0.45, 1.28, 0.25);
      nube.position.set(-0.7 + i * 0.45, 1.55, 0.25);
      g.add(palo, nube);
    }
  else {
    // un ramo de globos que flota arriba del puesto
    for (let i = 0; i < 9; i++) {
      const globo = new THREE.Group();
      const color = PASTELES[i % PASTELES.length];
      const tela = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12).scale(1, 1.18, 1), new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 0.8 }));
      const hilo = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.6, 4).translate(0, -1.1, 0), mat(0xffffff));
      globo.add(tela, hilo);
      const a = (i / 9) * Math.PI * 2;
      globo.position.set(0.85 + Math.cos(a) * 0.35 * (i % 2 ? 1 : 0.5), 4.1 + (i % 3) * 0.3, Math.sin(a) * 0.35);
      globo.userData.base = globo.position.clone();
      g.add(globo);
      globos.push(globo);
    }
  }
  // el vendedor (un Nubotín detrás del mostrador)
  const vendedor = crearBot(0xffffff, 0.85);
  vendedor.visor.map = caritaFeliz();
  vendedor.grupo.position.set(0, 0.55, -0.75);
  g.add(vendedor.grupo);
  return { grupo: sombra(g), vendedor, globos };
}

/* ---------------- la calesita ---------------- */
/** Una calesita: base, columna, techo a rayas con lucecitas, y asientos (nubes y estrellas) que suben y bajan. */
export function calesita(): { grupo: THREE.Group; gira: THREE.Group; asientos: THREE.Object3D[]; luces: THREE.Mesh[] } {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.45, 40), mat(0xffb3d4, 0.45));
  base.position.y = 0.22;
  const borde = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.08, 8, 48), mat(0xffffff, 0.4));
  borde.rotation.x = Math.PI / 2;
  borde.position.y = 0.45;
  g.add(base, borde);
  const gira = new THREE.Group();
  g.add(gira);
  const piso = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.25, 0.08, 40), mat(0xfff3e8, 0.5));
  piso.position.y = 0.5;
  const columna = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 4.2, 20), mat(0xffd65a, 0.3, { metalness: 0.4 }));
  columna.position.y = 2.6;
  gira.add(piso, columna);
  // techo a rayas
  const l = lienzo(512, 64);
  let techoMat: THREE.Material = mat(0xc9b5ff);
  if (l) {
    for (let i = 0; i < 16; i++) {
      l.g.fillStyle = i % 2 ? "#ffffff" : css(PASTELES[(i / 2) % PASTELES.length | 0]);
      l.g.fillRect(i * 32, 0, 32, 64);
    }
    techoMat = new THREE.MeshStandardMaterial({ map: textura(l.c), roughness: 0.55, side: THREE.DoubleSide });
  }
  const techo = new THREE.Mesh(new THREE.ConeGeometry(4, 1.7, 32, 1, true), techoMat);
  techo.position.y = 5.55;
  gira.add(techo);
  const luces: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(PASTELES[i % PASTELES.length], 0.5));
    f.position.set(Math.cos(a) * 3.85, 4.72, Math.sin(a) * 3.85);
    gira.add(f);
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff6c8, emissive: 0xffe28a, emissiveIntensity: 1 }));
    luz.position.set(Math.cos(a + 0.13) * 3.95, 4.62, Math.sin(a + 0.13) * 3.95);
    gira.add(luz);
    luces.push(luz);
  }
  const estrella = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), mat(0xffd65a, 0.3, { emissive: 0xffb000, emissiveIntensity: 0.4 }));
  estrella.position.y = 6.75;
  gira.add(estrella);
  // asientos en sus palos dorados: nubes y estrellas
  const asientos: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 8), mat(0xffd65a, 0.3, { metalness: 0.5 }));
    palo.position.set(Math.cos(a) * 2.4, 2.65, Math.sin(a) * 2.4);
    gira.add(palo);
    const asiento = new THREE.Group();
    if (i % 2 === 0) {
      for (const [x, y, r] of [
        [-0.28, 0, 0.3],
        [0.05, 0.1, 0.38],
        [0.36, 0, 0.28],
      ]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat(0xffffff, 0.85));
        b.position.set(x, y, 0);
        asiento.add(b);
      }
      const cara = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.MeshBasicMaterial({ map: caritaFeliz(), transparent: true }));
      cara.position.set(0.05, 0.12, 0.38);
      asiento.add(cara);
    } else {
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0).scale(1, 1, 0.45), mat(PASTELES[i % PASTELES.length], 0.35));
      asiento.add(e);
    }
    asiento.position.set(Math.cos(a) * 2.4, 1.6, Math.sin(a) * 2.4);
    asiento.rotation.y = -a;
    asiento.userData.fase = i * 0.8;
    gira.add(asiento);
    asientos.push(asiento);
  }
  sombra(g);
  return { grupo: g, gira, asientos, luces };
}

/* ---------------- banderines ---------------- */
/** Cuerdas con banderines entre pares de puntos (cuelgan un poco). Una sola malla instanciada. */
export function banderines(cuerdas: [THREE.Vector3, THREE.Vector3][], separacion = 1.1): { malla: THREE.InstancedMesh; bases: THREE.Matrix4[]; cuerdas: THREE.LineSegments } {
  const puntos: { p: THREE.Vector3; t: THREE.Vector3 }[] = [];
  const lineas: number[] = [];
  for (const [a, b] of cuerdas) {
    const l = a.distanceTo(b);
    const n = Math.max(2, Math.floor(l / separacion));
    const cuelga = Math.min(3, l * 0.08);
    const en = (u: number) => new THREE.Vector3().lerpVectors(a, b, u).add(new THREE.Vector3(0, -4 * cuelga * u * (1 - u), 0));
    for (let k = 0; k < 24; k++) {
      const p0 = en(k / 24),
        p1 = en((k + 1) / 24);
      lineas.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    }
    for (let k = 1; k < n; k++) {
      const u = k / n;
      puntos.push({ p: en(u), t: en(Math.min(1, u + 0.01)).sub(en(u)).normalize() });
    }
  }
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.Float32BufferAttribute([-0.24, 0, 0, 0.24, 0, 0, 0, -0.5, 0], 3));
  tri.computeVertexNormals();
  const malla = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide }), puntos.length);
  const bases: THREE.Matrix4[] = [];
  const c = new THREE.Color();
  puntos.forEach(({ p, t }, i) => {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), t);
    const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1));
    bases.push(m);
    malla.setMatrixAt(i, m);
    malla.setColorAt(i, c.setHex(PASTELES[i % PASTELES.length]));
  });
  malla.castShadow = true;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(lineas, 3));
  const cuerdasM = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff }));
  return { malla, bases, cuerdas: cuerdasM };
}

/* ---------------- mariposas chiquitas ---------------- */
export function mariposa(color: number): { grupo: THREE.Group; alas: THREE.Mesh[] } {
  const g = new THREE.Group();
  const alas: THREE.Mesh[] = [];
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, side: THREE.DoubleSide, roughness: 0.5 });
  for (const lado of [-1, 1]) {
    const ala = new THREE.Mesh(new THREE.CircleGeometry(0.075, 10).scale(1, 0.75, 1).translate(lado * 0.07, 0, 0).rotateX(-Math.PI / 2), m);
    g.add(ala);
    alas.push(ala);
  }
  const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.07, 3, 6).rotateX(Math.PI / 2), mat(0x5a4a8a));
  g.add(cuerpo);
  return { grupo: g, alas };
}
