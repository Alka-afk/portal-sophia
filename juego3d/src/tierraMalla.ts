/**
 * Cómo se ve la tierra firme (terreno.ts): un continente flotante de una sola pieza.
 *  - Arriba, el suelo con relieve: pasto con manchas de dos verdes, senderos de tierra, piedra, arena y
 *    hielo; las paredes de los acantilados, de roca.
 *  - Por la orilla (y por los ríos y grietas), un borde de tierra y roca que baja.
 *  - Abajo, la panza de roca del continente: más honda cuanto más lejos de la orilla, con capas de color
 *    (musgo, durazno y crema, lila al fondo), como las islas.
 *  - Los ríos: una cinta de agua que corre y cae en cascada por la orilla.
 * Se arma con una grilla: los puntos de afuera junto a la orilla se corren justo a la orilla (así el borde
 * sale curvo y no en escalones).
 */
import * as THREE from "three";
import { arbol } from "./geometrias";
import { Cascada } from "./objetos";
import { texAgua } from "./texturas";
import { tema } from "./tema";
import { HONDO_AGUA, recorrer, ruido2, type Tierra } from "./terreno";
import type { SueloTierra, ZonaTierra } from "./tipos";

export interface MallaTierra {
  grupo: THREE.Group;
  cascadas: Cascada[];
  actualizar(dt: number): void;
}

const COLOR_SUELO: Record<Exclude<SueloTierra, "pasto">, number> = {
  sendero: 0xe9cfa4,
  piedra: 0xd9d2cf,
  arena: 0xf6e4bc,
};

/** El sendero según el reino: tierra clara, nieve pisada, ceniza o polvo de cristal. */
function colorSendero(): number {
  if (tema.isla === "nieve") return 0xc6d3e8;
  if (tema.isla === "lava") return 0x6e5a5e;
  if (tema.isla === "cristal") return 0xbab2ea;
  return COLOR_SUELO.sendero;
}

/**
 * Grilla de puntos sobre la caja de la tierra. `dentro[k]`: 1 adentro, 2 corrido a la orilla, 0 afuera.
 */
function grilla(t: Tierra, paso: number, medir: (x: number, z: number) => boolean) {
  const { x0, z0, x1, z1 } = t.caja;
  const nx = Math.ceil((x1 - x0) / paso) + 1,
    nz = Math.ceil((z1 - z0) / paso) + 1;
  const xs = new Float32Array(nx * nz),
    zs = new Float32Array(nx * nz);
  const dentro = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      xs[k] = x0 + i * paso;
      zs[k] = z0 + j * paso;
      dentro[k] = medir(xs[k], zs[k]) ? 1 : 0;
    }
  // los de afuera que tocan a uno de adentro se corren hasta la orilla (búsqueda binaria)
  const corridos: [number, number, number][] = [];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (dentro[k]) continue;
      let sx = 0,
        sz = 0,
        n = 0;
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const ii = i + di,
          jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= nx || jj >= nz || dentro[jj * nx + ii] !== 1) continue;
        // de (adentro) hacia (afuera)
        let ax = xs[jj * nx + ii],
          az = zs[jj * nx + ii],
          bx = xs[k],
          bz = zs[k];
        for (let it = 0; it < 7; it++) {
          const mx = (ax + bx) / 2,
            mz = (az + bz) / 2;
          if (medir(mx, mz)) (ax = mx), (az = mz);
          else (bx = mx), (bz = mz);
        }
        sx += ax;
        sz += az;
        n++;
      }
      if (n) corridos.push([k, sx / n, sz / n]);
    }
  for (const [k, x, z] of corridos) {
    xs[k] = x;
    zs[k] = z;
    dentro[k] = 2;
  }
  return { nx, nz, xs, zs, dentro };
}

/**
 * Parte una malla en trozos de `largo` metros a lo largo del nivel (comparten los vértices): así la
 * cámara (y la sombra) solo dibuja los trozos que ve, y no el continente entero de 400 m.
 */
function enTrozos(geo: THREE.BufferGeometry, mat: THREE.Material, largo = 36): THREE.Mesh[] {
  const pos = geo.getAttribute("position");
  const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: pos.count }, (_, i) => i);
  const grupos = new Map<number, number[]>();
  for (let i = 0; i < idx.length; i += 3) {
    const z = (pos.getZ(idx[i]) + pos.getZ(idx[i + 1]) + pos.getZ(idx[i + 2])) / 3;
    const k = Math.floor(z / largo);
    let g = grupos.get(k);
    if (!g) grupos.set(k, (g = []));
    g.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  const mallas: THREE.Mesh[] = [];
  const v = new THREE.Vector3();
  for (const lista of grupos.values()) {
    const g = new THREE.BufferGeometry();
    for (const [nombre, attr] of Object.entries(geo.attributes)) g.setAttribute(nombre, attr);
    g.setIndex(lista);
    const caja = new THREE.Box3();
    for (const i of lista) caja.expandByPoint(v.fromBufferAttribute(pos, i));
    g.boundingBox = caja;
    g.boundingSphere = caja.getBoundingSphere(new THREE.Sphere());
    mallas.push(new THREE.Mesh(g, mat));
  }
  return mallas;
}

