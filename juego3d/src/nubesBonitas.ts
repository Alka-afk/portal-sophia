/**
 * Nubes bonitas para el mapa: cúmulos de dibujo animado.
 *  - Forma: muchas bolas de distinto tamaño, más grandes arriba al centro, con la base plana (como los
 *    cúmulos de verdad) y la superficie con bultitos de «coliflor» (ruido horneado en la geometría).
 *  - Luz (shader propio): arriba blanco cálido, abajo sombra lila suave, el lado del sol un poquito
 *    durazno, y un borde que brilla cuando el sol está detrás (la luz que atraviesa la nube). Lleva neblina.
 *  - Para que una nube desaparezca se disuelve (sin transparencias que se ordenan mal).
 * Las geometrías se arman una vez (unas pocas variantes) y se reutilizan; todas miden ~2 de ancho, ~1 de
 * fondo y empiezan en y = 0, para escalarlas a gusto.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* ---- ruido 3D chiquito (para los bultitos) ---- */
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
 * Formas de nube:
 *  - «plana»: cúmulo de buen tiempo (base plana, bultos arriba);
 *  - «alta»: torre de nube (cúmulo con pisos que suben);
 *  - «redonda»: copo redondo de algodón que flota solo (sin base plana);
 *  - «banco»: banco de nubes largo y bajo, con muchos bultitos a lo largo;
 *  - «yunque»: cumulonimbo con la cima que se abre ancha y plana, como yunque;
 *  - «lenticular»: platos lisos apilados (nube de montaña, como platillo volador);
 *  - «corazon»: corazón de nube (de frente hacia +z).
 */
export type FormaNube = "plana" | "alta" | "redonda" | "banco" | "yunque" | "lenticular" | "corazon";
export type DetalleNube = "bajo" | "medio" | "alto";
const cache = new Map<string, THREE.BufferGeometry>();
/** Las formas nuevas se miden y quedan centradas (base en y = 0); «plana» y «alta» conservan sus medidas de siempre. */
const MEDIDAS = new Map<THREE.BufferGeometry, THREE.Vector3>();

/** Bola: x, y, z, radio y, si va aplastada, su escala en cada eje. */
type Bola = [number, number, number, number, number?, number?, number?];

