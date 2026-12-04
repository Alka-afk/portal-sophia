/**
 * El mapa del mundo en 3D: un solo continente que flota sobre un mar de nubes, dividido en siete BIOMAS
 * (uno por reino) que se mezclan en los bordes:
 *  - Nubes: lomas verdes con flores, un pueblito y árboles de algodón;
 *  - Árboles Gigantes: pasto dorado de otoño y un bosque de árboles enormes;
 *  - Arcoíris: praderas a franjas de colores y arcoíris encima;
 *  - Cumbres Nevadas: montañas con nieve y pinos;
 *  - Castillo Celeste: colinas de jardín con el castillo;
 *  - Volcán Brasa: roca oscura, ríos de lava que brillan y un volcán humeando;
 *  - Estelar: meseta violeta con puntitos que brillan, cristales y un planeta encima.
 * Un camino de piedritas une los 21 niveles por todo el continente (pedestales; el del jefe, con corona).
 * Los biomas sin descubrir están cubiertos de NIEBLA espesa con un «?»; al derrotar al jefe, la niebla del
 * siguiente se disipa. Clic en un bioma → zoom; ahí se elige el nivel. Usa su propio lienzo y renderizador.
 */
import * as THREE from "three";
import { REINOS } from "./niveles";
import { caritaFeliz, crearBot } from "./objetos";

export interface OpcionesMapa {
  /** Hasta qué nivel (1…) se puede jugar. */
  avance: number;
  /** El nivel elegido al abrir (1…). */
  actual: number;
  /** Cuántos reinos ya se vieron descubiertos (para animar los nuevos). */
  vistos: number;
  alJugar(n: number): void;
  alVer(reinosAbiertos: number): void;
}
export interface Mapa {
  cerrar(): void;
}

/** Centro de cada bioma en el continente (x, z): el camino va de uno al siguiente. */
const CENTROS: [number, number][] = [
  [-25, 13],
  [-9, 15],
  [7, 14],
  [24, 6],
  [16, -10],
  [-1, -12],
  [-20, -7],
];
/** Lugar de los tres niveles de cada bioma (respecto de su centro). */
const NODOS: [number, number][] = [
  [-3.5, 2.5],
  [0.5, 3.6],
  [4, 1],
];
const ANCHO = 74,
  HONDO = 52;

/* ---------------------------- ruido ---------------------------- */
function h2(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function ruido(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  const fx = x - ix,
    fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx),
    uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy),
    b = h2(ix + 1, iy),
    c = h2(ix, iy + 1),
    d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
const fbm = (x: number, y: number) => ruido(x, y) * 0.55 + ruido(x * 2.1, y * 2.1) * 0.28 + ruido(x * 4.3, y * 4.3) * 0.17;

/** Qué bioma manda en (x, z), el vecino más cercano y cuánto se mezclan (0 = adentro, 0,5 = borde justo). */
function biomaEn(x: number, z: number) {
  // bordes ondulados: se deforma un poco el punto
  const wx = x + (fbm(x * 0.08, z * 0.08) - 0.5) * 7,
    wz = z + (fbm(x * 0.08 + 9, z * 0.08 + 3) - 0.5) * 7;
  let a = 0,
    b = 1,
    da = 1e9,
    db = 1e9;
  CENTROS.forEach(([cx, cz], i) => {
    const d = Math.hypot(wx - cx, wz - cz);
    if (d < da) {
      b = a;
      db = da;
      a = i;
      da = d;
    } else if (d < db) {
      b = i;
      db = d;
    }
  });
  const borde = Math.max(0, 1 - (db - da) / 3) * 0.5;
  return { a, b, borde };
}

/** ¿Dentro del continente? (óvalo de bordes ondulados) → 1 adentro … 0 afuera. */
function dentro(x: number, z: number) {
  const r = Math.hypot(x / (ANCHO / 2), z / (HONDO / 2));
  const borde = 0.9 + (fbm(Math.atan2(z, x) * 2 + 4, r) - 0.5) * 0.22;
  return THREE.MathUtils.smoothstep(borde + 0.06 - r, 0, 0.12);
}

const C = (h: number) => new THREE.Color(h);
/** Colores vivos de cada bioma. */
const PALETA = [
  { a: C(0x7fde5c), b: C(0xb8f07a) }, // nubes: verde vivo
  { a: C(0xf0a838), b: C(0xffd65a) }, // árboles gigantes: pasto dorado
  { a: C(0x8ef0c8), b: C(0xffb0dc) }, // arcoíris (además, franjas)
  { a: C(0xeef6ff), b: C(0xffffff) }, // nieve
  { a: C(0x6fd85a), b: C(0x9cf07a) }, // castillo: jardines
  { a: C(0x3a2a34), b: C(0x5a3e44) }, // volcán
  { a: C(0x5a3cc8), b: C(0x7a5af0) }, // estelar
];
const FRANJAS = [0xff6f8f, 0xffa04a, 0xffe05a, 0x6fe08a, 0x5ac8ff, 0x8f7aff, 0xd07aff].map(C);