export function crearTierra(t: Tierra, liviano: boolean): MallaTierra {
  const grupo = new THREE.Group();
  const paso = liviano ? 0.9 : 0.5;
  const g = grilla(t, paso, (x, z) => t.alturaEn(x, z) != null);
  const { nx, nz, xs, zs, dentro } = g;
  const N = nx * nz;
  // altura y suelo de cada punto (los corridos toman lo de un pelito más adentro)
  const ys = new Float32Array(N);
  const suelos: (SueloTierra | "hielo")[] = new Array(N);
  const mezclas = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    if (!dentro[k]) continue;
    let s = t.sondear(xs[k], zs[k]);
    if (!s) {
      // un corrido justo en la orilla: busca el suelo al lado
      for (const [a, b] of [
        [0.05, 0],
        [-0.05, 0],
        [0, 0.05],
        [0, -0.05],
      ]) {
        s = t.sondear(xs[k] + a, zs[k] + b);
        if (s) break;
      }
    }
    ys[k] = s?.y ?? 0;
    suelos[k] = s?.hielo ? "hielo" : s?.suelo ?? "pasto";
    mezclas[k] = s?.mezcla ?? 1;
  }

  /* -------------------- arriba: el suelo -------------------- */
  const indice = new Int32Array(N).fill(-1);
  const pos: number[] = [];
  const col: number[] = [];
  const centro = new THREE.Color(tema.pasto.centro),
    orilla = new THREE.Color(tema.pasto.orilla),
    lado = new THREE.Color(tema.pasto.lado);
  const roca = new THREE.Color(tema.roca.piedra).lerp(new THREE.Color(tema.roca.crema), 0.4);
  const hielo = new THREE.Color(0xe3f4ff);
  const c = new THREE.Color();
  const suelo = new THREE.Color();
  const empinado = (i: number, j: number) => {
    const k = j * nx + i;
    let m = 0;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const ii = i + di,
        jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const kk = jj * nx + ii;
      if (dentro[kk]) m = Math.max(m, Math.abs(ys[kk] - ys[k]) / paso);
    }
    return m;
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (!dentro[k]) continue;
      indice[k] = pos.length / 3;
      const x = xs[k],
        z = zs[k];
      pos.push(x, ys[k], z);
      const s = suelos[k];
      // dos verdes en manchas grandes, más el verde de la orilla
      const m = 0.5 + 0.5 * ruido2(x * 0.07, z * 0.07, 21);
      c.copy(centro).lerp(orilla, Math.max(0, Math.min(1, m * 0.9 - 0.15)) + 0.08 * ruido2(x * 0.5, z * 0.5, 4));
      if (dentro[k] === 2) c.lerp(lado, 0.5);
      if (s === "hielo") c.copy(hielo).lerp(new THREE.Color(0xc4e4ff), 0.5 + 0.5 * ruido2(x * 0.3, z * 0.3, 8));
      else if (s !== "pasto") {
        suelo.setHex(s === "sendero" ? colorSendero() : COLOR_SUELO[s]);
        if (s === "sendero") suelo.lerp(new THREE.Color(tema.roca.crema), 0.2);
        else if (s === "piedra") suelo.lerp(new THREE.Color(tema.roca.piedra), 0.3);
        suelo.multiplyScalar(0.94 + 0.06 * ruido2(x * 0.8, z * 0.8, 6));
        // la orilla del sendero se funde con el pasto (con un borde un poco más oscuro, de tierra pisada)
        const f = mezclas[k];
        c.lerp(suelo.multiplyScalar(f < 1 ? 0.93 : 1), f * f * (3 - 2 * f));
      }
      // las paredes de los acantilados, de roca
      const e = empinado(i, j);
      if (e > 1.1) c.lerp(roca, Math.min(1, (e - 1.1) / 1.2));
      col.push(c.r, c.g, c.b);
    }
  const tris: number[] = [];
  const celda = new Uint8Array((nx - 1) * (nz - 1));
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i,
        b = a + 1,
        d = a + nx,
        e = d + 1;
      if (!dentro[a] || !dentro[b] || !dentro[d] || !dentro[e]) continue;
      if (dentro[a] === 2 && dentro[b] === 2 && dentro[d] === 2 && dentro[e] === 2) continue;
      celda[j * (nx - 1) + i] = 1;
      // la diagonal que sigue mejor el terreno
      if (Math.abs(ys[a] - ys[e]) < Math.abs(ys[b] - ys[d])) tris.push(indice[a], indice[d], indice[e], indice[a], indice[e], indice[b]);
      else tris.push(indice[a], indice[d], indice[b], indice[b], indice[d], indice[e]);
    }
  const geoArriba = new THREE.BufferGeometry();
  geoArriba.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geoArriba.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geoArriba.setIndex(tris);
  geoArriba.computeVertexNormals();
  for (const arriba of enTrozos(geoArriba, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, vertexColors: true }))) {
    arriba.receiveShadow = true;
    arriba.castShadow = !liviano;
    grupo.add(arriba);
  }

  /* -------------------- el borde: de la orilla hacia abajo -------------------- */
  const LABIO = 2.6;
  const bpos: number[] = [];
  const bcol: number[] = [];
  const musgo = new THREE.Color(tema.roca.musgo),
    piedra = new THREE.Color(tema.roca.piedra),
    tierra = new THREE.Color(tema.roca.piedra).lerp(new THREE.Color(0x8a6a58), 0.35);
  const borde = (ka: number, kb: number) => {
    // pared de a a b (mirando hacia afuera: a la derecha del recorrido de a a b)
    const ax = xs[ka],
      az = zs[ka],
      bx = xs[kb],
      bz = zs[kb];
    const ya = ys[ka],
      yb = ys[kb];
    const capas = 3;
    for (let s = 0; s < capas; s++) {
      const t0 = s / capas,
        t1 = (s + 1) / capas;
      const h0 = t0 * LABIO,
        h1 = t1 * LABIO;
      // la pared se mete un poco hacia adentro al bajar (como un alero de pasto)
      const v = [
        [ax, ya - h0, az],
        [bx, yb - h0, bz],
        [bx, yb - h1, bz],
        [ax, ya - h1, az],
      ];
      for (const idx of [0, 2, 1, 0, 3, 2]) {
        bpos.push(v[idx][0], v[idx][1], v[idx][2]);
        const tt = idx < 2 ? t0 : t1;
        c.copy(lado).lerp(tierra, Math.min(1, tt * 2.2));
        if (tt > 0.5) c.lerp(musgo.clone().lerp(piedra, 0.6), (tt - 0.5) * 2);
        bcol.push(c.r, c.g, c.b);
      }
    }
  };
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      if (!celda[j * (nx - 1) + i]) continue;
      const a = j * nx + i,
        b = a + 1,
        d = a + nx,
        e = d + 1;
      const vecina = (ii: number, jj: number) => ii >= 0 && jj >= 0 && ii < nx - 1 && jj < nz - 1 && celda[jj * (nx - 1) + ii] === 1;
      // (vista desde arriba, +x a la derecha y +z hacia abajo; la pared mira hacia afuera)
      if (!vecina(i, j - 1)) borde(b, a); // arriba (−z)
      if (!vecina(i, j + 1)) borde(d, e); // abajo (+z)
      if (!vecina(i - 1, j)) borde(a, d); // izquierda (−x)
      if (!vecina(i + 1, j)) borde(e, b); // derecha (+x)
    }
  const geoBorde = new THREE.BufferGeometry();
  geoBorde.setAttribute("position", new THREE.Float32BufferAttribute(bpos, 3));
  geoBorde.setAttribute("color", new THREE.Float32BufferAttribute(bcol, 3));
  geoBorde.computeVertexNormals();
  const matRoca = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, vertexColors: true, side: THREE.DoubleSide });
  for (const mBorde of enTrozos(geoBorde, matRoca)) {
    mBorde.receiveShadow = true;
    grupo.add(mBorde);
  }

  /* -------------------- abajo: la panza de roca -------------------- */
  {
    const pg = liviano ? 3 : 1.6;
    const h = grilla(t, pg, (x, z) => t.alturaEn(x, z) != null);
    const M = h.nx * h.nz;
    // distancia a la orilla (en celdas, con diagonales), para la hondura
    const dist = new Float32Array(M).fill(1e9);
    for (let k = 0; k < M; k++) if (h.dentro[k] !== 1) dist[k] = 0;
    const D = Math.SQRT2;
    for (let pasada = 0; pasada < 2; pasada++) {
      const ida = pasada === 0;
      for (let jj = 0; jj < h.nz; jj++)
        for (let ii = 0; ii < h.nx; ii++) {
          const j = ida ? jj : h.nz - 1 - jj,
            i = ida ? ii : h.nx - 1 - ii;
          const k = j * h.nx + i;
          if (!dist[k]) continue;
          const s = ida ? -1 : 1;
          const ver = (di: number, dj: number, w: number) => {
            const a = i + di,
              b = j + dj;
            if (a < 0 || b < 0 || a >= h.nx || b >= h.nz) return;
            dist[k] = Math.min(dist[k], dist[b * h.nx + a] + w);
          };
          ver(s, 0, 1);
          ver(0, s, 1);
          ver(s, s, D);
          ver(-s, s, D);
        }
    }
    const upos: number[] = [];
    const ucol: number[] = [];
    const uidx = new Int32Array(M).fill(-1);
    const crema = new THREE.Color(tema.roca.crema),
      hondo = new THREE.Color(tema.roca.hondo);
    let n = 0;
    for (let k = 0; k < M; k++) {
      if (!h.dentro[k]) continue;
      const x = h.xs[k],
        z = h.zs[k];
      const arribaY = t.alturaEn(x, z) ?? t.alturaEn(x + 0.06, z) ?? t.alturaEn(x - 0.06, z) ?? t.alturaEn(x, z + 0.06) ?? t.alturaEn(x, z - 0.06) ?? 0;
      const d = dist[k] * pg;
      // más honda adentro (como un cerro al revés), con bultos y alguna punta que cuelga
      const bulto = ruido2(x * 0.09, z * 0.09, 31);
      const punta = Math.max(0, ruido2(x * 0.25, z * 0.25, 37) - 0.55) * 9;
      const hondura = h.dentro[k] === 2 ? LABIO - 0.4 : LABIO - 0.4 + Math.min(26, Math.pow(d, 0.92) * 1.15) * (0.85 + 0.25 * bulto) + punta * Math.min(1, d / 5);
      uidx[k] = n++;
      const y = arribaY - hondura;
      upos.push(x, y, z);
      const tt = Math.min(1, hondura / 22);
      c.copy(musgo).lerp(piedra, Math.min(1, tt / 0.12));
      const capa = 0.5 + 0.5 * Math.sin(hondura * 1.25 + ruido2(x * 0.1, z * 0.1, 3) * 2);
      if (tt > 0.1) c.lerp(crema, capa * 0.55);
      if (tt > 0.35) c.lerp(hondo, Math.min(1, (tt - 0.35) / 0.65));
      ucol.push(c.r, c.g, c.b);
    }
    const utri: number[] = [];
    for (let j = 0; j < h.nz - 1; j++)
      for (let i = 0; i < h.nx - 1; i++) {
        const a = j * h.nx + i,
          b = a + 1,
          d = a + h.nx,
          e = d + 1;
        if (uidx[a] < 0 || uidx[b] < 0 || uidx[d] < 0 || uidx[e] < 0) continue;
        if (h.dentro[a] === 2 && h.dentro[b] === 2 && h.dentro[d] === 2 && h.dentro[e] === 2) continue;
        // mirando hacia abajo (al revés que el suelo)
        utri.push(uidx[a], uidx[e], uidx[d], uidx[a], uidx[b], uidx[e]);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(upos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(ucol, 3));
    geo.setIndex(utri);
    geo.computeVertexNormals();
    for (const panza of enTrozos(geo, matRoca)) {
      panza.receiveShadow = true;
      grupo.add(panza);
    }
  }

  /* -------------------- ríos: agua que corre y cascadas por la orilla -------------------- */
  const cascadas: Cascada[] = [];
  const aguas: THREE.Texture[] = [];
  const lava = tema.cascada === "lava";
  for (const zo of t.zonas) {
    if (zo.tipo !== "hueco" || !zo.agua) continue;
    const y = t.orillaDe(zo as Extract<ZonaTierra, { tipo: "hueco" }>) - HONDO_AGUA + 0.05;
    const muestras = recorrer(zo.puntos, 0.8);
    const ancho = zo.ancho / 2 + 1.1;
    // ¿hay tierra a algún lado del río en esta muestra?
    const conTierra = muestras.map((m) => {
      const px = -m.dz,
        pz = m.dx;
      const r = zo.ancho / 2 + 1.4;
      return t.alturaEn(m.x + px * r, m.z + pz * r) != null || t.alturaEn(m.x - px * r, m.z - pz * r) != null;
    });
    // tramos seguidos con tierra
    let i = 0;
    while (i < muestras.length) {
      if (!conTierra[i]) {
        i++;
        continue;
      }
      let f = i;
      while (f + 1 < muestras.length && conTierra[f + 1]) f++;
      const vpos: number[] = [];
      const vuv: number[] = [];
      const vidx: number[] = [];
      let largo = 0;
      for (let k = i; k <= f; k++) {
        const m = muestras[k];
        if (k > i) largo += Math.hypot(m.x - muestras[k - 1].x, m.z - muestras[k - 1].z);
        const px = -m.dz,
          pz = m.dx;
        vpos.push(m.x + px * ancho, y, m.z + pz * ancho, m.x - px * ancho, y, m.z - pz * ancho);
        vuv.push(0, largo / 6, 1, largo / 6);
        if (k > i) {
          const b = (k - i) * 2;
          vidx.push(b - 2, b - 1, b, b - 1, b + 1, b);
        }
      }
      if (f > i) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(vpos, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(vuv, 2));
        geo.setIndex(vidx);
        geo.computeVertexNormals();
        // la normal hacia arriba, venga como venga el orden
        const nor = geo.getAttribute("normal");
        for (let q = 0; q < nor.count; q++) nor.setXYZ(q, 0, 1, 0);
        const tex = texAgua().clone();
        tex.needsUpdate = true;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        aguas.push(tex);
        // agua turquesa con vetas claras que corren (o lava que brilla)
        const mat = new THREE.MeshStandardMaterial({
          color: lava ? 0xff7a2a : 0x34b8f0,
          emissive: lava ? new THREE.Color(0xff6a1a) : new THREE.Color(0xa8f0ff),
          emissiveIntensity: lava ? 1.3 : 0.75,
          emissiveMap: tex,
          roughness: 0.06,
          metalness: 0,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        });
        const agua = new THREE.Mesh(geo, mat);
        agua.receiveShadow = true;
        grupo.add(agua);
      }
      // cascadas donde el río sale por la orilla
      for (const [k, sentido] of [
        [i, -1],
        [f, 1],
      ] as const) {
        const fuera = k + sentido;
        if (fuera < 0 || fuera >= muestras.length) continue;
        const m = muestras[k];
        const afuera = new THREE.Vector3(m.dx * sentido, 0, m.dz * sentido);
        const cas = new Cascada(m.x + afuera.x * 0.6, y, m.z + afuera.z * 0.6, afuera, zo.ancho + 0.6, 20);
        cascadas.push(cas);
        grupo.add(cas.grupo);
      }
      i = f + 1;
    }
  }

  return {
    grupo,
    cascadas,
    actualizar(dt: number) {
      for (const a of aguas) a.offset.y -= dt * 0.35;
    },
  };
}