function bolasDe(forma: FormaNube, rnd: () => number): Bola[] {
  const bolas: Bola[] = [];
  const cumuloBase = () => {
    // fila de abajo: bolas medianas a lo ancho
    const n = 5 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const r = 0.3 + (1 - Math.abs(t) * 1.4) * 0.22 + rnd() * 0.08;
      bolas.push([t * 1.55, r * 0.55, (rnd() - 0.5) * 0.35, r]);
    }
    // fila de arriba: dos o tres bolas grandes al centro
    const m = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < m; i++) {
      const t = m === 1 ? 0 : i / (m - 1) - 0.5;
      const r = 0.42 + rnd() * 0.12;
      bolas.push([t * 0.8 + (rnd() - 0.5) * 0.15, 0.55 + r * 0.35, (rnd() - 0.5) * 0.2, r]);
    }
    // una de remate
    bolas.push([(rnd() - 0.5) * 0.3, 0.95 + rnd() * 0.1, 0, 0.32 + rnd() * 0.08]);
  };
  const pisos = (desde: number, n: number, angosta: number) => {
    for (let p = 0; p < n; p++) {
      const k = 1 - p * angosta;
      for (let i = 0; i < 3; i++) bolas.push([(i - 1) * 0.42 * k + (rnd() - 0.5) * 0.15, desde + p * 0.45 + rnd() * 0.1, (rnd() - 0.5) * 0.25, (0.4 + rnd() * 0.1) * k]);
    }
  };
  if (forma === "plana" || forma === "alta") {
    cumuloBase();
    // pisos que suben y se angostan (cumulonimbo de dibujo)
    if (forma === "alta") pisos(1.2, 4, 0.18);
  } else if (forma === "yunque") {
    cumuloBase();
    pisos(1.2, 3, 0.12);
    // la cima: un plato ancho de bolas aplastadas que se estira hacia un lado (como lo empuja el viento)
    const yC = 2.55;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rnd() * 0.3;
      const d = 0.55 + rnd() * 0.45;
      const r = 0.36 + rnd() * 0.12;
      bolas.push([Math.cos(a) * d * 1.35 + 0.25, yC + (rnd() - 0.5) * 0.12, Math.sin(a) * d * 0.7, r, 1.25, 0.5, 1]);
    }
    bolas.push([0.2, yC + 0.12, 0, 0.6, 1.6, 0.45, 1.1]);
    bolas.push([-0.1, yC - 0.25, 0, 0.5, 1, 0.7, 1]);
  } else if (forma === "redonda") {
    // una bola grande al centro rodeada de bolitas, como un copo de algodón
    bolas.push([0, 0, 0, 0.55 + rnd() * 0.08]);
    const n = 9 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const a = i * 2.399 + rnd();
      const yy = -0.45 + (i / n) * 1.25;
      const rr = Math.sqrt(Math.max(0, 1 - yy * yy * 0.8));
      const r = 0.26 + rnd() * 0.14 - Math.max(0, -yy) * 0.12;
      bolas.push([Math.cos(a) * rr * 0.5, yy * 0.45, Math.sin(a) * rr * 0.45, r]);
    }
  } else if (forma === "banco") {
    // dos filas a lo largo, con bultitos encima que suben y bajan
    const n = 10 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const hacia = 1 - Math.abs(t) * 1.2;
      const r = 0.16 + hacia * 0.12 + rnd() * 0.06;
      bolas.push([t * 2.4, r * 0.5, (rnd() - 0.5) * 0.18 + 0.12, r]);
      bolas.push([t * 2.4 + 0.1, r * 0.45, -0.18 + (rnd() - 0.5) * 0.12, r * 0.9]);
      if (rnd() < 0.7) bolas.push([t * 2.4 + (rnd() - 0.5) * 0.15, r * 0.9 + 0.08 + hacia * 0.1 * rnd(), 0, r * (0.75 + rnd() * 0.3)]);
    }
  } else if (forma === "lenticular") {
    // platos lisos apilados, cada uno más chico
    const n = 3 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const k = 1 - i * 0.22;
      bolas.push([(rnd() - 0.5) * 0.15, i * 0.26, (rnd() - 0.5) * 0.08, k, 1, 0.22, 0.72]);
    }
  } else {
    // corazón: bolitas por el borde y otras que lo rellenan
    const borde = 18;
    for (let i = 0; i < borde; i++) {
      const t = (i / borde) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3,
        y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      bolas.push([x / 17, y / 17, (rnd() - 0.5) * 0.06, 0.2 + rnd() * 0.05]);
    }
    for (const [x, y, r] of [
      [0, 0.05, 0.42],
      [-0.42, 0.3, 0.34],
      [0.42, 0.3, 0.34],
      [0, -0.4, 0.3],
      [-0.22, -0.2, 0.3],
      [0.22, -0.2, 0.3],
    ])
      bolas.push([x, y, 0, r, 1, 1, 0.75]);
  }
  return bolas;
}

/**
 * Una nube. `variante` elige el acomodo de las bolas; `forma` su tipo (ver {@link FormaNube});
 * `detalle` baja o sube la cantidad de triángulos (para los mares de nubes conviene bajo).
 */
export function geoCumulo(variante: number, forma: FormaNube = "plana", detalle: DetalleNube = "alto"): THREE.BufferGeometry {
  const clave = `${variante}-${forma}-${detalle}`;
  const ya = cache.get(clave);
  if (ya) return ya;
  let s = 1000 + variante * 7919;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const [ws, hs] = detalle === "alto" ? [30, 20] : detalle === "medio" ? [18, 12] : [12, 8];
  const bolas = bolasDe(forma, rnd);
  const partes = bolas.map(([x, y, z, r, sx = 1, sy = 1, sz = 1]) => {
    const g = new THREE.SphereGeometry(r, ws, hs);
    g.deleteAttribute("uv");
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    return g.translate(x, y, z);
  });
  const geo = mergeGeometries(partes)!;
  const p = geo.getAttribute("position");
  const nrm = geo.getAttribute("normal");
  const off = variante * 13.1;
  // los platos lenticulares son lisos; el corazón, apenas abultado
  const bulto = forma === "lenticular" ? 0.2 : forma === "corazon" ? 0.55 : 1;
  const basePlana = forma === "plana" || forma === "alta" || forma === "banco" || forma === "yunque";
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    // bultitos de coliflor (dos escalas), hacia afuera
    const b = ((ruido3(x * 6 + off, y * 6, z * 6) - 0.5) * 0.07 + (ruido3(x * 14 + off, y * 14, z * 14) - 0.5) * 0.025) * bulto;
    x += nrm.getX(i) * b;
    y += nrm.getY(i) * b;
    z += nrm.getZ(i) * b;
    // base plana (un poquito irregular)
    if (basePlana) {
      const piso = 0.04 + (ruido3(x * 3 + off, 0, z * 3) - 0.5) * 0.03;
      if (y < piso) y = piso + (y - piso) * 0.06;
    }
    p.setXYZ(i, x, y, z);
  }
  // las formas nuevas quedan centradas, con la base en y = 0, y se guardan sus medidas
  geo.computeBoundingBox();
  const caja = geo.boundingBox!;
  if (forma !== "plana" && forma !== "alta") {
    const c = caja.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -caja.min.y, -c.z);
    geo.computeBoundingBox();
    MEDIDAS.set(geo, geo.boundingBox!.getSize(new THREE.Vector3()));
  }
  geo.computeVertexNormals();
  // altura relativa (0 abajo … 1 arriba): el shader la usa para la sombra de abajo
  const minY = geo.boundingBox!.min.y,
    maxY = geo.boundingBox!.max.y;
  const alto = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) alto[i] = Math.max(0, (p.getY(i) - Math.max(0, minY)) / (maxY - Math.max(0, minY)));
  geo.setAttribute("alto", new THREE.BufferAttribute(alto, 1));
  cache.set(clave, geo);
  return geo;
}

