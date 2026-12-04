/**
 * Lo que va encima (y debajo) de la isla del mapa: bosques, pasto, flores, rocas, cristales, pueblitos,
 * el castillo, el volcán humeando, el observatorio, arcoíris, puentes, cascadas, lagos con patos,
 * pájaros, cosas que flotan en el aire y la roca de la isla colgando sobre el mar de nubes.
 *
 * Todo lo que se repite se dibuja con InstancedMesh (una llamada de dibujo por pieza). Los árboles se
 * reparten con «manchas» de ruido, así se forman bosques y claros en vez de árboles sueltos parejos.
 * Cada bioma tiene su grupo (G[i]) para esconderlo mientras está bajo la niebla.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BIOMAS, COLINA, ESCALA, FONDO, LAGOS, MESETA, VOLCAN, fbm, h2, type Isla } from "./mapaIsla";

/** Una posición del plano de la isla «sin agrandar» (las coordenadas a mano se escriben en ese tamaño). */
const S = (v: number) => v * ESCALA;

type Animar = ((t: number) => void)[];

/* ---------------------------- materiales y piezas ---------------------------- */
const mat = (color: number, o: { emisivo?: number; brillo?: number; rugosidad?: number; metal?: number } = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: o.rugosidad ?? 0.7, metalness: o.metal ?? 0, emissive: o.emisivo ?? 0, emissiveIntensity: o.brillo ?? 1 });
const brilla = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
/** Material con colores por vértice (y por copia). */
const deColores = (rugosidad = 0.8) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rugosidad });
/** Material que además brilla con su propio color (cristales, árboles de estrellas). */
function brillante(k: number, rugosidad = 0.25) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rugosidad, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `brillante${k}`;
  return m;
}
/** Le pone un color fijo a todos los vértices (para unir piezas de distintos colores en una sola). */
function pintar(g: THREE.BufferGeometry, c: number) {
  const geo = g.index ? g.toNonIndexed() : g;
  geo.deleteAttribute("uv");
  const n = geo.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  const cc = new THREE.Color(c);
  for (let i = 0; i < n; i++) col.set([cc.r, cc.g, cc.b], i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}
const unir = (...gs: THREE.BufferGeometry[]) => mergeGeometries(gs)!;
/** Mueve los vértices un poquito al azar (rocas y copas menos perfectas). */
function abollar(g: THREE.BufferGeometry, k: number, semilla = 1) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const n = (h2(Math.round(x * 50) + semilla, Math.round(y * 50) + Math.round(z * 50) * 7) - 0.5) * k;
    p.setXYZ(i, x * (1 + n), y * (1 + n), z * (1 + n));
  }
  g.computeVertexNormals();
  return g;
}

const PIEZAS = (() => {
  const tronco = (alto: number, r: number, c = 0x8a5a3c) => pintar(new THREE.CylinderGeometry(r * 0.65, r, alto, 7).translate(0, alto / 2, 0), c);
  const bola = (r: number, x: number, y: number, z: number, c = 0xffffff, det = 1) => pintar(abollar(new THREE.IcosahedronGeometry(r, det), 0.18, Math.round(x * 10 + z * 3)).translate(x, y, z), c);
  // árbol de copa redonda (la copa es blanca: se tiñe por copia)
  const redondoTronco = tronco(0.55, 0.09);
  const redondoCopa = unir(bola(0.42, 0, 0.82, 0), bola(0.3, 0.24, 0.66, 0.1), bola(0.28, -0.2, 0.7, -0.12), bola(0.24, 0.02, 1.12, 0.05));
  // árbol gigante de otoño
  const giganteTronco = unir(tronco(4.2, 0.42), pintar(new THREE.CylinderGeometry(0.05, 0.14, 1.6, 6).rotateZ(0.9).translate(0.7, 3.2, 0), 0x8a5a3c), pintar(new THREE.CylinderGeometry(0.05, 0.13, 1.4, 6).rotateZ(-0.8).translate(-0.6, 3.5, 0.1), 0x8a5a3c));
  const giganteCopa = unir(bola(1.5, 0, 4.9, 0, 0xffffff, 2), bola(1.05, 1.15, 4.3, 0.3), bola(1.0, -1.1, 4.5, -0.3), bola(0.95, 0.2, 4.4, 1.05), bola(0.9, -0.2, 4.6, -1.05), bola(0.85, 0.3, 5.9, 0.1));
  // pino (con o sin nieve)
  const pino = (nieve: boolean) => {
    const partes = [tronco(0.35, 0.07, 0x6a4a3a)];
    for (let i = 0; i < 4; i++) {
      const r = 0.48 - i * 0.1,
        y = 0.3 + i * 0.3;
      partes.push(pintar(new THREE.ConeGeometry(r, 0.55, 8).translate(0, y + 0.27, 0), 0x2f7a5c));
      if (nieve) partes.push(pintar(new THREE.ConeGeometry(r * 0.72, 0.22, 8).translate(0, y + 0.47, 0), 0xf4f8ff));
    }
    return unir(...partes);
  };
  // ciprés (en los jardines del castillo)
  const cipres = unir(tronco(0.2, 0.06), pintar(abollar(new THREE.SphereGeometry(0.28, 10, 8).scale(1, 3, 1), 0.08).translate(0, 0.95, 0), 0xffffff));
  // árbol seco del volcán
  const seco = unir(
    tronco(1.1, 0.08, 0x2a2024),
    pintar(new THREE.CylinderGeometry(0.02, 0.05, 0.6, 5).rotateZ(0.8).translate(0.22, 0.85, 0), 0x2a2024),
    pintar(new THREE.CylinderGeometry(0.02, 0.05, 0.5, 5).rotateZ(-0.9).translate(-0.18, 0.7, 0.05), 0x2a2024),
    pintar(new THREE.CylinderGeometry(0.015, 0.04, 0.4, 5).rotateX(0.8).translate(0, 1.0, 0.15), 0x2a2024),
  );
  // árbol de cristal (estelar)
  const cristalTronco = tronco(0.6, 0.06, 0x4a3a8a);
  const cristalCopa = unir(
    pintar(new THREE.OctahedronGeometry(0.32, 0).scale(1, 1.6, 1).translate(0, 0.95, 0), 0xffffff),
    pintar(new THREE.OctahedronGeometry(0.2, 0).scale(1, 1.6, 1).translate(0.25, 0.75, 0.05), 0xffffff),
    pintar(new THREE.OctahedronGeometry(0.18, 0).scale(1, 1.6, 1).translate(-0.22, 0.8, -0.08), 0xffffff),
  );
  const mata = unir(
    ...[0, 1, 2, 3, 4].map((k) =>
      pintar(
        new THREE.ConeGeometry(0.045, 0.36 + (k % 2) * 0.14, 4)
          .translate(0, 0.18, 0)
          .rotateZ((k - 2) * 0.24)
          .rotateY(k * 1.3),
        0xffffff,
      ),
    ),
  );
  const flor = unir(pintar(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 4).translate(0, 0.1, 0), 0x4a9a3a), pintar(new THREE.IcosahedronGeometry(0.07, 0).translate(0, 0.22, 0), 0xffffff));
  const arbusto = pintar(abollar(new THREE.IcosahedronGeometry(0.38, 1), 0.2, 3).scale(1, 0.75, 1).translate(0, 0.22, 0), 0xffffff);
  const roca = pintar(abollar(new THREE.DodecahedronGeometry(0.32, 1), 0.35, 9).scale(1, 0.7, 1), 0xffffff);
  const cristal = pintar(new THREE.OctahedronGeometry(0.16, 0).scale(1, 2.6, 1).translate(0, 0.3, 0), 0xffffff);
  const espina = pintar(new THREE.ConeGeometry(0.16, 0.9, 5).translate(0, 0.4, 0), 0xffffff);
  const hongo = unir(pintar(new THREE.CylinderGeometry(0.05, 0.07, 0.24, 7).translate(0, 0.12, 0), 0xfff4e0), pintar(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.22, 0), 0xffffff));
  const casaParedes = pintar(new THREE.BoxGeometry(0.8, 0.6, 0.65).translate(0, 0.3, 0), 0xfff6ea);
  const casaTecho = unir(pintar(new THREE.ConeGeometry(0.66, 0.5, 4).rotateY(Math.PI / 4).scale(1.05, 1, 0.85).translate(0, 0.85, 0), 0xffffff), pintar(new THREE.BoxGeometry(0.1, 0.3, 0.1).translate(0.2, 0.95, 0.1), 0xb08070));
  const chupetin = unir(pintar(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 5).translate(0, 0.6, 0), 0xffffff), pintar(new THREE.TorusGeometry(0.26, 0.12, 8, 20).translate(0, 1.35, 0), 0xffffff));
  const oveja = unir(
    pintar(abollar(new THREE.IcosahedronGeometry(0.26, 1), 0.25, 5).scale(1.25, 0.95, 1).translate(0, 0.34, 0), 0xffffff),
    pintar(new THREE.SphereGeometry(0.11, 8, 6).scale(1, 1.1, 1.2).translate(0.32, 0.42, 0), 0x3a3038),
    ...[
      [0.14, 0.1],
      [0.14, -0.1],
      [-0.14, 0.1],
      [-0.14, -0.1],
    ].map(([x, z]) => pintar(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 5).translate(x, 0.1, z), 0x3a3038)),
  );
  const tocon = unir(pintar(new THREE.CylinderGeometry(0.22, 0.27, 0.3, 10).translate(0, 0.15, 0), 0x8a5a3c), pintar(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 10).translate(0, 0.305, 0), 0xe8c898));
  const tronquito = unir(pintar(new THREE.CylinderGeometry(0.14, 0.15, 1.3, 9).rotateZ(Math.PI / 2).translate(0, 0.14, 0), 0x8a5a3c), pintar(new THREE.CylinderGeometry(0.125, 0.125, 0.02, 9).rotateZ(Math.PI / 2).translate(0.655, 0.14, 0), 0xe8c898));
  const farolPalo = unir(pintar(new THREE.CylinderGeometry(0.035, 0.05, 0.9, 6).translate(0, 0.45, 0), 0x6a4a3a), pintar(new THREE.BoxGeometry(0.16, 0.04, 0.16).translate(0, 0.92, 0), 0x6a4a3a), pintar(new THREE.ConeGeometry(0.14, 0.12, 4).rotateY(Math.PI / 4).translate(0, 1.12, 0), 0x6a4a3a));
  const farolLuz = new THREE.BoxGeometry(0.11, 0.13, 0.11).translate(0, 1.0, 0);
  const piedrita = pintar(abollar(new THREE.DodecahedronGeometry(0.12, 0), 0.3, 4).scale(1.2, 0.55, 1), 0xffffff);
  return { oveja, tocon, tronquito, farolPalo, farolLuz, piedrita, redondoTronco, redondoCopa, giganteTronco, giganteCopa, pino: pino(false), pinoNevado: pino(true), cipres, seco, cristalTronco, cristalCopa, mata, flor, arbusto, roca, cristal, espina, hongo, casaParedes, casaTecho, chupetin };
})();

