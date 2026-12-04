/**
 * Nubes bonitas: cúmulos de dibujo animado con volumen, para todo el mapa y Cinnaria.
 *
 * Cómo se arma una nube (sin estirar nunca las bolas, que así se ven como salchichas):
 *  1. Una ENVOLVENTE con la silueta de la nube: un perfil que gira alrededor del eje vertical (cúpula
 *     para el cúmulo, columna que se angosta para la torre, cima ancha para el yunque…), con planta de
 *     óvalo y bultos grandes de ruido para que no sea simétrica.
 *  2. Bolas grandes sobre esa envolvente (más grandes arriba) y bolitas más chicas encima: el «coliflor».
 *  3. Bultitos de ruido en la superficie y la base cortada plana.
 *  4. OCLUSIÓN horneada por vértice: donde una bola se mete en otra queda un pliegue más oscuro. Es lo que
 *     separa cada bulto y da volumen.
 * Las geometrías se arman una sola vez por (forma, variante, proporción) y se reutilizan. Todas miden 2 de
 * ancho, están centradas y empiezan en y = 0; se escalan IGUAL en los tres ejes.
 *
 * La luz es un shader propio: arriba blanco cálido, la sombra azul lila, un terminador suave (como
 * pintado), los pliegues oscuros, el cielo que rebota en la sombra y el borde que brilla a contraluz.
 * Recibe las SOMBRAS del sol (la de Cinnaria sobre el mar de nubes, la de una nube sobre otra) y lleva la
 * neblina del mapa. Para desaparecer se disuelve con un tramado.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* ---- ruido 3D chiquito ---- */
function h3(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function ruido3(x: number, y: number, z: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  const fx = x - ix,
    fy = y - iy,
    fz = z - iz;
  const u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => h3(ix + dx, iy + dy, iz + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

/**
 * Formas:
 *  - «plana»: cúmulo de buen tiempo (cúpula con base plana);
 *  - «alta»: torre de nube (cúmulo que sube y se angosta);
 *  - «yunque»: cumulonimbo cuya cima se abre ancha, como yunque;
 *  - «redonda»: copo redondo que flota solo (sin base plana);
 *  - «banco»: banco de nubes largo y bajo (bolas chicas, nunca estiradas).
 */
export type FormaNube = "plana" | "alta" | "yunque" | "redonda" | "banco";
export type DetalleNube = "bajo" | "medio" | "alto";

/** Proporción alto/ancho por defecto y límites de cada forma. */
const PROP: Record<FormaNube, [number, number, number]> = {
  plana: [0.55, 0.3, 0.9],
  alta: [1.4, 0.9, 2.2],
  yunque: [1.5, 1.1, 2.2],
  redonda: [0.75, 0.55, 1],
  banco: [0.25, 0.16, 0.4],
};
/** Fondo/ancho por defecto de cada forma. */
const FONDO: Record<FormaNube, number> = { plana: 0.65, alta: 0.8, yunque: 0.75, redonda: 0.85, banco: 0.35 };

/** Perfil de la envolvente: radio (relativo) a la altura relativa t (0 abajo … 1 arriba). */
function perfil(forma: FormaNube, t: number): number {
  const cupula = (u: number) => Math.pow(Math.max(0, 1 - Math.pow(u, 2.2)), 0.5);
  switch (forma) {
    case "plana":
    case "banco":
      return cupula(t);
    case "redonda":
      return Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2)));
    case "alta":
      // base ancha, cuello que se angosta y una cabeza redonda
      if (t < 0.25) return 1 - t * 0.4;
      if (t < 0.75) return 0.9 - (t - 0.25) * 0.36;
      return 0.72 * cupula((t - 0.75) / 0.25);
    case "yunque":
      if (t < 0.2) return 1 - t * 0.5;
      if (t < 0.7) return 0.9 - (t - 0.2) * 0.7;
      if (t < 0.86) return 0.55 + ((t - 0.7) / 0.16) * 0.85; // la cima se abre
      return 1.4 * cupula((t - 0.86) / 0.14) * 0.95 + 0.05;
  }
}