/**
 * Los árboles de adorno de los bosques: muchos, todos instanciados (unas pocas variantes de árbol
 * repetidas, cada uno con su tamaño y giro). No se sacuden ni dan monedas; solo chocan con el tronco.
 */
export function crearArboleda(puntos: { x: number; y: number; z: number }[], liviano: boolean): THREE.Group {
  const grupo = new THREE.Group();
  if (!puntos.length) return grupo;
  const VARIANTES = 4;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const arribaV = new THREE.Vector3(0, 1, 0);
  // por variante y por trozo del nivel (así la cámara solo dibuja los bosques que ve)
  const protos = Array.from({ length: VARIANTES }, (_, v) => {
    const p = arbol(17.3 + v * 9.1, true);
    p.updateMatrixWorld(true);
    return p;
  });
  const trozos = new Map<string, { x: number; y: number; z: number }[]>();
  puntos.forEach((p, i) => {
    const clave = `${i % VARIANTES}|${Math.floor(p.z / 36)}`;
    let l = trozos.get(clave);
    if (!l) trozos.set(clave, (l = []));
    l.push(p);
  });
  for (const [clave, mios] of trozos) {
    const proto = protos[Number(clave.split("|")[0])];
    proto.traverse((o) => {
      const malla = o as THREE.Mesh;
      if (!malla.isMesh) return;
      const local = malla.matrixWorld.clone();
      const im = new THREE.InstancedMesh(malla.geometry, malla.material, mios.length);
      mios.forEach((p, i) => {
        const k = Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453;
        const f = k - Math.floor(k);
        q.setFromAxisAngle(arribaV, f * Math.PI * 2);
        s.setScalar(0.85 + f * 0.45);
        m.compose(new THREE.Vector3(p.x, p.y - 0.05, p.z), q, s).multiply(local);
        im.setMatrixAt(i, m);
      });
      im.castShadow = !liviano;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      grupo.add(im);
    });
  }
  return grupo;
}