/* ---------------------------- decorar ---------------------------- */
export function decorarIsla(isla: Isla, G: THREE.Group[], animar: Animar, fuera: THREE.Group) {
  let semilla = 12345;
  const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    sv = new THREE.Vector3(),
    pv = new THREE.Vector3(),
    cc = new THREE.Color();
  /** Lugares ocupados (no se ponen árboles encima). */
  const ocupado: [number, number, number][] = isla.niveles.map((n) => [n.x, n.z, 1.7]);
  const libre = (x: number, z: number, m = 0) => !ocupado.some(([ox, oz, r]) => (x - ox) ** 2 + (z - oz) ** 2 < (r + m) ** 2);
  const reservar = (x: number, z: number, r: number) => ocupado.push([x, z, r]);
  /** Un lugar firme y plano cerca de (x, z) (busca en espiral). */
  const sitio = (x: number, z: number, r = 1.5, pendiente = 0.35) => {
    for (let k = 0; k < 400; k++) {
      const a = k * 2.399,
        d = Math.sqrt(k) * 0.45;
      const px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d;
      if (isla.firme(px, pz) && isla.aCamino(px, pz) > r + 1.2 && isla.aAgua(px, pz) > r + 0.6 && isla.pendiente(px, pz) < pendiente && libre(px, pz, r)) {
        reservar(px, pz, r);
        return new THREE.Vector3(px, isla.altura(px, pz), pz);
      }
    }
    reservar(x, z, r);
    return new THREE.Vector3(x, isla.altura(x, z), z);
  };
  interface Filtro {
    /** Densidad: mancha de ruido (0…1) por encima de la cual hay cosas. */
    mancha?: [escala: number, umbral: number];
    pendiente?: number;
    alto?: [number, number];
    camino?: number;
    agua?: number;
    /** Peso mínimo del bioma (1 = solo el corazón del bioma). */
    peso?: number;
  }
  /** n lugares al azar del bioma b. */
  const lugares = (b: number, n: number, f: Filtro = {}) => {
    const out: THREE.Vector3[] = [];
    const B = BIOMAS[b];
    const R = B.r * 1.7;
    for (let k = 0; k < n * 25 && out.length < n; k++) {
      const x = B.x + (rnd() * 2 - 1) * R,
        z = B.z + (rnd() * 2 - 1) * R;
      if (isla.bioma(x, z) !== b || isla.peso(b, x, z) < (f.peso ?? 0)) continue;
      if (!isla.firme(x, z) || isla.aCamino(x, z) < (f.camino ?? 1.3) || isla.aAgua(x, z) < (f.agua ?? 0.6)) continue;
      if (isla.pendiente(x, z) > (f.pendiente ?? 0.7)) continue;
      const y = isla.altura(x, z);
      if (f.alto && (y < f.alto[0] || y > f.alto[1])) continue;
      if (f.mancha && fbm(x * f.mancha[0] + b * 13, z * f.mancha[0] - b * 7, 3) < f.mancha[1]) continue;
      if (!libre(x, z)) continue;
      out.push(new THREE.Vector3(x, y, z));
    }
    return out;
  };
  interface Parte {
    geo: THREE.BufferGeometry;
    mat: THREE.Material;
    colores?: number[];
    sombra?: boolean;
  }
  /** Muchas copias (una llamada de dibujo por parte); todas las partes comparten tamaño y giro. */
  const sembrar = (g: THREE.Object3D, pts: THREE.Vector3[], tam: [number, number], partes: Parte[], inclinar = 0.12, hundir = 0.05) => {
    if (!pts.length) return [];
    const ims = partes.map((p) => {
      const im = new THREE.InstancedMesh(p.geo, p.mat, pts.length);
      im.castShadow = p.sombra ?? true;
      im.receiveShadow = true;
      g.add(im);
      return im;
    });
    pts.forEach((p, k) => {
      const s = tam[0] + rnd() * (tam[1] - tam[0]);
      q.setFromEuler(e.set((rnd() - 0.5) * inclinar, rnd() * Math.PI * 2, (rnd() - 0.5) * inclinar));
      m4.compose(pv.set(p.x, p.y - hundir * s, p.z), q, sv.set(s, s, s));
      const tono = (rnd() - 0.5) * 0.1;
      ims.forEach((im, j) => {
        im.setMatrixAt(k, m4);
        const cols = partes[j].colores;
        if (cols) im.setColorAt(k, cc.set(cols[Math.floor(rnd() * cols.length)]).offsetHSL(tono * 0.3, 0, tono));
      });
    });
    return ims;
  };
  const sombraEn = (o: THREE.Object3D) => o.traverse((m) => ((m as THREE.Mesh).castShadow = (m as THREE.Mesh).receiveShadow = true));
  const P = PIEZAS;
  const madera = deColores(0.9);
  const copa = deColores(0.75);

  /* ---- landmarks primero (reservan su lugar) ---- */
  // Castillo Celeste en lo alto de su colina, con muralla y torres
  {
    const p = new THREE.Vector3(COLINA.x + 0.3, 0, COLINA.z + 1.2);
    p.y = isla.altura(p.x, p.z);
    reservar(p.x, p.z, 6.2);
    const g = new THREE.Group();
    const piedra = mat(0xfbf1e6, { rugosidad: 0.8 });
    const muro = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.3, 1.3, 32, 1, true), piedra);
    muro.material.side = THREE.DoubleSide;
    muro.position.y = 0.4;
    g.add(muro);
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const al = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.3), piedra);
      al.position.set(Math.cos(a) * 3.15, 1.2, Math.sin(a) * 3.15);
      al.rotation.y = -a;
      g.add(al);
    }
    const patio = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.6, 32), mat(0xd8f0c8));
    patio.position.y = -0.05;
    g.add(patio);
    const banderas: THREE.Mesh[] = [];
    for (const [x, z, h, r, c] of [
      [0, -0.3, 5.6, 1.0, 0xff6fa8],
      [-1.6, 0.9, 3.6, 0.62, 0x6fb0ff],
      [1.7, 0.8, 3.9, 0.62, 0xb88aff],
      [-1.0, -1.8, 3.0, 0.55, 0xffc24a],
      [1.2, -1.8, 3.3, 0.55, 0x6fe0b0],
      [3.1, 0, 2.2, 0.5, 0xff8a6a],
      [-3.1, 0, 2.2, 0.5, 0xff8a6a],
      [0, 3.1, 2.4, 0.5, 0xff6fa8],
    ] as const) {
      const torre = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 20), piedra);
      torre.position.set(x, h / 2, z);
      const anillo = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.0, 0.22, 20), piedra);
      anillo.position.set(x, h, z);
      const techo = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, r * 2.4, 20), mat(c, { rugosidad: 0.35 }));
      techo.position.set(x, h + r * 1.2 + 0.1, z);
      g.add(torre, anillo, techo);
      for (let w = 0; w < 3; w++) {
        const a = (w / 3) * Math.PI * 2 + 0.5;
        const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.14, 2, 6), brilla(0xffd27a, 1.6));
        v.position.set(x + Math.cos(a) * r * 0.93, h * 0.65, z + Math.sin(a) * r * 0.93);
        g.add(v);
      }
      const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 4), mat(0xffffff));
      asta.position.set(x, h + r * 2.4 + 0.4, z);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.3), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide }));
      b.geometry.translate(0.28, 0, 0);
      b.position.set(x, h + r * 2.4 + 0.6, z);
      g.add(asta, b);
      banderas.push(b);
    }
    // la puerta mirando al camino
    const puerta = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.4, 4, 12), mat(0x9a6a4a));
    puerta.scale.z = 0.2;
    puerta.position.set(0, 0.5, 3.25);
    g.add(puerta);
    g.position.copy(p);
    const hacia = isla.niveles[13];
    g.rotation.y = Math.atan2(hacia.x - p.x, hacia.z - p.z);
    g.scale.setScalar(1.7);
    sombraEn(g);
    G[4].add(g);
    animar.push((t) => banderas.forEach((b, k) => (b.rotation.y = Math.sin(t * 3 + k) * 0.5)));
  }
  // el volcán: humo del cráter, brasas que saltan y una luz que titila
  {
    const boca = new THREE.Vector3(VOLCAN.x, isla.altura(VOLCAN.x, VOLCAN.z) + 1.2, VOLCAN.z);
    reservar(VOLCAN.x, VOLCAN.z, 4);
    // el disco de lava usa el material del agua: necesita los pesos de bioma (todo «volcán») para la niebla
    const disco = new THREE.CircleGeometry(3.2, 32).rotateX(-Math.PI / 2);
    const nv = disco.getAttribute("position").count;
    disco.setAttribute("wA", new THREE.Float32BufferAttribute(new Float32Array(nv * 4), 4));
    disco.setAttribute("wB", new THREE.Float32BufferAttribute(Array.from({ length: nv }, () => [0, 1, 0, 0]).flat(), 4));
    const lava = new THREE.Mesh(disco, isla.lava);
    lava.position.copy(boca).y -= 0.7;
    G[5].add(lava);
    const humo: THREE.Mesh[] = [];
    for (let k = 0; k < 12; k++) {
      const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 2), new THREE.MeshStandardMaterial({ color: k % 3 ? 0x7a6a72 : 0x5a4a52, roughness: 1, transparent: true, depthWrite: false }));
      G[5].add(h);
      humo.push(h);
    }
    const luz = new THREE.PointLight(0xff7a2a, 120, 26, 1.4);
    luz.position.copy(boca).add(new THREE.Vector3(0, 1.5, 0));
    G[5].add(luz);
    const brasas: THREE.Mesh[] = [];
    for (let k = 0; k < 16; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 4), brilla(0xffa04a, 2.5));
      G[5].add(b);
      brasas.push(b);
    }
    animar.push((t) => {
      humo.forEach((h, k) => {
        const f = (t * 0.1 + k / humo.length) % 1;
        h.position.set(boca.x + f * 6 + Math.sin(k * 3) * 0.6, boca.y + f * 12, boca.z - f * 2.5 + Math.cos(k * 2) * 0.6);
        h.scale.setScalar(0.8 + f * 3.4);
        (h.material as THREE.MeshStandardMaterial).opacity = 0.85 * (1 - f) * Math.min(1, f * 6);
      });
      brasas.forEach((b, k) => {
        const f = (t * 0.45 + k / brasas.length) % 1;
        const a = k * 2.4;
        b.position.set(boca.x + Math.cos(a) * f * 4, boca.y + f * 6 - f * f * 5.5, boca.z + Math.sin(a) * f * 4);
      });
      luz.intensity = 110 + Math.sin(t * 3) * 25 + Math.sin(t * 7.3) * 10;
    });
  }
  // observatorio, planeta con anillo y rocas que flotan sobre la meseta estelar
  {
    const p = sitio(MESETA.x - S(7), MESETA.z - S(3), 1.6);
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 1.3, 20), mat(0xe8e4ff));
    base.position.y = 0.65;
    const cupula = new THREE.Mesh(new THREE.SphereGeometry(1.15, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x8f7aff, { rugosidad: 0.25, metal: 0.3 }));
    cupula.position.y = 1.3;
    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.7, 12), mat(0xffd25a, { rugosidad: 0.3, metal: 0.5 }));
    tubo.position.set(0.4, 2.1, 0);
    tubo.rotation.z = -0.8;
    g.add(base, cupula, tubo);
    g.position.copy(p);
    g.scale.setScalar(1.4);
    sombraEn(g);
    G[6].add(g);
    animar.push((t) => (g.rotation.y = Math.sin(t * 0.3) * 0.6));
    const planeta = new THREE.Group();
    const esfera = new THREE.Mesh(new THREE.SphereGeometry(2.2, 40, 24), mat(0xff9ad0, { emisivo: 0x9a3a8a, brillo: 0.35, rugosidad: 0.5 }));
    const anillo = new THREE.Mesh(new THREE.RingGeometry(3, 4.3, 64), new THREE.MeshStandardMaterial({ color: 0xffe08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85, emissive: 0xffc04a, emissiveIntensity: 0.3 }));
    anillo.rotation.x = -Math.PI / 2 + 0.45;
    planeta.add(esfera, anillo);
    planeta.scale.setScalar(1.4);
    const py = isla.altura(MESETA.x, MESETA.z) + 13;
    planeta.position.set(MESETA.x + 2, py, MESETA.z - 2);
    sombraEn(planeta);
    G[6].add(planeta);
    const luna = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 14), mat(0xfff6c0, { emisivo: 0xffe08a, brillo: 0.7 }));
    G[6].add(luna);
    const flotan: THREE.Mesh[] = [];
    for (let k = 0; k < 9; k++) {
      const r = new THREE.Mesh(abollar(new THREE.DodecahedronGeometry(0.5 + rnd() * 0.5, 1), 0.3, k), mat(0x4a3a9a, { emisivo: 0x6a4ad8, brillo: 0.3, rugosidad: 0.8 }));
      const a = rnd() * Math.PI * 2,
        d = S(4) + rnd() * S(8);
      r.userData.base = new THREE.Vector3(MESETA.x + Math.cos(a) * d, isla.altura(MESETA.x, MESETA.z) + 5 + rnd() * 4, MESETA.z + Math.sin(a) * d);
      r.castShadow = true;
      G[6].add(r);
      flotan.push(r);
    }
    animar.push((t) => {
      planeta.rotation.y = t * 0.25;
      planeta.position.y = py + Math.sin(t * 0.7) * 0.4;
      luna.position.set(planeta.position.x + Math.cos(t * 0.6) * 5.5, py + 0.8, planeta.position.z + Math.sin(t * 0.6) * 5.5);
      flotan.forEach((r, k) => {
        r.position.copy(r.userData.base).y += Math.sin(t * 0.7 + k) * 0.5;
        r.rotation.set(t * 0.2 + k, t * 0.3, 0);
      });
    });
  }
  // molino y casitas del pueblo de las Nubes; casitas del pueblo del castillo
  {
    const p = sitio(S(8), S(21), 1.2);
    const g = new THREE.Group();
    const torre = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.75, 2.8, 14), mat(0xfff4e8));
    torre.position.y = 1.4;
    const techo = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.85, 14), mat(0xff8fb8, { rugosidad: 0.4 }));
    techo.position.y = 3.2;
    const aspas = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.8, 0.04), mat(0xffffff));
      a.position.y = 0.9;
      const brazo = new THREE.Group();
      brazo.add(a);
      brazo.rotation.z = (k * Math.PI) / 2;
      aspas.add(brazo);
    }
    aspas.position.set(0, 2.7, 0.72);
    g.add(torre, techo, aspas);
    g.position.copy(p);
    g.rotation.y = 0.5;
    g.scale.setScalar(1.4);
    sombraEn(g);
    G[0].add(g);
    animar.push((t) => (aspas.rotation.z = t * 0.9));
    const pueblo = (b: number, cx: number, cz: number, n: number, techos: number[]) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k < n; k++) pts.push(sitio(cx + Math.cos(k * 2.1) * (2 + k * 0.8), cz + Math.sin(k * 2.1) * (2 + k * 0.8), 1.0, 0.3));
      sembrar(G[b], pts, [1.5, 2], [{ geo: P.casaParedes, mat: madera }, { geo: P.casaTecho, mat: copa, colores: techos }], 0, 0.1);
    };
    pueblo(0, S(4), S(25), 9, [0xff8fb8, 0x8fd0ff, 0xffd36a, 0xc8a0ff]);
    pueblo(4, S(21), S(19), 11, [0xe86a5a, 0x5a8ae8, 0xe8a04a]);
    pueblo(1, S(-21), S(15), 5, [0xc8502a, 0x8a5a3a]);
  }
  // casita en un árbol gigante (bosque de otoño)
  {
    const p = sitio(S(-33), S(21), 2);
    const g = new THREE.Group();
    const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.75, 6, 12), mat(0x8a5a3c));
    tronco.position.y = 3;
    const piso = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.18, 18), mat(0xc89a6a));
    piso.position.y = 3.8;
    const casa = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1, 1.1), mat(0xffd8a8));
    casa.position.y = 4.4;
    const techo = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.75, 4), mat(0xe8503c));
    techo.position.y = 5.3;
    techo.rotation.y = Math.PI / 4;
    const copa2 = new THREE.Mesh(abollar(new THREE.IcosahedronGeometry(2.2, 2), 0.15), mat(0xffa03a, { rugosidad: 0.75 }));
    copa2.position.y = 7;
    copa2.scale.y = 0.8;
    const ventana = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), brilla(0xffd27a, 1.8));
    ventana.position.set(0, 4.45, 0.56);
    g.add(tronco, piso, casa, techo, copa2, ventana);
    for (let k = 0; k < 7; k++) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.1), mat(0xc89a6a));
      pl.position.set(0, 0.4 + k * 0.5, 0.8);
      g.add(pl);
    }
    g.position.copy(p);
    g.scale.setScalar(1.4);
    sombraEn(g);
    G[1].add(g);
  }
  // iglú y muñecos de nieve
  {
    const p = sitio(S(-1), S(-10), 1.3, 0.3);
    const g = new THREE.Group();
    const hielo = mat(0xf4faff, { rugosidad: 0.45 });
    const domo = new THREE.Mesh(new THREE.SphereGeometry(1.1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), hielo);
    const entrada = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.8, 14, 1, false, 0, Math.PI), hielo);
    entrada.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    entrada.position.set(0, 0, 1.1);
    const hueco = new THREE.Mesh(new THREE.CircleGeometry(0.34, 14, 0, Math.PI), mat(0x3a4a7a));
    hueco.position.set(0, 0, 1.51);
    g.add(domo, entrada, hueco);
    g.position.copy(p);
    g.scale.setScalar(1.3);
    sombraEn(g);
    G[3].add(g);
    for (const [dx, dz] of [
      [2.5, 1.5],
      [-2.2, 2],
    ]) {
      const m = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), mat(0xffffff));
      b1.position.y = 0.32;
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), mat(0xffffff));
      b2.position.y = 0.84;
      const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6), mat(0xff8a3a));
      nariz.rotation.x = Math.PI / 2;
      nariz.position.set(0, 0.86, 0.3);
      const gorro = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.24, 10), mat(0xff6fa8));
      gorro.position.y = 1.13;
      m.add(b1, b2, nariz, gorro);
      const s = sitio(p.x + dx, p.z + dz, 0.4, 0.4);
      m.position.copy(s);
      sombraEn(m);
      G[3].add(m);
    }
  }
  // arcoíris: uno enorme sobre las praderas y dos chicos
  {
    const FR = [0xff5a7a, 0xff9a3a, 0xffe04a, 0x5ad87a, 0x4ab8ff, 0x7a6aff, 0xc86aff];
    const arco = (x: number, z: number, r: number, giro: number, grosor: number) => {
      const g = new THREE.Group();
      FR.forEach((c, j) => g.add(new THREE.Mesh(new THREE.TorusGeometry(r - j * grosor * 2, grosor, 8, 80, Math.PI), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, transparent: true, opacity: 0.92 }))));
      g.position.set(x, isla.altura(x, z) - 0.2, z);
      g.rotation.y = giro;
      G[2].add(g);
    };
    arco(BIOMAS[2].x - 1, BIOMAS[2].z - 1, 14, 0.9, 0.22);
    const a = sitio(S(-39), S(-7), 1, 0.5);
    arco(a.x, a.z, 3.2, 0.2, 0.09);
    const b = sitio(S(-25), S(-22), 1, 0.5);
    arco(b.x, b.z, 2.6, -0.6, 0.08);
  }

  /* ---- vegetación y piedras por bioma ---- */
  const verdes = [0x4fae3c, 0x5fbf44, 0x3f9a3a, 0x76c450];
  // 0 Nubes: bosquecitos verdes con algún árbol de algodón de colores, arbustos y flores
  sembrar(G[0], lugares(0, 700, { mancha: [0.09, 0.44] }), [1.2, 2.2], [
    { geo: P.redondoTronco, mat: madera },
    { geo: P.redondoCopa, mat: copa, colores: [...verdes, ...verdes, 0xffb0d4, 0xd3b4ff, 0xffe27a] },
  ]);
  sembrar(G[0], lugares(0, 182), [0.8, 1.4], [{ geo: P.arbusto, mat: copa, colores: [0x6fc85a, 0x8fd86a, 0xffb8d8] }]);
  // 1 Árboles Gigantes: gigantes repartidos, bosque denso de otoño, hongos y rocas con musgo
  sembrar(G[1], lugares(1, 68, { camino: 3, mancha: [0.07, 0.35] }), [1.0, 1.5], [
    { geo: P.giganteTronco, mat: madera },
    { geo: P.giganteCopa, mat: copa, colores: [0xff8a3a, 0xffc23a, 0xe8503c, 0xffa060, 0xd86a2a] },
  ]);
  sembrar(G[1], lugares(1, 858, { mancha: [0.1, 0.4] }), [1.1, 2], [
    { geo: P.redondoTronco, mat: madera },
    { geo: P.redondoCopa, mat: copa, colores: [0xff8a3a, 0xffc23a, 0xe8503c, 0xffa060, 0xc8b04a, 0x9aae3a] },
  ]);
  sembrar(G[1], lugares(1, 182), [0.8, 1.4], [{ geo: P.hongo, mat: copa, colores: [0xff4f4a, 0xff8a3a, 0xffd04a] }]);
  sembrar(G[1], lugares(1, 104), [0.7, 1.6], [{ geo: P.roca, mat: deColores(0.95), colores: [0x8a9a6a, 0xa0a878, 0x7a8a5a] }], 0.6, 0.2);
  // 2 Arcoíris: árboles pastel, chupetines gigantes y arbustos de colores
  sembrar(G[2], lugares(2, 312, { mancha: [0.1, 0.48] }), [1.1, 1.8], [
    { geo: P.redondoTronco, mat: madera },
    { geo: P.redondoCopa, mat: copa, colores: [0xffa8d0, 0xd0a8ff, 0xa8f0d0, 0xffe0a0, 0xa8d8ff] },
  ]);
  sembrar(G[2], lugares(2, 62, { camino: 2 }), [0.9, 1.4], [{ geo: P.chupetin, mat: deColores(0.25), colores: [0xff6fa8, 0x6fc8ff, 0xffd04a, 0xb88aff, 0x6fe0a0] }], 0.25, 0);
  sembrar(G[2], lugares(2, 130), [0.8, 1.3], [{ geo: P.arbusto, mat: copa, colores: [0xff9fd0, 0xb8a8ff, 0x9fe8c8, 0xffe08a] }]);
  // 3 Cumbres Nevadas: bosques de pinos en las laderas bajas (con nieve más arriba), rocas y cristales de hielo
  sembrar(G[3], lugares(3, 676, { mancha: [0.09, 0.38], alto: [0, 5.2], pendiente: 0.9 }), [1.2, 2], [{ geo: P.pino, mat: copa, colores: [0xffffff, 0xe0f0e0, 0xd0e8d8] }]);
  sembrar(G[3], lugares(3, 572, { mancha: [0.09, 0.4], alto: [4.6, 11], pendiente: 1.1 }), [1.1, 1.9], [{ geo: P.pinoNevado, mat: copa, colores: [0xffffff, 0xeef4ff] }]);
  sembrar(G[3], lugares(3, 234, { pendiente: 2 }), [0.8, 2.2], [{ geo: P.roca, mat: deColores(0.9), colores: [0x9aa8c8, 0xb8c4e0, 0xffffff] }], 0.6, 0.2);
  sembrar(G[3], lugares(3, 104, { alto: [0, 6] }), [0.8, 1.5], [{ geo: P.cristal, mat: brillante(0.35, 0.1), colores: [0xbfeaff, 0xdff4ff] }], 0.4, 0);
  // 4 Castillo Celeste: árboles de jardín, cipreses, setos y flores
  sembrar(G[4], lugares(4, 620, { mancha: [0.1, 0.44] }), [1.2, 2.2], [
    { geo: P.redondoTronco, mat: madera },
    { geo: P.redondoCopa, mat: copa, colores: verdes },
  ]);
  sembrar(G[4], lugares(4, 156, { mancha: [0.15, 0.45] }), [1, 1.6], [{ geo: P.cipres, mat: copa, colores: [0x2f8a4a, 0x3a9a52] }], 0.05);
  sembrar(G[4], lugares(4, 208), [0.7, 1.2], [{ geo: P.arbusto, mat: copa, colores: [0x3fae4a, 0x4fc05a, 0xff9fd0] }]);
  // 5 Volcán Brasa: árboles secos, espinas de obsidiana y rocas de lava
  sembrar(G[5], lugares(5, 156, { mancha: [0.12, 0.4] }), [1, 1.8], [{ geo: P.seco, mat: deColores(0.9) }], 0.2);
  sembrar(G[5], lugares(5, 182, { pendiente: 1.2 }), [0.7, 1.8], [{ geo: P.espina, mat: new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x1e1820, roughness: 0.15, metalness: 0.5 }) }], 0.5, 0.1);
  sembrar(G[5], lugares(5, 312, { pendiente: 1.5 }), [0.7, 2.2], [{ geo: P.roca, mat: deColores(0.95), colores: [0x2e2228, 0x45363e, 0x5a4450] }], 0.6, 0.2);
  // 6 Estelar: árboles de cristal y cristales que brillan
  sembrar(G[6], lugares(6, 234, { mancha: [0.1, 0.42] }), [1.1, 1.9], [
    { geo: P.cristalTronco, mat: madera },
    { geo: P.cristalCopa, mat: brillante(0.55), colores: [0x9ae8ff, 0xff9ae8, 0xc8a8ff, 0xfff27a] },
  ]);
  sembrar(G[6], lugares(6, 416), [0.8, 1.9], [{ geo: P.cristal, mat: brillante(0.8), colores: [0x9ae8ff, 0xff9ae8, 0xfff27a, 0xc8a8ff] }], 0.5, 0);

  // tocones y troncos caídos en el bosque; hongos que brillan en las estrellas
  sembrar(G[1], lugares(1, 90), [0.9, 1.4], [{ geo: P.tocon, mat: madera }], 0.1, 0.02);
  sembrar(G[1], lugares(1, 60, { pendiente: 0.4 }), [0.9, 1.5], [{ geo: P.tronquito, mat: madera }], 0.05, 0.02);
  sembrar(G[0], lugares(0, 30), [0.9, 1.2], [{ geo: P.tocon, mat: madera }], 0.1, 0.02);
  sembrar(G[6], lugares(6, 160), [0.9, 1.6], [{ geo: P.hongo, mat: brillante(0.7, 0.4), colores: [0x9ae8ff, 0xff9ae8, 0xc8a8ff] }]);

  // rebaños de ovejas en las lomas de las Nubes y los prados del castillo
  for (const [b, rebanos] of [
    [0, 6],
    [4, 4],
    [2, 2],
  ] as [number, number][]) {
    const centros = lugares(b, rebanos, { pendiente: 0.35, camino: 4 });
    const ovejas: THREE.Vector3[] = [];
    for (const c of centros)
      for (let k = 0; k < 7; k++) {
        const x = c.x + (rnd() - 0.5) * 6,
          z = c.z + (rnd() - 0.5) * 6;
        if (isla.firme(x, z) && isla.aCamino(x, z) > 1.5 && isla.pendiente(x, z) < 0.5 && libre(x, z)) ovejas.push(new THREE.Vector3(x, isla.altura(x, z), z));
      }
    sembrar(G[b], ovejas, [0.9, 1.2], [{ geo: P.oveja, mat: deColores(0.95), colores: [0xffffff, 0xfff4f8, 0xf4f0ff] }], 0.05, 0);
  }

  // piedritas a los dos lados del camino y faroles cada tanto (en el volcán y la nieve, piedras oscuras o blancas)
  {
    const pts: THREE.Vector3[][] = [[], [], [], [], [], [], []];
    const faroles: THREE.Vector3[][] = [[], [], [], [], [], [], []];
    const c = isla.camino;
    let ultimoFarol = -99;
    for (let k = 2; k < c.length - 2; k += 3) {
      const dx = c[k + 2].x - c[k - 2].x,
        dz = c[k + 2].z - c[k - 2].z;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l,
        nz = dx / l;
      for (const lado of [-1, 1]) {
        if (rnd() < 0.35) continue;
        const a = 1.3 + rnd() * 0.35;
        const x = c[k].x + nx * a * lado + (rnd() - 0.5) * 0.3,
          z = c[k].z + nz * a * lado + (rnd() - 0.5) * 0.3;
        if (isla.aAgua(x, z) < 1.2 || !libre(x, z, -1.1)) continue;
        pts[isla.bioma(x, z)].push(new THREE.Vector3(x, isla.altura(x, z), z));
      }
      if (k - ultimoFarol > 40) {
        const lado = (k / 3) % 2 ? 1 : -1;
        const x = c[k].x + nx * 1.9 * lado,
          z = c[k].z + nz * 1.9 * lado;
        if (isla.aAgua(x, z) > 1.5 && libre(x, z, -0.9)) {
          faroles[isla.bioma(x, z)].push(new THREE.Vector3(x, isla.altura(x, z), z));
          ultimoFarol = k;
        }
      }
    }
    const colores = [[0xf4f0e8, 0xd8d0c4], [0xd8c8a8, 0xb8a888], [0xffd8ec, 0xd8ecff, 0xfff0c0], [0xffffff, 0xdfe8f4], [0xf0e8dc, 0xdcd4c8], [0x3a2c32, 0x4a3a40], [0xc8b8ff, 0x9a88e8]];
    pts.forEach((p, b) => sembrar(G[b], p, [0.8, 1.5], [{ geo: P.piedrita, mat: deColores(0.85), colores: colores[b], sombra: false }], 0.4, 0.02));
    const luz = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(1.6), toneMapped: false });
    faroles.forEach((p, b) => sembrar(G[b], p, [1.1, 1.2], [{ geo: P.farolPalo, mat: madera }, { geo: P.farolLuz, mat: luz, sombra: false }], 0, 0));
  }

  // globos aerostáticos que pasean por el cielo (y su sombra cruza la isla)
  for (let k = 0; k < 4; k++) {
    const g = new THREE.Group();
    const franjas = [
      [0xff6fa8, 0xffffff],
      [0x6fb8ff, 0xffe27a],
      [0xffb04a, 0xff6f6f],
      [0x8f7aff, 0x7fe0b0],
    ][k];
    const tela = new THREE.SphereGeometry(1.6, 16, 12);
    tela.scale(1, 1.15, 1);
    const col: number[] = [];
    const ps = tela.getAttribute("position");
    const cc2 = new THREE.Color();
    for (let i = 0; i < ps.count; i++) {
      const a = Math.atan2(ps.getZ(i), ps.getX(i));
      cc2.set(franjas[Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 2]);
      col.push(cc2.r, cc2.g, cc2.b);
    }
    tela.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const globo = new THREE.Mesh(tela, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, flatShading: true }));
    globo.position.y = 2.4;
    const canasta = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.4, 8), mat(0xa8784a));
    for (const [x, z] of [
      [0.28, 0.28],
      [-0.28, 0.28],
      [0.28, -0.28],
      [-0.28, -0.28],
    ]) {
      const cuerda = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 3), mat(0x6a4a3a));
      cuerda.position.set(x, 0.75, z);
      g.add(cuerda);
    }
    g.add(globo, canasta);
    sombraEn(g);
    const b = [0, 4, 1, 2][k];
    G[b].add(g);
    const B = BIOMAS[b];
    const radio = B.r * (0.4 + rnd() * 0.4),
      v = 0.03 + rnd() * 0.03,
      f = rnd() * 6,
      alto = Math.max(0, isla.altura(B.x, B.z)) + 16 + rnd() * 6;
    animar.push((t) => {
      const a = t * v + f;
      g.position.set(B.x + Math.cos(a) * radio, alto + Math.sin(t * 0.5 + f) * 0.8, B.z + Math.sin(a) * radio * 0.8);
      g.rotation.y = t * 0.1;
    });
  }

  // pasto y flores por todos lados (sin sombra: son muchísimos)
  const pastos: [number, number, number[]][] = [
    [0, 900, [0x5fc84a, 0x7fde5c, 0x9be86a]],
    [1, 700, [0xd8902a, 0xf0b040, 0xb8a040]],
    [2, 800, [0x7fe0b8, 0xb8f0a0, 0x9fe8c8]],
    [3, 260, [0x8fb89a, 0xb8d0c0]],
    [4, 900, [0x4fc048, 0x6fd85a, 0x8fe870]],
    [5, 160, [0x8a6a50, 0x6a5a50]],
    [6, 500, [0x8a7af0, 0x6a5ad8, 0x9ae0ff]],
  ];
  for (const [b, n, cols] of pastos) sembrar(G[b], lugares(b, Math.round(n * 2.6), { camino: 1.0, agua: 0.3, alto: b === 3 ? [0, 4.5] : undefined }), [0.8, 1.4], [{ geo: P.mata, mat: copa, colores: cols, sombra: false }], 0.2, 0);
  const flores: [number, number, number[]][] = [
    [0, 500, [0xff8fc0, 0xffe27a, 0xffffff, 0xb99bff, 0xff7a7a]],
    [2, 700, [0xff6f8f, 0xffa04a, 0xffe05a, 0x6fe08a, 0x5ac8ff, 0xd07aff]],
    [4, 400, [0xff4f7a, 0xffd04a, 0xff9fd0, 0xffffff]],
    [1, 120, [0xffd04a, 0xffffff]],
  ];
  for (const [b, n, cols] of flores) sembrar(G[b], lugares(b, Math.round(n * 2.6), { camino: 1.0, mancha: [0.2, 0.45] }), [0.9, 1.5], [{ geo: P.flor, mat: deColores(0.5), colores: cols, sombra: false }], 0.2, 0);

  /* ---- agua: puentes, cascadas, nenúfares y patos ---- */
  for (const pu of isla.puentes) {
    const g = new THREE.Group();
    const m = mat(0xc8946a, { rugosidad: 0.85 });
    const piso = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 4.8), m);
    piso.position.y = 0.05;
    g.add(piso);
    for (const s of [-1, 1]) {
      const baranda = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.8), m);
      baranda.position.set(s * 0.8, 0.55, 0);
      g.add(baranda);
      for (let k = -2; k <= 2; k++) {
        const poste = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), m);
        poste.position.set(s * 0.8, 0.3, k * 1.15);
        g.add(poste);
      }
    }
    g.position.set(pu.x, pu.y, pu.z);
    g.rotation.y = pu.ang;
    sombraEn(g);
    G[isla.bioma(pu.x, pu.z)].add(g);
  }
  for (const c of isla.cascadas) {
    const largo = c.y - FONDO + 10;
    const geo = new THREE.PlaneGeometry(c.lava ? 1.6 : 2.6, largo, 1, 24);
    geo.translate(0, -largo / 2, 0);
    // se curva un poco hacia afuera al caer
    const p = geo.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const y = -p.getY(i);
      p.setZ(i, Math.sqrt(Math.max(0, y)) * 0.6 + 0.4);
    }
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { tiempo: { value: 0 }, color: { value: new THREE.Color(c.lava ? 0xff8a2a : 0x9adcff).multiplyScalar(c.lava ? 2 : 1) } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float tiempo; uniform vec3 color; varying vec2 vUv;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          void main(){ float col = floor(vUv.x * 14.0); float rayas = h(vec2(col, 1.0));
            float baja = fract(vUv.y * 5.0 + tiempo * (1.2 + rayas * 0.6) + rayas);
            vec3 c = mix(color, vec3(1.0), smoothstep(0.6, 1.0, baja) * 0.7);
            float a = (0.7 + 0.3 * rayas) * smoothstep(0.0, 0.5, vUv.y) * (1.0 - smoothstep(0.38, 0.5, abs(vUv.x - 0.5)));
            gl_FragColor = vec4(c, a); }`,
      }),
    );
    m.position.set(c.x, c.y + 0.05, c.z);
    m.rotation.y = c.ang + Math.PI;
    G[isla.bioma(c.x, c.z)].add(m);
    animar.push((t) => ((m.material as THREE.ShaderMaterial).uniforms.tiempo.value = t));
  }
  LAGOS.forEach((l, i) => {
    if (l.tipo === "lava") {
      const luz = new THREE.PointLight(0xff7a2a, 30, 10, 1.6);
      luz.position.set(l.x, isla.altura(l.x, l.z) + 2, l.z);
      G[isla.bioma(l.x, l.z)].add(luz);
    }
    if (l.tipo !== "agua") return;
    const y = (isla.agua[2 + i] as THREE.Mesh)?.position.y ?? isla.altura(l.x, l.z);
    const nen: THREE.Vector3[] = [];
    for (let k = 0; k < 7; k++) {
      const a = k * 1.3 + rnd(),
        r = rnd() * (l.r - 0.6);
      nen.push(new THREE.Vector3(l.x + Math.cos(a) * r, y + 0.03, l.z + Math.sin(a) * r));
    }
    sembrar(G[isla.bioma(l.x, l.z)], nen, [0.9, 1.3], [{ geo: pintar(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 12, 1, false, 0, Math.PI * 1.75), 0x5fc85a), mat: deColores(0.6), sombra: false }], 0, 0);
    const pato = new THREE.Group();
    const amarillo = mat(0xffe04a);
    const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), amarillo);
    cuerpo.scale.set(1.2, 0.8, 1);
    const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), amarillo);
    cabeza.position.set(0.2, 0.18, 0);
    const pico = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 6), mat(0xff8a2a));
    pico.rotation.z = -Math.PI / 2;
    pico.position.set(0.35, 0.16, 0);
    pato.add(cuerpo, cabeza, pico);
    sombraEn(pato);
    G[isla.bioma(l.x, l.z)].add(pato);
    animar.push((t) => {
      const a = t * 0.3 + i;
      pato.position.set(l.x + Math.cos(a) * (l.r * 0.55), y + 0.06 + Math.sin(t * 3) * 0.02, l.z + Math.sin(a) * (l.r * 0.55));
      pato.rotation.y = -a - Math.PI;
    });
  });

  /* ---- lo que flota en el aire de cada bioma ---- */
  const punto = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  })();
  const aire: [number, number, number[], number, "cae" | "sube" | "flota", boolean][] = [
    [0, 60, [0xff9fd0, 0xffe27a, 0xffffff], 0.25, "flota", false],
    [1, 160, [0xff8a3a, 0xffc23a, 0xe8503c], 0.22, "cae", false],
    [2, 110, [0xff6f8f, 0xffe05a, 0x6fe08a, 0x5ac8ff, 0xd07aff], 0.22, "flota", true],
    [3, 380, [0xffffff, 0xeef6ff], 0.18, "cae", false],
    [4, 60, [0xffd25a, 0xfff2b0], 0.18, "flota", true],
    [5, 200, [0xff8a2a, 0xffc04a, 0xff5a2a], 0.16, "sube", true],
    [6, 200, [0xfff6c0, 0x9ae8ff, 0xffb8f0], 0.18, "flota", true],
  ];
  for (const [b, n0, cols, tam, modo, aditivo] of aire) {
    const B = BIOMAS[b];
    const n = n0 * 2;
    const pos = new Float32Array(n * 3),
      col = new Float32Array(n * 3);
    const datos: { x: number; z: number; y0: number; v: number; f: number; base: number }[] = [];
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2,
        r = Math.sqrt(rnd()) * B.r * 1.2;
      const x = B.x + Math.cos(a) * r,
        z = B.z + Math.sin(a) * r;
      datos.push({ x, z, y0: rnd() * 9, v: 0.4 + rnd() * 0.8, f: rnd() * 6, base: Math.max(0, isla.altura(x, z)) });
      cc.set(cols[k % cols.length]);
      col.set([cc.r, cc.g, cc.b], k * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: tam, map: punto, vertexColors: true, transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending }));
    pts.frustumCulled = false;
    G[b].add(pts);
    animar.push((t) => {
      datos.forEach((d, k) => {
        let y: number;
        if (modo === "cae") y = 9 - ((d.y0 + t * d.v) % 9);
        else if (modo === "sube") y = (d.y0 + t * d.v * 1.5) % 9;
        else y = 1 + (d.y0 % 4) + Math.sin(t * d.v + d.f) * 0.5;
        const vaiven = modo === "cae" ? Math.sin(t * 1.5 + d.f) * 0.5 : Math.sin(t * 0.6 + d.f) * 0.3;
        pos[k * 3] = d.x + vaiven;
        pos[k * 3 + 1] = d.base + y;
        pos[k * 3 + 2] = d.z + Math.cos(t * 0.5 + d.f) * 0.3;
      });
      geo.attributes.position.needsUpdate = true;
    });
  }
  // pájaros en ronda sobre los primeros biomas
  for (let k = 0; k < 20; k++) {
    const p = new THREE.Group();
    const alas: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(0.55, 0.2);
      g.translate(0.27 * s, 0, 0);
      const a = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
      a.castShadow = true;
      p.add(a);
      alas.push(a);
    }
    const b = [0, 1, 2, 4][k % 4];
    G[b].add(p);
    const B = BIOMAS[b];
    const r = S(3) + rnd() * S(7),
      v = 0.25 + rnd() * 0.3,
      f = rnd() * 6,
      alto = isla.altura(B.x, B.z) + 7 + rnd() * 4;
    animar.push((t) => {
      const a = t * v + f;
      p.position.set(B.x + Math.cos(a) * r, alto + Math.sin(t * 2 + f) * 0.3, B.z + Math.sin(a) * r * 0.7);
      p.rotation.y = -a;
      alas[0].rotation.y = Math.sin(t * 9 + f) * 0.7;
      alas[1].rotation.y = -Math.sin(t * 9 + f) * 0.7;
    });
  }

  /* ---- la roca de la isla colgando debajo (no se esconde con la niebla) ---- */
  fuera.add(rocaDeAbajo(isla.costa));
}

/** La parte de abajo de la isla: roca con capas que se angosta hacia abajo, con puntas que cuelgan. */
function rocaDeAbajo(costa: THREE.Vector2[]) {
  const anillos = [
    { y: FONDO + 0.6, k: 1.0 },
    { y: FONDO - 5, k: 0.93 },
    { y: FONDO - 13, k: 0.78 },
    { y: FONDO - 22, k: 0.58 },
    { y: FONDO - 31, k: 0.36 },
    { y: FONDO - 39, k: 0.16 },
    { y: FONDO - 44, k: 0.02 },
  ];
  const n = costa.length;
  const pos: number[] = [],
    col: number[] = [],
    ind: number[] = [];
  const c = new THREE.Color(),
    a = new THREE.Color(0xf0c8c0),
    b = new THREE.Color(0x8a76c8),
    capa = new THREE.Color(0xffe0b0);
  anillos.forEach((r, j) => {
    for (let i = 0; i < n; i++) {
      const p = costa[i];
      // lóbulos: algunas partes cuelgan más (como estalactitas grandes)
      const lob = j > 0 ? (fbm(i * 0.12, j * 0.7) - 0.5) * 0.25 : 0;
      const k = Math.max(0, r.k + lob * (1 - r.k));
      const caida = j > 1 ? Math.pow(fbm(i * 0.18 + 3, 1.3), 2) * 12 * (j / anillos.length) : 0;
      pos.push(p.x * k, r.y - caida, p.y * k);
      const t = j / (anillos.length - 1);
      c.copy(a)
        .lerp(capa, Math.sin(r.y * 0.9 + i * 0.05) * 0.25 + 0.25)
        .lerp(b, t);
      col.push(c.r, c.g, c.b);
    }
  });
  for (let j = 0; j < anillos.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      const p0 = j * n + i,
        p1 = j * n + i2,
        p2 = (j + 1) * n + i,
        p3 = (j + 1) * n + i2;
      ind.push(p0, p1, p2, p1, p3, p2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}