/** Cuánto mide una geometría de nube de las formas nuevas (ancho, alto, fondo). */
export function medidasNube(geo: THREE.BufferGeometry): THREE.Vector3 | undefined {
  return MEDIDAS.get(geo);
}

export interface OpcNube {
  /** Color de la parte iluminada (blanco cálido por defecto). */
  luz?: number;
  /** Color de la sombra de abajo (lila suave por defecto). */
  sombra?: number;
  /** Cuánto se ve (1 = entera, 0 = se disolvió). */
  opacidad?: number;
}

/** Dirección del sol del mapa (la misma que usa su luz). */
const SOL = new THREE.Vector3(-0.55, 0.72, 0.42).normalize();

/** Material de nube (shader propio, con neblina y disolución). Sirve para Mesh e InstancedMesh. */
export function matNube(o: OpcNube = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        sol: { value: SOL.clone() },
        cLuz: { value: new THREE.Color(o.luz ?? 0xfffbf6) },
        cSombra: { value: new THREE.Color(o.sombra ?? 0xd0d3f4) },
        cTibio: { value: new THREE.Color(0xffe6d4) },
        opacidad: { value: o.opacidad ?? 1 },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      attribute float alto;
      varying vec3 vN; varying vec3 vW; varying float vAlto;
      void main(){
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 w = modelMatrix * p;
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * n);
        vAlto = alto;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 sol; uniform vec3 cLuz; uniform vec3 cSombra; uniform vec3 cTibio; uniform float opacidad;
      varying vec3 vN; varying vec3 vW; varying float vAlto;
      void main(){
        // se disuelve con un tramado (así no hay problemas de transparencias)
        if (opacidad < 0.999) {
          float r = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (r > opacidad) discard;
        }
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        // luz envolvente: arriba y del lado del sol claro, abajo sombra lila
        float d = dot(n, sol) * 0.5 + 0.5;
        float k = smoothstep(0.0, 0.8, d * 0.55 + vAlto * 0.5 + n.y * 0.2 + 0.05);
        vec3 c = mix(cSombra, cLuz, k);
        // el lado del sol, apenas durazno
        c = mix(c, c * cTibio, smoothstep(0.6, 1.0, d) * 0.25);
        // borde que brilla (más cuando el sol está detrás de la nube)
        float fres = pow(1.0 - max(dot(n, v), 0.0), 2.2);
        float contraluz = 0.35 + 0.65 * max(dot(-v, sol), 0.0);
        c += vec3(1.0, 0.96, 0.98) * fres * contraluz * 0.55;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** Una nube lista: nube con su material, de `ancho` × `alto` (la base queda en y = 0). */
export function nube(variante: number, ancho: number, alto: number, o: OpcNube & { forma?: FormaNube; detalle?: DetalleNube; fondo?: number } = {}): THREE.Mesh {
  const forma = o.forma ?? "plana";
  const geo = geoCumulo(variante % 8, forma, o.detalle ?? "alto");
  const m = new THREE.Mesh(geo, matNube(o));
  const tam = medidasNube(geo);
  const fondoPorDefecto = forma === "corazon" ? ancho * 0.3 : forma === "lenticular" ? ancho * 0.72 : ancho * 0.55;
  if (tam) m.scale.set(ancho / tam.x, alto / tam.y, (o.fondo ?? fondoPorDefecto) / tam.z);
  else m.scale.set(ancho / 2, alto / (forma === "alta" ? 2.9 : 1.3), (o.fondo ?? ancho * 0.55) / 1.1);
  return m;
}