function alturaBioma(i: number, x: number, z: number): number {
  const [cx, cz] = CENTROS[i];
  const d = Math.hypot(x - cx, z - cz);
  const n = fbm(x * 0.12, z * 0.12);
  switch (i) {
    case 0:
      return 0.6 + n * 1.6;
    case 1:
      return 0.5 + n * 1.2;
    case 2:
      return 0.4 + Math.sin(x * 0.35) * Math.cos(z * 0.3) * 0.5 + n * 0.6;
    case 3: {
      // montañas: crestas altas lejos del caminito
      const cresta = Math.pow(1 - Math.abs(fbm(x * 0.09 + 3, z * 0.09) * 2 - 1), 2.2);
      return 0.8 + cresta * 7 * THREE.MathUtils.smoothstep(d, 4, 9) + n;
    }
    case 4:
      return 1.2 + n + Math.max(0, 1 - Math.hypot(x - cx - 1, z - cz + 3) / 5) * 2.2;
    case 5: {
      // el volcán, un poco atrás del centro, con cráter
      const dv = Math.hypot(x - cx - 1, z - cz + 5);
      const cono = Math.max(0, 1 - dv / 8) * 8;
      const crater = dv < 1.6 ? (1.6 - dv) * 2.2 : 0;
      return 0.5 + n * 0.8 + cono - crater;
    }
    default:
      return 1.6 + Math.round(n * 4) * 0.35; // meseta a escalones
  }
}

/** Altura del continente en (x, z) (los biomas mezclados y el borde que cae). */
function altura(x: number, z: number): number {
  const { a, b, borde } = biomaEn(x, z);
  const h = alturaBioma(a, x, z) * (1 - borde) + alturaBioma(b, x, z) * borde;
  const k = dentro(x, z);
  // afuera cae hondo (se esconde bajo el mar de nubes)
  return h * k - (1 - k) * (4 + (1 - k) * 30);
}

/** Mancha redonda suave (para la niebla). */
function texturaSuave(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.45, "rgba(255,255,255,0.7)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const mat = (color: number, o: { emisivo?: number; brillo?: number; rugosidad?: number } = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rugosidad ?? 0.6, emissive: o.emisivo ?? 0, emissiveIntensity: o.brillo ?? 1 });
const brilla = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });

/** El continente: una malla con los colores de cada bioma y brillo propio (lava, estrellitas). */
function continente(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(ANCHO + 8, HONDO + 8, 220, 160);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const luz = new Float32Array(p.count);
  const c = new THREE.Color(),
    c2 = new THREE.Color();
  const color = (i: number, x: number, z: number, y: number, out: THREE.Color): number => {
    const n = fbm(x * 0.3, z * 0.3);
    out.copy(PALETA[i].a).lerp(PALETA[i].b, n);
    let brillo = 0;
    if (i === 0 && h2(Math.round(x * 3), Math.round(z * 3)) > 0.93) out.set([0xff8fc0, 0xffe27a, 0xffffff, 0xb99bff][Math.floor(h2(x, z) * 4)]); // flores
    if (i === 1 && n > 0.62) out.lerp(C(0xe8603c), 0.5);
    if (i === 2) out.lerp(FRANJAS[(((Math.floor((x + z * 0.6) / 2.2) % 7) + 7) % 7)], 0.55);
    if (i === 3 && y < 1.6) out.lerp(C(0xa8c8f0), 0.35);
    if (i === 3 && y > 2 && y < 4.5 && n < 0.45) out.lerp(C(0x8a96c4), 0.7);
    if (i === 4 && Math.abs(Math.sin(x * 0.5) + Math.cos(z * 0.45)) < 0.12) out.set(0xf4e2c8); // caminitos del jardín
    if (i === 5) {
      // ríos de lava y la boca del volcán
      const [cx, cz] = CENTROS[5];
      const dv = Math.hypot(x - cx - 1, z - cz + 5);
      const rio = Math.abs(Math.sin(Math.atan2(z - cz + 5, x - cx - 1) * 3 + dv * 0.25 + fbm(x * 0.2, z * 0.2) * 3));
      if (fbm(x * 0.8, z * 0.8) > 0.72) out.lerp(C(0x7a5a5a), 0.5);
      if (rio < 0.12 && dv > 1.2) {
        out.set(0xff7a2a);
        brillo = 1.4;
      }
      if (dv < 1.6) {
        out.set(0xffa040);
        brillo = 2;
      }
    }
    if (i === 6 && h2(Math.round(x * 4), Math.round(z * 4)) > 0.95) {
      out.set(0xfff6c0);
      brillo = 1.6;
    }
    return brillo;
  };
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k),
      z = p.getZ(k);
    const y = altura(x, z);
    p.setY(k, y);
    const { a, b, borde } = biomaEn(x, z);
    const la = color(a, x, z, y, c);
    const lb = color(b, x, z, y, c2);
    c.lerp(c2, borde);
    // el borde que cae: roca de colores
    const fuera = 1 - dentro(x, z);
    if (fuera > 0) c.lerp(C(0xe8b8c8).lerp(C(0x9a8ad8), Math.min(1, -y / 4)), Math.min(1, fuera * 1.5));
    col.set([c.r, c.g, c.b], k * 3);
    luz[k] = (la * (1 - borde) + lb * borde) * (1 - fuera);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("brillo", new THREE.BufferAttribute(luz, 1));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float brillo;\nvarying float vBrillo;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBrillo = brillo;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vBrillo;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vBrillo;");
  };
  m.customProgramCacheKey = () => "continente";
  const malla = new THREE.Mesh(g, m);
  malla.receiveShadow = true;
  malla.castShadow = true;
  malla.name = "continente";
  return malla;
}