interface Bola {
  c: THREE.Vector3;
  r: number;
}

/** Arma las bolas de una nube de ancho 2 (x de -1 a 1), alto 2·prop y fondo 2·fondo. */
function bolasDe(forma: FormaNube, prop: number, fondo: number, rnd: () => number, cuantas: number): Bola[] {
  const H = 2 * prop,
    B = fondo;
  let maxP = 0;
  for (let i = 0; i <= 64; i++) maxP = Math.max(maxP, perfil(forma, i / 64));
  // la curva del perfil en el plano (radio, altura), con su largo acumulado × radio (para repartir por área)
  const pasos = 96;
  const curva: { R: number; y: number; nR: number; ny: number; peso: number }[] = [];
  let total = 0;
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos;
    const R = perfil(forma, t) / maxP;
    const t2 = Math.min(1, t + 1 / pasos),
      t1 = Math.max(0, t - 1 / pasos);
    const dR = (perfil(forma, t2) - perfil(forma, t1)) / maxP,
      dy = (t2 - t1) * H;
    const largo = Math.hypot(dR, dy) || 1e-6;
    total += Math.max(0.02, R) * largo;
    curva.push({ R, y: t * H, nR: dy / largo, ny: -dR / largo, peso: total });
  }
  // tamaño base de las bolas: según cuánta superficie hay y cuántas bolas queremos
  const area = total * Math.PI * 2 * (0.5 + B * 0.5);
  const R0 = Math.sqrt(((area / cuantas) * 1.15) / Math.PI);
  const sem = rnd() * 50;
  const bolas: Bola[] = [];
  const punto = (grande: boolean) => {
    const u = rnd() * total;
    let k = 0;
    while (k < curva.length - 1 && curva[k].peso < u) k++;
    const p = curva[k];
    const th = rnd() * Math.PI * 2;
    const cx = Math.cos(th),
      sz = Math.sin(th);
    // planta de óvalo: el fondo es B veces el ancho
    const s = new THREE.Vector3(p.R * cx, p.y, p.R * sz * B);
    const n = new THREE.Vector3(p.nR * cx, p.ny, (p.nR * sz) / Math.max(0.2, B)).normalize();
    // bultos grandes: zonas donde la nube se infla (torreones) y otras más bajas
    const bulto = ruido3(s.x * 1.4 + sem, s.y * 1.4, s.z * 1.4);
    const arriba = Math.max(0, n.y);
    const r = R0 * (grande ? 1.05 + rnd() * 0.45 : 0.6 + rnd() * 0.25) * (0.65 + bulto * 0.8) * (0.85 + arriba * 0.3);
    // la bola queda metida en la envolvente; las grandes de los bultos sobresalen más
    const dentro = grande ? 0.7 - (bulto - 0.5) * 0.6 : 0.3;
    const c = s.addScaledVector(n, -r * dentro);
    if (forma !== "redonda" && c.y < -r * 0.4) c.y = -r * 0.4;
    bolas.push({ c, r });
  };
  const grandes = Math.round(cuantas * 0.8);
  for (let i = 0; i < grandes; i++) punto(true);
  for (let i = grandes; i < cuantas; i++) punto(false);
  // relleno: unas pocas bolas adentro para que nunca se vea un hueco
  for (let i = 0; i < Math.max(2, Math.round(cuantas * 0.06)); i++) {
    const t = 0.25 + rnd() * 0.45;
    const R = (perfil(forma, t) / maxP) * 0.55;
    bolas.push({ c: new THREE.Vector3((rnd() - 0.5) * R, t * H, (rnd() - 0.5) * R * B), r: R * 0.9 + R0 * 0.6 });
  }
  return bolas;
}

const cache = new Map<string, THREE.BufferGeometry>();
const redondear = (x: number, paso: number) => Math.round(x / paso) * paso;

/**
 * Geometría de una nube de ancho 2, centrada y con la base en y = 0.
 * `prop` es el alto/ancho (si no se da, el de la forma) y `fondo` el fondo/ancho.
 */
export function geoCumulo(variante: number, forma: FormaNube = "plana", detalle: DetalleNube = "alto", prop?: number, fondo?: number): THREE.BufferGeometry {
  const [p0, pMin, pMax] = PROP[forma];
  const pr = redondear(THREE.MathUtils.clamp(prop ?? p0, pMin, pMax), 0.05);
  const fo = redondear(THREE.MathUtils.clamp(fondo ?? FONDO[forma], 0.2, 1), 0.05);
  const v = ((variante % 6) + 6) % 6;
  const clave = `${forma}-${v}-${detalle}-${pr.toFixed(2)}-${fo.toFixed(2)}`;
  const ya = cache.get(clave);
  if (ya) return ya;
  let s = 7 + v * 7919 + Math.round(pr * 100) * 31 + forma.length * 101;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) rnd();
  const [ws, hs] = detalle === "alto" ? [22, 15] : detalle === "medio" ? [15, 10] : [10, 7];
  // cuántas bolas: más en las formas grandes, menos con poco detalle
  const base = forma === "alta" || forma === "yunque" ? 84 : forma === "banco" ? 34 : forma === "redonda" ? 26 : 38;
  const cuantas = Math.round(base * (detalle === "bajo" ? 0.55 : detalle === "medio" ? 0.85 : 1) * (0.7 + pr * (forma === "plana" ? 0.6 : 0.2)));
  const bolas = bolasDe(forma, pr, fo, rnd, cuantas);

  // cada bola con su oclusión horneada (cuánto la tapan las vecinas) y sus bultitos
  const off = v * 13.1;
  const partes = bolas.map((b, i) => {
    const g = new THREE.SphereGeometry(b.r, ws, hs);
    g.deleteAttribute("uv");
    const pos = g.getAttribute("position");
    const nrm = g.getAttribute("normal");
    const ocl = new Float32Array(pos.count);
    const p = new THREE.Vector3(),
      n = new THREE.Vector3(),
      d = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      n.fromBufferAttribute(nrm, k);
      p.fromBufferAttribute(pos, k).add(b.c);
      // oclusión de esfera: (r/d)² · coseno hacia la vecina
      let o = 0;
      for (let j = 0; j < bolas.length; j++) {
        if (j === i) continue;
        const o2 = bolas[j];
        d.subVectors(o2.c, p);
        const dist = d.length();
        if (dist > o2.r * 3.2) continue;
        if (dist < o2.r) {
          o += 1; // este punto quedó adentro de otra bola (no se ve)
          continue;
        }
        o += ((o2.r * o2.r) / (dist * dist)) * Math.max(0, n.dot(d) / dist);
      }
      ocl[k] = 1 - Math.min(1, o * 0.6);
      // bultitos de coliflor, proporcionales al tamaño de la bola
      const a = ((ruido3(p.x * 4 + off, p.y * 4, p.z * 4) - 0.5) * 0.1 + (ruido3(p.x * 11 + off, p.y * 11, p.z * 11) - 0.5) * 0.035) * b.r;
      p.addScaledVector(n, a);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
    g.setAttribute("ocl", new THREE.BufferAttribute(ocl, 1));
    return g;
  });
  const geo = mergeGeometries(partes)!;
  const pos = geo.getAttribute("position");
  // base plana (un poco irregular), menos en el copo, que flota
  if (forma !== "redonda") {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const piso = (ruido3(x * 3 + off, 0, z * 3) - 0.5) * 0.04;
      if (y < piso) pos.setY(i, piso + (y - piso) * 0.05);
    }
  }
  // centrada, base en y = 0, ancho 2
  geo.computeBoundingBox();
  const caja = geo.boundingBox!;
  const c = caja.getCenter(new THREE.Vector3());
  const k = 2 / Math.max(0.01, caja.max.x - caja.min.x);
  geo.translate(-c.x, -caja.min.y, -c.z);
  geo.scale(k, k, k);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const maxY = geo.boundingBox!.max.y;
  const alto = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) alto[i] = pos.getY(i) / maxY;
  geo.setAttribute("alto", new THREE.BufferAttribute(alto, 1));
  cache.set(clave, geo);
  return geo;
}