/** La parte de abajo del continente (roca en punta, como una isla gigante que flota). */
function fondoRoca(): THREE.Mesh {
  const g = new THREE.CylinderGeometry(1, 0.15, 1, 64, 8);
  g.translate(0, -0.5, 0);
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let k = 0; k < p.count; k++) {
    const t = -p.getY(k);
    const a = Math.atan2(p.getZ(k), p.getX(k));
    const f = 1 + 0.1 * Math.sin(a * 7 + t * 6) * (1 - t);
    p.setX(k, p.getX(k) * f);
    p.setZ(k, p.getZ(k) * f);
    c.set(0xf2c4d0).lerp(C(0xffd8a8), 0.5 + 0.5 * Math.sin(t * 14)).lerp(C(0x8a7ae0), t);
    col.set([c.r, c.g, c.b], k * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  m.scale.set(ANCHO * 0.47, 22, HONDO * 0.47);
  m.position.y = -2.5;
  return m;
}

/** Lo que hay encima de cada bioma (árboles, casitas, pinos, arcoíris, castillo, volcán, cristales, planeta). */
function decorar(G: THREE.Group[], animar: ((t: number) => void)[]) {
  const enSuelo = (x: number, z: number) => new THREE.Vector3(x, altura(x, z), z);
  const lejosDeNodos = (x: number, z: number) => !CENTROS.some(([cx, cz]) => NODOS.some(([nx, nz]) => Math.hypot(x - cx - nx, z - cz - nz) < 1.6));
  const rnd = (() => {
    let s = 7;
    return () => (s = (s * 9301 + 49297) % 233280) / 233280;
  })();
  /** Puntos al azar dentro del bioma i (lejos de los niveles y de la orilla). */
  const puntos = (i: number, n: number, radio: number) => {
    const out: THREE.Vector3[] = [];
    for (let k = 0; k < n * 8 && out.length < n; k++) {
      const [cx, cz] = CENTROS[i];
      const a = rnd() * Math.PI * 2,
        r = Math.sqrt(rnd()) * radio;
      const x = cx + Math.cos(a) * r,
        z = cz + Math.sin(a) * r;
      if (biomaEn(x, z).a !== i || dentro(x, z) < 0.9 || !lejosDeNodos(x, z)) continue;
      out.push(enSuelo(x, z));
    }
    return out;
  };
  const sombra = (o: THREE.Object3D) => o.traverse((m) => ((m as THREE.Mesh).castShadow = true));

  // 0. nubes: árboles de algodón y un pueblito
  const copas = [0xd3b4ff, 0xffb0d4, 0xffe27a, 0xffc4dd, 0xb9eb94];
  for (const [k, p] of puntos(0, 14, 9).entries()) {
    const a = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.8, 8), mat(0xc89a7c));
    tr.position.y = 0.4;
    const cp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 2), mat(copas[k % copas.length], { rugosidad: 0.7 }));
    cp.position.y = 1.05;
    a.add(tr, cp);
    a.position.copy(p);
    sombra(a);
    G[0].add(a);
  }
  [
    [-2, -2],
    [1.5, -3],
    [3.5, -1],
  ].forEach(([dx, dz], k) => {
    const [cx, cz] = CENTROS[0];
    const casa = new THREE.Group();
    const pared = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.8, 14), mat(0xfffaf4));
    pared.position.y = 0.4;
    const techo = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat([0xff8fb8, 0x8fd0ff, 0xffd36a][k], { rugosidad: 0.4 }));
    techo.position.y = 0.8;
    const puerta = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.18, 2, 8), mat(0xc0806a));
    puerta.position.set(0, 0.3, 0.56);
    casa.add(pared, techo, puerta);
    casa.position.copy(enSuelo(cx + dx, cz + dz));
    sombra(casa);
    G[0].add(casa);
  });

  // 1. árboles gigantes de otoño
  const otono = [0xff8a3a, 0xffc23a, 0xe8503c, 0xffa060];
  const hojas: THREE.Mesh[] = [];
  for (const [k, p] of puntos(1, 11, 9).entries()) {
    const alto = 3.5 + rnd() * 3;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, alto, 10), mat(0x9a5f3f));
    tr.position.set(p.x, p.y + alto / 2, p.z);
    const cp = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3 + rnd() * 0.5, 2), mat(otono[k % 4], { rugosidad: 0.7 }));
    cp.scale.y = 0.8;
    cp.position.set(p.x, p.y + alto + 0.5, p.z);
    sombra(tr);
    sombra(cp);
    G[1].add(tr, cp);
    hojas.push(cp);
  }
  animar.push((t) => hojas.forEach((h, k) => (h.rotation.y = Math.sin(t * 0.5 + k) * 0.12)));

  // 2. arcoíris encima de las praderas de colores, y nubecitas pastel
  [
    [-1, -3, 5, 0.2],
    [4, 3, 3.2, -0.6],
  ].forEach(([dx, dz, r, giro]) => {
    const [cx, cz] = CENTROS[2];
    const g = new THREE.Group();
    FRANJAS.forEach((c, j) => g.add(new THREE.Mesh(new THREE.TorusGeometry(r - j * 0.2, 0.1, 8, 56, Math.PI), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55 }))));
    g.position.copy(enSuelo(cx + dx, cz + dz));
    g.rotation.y = giro;
    G[2].add(g);
  });
  for (const p of puntos(2, 10, 8)) {
    const n = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + rnd() * 0.3, 2), mat([0xffd2ea, 0xd8ccff, 0xc8f2ff][Math.floor(rnd() * 3)], { rugosidad: 0.9 }));
    n.position.set(p.x, p.y + 0.3, p.z);
    n.scale.y = 0.7;
    G[2].add(n);
  }

  // 3. pinos nevados
  for (const p of puntos(3, 22, 10)) {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.4, 6), mat(0x8f6a58));
    tr.position.y = 0.2;
    g.add(tr);
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.55 - i * 0.14, 0.55, 10), mat(i === 2 ? 0xffffff : 0x2f9a78));
      c.position.y = 0.6 + i * 0.34;
      g.add(c);
    }
    g.position.copy(p);
    g.scale.setScalar(0.8 + rnd() * 0.6);
    sombra(g);
    G[3].add(g);
  }

  // 4. el Castillo Celeste en su colina, y arbustos de jardín
  {
    const [cx, cz] = CENTROS[4];
    const g = new THREE.Group();
    const muro = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.5, 1.1, 24), mat(0xfbf2ea));
    muro.position.y = 0.55;
    g.add(muro);
    const banderas: THREE.Mesh[] = [];
    for (const [x, z, h, r, c] of [
      [0, 0, 4.4, 0.8, 0xff6fa8],
      [-1.9, 0.8, 2.8, 0.5, 0x6fb0ff],
      [1.9, 0.8, 3, 0.5, 0xb88aff],
      [-1.2, -1.6, 2.4, 0.45, 0xffc24a],
      [1.3, -1.6, 2.6, 0.45, 0x6fe0b0],
    ] as const) {
      const torre = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 16), mat(0xfff6ee));
      torre.position.set(x, h / 2, z);
      const techo = new THREE.Mesh(new THREE.ConeGeometry(r * 1.3, r * 2.2, 16), mat(c, { rugosidad: 0.35 }));
      techo.position.set(x, h + r * 1.1, z);
      const ventana = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.16, 2, 6), brilla(0xffd27a, 2));
      ventana.position.set(x, h * 0.62, z + r * 0.92);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.32), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      b.position.set(x + 0.3, h + r * 2.2 + 0.3, z);
      g.add(torre, techo, ventana, b);
      banderas.push(b);
    }
    g.position.copy(enSuelo(cx + 1, cz - 3));
    sombra(g);
    G[4].add(g);
    animar.push((t) => banderas.forEach((b, k) => (b.rotation.y = Math.sin(t * 3 + k) * 0.5)));
    for (const p of puntos(4, 12, 8)) {
      const a = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35 + rnd() * 0.2, 2), mat(rnd() < 0.3 ? 0xff9fd0 : 0x4fbf5a, { rugosidad: 0.7 }));
      a.position.set(p.x, p.y + 0.3, p.z);
      sombra(a);
      G[4].add(a);
    }
  }

  // 5. volcán: humo, brasas que saltan y rocas
  {
    const [cx, cz] = CENTROS[5];
    const boca = new THREE.Vector3(cx + 1, altura(cx + 1, cz - 5) + 0.6, cz - 5);
    const humo: THREE.Mesh[] = [];
    for (let k = 0; k < 7; k++) {
      const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 2), new THREE.MeshStandardMaterial({ color: 0x6a5a66, roughness: 1, transparent: true }));
      G[5].add(h);
      humo.push(h);
    }
    const luz = new THREE.PointLight(0xff7a2a, 30, 14, 1.6);
    luz.position.copy(boca).add(new THREE.Vector3(0, 1.5, 0));
    G[5].add(luz);
    const brasas: THREE.Mesh[] = [];
    for (let k = 0; k < 10; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), brilla(0xffa04a, 2.5));
      G[5].add(b);
      brasas.push(b);
    }
    animar.push((t) => {
      humo.forEach((h, k) => {
        const f = (t * 0.18 + k / 7) % 1;
        h.position.set(boca.x + f * 2.5, boca.y + f * 6, boca.z - f * 1.2);
        h.scale.setScalar(0.6 + f * 2.2);
        (h.material as THREE.MeshStandardMaterial).opacity = 1 - f * f;
      });
      brasas.forEach((b, k) => {
        const f = (t * 0.5 + k / 10) % 1;
        const a = k * 2.4;
        b.position.set(boca.x + Math.cos(a) * f * 2, boca.y + f * 3 - f * f * 2.5, boca.z + Math.sin(a) * f * 2);
      });
      luz.intensity = 26 + Math.sin(t * 3) * 6;
    });
    for (const p of puntos(5, 10, 9)) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + rnd() * 0.4, 0), mat(0x2e2228, { rugosidad: 0.9 }));
      r.position.set(p.x, p.y + 0.2, p.z);
      sombra(r);
      G[5].add(r);
    }
  }

  // 6. estelar: cristales que brillan y un planeta con anillo (y su luna) encima
  {
    const colores = [0x9ae8ff, 0xff9ae8, 0xfff27a, 0xc8a8ff];
    for (const [k, p] of puntos(6, 14, 8).entries()) {
      const c = colores[k % 4];
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 + rnd() * 0.3, 0), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1, flatShading: true }));
      cr.scale.y = 2.4;
      cr.position.set(p.x, p.y + 0.6, p.z);
      cr.rotation.z = (rnd() - 0.5) * 0.5;
      G[6].add(cr);
    }
    const [cx, cz] = CENTROS[6];
    const planeta = new THREE.Group();
    const esfera = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 20), mat(0xff9ad0, { emisivo: 0x9a3a8a, brillo: 0.4 }));
    const anillo = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.1, 48), new THREE.MeshBasicMaterial({ color: 0xffe08a, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
    anillo.rotation.x = -Math.PI / 2 + 0.45;
    planeta.add(esfera, anillo);
    planeta.position.set(cx - 2, 8, cz - 3);
    G[6].add(planeta);
    const luna = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), mat(0xfff6c0, { emisivo: 0xffe08a, brillo: 0.8 }));
    G[6].add(luna);
    animar.push((t) => {
      planeta.rotation.y = t * 0.3;
      planeta.position.y = 8 + Math.sin(t * 0.8) * 0.3;
      luna.position.set(cx - 2 + Math.cos(t * 0.7) * 4, 8.5, cz - 3 + Math.sin(t * 0.7) * 4);
    });
  }
}