export interface OpcNube {
  /** Color de la parte iluminada (blanco cálido por defecto). */
  luz?: number;
  /** Color de la sombra (azul lila por defecto). */
  sombra?: number;
  /** Cuánto se ve (1 = entera, 0 = se disolvió). */
  opacidad?: number;
}

/** Dirección del sol del mapa (la misma que usa su luz). */
export const SOL_NUBES = new THREE.Vector3(-0.55, 0.72, 0.42).normalize();

const vertice = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  #include <shadowmap_pars_vertex>
  attribute float alto;
  attribute float ocl;
  varying vec3 vN; varying vec3 vW; varying float vAlto; varying float vOcl;
  void main(){
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    #include <fog_vertex>
    vec4 w = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      w = instanceMatrix * w;
    #endif
    w = modelMatrix * w;
    vW = w.xyz;
    vN = normalize(inverseTransformDirection(transformedNormal, viewMatrix));
    vAlto = alto;
    vOcl = ocl;
  }`;

const fragmento = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  uniform vec3 sol; uniform vec3 cLuz; uniform vec3 cSombra; uniform vec3 cCielo; uniform vec3 cBorde; uniform float opacidad; uniform float brillo;
  varying vec3 vN; varying vec3 vW; varying float vAlto; varying float vOcl;
  void main(){
    // se disuelve con un tramado (así no hay problemas de transparencias)
    if (opacidad < 0.999) {
      float r = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
      if (r > opacidad) discard;
    }
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    float sombraSol = getShadowMask();
    // luz directa: terminador suave (como pintado) y la sombra que proyecta otra cosa
    float nl = dot(n, sol);
    float directa = smoothstep(-0.05, 0.42, nl) * mix(0.15, 1.0, sombraSol);
    vec3 c = mix(cSombra, cLuz, directa);
    // el cielo azul rebota en lo que mira hacia arriba y está en sombra
    c += cCielo * max(n.y, 0.0) * (1.0 - directa) * 0.25;
    // oclusión: los pliegues entre bultos y la panza de abajo, teñidos del color de la sombra
    float ao = smoothstep(0.0, 0.95, vOcl) * mix(0.7, 1.0, smoothstep(0.0, 0.35, vAlto));
    c = mix(cSombra * 0.86, c, mix(0.45, 1.0, ao));
    // el borde brilla, mucho más cuando el sol está detrás (la luz atraviesa la nube)
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    float contra = pow(max(dot(-v, sol), 0.0), 2.0);
    c += cBorde * fres * (0.15 + 0.9 * contra) * mix(0.5, 1.0, sombraSol);
    gl_FragColor = vec4(c * brillo, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** Material de nube (shader propio con sombras, neblina y disolución). Sirve para Mesh e InstancedMesh. */
export function matNube(o: OpcNube = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    fog: true,
    lights: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      THREE.UniformsLib.lights,
      {
        sol: { value: SOL_NUBES.clone() },
        cLuz: { value: new THREE.Color(o.luz ?? 0xfffaf2) },
        cSombra: { value: new THREE.Color(o.sombra ?? 0x9eabdf) },
        cCielo: { value: new THREE.Color(0x9cc4ff) },
        cBorde: { value: new THREE.Color(0xfff6f2) },
        opacidad: { value: o.opacidad ?? 1 },
        // los tonos ACES del mapa apagan el blanco: se pinta un poco «más que blanco»
        brillo: { value: 1.32 },
      },
    ]),
    vertexShader: vertice,
    fragmentShader: fragmento,
  });
}

/**
 * Una nube lista, de `ancho` × `alto` (la base queda en y = 0). La forma se arma con esa proporción;
 * nunca se estira.
 */
export function nube(variante: number, ancho: number, alto: number, o: OpcNube & { forma?: FormaNube; detalle?: DetalleNube; fondo?: number } = {}): THREE.Mesh {
  const forma = o.forma ?? "plana";
  const geo = geoCumulo(variante, forma, o.detalle ?? "alto", alto / ancho, o.fondo !== undefined ? o.fondo / ancho : undefined);
  const m = new THREE.Mesh(geo, matNube(o));
  m.scale.setScalar(ancho / 2);
  return m;
}

/**
 * Mar de nubes visto desde arriba: una alfombra continua de cúpulas sobre cúpulas (tres tamaños), con
 * los valles en sombra. Es un disco de `radio` alrededor de (0, 0, 0); recibe sombras.
 */
export function alfombraNubes(radio: number, alturaMax: number, semilla: number, o: OpcNube = {}): THREE.Mesh {
  const nR = 170,
    nT = 440;
  // cúpulas: en cada celda de la grilla un centro corrido al azar con su radio (devuelve 0…1)
  const cupula = (x: number, z: number, celda: number, sem: number) => {
    const cx = Math.floor(x / celda),
      cz = Math.floor(z / celda);
    let h = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const gx = cx + i,
          gz = cz + j;
        const px = (gx + 0.15 + h3(gx, gz, sem) * 0.7) * celda,
          pz = (gz + 0.15 + h3(gz, gx, sem + 3) * 0.7) * celda;
        const r = celda * (0.55 + h3(gx, sem, gz) * 0.4);
        const d2 = (x - px) ** 2 + (z - pz) ** 2;
        if (d2 < r * r) {
          // unión suave (sin aristas filosas donde se juntan dos cúpulas)
          const c = Math.sqrt(r * r - d2) / r;
          const k = 0.18;
          const m = Math.max(0, k - Math.abs(h - c)) / k;
          h = Math.max(h, c) + m * m * k * 0.25;
        }
      }
    return Math.min(1.05, h);
  };
  const pos: number[] = [],
    alto: number[] = [],
    ocl: number[] = [],
    idx: number[] = [];
  const C = 40; // tamaño de las cúpulas grandes
  for (let i = 0; i <= nR; i++) {
    // anillos más juntos cerca del centro
    const r = radio * Math.pow(i / nR, 1.6);
    for (let j = 0; j < nT; j++) {
      const a = (j / nT) * Math.PI * 2;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const h1 = cupula(x, z, C, semilla),
        h2 = cupula(x + 13, z - 7, C * 0.45, semilla + 11);
      const h = h1 * 0.7 + h2 * 0.3;
      // ondas grandes muy suaves para que no sea parejo
      const onda = (ruido3(x * 0.006 + semilla, 0, z * 0.006) - 0.5) * 0.5;
      pos.push(x, (h + onda) * alturaMax, z);
      alto.push(THREE.MathUtils.clamp(h, 0, 1));
      // valles: donde la cúpula grande se acaba queda en sombra
      ocl.push(THREE.MathUtils.clamp(0.1 + h1 * 0.75 + h2 * 0.3, 0, 1));
    }
  }
  for (let i = 0; i < nR; i++)
    for (let j = 0; j < nT; j++) {
      const a = i * nT + j,
        b = i * nT + ((j + 1) % nT),
        c = (i + 1) * nT + j,
        d = (i + 1) * nT + ((j + 1) % nT);
      idx.push(a, b, c, b, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("alto", new THREE.Float32BufferAttribute(alto, 1));
  geo.setAttribute("ocl", new THREE.Float32BufferAttribute(ocl, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, matNube(o));
  m.receiveShadow = true;
  return m;
}