/** Niebla espesa sobre un bioma sin descubrir (muchas manchas suaves que se mueven) y un «?». */
function niebla(i: number, tex: THREE.Texture) {
  const g = new THREE.Group();
  const [cx, cz] = CENTROS[i];
  const copos: { s: THREE.Sprite; base: THREE.Vector3; fase: number; dir: THREE.Vector3 }[] = [];
  const tinte = [0xf2f4ff, 0xfff0e6, 0xfff0fa, 0xeef6ff, 0xfaf2ff, 0xe8dce4, 0xe6e0ff][i];
  // manchas solo dentro de su bioma (para no tapar a los vecinos ya descubiertos)
  for (let k = 0, intento = 0; k < 95 && intento < 900; intento++) {
    const a = intento * 2.399,
      r = Math.sqrt(((intento * 0.618) % 1) + 0.02) * 11;
    const x = cx + Math.cos(a) * r,
      z = cz + Math.sin(a) * r;
    if (biomaEn(x, z).a !== i || dentro(x, z) < 0.5) continue;
    k++;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: tinte, transparent: true, opacity: 0.97, depthWrite: false }));
    const base = new THREE.Vector3(x, Math.max(0.5, altura(x, z)) + 0.6 + (k % 5) * 0.9, z);
    s.position.copy(base);
    s.scale.setScalar(5.5 + (k % 5) * 1.1);
    g.add(s);
    copos.push({ s, base, fase: k * 0.7, dir: new THREE.Vector3(x - cx, 0.4, z - cz).normalize() });
  }
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  c.font = "bold 100px 'Baloo 2', sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = 10;
  c.strokeStyle = "#ffffff";
  c.strokeText("?", 64, 70);
  c.fillStyle = "#8f86d8";
  c.fillText("?", 64, 70);
  const signo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false }));
  signo.scale.setScalar(3.2);
  signo.position.set(cx, 8, cz);
  signo.renderOrder = 10;
  g.add(signo);
  return { g, copos, signo, disipando: -1 };
}

/** Abre el mapa 3D dentro de `contenedor`; `panel` muestra el mundo o el bioma elegido con sus niveles. */
export function dibujarMapa(contenedor: HTMLElement, panel: HTMLElement, o: OpcionesMapa): Mapa {
  contenedor.innerHTML = "";
  const lienzo = document.createElement("canvas");
  lienzo.className = "mapa-lienzo3d";
  contenedor.append(lienzo);
  const etiquetas = document.createElement("div");
  etiquetas.className = "mapa-etiquetas";
  contenedor.append(etiquetas);

  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog(0xbcd8ff, 70, 150);
  const camara = new THREE.PerspectiveCamera(38, 1, 0.1, 500);
  escena.add(new THREE.HemisphereLight(0xdff0ff, 0xffc8e0, 1.25));
  const sol = new THREE.DirectionalLight(0xffeccc, 2.8);
  sol.position.set(-25, 45, 30);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -45, right: 45, top: 40, bottom: -40, near: 1, far: 140 });
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.04;
  escena.add(sol);

  // cielo con degradado
  escena.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(260, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vD; void main(){ float y = vD.y; vec3 c = mix(vec3(0.62,0.8,1.0), mix(vec3(0.6,0.8,1.0), vec3(0.25,0.52,0.98), smoothstep(0.05,0.7,y)), smoothstep(-0.3,0.1,y)); gl_FragColor = vec4(c,1.0); }`,
      }),
    ),
  );

  // el continente
  const suelo = continente();
  escena.add(suelo, fondoRoca());
  const animar: ((t: number) => void)[] = [];
  // lo de encima de cada bioma (escondido mientras el bioma está bajo la niebla)
  const decorados = REINOS.map(() => new THREE.Group());
  escena.add(...decorados);
  decorar(decorados, animar);

  // mar de nubes alrededor y debajo
  const nMar = 260;
  const mar = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xe8eeff, emissiveIntensity: 0.15 }), nMar);
  const datosMar: { a: number; r: number; y: number; s: number; v: number }[] = [];
  for (let k = 0; k < nMar; k++) datosMar.push({ a: Math.random() * Math.PI * 2, r: 36 + Math.random() * 50, y: -6 - Math.random() * 6, s: 3 + Math.random() * 5, v: 0.004 + Math.random() * 0.01 });
  escena.add(mar);

  // los niveles y el camino que los une
  const abiertos = Math.min(REINOS.length, Math.floor((o.avance - 1) / 3) + 1);
  const yaVistos = Math.min(o.vistos, abiertos);
  const nodos: THREE.Group[] = [];
  const puntos: THREE.Vector3[] = [];
  REINOS.forEach((_, i) =>
    NODOS.forEach(([nx, nz]) => {
      const x = CENTROS[i][0] + nx,
        z = CENTROS[i][1] + nz;
      puntos.push(new THREE.Vector3(x, altura(x, z), z));
    }),
  );
  puntos.forEach((p, k) => {
    const n = k + 1;
    const jefe = k % 3 === 2;
    const hecho = n < o.avance,
      abierto = n <= o.avance;
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(jefe ? 0.75 : 0.55, jefe ? 0.85 : 0.65, 0.35, 24),
      mat(hecho ? 0xffd04a : abierto ? 0xff6fb0 : 0xe2e4f2, { rugosidad: 0.3, emisivo: hecho ? 0xffb020 : abierto ? 0xff4f98 : 0, brillo: 0.35 }),
    );
    base.position.y = 0.18;
    base.castShadow = true;
    const borde = new THREE.Mesh(new THREE.TorusGeometry(jefe ? 0.8 : 0.6, 0.06, 6, 32), mat(0xffffff));
    borde.rotation.x = Math.PI / 2;
    borde.position.y = 0.36;
    g.add(base, borde);
    if (jefe) {
      const oro = mat(0xffd25a, { emisivo: 0xffb020, brillo: 0.6, rugosidad: 0.3 });
      oro.side = THREE.DoubleSide;
      const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.33, 0.32, 8, 1, true), oro);
      corona.position.y = 0.75;
      g.add(corona);
      for (let q = 0; q < 5; q++) {
        const punta = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), oro);
        const a = (q / 5) * Math.PI * 2;
        punta.position.set(Math.cos(a) * 0.36, 1.03, Math.sin(a) * 0.36);
        g.add(punta);
      }
    } else if (hecho) {
      const est = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat(0xffe066, { emisivo: 0xffc020, brillo: 0.7 }));
      est.position.y = 0.75;
      g.add(est);
    }
    g.position.copy(p);
    g.userData.nivel = n;
    escena.add(g);
    nodos.push(g);
  });
  // caminito de piedritas entre todos los niveles
  const piedras: THREE.Vector3[] = [];
  for (let k = 0; k < puntos.length - 1; k++) {
    const a = puntos[k],
      b = puntos[k + 1];
    const pasos = Math.max(3, Math.round(a.distanceTo(b) / 0.9));
    for (let s = 1; s < pasos; s++) {
      const x = a.x + ((b.x - a.x) * s) / pasos + Math.sin(s * 0.9 + k) * 0.25,
        z = a.z + ((b.z - a.z) * s) / pasos;
      piedras.push(new THREE.Vector3(x, altura(x, z) + 0.06, z));
    }
  }
  const m4 = new THREE.Matrix4();
  const camino = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 10), mat(0xfff6e8, { rugosidad: 0.5 }), piedras.length);
  piedras.forEach((p, k) => camino.setMatrixAt(k, m4.makeTranslation(p.x, p.y, p.z)));
  camino.receiveShadow = true;
  escena.add(camino);

  // niebla espesa sobre los biomas sin descubrir
  const tex = texturaSuave();
  const nieblas = REINOS.map((_, i) => {
    const n = niebla(i, tex);
    if (i < yaVistos) n.g.visible = false;
    else decorados[i].visible = false;
    escena.add(n.g);
    return n;
  });

  // nombres de los biomas
  const nombres = REINOS.map((r, i) => {
    const et = document.createElement("div");
    et.className = "mapa-etiqueta";
    et.textContent = i < yaVistos ? r.nombre : "???";
    etiquetas.append(et);
    return et;
  });

  // Cinnabot en el nivel elegido
  const bot = crearBot(0xffffff, 1.2);
  bot.visor.map = caritaFeliz();
  escena.add(bot.grupo);

  // cámara
  const vistaMundo = { pos: new THREE.Vector3(0, 44, 40), mira: new THREE.Vector3(0, 0, 3) };
  const camPos = vistaMundo.pos.clone(),
    camMira = vistaMundo.mira.clone();
  const meta = { pos: vistaMundo.pos.clone(), mira: vistaMundo.mira.clone() };
  let biomaAbierto = -1;
  let elegido = Math.min(o.actual, o.avance);
  const t0 = performance.now();

  function ponerBot(n: number) {
    bot.grupo.userData.meta = puntos[n - 1].clone().add(new THREE.Vector3(0, 0.4, 0));
  }
  function verMundo() {
    biomaAbierto = -1;
    meta.pos.copy(vistaMundo.pos);
    meta.mira.copy(vistaMundo.mira);
    panel.innerHTML = `<div><small>Vista del mundo</small><b>Elige un reino</b><span>${abiertos} de ${REINOS.length} reinos descubiertos</span></div>`;
  }
  function verBioma(i: number) {
    biomaAbierto = i;
    const [cx, cz] = CENTROS[i];
    const y = altura(cx, cz);
    meta.pos.set(cx + 1, y + 14, cz + 15);
    meta.mira.set(cx + 0.5, y + 0.5, cz + 1);
    elegir(Math.floor((elegido - 1) / 3) === i ? elegido : Math.min(o.avance, i * 3 + 1), false);
  }
  function elegir(n: number, mover = true) {
    if (n > o.avance) return;
    elegido = n;
    ponerBot(n);
    const i = Math.floor((n - 1) / 3);
    if (mover && biomaAbierto !== i) return verBioma(i);
    const r = REINOS[i];
    panel.innerHTML = "";
    const info = document.createElement("div");
    info.innerHTML = `<small>Elige un nivel</small><b>${r.nombre.replace(/^Reino /, "")}</b>`;
    const lista = document.createElement("div");
    lista.className = "mapa-niveles";
    r.niveles.forEach((nv, k) => {
      const num = i * 3 + k + 1;
      const b = document.createElement("button");
      b.className = `boton chico ${num === n ? "" : "suave"}`;
      b.disabled = num > o.avance;
      b.innerHTML = `${num < o.avance ? "★ " : k === 2 ? "♛ " : ""}${nv.nombre}<small>${k === 2 ? `Jefe: ${nv.arena?.jefe}` : `Nivel ${k + 1}`}</small>`;
      b.onclick = () => elegir(num);
      lista.append(b);
    });
    const jugar = document.createElement("button");
    jugar.className = "boton";
    jugar.textContent = n < o.avance ? "Jugar otra vez" : "¡Jugar!";
    jugar.onclick = () => o.alJugar(n);
    const volver = document.createElement("button");
    volver.className = "boton suave chico";
    volver.textContent = "🌍 Ver el mundo";
    volver.onclick = verMundo;
    panel.append(info, lista, jugar, volver);
  }

  // clic: un nivel (pedestal) o un bioma (donde se toque el suelo)
  const ray = new THREE.Raycaster();
  const puntero = new THREE.Vector2();
  lienzo.addEventListener("pointerdown", (e) => {
    const r = lienzo.getBoundingClientRect();
    puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(puntero, camara);
    const nodo = ray.intersectObjects(nodos, true)[0];
    if (nodo) {
      let ob: THREE.Object3D | null = nodo.object;
      while (ob && !ob.userData.nivel) ob = ob.parent;
      const n = ob?.userData.nivel as number;
      if (n && n <= o.avance) return elegir(n);
    }
    const toque = ray.intersectObject(suelo)[0];
    if (!toque) return;
    const i = biomaEn(toque.point.x, toque.point.z).a;
    if (i < abiertos) verBioma(i);
  });
  contenedor.onkeydown = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") elegir(Math.min(o.avance, elegido + 1));
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") elegir(Math.max(1, elegido - 1));
    else if (e.key === "Enter") {
      if (biomaAbierto >= 0) o.alJugar(elegido);
      else verBioma(Math.floor((elegido - 1) / 3));
    } else if (e.key === "Escape" && biomaAbierto >= 0) verMundo();
  };

  // biomas recién descubiertos: se ve el mundo, la niebla se disipa y la cámara va a mostrarlo
  const nuevos: number[] = [];
  for (let i = yaVistos; i < abiertos; i++) nuevos.push(i);
  ponerBot(elegido);
  if (nuevos.length) {
    verMundo();
    nuevos.forEach((i, k) =>
      setTimeout(
        () => {
          nieblas[i].disipando = 0;
          decorados[i].visible = true;
          nombres[i].textContent = REINOS[i].nombre;
          nombres[i].classList.add("nuevo");
        },
        1000 + k * 1800,
      ),
    );
    setTimeout(
      () => {
        o.alVer(abiertos);
        verBioma(nuevos[nuevos.length - 1]);
      },
      1000 + nuevos.length * 1800 + 1800,
    );
  } else {
    o.alVer(abiertos);
    verBioma(Math.floor((elegido - 1) / 3));
  }

  // cuadro a cuadro
  let vivo = true;
  let antes = performance.now();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sv = new THREE.Vector3();
  function cuadro() {
    if (!vivo) return;
    requestAnimationFrame(cuadro);
    const ahora = performance.now();
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    const t = (ahora - t0) / 1000;
    const w = contenedor.clientWidth,
      h = contenedor.clientHeight;
    const pr = renderer.getPixelRatio();
    if (lienzo.width !== Math.floor(w * pr) || lienzo.height !== Math.floor(h * pr)) {
      renderer.setSize(w, h, false);
      camara.aspect = w / Math.max(1, h);
      camara.updateProjectionMatrix();
    }
    // mar de nubes que gira despacito alrededor del continente
    datosMar.forEach((d, k) => {
      const a = d.a + t * d.v;
      v.set(Math.cos(a) * d.r, d.y + Math.sin(t * 0.4 + k) * 0.25, Math.sin(a) * d.r * 0.8);
      sv.set(d.s, d.s * 0.5, d.s);
      mar.setMatrixAt(k, m4.compose(v, q, sv));
    });
    mar.instanceMatrix.needsUpdate = true;
    animar.forEach((f) => f(t));
    // la niebla se mueve; la que se disipa se aparta, sube y se desvanece
    for (const n of nieblas) {
      if (!n.g.visible) continue;
      const k = n.disipando < 0 ? 0 : Math.min(1, (n.disipando += dt) / 2.8);
      const e = 1 - Math.pow(1 - k, 3);
      for (const c of n.copos) {
        c.s.position.set(c.base.x + Math.sin(t * 0.3 + c.fase) * 0.8 + c.dir.x * e * 10, c.base.y + Math.sin(t * 0.5 + c.fase) * 0.3 + e * 3, c.base.z + Math.cos(t * 0.25 + c.fase) * 0.8 + c.dir.z * e * 10);
        c.s.material.opacity = 0.97 * (1 - e);
      }
      n.signo.material.opacity = 1 - Math.min(1, k * 3);
      n.signo.position.y = 8 + Math.sin(t * 2) * 0.3;
      if (k >= 1) n.g.visible = false;
    }
    // Cinnabot salta hacia su nivel
    const mb = bot.grupo.userData.meta as THREE.Vector3 | undefined;
    if (mb) {
      const lejos = bot.grupo.position.distanceTo(mb);
      bot.grupo.position.lerp(mb, 1 - Math.exp(-dt * 5));
      bot.grupo.position.y = mb.y + Math.abs(Math.sin(t * 4)) * 0.3 + Math.min(4, lejos * 0.35);
      bot.grupo.rotation.y = Math.sin(t * 1.5) * 0.4;
    }
    // cámara suave (en la vista del mundo se mece un poquito)
    const mp = meta.pos.clone();
    if (biomaAbierto < 0) mp.x += Math.sin(t * 0.12) * 5;
    camPos.lerp(mp, 1 - Math.exp(-dt * 2.2));
    camMira.lerp(meta.mira, 1 - Math.exp(-dt * 2.6));
    camara.position.copy(camPos);
    camara.lookAt(camMira);
    // nombres sobre cada bioma (en el zoom, solo el del bioma abierto)
    CENTROS.forEach(([cx, cz], i) => {
      v.set(cx, altura(cx, cz) + (i < yaVistos || nieblas[i].disipando >= 0 ? 3.2 : 9.5), cz).project(camara);
      const et = nombres[i];
      et.style.display = v.z < 1 && (biomaAbierto < 0 || biomaAbierto === i) ? "" : "none";
      et.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    });
    renderer.render(escena, camara);
  }
  cuadro();

  return {
    cerrar() {
      vivo = false;
      escena.traverse((ob) => (ob as THREE.Mesh).geometry?.dispose());
      tex.dispose();
      renderer.dispose();
      contenedor.innerHTML = "";
    },
  };
}
