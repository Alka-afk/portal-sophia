/**
 * Piezas de dibujo del Reino Nublar: materiales «toon» (sombreado por escalones, como dibujo animado),
 * contorno, islas de nubes, nubes sueltas, árboles de algodón, casitas, estrellas y corazones.
 * Todo es geometría hecha aquí (sin modelos externos), salvo Cinnabot.
 */
import * as THREE from "three";
import { tema } from "./tema";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* ------------------------------ materiales ------------------------------ */
/*
 * Estilo «juguete»: plástico suave con reflejos del cielo (el mapa de entorno lo pone el motor), sin
 * contornos de dibujo animado. Las nubes usan «sheen» (brillo aterciopelado en los bordes), que las hace
 * ver esponjosas.
 */
export interface OpcMat {
  emisivo?: number;
  brillo?: number;
  /** 0 = espejo, 1 = mate. */
  rugosidad?: number;
  metal?: number;
}
const cachePlastico = new Map<string, THREE.MeshStandardMaterial>();
/** Material de plástico compartido por color (barato: se reutiliza). */
export function plastico(color: number, o: OpcMat = {}): THREE.MeshStandardMaterial {
  const clave = `${color}-${o.emisivo ?? 0}-${o.brillo ?? 0}-${o.rugosidad ?? 0.45}-${o.metal ?? 0}`;
  let m = cachePlastico.get(clave);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: o.rugosidad ?? 0.45, metalness: o.metal ?? 0 });
    if (o.emisivo != null) {
      m.emissive = new THREE.Color(o.emisivo);
      m.emissiveIntensity = o.brillo ?? 0.35;
    }
    cachePlastico.set(clave, m);
  }
  return m;
}
/** Material propio (para lo que cambia de brillo, como el destello al recibir un golpe). */
export function plasticoUnico(color: number, o: OpcMat = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: o.rugosidad ?? 0.45, metalness: o.metal ?? 0, emissive: new THREE.Color(0x000000) });
}
const cacheNube = new Map<number, THREE.MeshPhysicalMaterial>();
/** Nube esponjosa: mate, con brillo aterciopelado rosado en los bordes. */
export function nubeMat(color = 0xffffff): THREE.MeshPhysicalMaterial {
  let m = cacheNube.get(color);
  if (!m) {
    // un poquito de luz propia lila para que la sombra no se vea gris, pero muy poca:
    // si las nubes pasan el umbral del bloom, todo el cielo se vuelve una neblina blanca
    m = new THREE.MeshPhysicalMaterial({ color, roughness: 1, metalness: 0, sheen: 0.5, sheenColor: new THREE.Color(0xffe6f6), sheenRoughness: 0.6, emissive: new THREE.Color(0xd8ccff), emissiveIntensity: 0.06 });
    cacheNube.set(color, m);
  }
  return m;
}

/* ------------------------------ azar con semilla ------------------------------ */
export function azar(semilla: number) {
  let s = (Math.abs(Math.round(semilla * 1000)) % 233280) + 1;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

function unir(partes: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const listas = partes.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    // mergeGeometries pide los mismos atributos en todas
    for (const a of Object.keys(n.attributes)) if (a !== "position" && a !== "normal") n.deleteAttribute(a);
    return n;
  });
  const m = mergeGeometries(listas)!;
  partes.forEach((p) => p.dispose());
  return m;
}

/* ------------------------------ islas ------------------------------ */
/**
 * Isla de nubes con tapa: la tapa (pasto, puente, etc.) es la superficie donde se camina, lisa y fácil
 * de leer desde arriba; alrededor, bolitas de nube; abajo, una panza esponjosa que se pierde en la niebla.
 * Devuelve dos geometrías (tapa y nube) para pintarlas de colores distintos.
 */
export function geoIsla(w: number, d: number, forma: "elipse" | "caja", semilla: number, alto: number): { tapa: THREE.BufferGeometry; nube: THREE.BufferGeometry } {
  const rnd = azar(semilla);
  let tapa: THREE.BufferGeometry;
  if (forma === "elipse") {
    tapa = new THREE.CylinderGeometry(1, 0.94, 0.4, 48, 1);
    tapa.scale(w / 2, 1, d / 2);
    tapa.translate(0, -0.2, 0);
    const borde = new THREE.TorusGeometry(1, 0.2, 8, 48);
    borde.rotateX(Math.PI / 2);
    borde.scale(w / 2, 1, d / 2);
    borde.translate(0, -0.2, 0);
    tapa = unir([tapa, borde]);
  } else {
    tapa = new THREE.BoxGeometry(w, 0.4, d, 1, 1, 1);
    tapa.translate(0, -0.2, 0);
  }
  const partes: THREE.BufferGeometry[] = [];
  // bolitas por el borde (bajo la tapa, sin asomarse por encima del suelo)
  const perimetro = forma === "elipse" ? Math.PI * (w + d) * 0.5 : 2 * (w + d);
  const n = Math.max(6, Math.round(perimetro / 1.05));
  for (let i = 0; i < n; i++) {
    let x: number, z: number;
    if (forma === "elipse") {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.15;
      x = Math.cos(a) * (w / 2 - 0.05);
      z = Math.sin(a) * (d / 2 - 0.05);
    } else {
      const t = (i / n) * perimetro;
      if (t < w) (x = -w / 2 + t), (z = -d / 2);
      else if (t < w + d) (x = w / 2), (z = -d / 2 + (t - w));
      else if (t < 2 * w + d) (x = w / 2 - (t - w - d)), (z = d / 2);
      else (x = -w / 2), (z = d / 2 - (t - 2 * w - d));
    }
    const r = 0.5 + rnd() * 0.35;
    const g = new THREE.IcosahedronGeometry(r, 2);
    g.translate(x, -0.45 - r * 0.6, z);
    partes.push(g);
  }
  // panza
  const nb = Math.max(2, Math.round((w * d) / 7));
  for (let i = 0; i < nb; i++) {
    // (siempre bajo la tapa: el punto más alto de cada bolita queda bajo el suelo)
    const r = Math.min(w, d) * (0.12 + rnd() * 0.12) + 0.45;
    const g = new THREE.IcosahedronGeometry(r, 2);
    g.scale(1, 0.75, 1);
    g.translate((rnd() - 0.5) * w * 0.5, -0.5 - r * 0.8 - rnd() * alto * 0.4, (rnd() - 0.5) * d * 0.5);
    partes.push(g);
  }
  // cuerpo bajo la tapa (para que no se vea hueco desde el lado)
  const cuerpo = forma === "elipse" ? new THREE.CylinderGeometry(1, 0.7, alto, 32, 1) : new THREE.BoxGeometry(w * 0.96, alto, d * 0.96);
  if (forma === "elipse") cuerpo.scale(w / 2 - 0.1, 1, d / 2 - 0.1);
  cuerpo.translate(0, -0.35 - alto / 2, 0);
  partes.push(cuerpo);
  return { tapa, nube: unir(partes) };
}

/* ------------------------------ islas de roca ------------------------------ */
/** Ruido suave y repetible (para la roca). */
export function ruido(x: number, y: number, s: number) {
  const h = (i: number, j: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const xi = Math.floor(x),
    yi = Math.floor(y);
  const xf = x - xi,
    yf = y - yi;
  const u = xf * xf * (3 - 2 * xf),
    v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * u;
  const b = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * u;
  return (a + (b - a) * v) * 2 - 1;
}

/** Tubo que rodea una elipse (el borde redondeado del pasto). */
function tuboElipse(a: number, b: number, r: number, y: number, segs = 72, lados = 10, repU = 1): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    const cx = Math.cos(ang) * a,
      cz = Math.sin(ang) * b;
    // normal hacia afuera de la elipse
    const nx0 = Math.cos(ang) / a,
      nz0 = Math.sin(ang) / b;
    const l = Math.hypot(nx0, nz0);
    const nx = nx0 / l,
      nz = nz0 / l;
    for (let k = 0; k <= lados; k++) {
      const t = (k / lados) * Math.PI * 2;
      const ox = Math.cos(t),
        oy = Math.sin(t);
      pos.push(cx + nx * ox * r, y + oy * r, cz + nz * ox * r);
      nor.push(nx * ox, oy, nz * ox);
      uvs.push((i / segs) * Math.round(repU), (k / lados) * 0.6);
    }
  }
  for (let i = 0; i < segs; i++)
    for (let k = 0; k < lados; k++) {
      const a0 = i * (lados + 1) + k,
        b0 = (i + 1) * (lados + 1) + k;
      idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

/** Pone UV planas (x, z) / `escala` a una geometría: para el pasto que se repite parejo. */
function uvPlanas(g: THREE.BufferGeometry, escala: number) {
  const p = g.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / escala;
    uv[i * 2 + 1] = p.getZ(i) / escala;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/**
 * Isla de pasto sobre una roca flotante (como en las ilustraciones): tapa de pasto con borde redondeado y,
 * abajo, una roca en capas con salientes y piedras que termina en punta. La roca trae colores de vértice:
 * musgo verde arriba y más oscura hacia abajo (como si le llegara menos luz).
 */
export function geoIslaRoca(w: number, d: number, semilla: number, alto: number): { tapa: THREE.BufferGeometry; roca: THREE.BufferGeometry; prof: number } {
  const rnd = azar(semilla);
  const a = w / 2,
    b = d / 2;
  // tapa de pasto
  const disco = new THREE.CylinderGeometry(1, 1, 0.5, 72, 1);
  disco.scale(a - 0.28, 1, b - 0.28);
  disco.translate(0, -0.25, 0);
  disco.deleteAttribute("uv");
  uvPlanas(disco, 3);
  const borde = tuboElipse(a - 0.28, b - 0.28, 0.28, -0.25, 72, 10, Math.PI * (a + b) / 3);
  const tapa = mergeGeometries([disco.toNonIndexed(), borde.toNonIndexed()])!;
  // pasto con degradado: más claro al centro, un poco más oscuro en el borde (sin texturas)
  {
    const p = tapa.getAttribute("position");
    const col = new Float32Array(p.count * 3);
    const centro = new THREE.Color(tema.pasto.centro),
      orilla = new THREE.Color(tema.pasto.orilla),
      lado = new THREE.Color(tema.pasto.lado);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i) / a, p.getZ(i) / b);
      c.copy(centro).lerp(orilla, Math.min(1, Math.max(0, (r - 0.3) / 0.7)));
      if (p.getY(i) < -0.05) c.lerp(lado, Math.min(1, -p.getY(i) / 0.5));
      col.set([c.r, c.g, c.b], i * 3);
    }
    tapa.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }

  // roca: cono invertido con capas, deformado con ruido
  const prof = Math.max(alto * 1.5, Math.min(w, d) * 0.6) + 1;
  const cono = new THREE.CylinderGeometry(1, 1, prof, 64, 16, true);
  cono.translate(0, -prof / 2 - 0.42, 0);
  const p = cono.getAttribute("position");
  const radio = (t: number, ang: number) => {
    let r = (1 - Math.pow(t, 1.5)) * (1 + 0.05 * Math.sin(t * Math.PI));
    // capas (escalones) y bultos
    const capa = (t * 4.5 + ruido(ang * 2, 0, semilla) * 0.4) % 1;
    r *= 1 - 0.06 * (capa > 0.78 ? (capa - 0.78) / 0.22 : 0);
    r *= 1 + 0.07 * ruido(ang * 3 + semilla, t * 4, semilla) + 0.02 * ruido(ang * 8, t * 9, semilla + 3);
    return Math.max(0.02, r);
  };
  const desvio = { x: (rnd() - 0.5) * 0.25 * a, z: (rnd() - 0.5) * 0.25 * b };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const t = Math.min(1, Math.max(0, (-0.42 - p.getY(i)) / prof));
    const ang = Math.atan2(z, x);
    const r = radio(t, ang) * 0.985;
    p.setXYZ(i, Math.cos(ang) * r * (a - 0.1) + desvio.x * t * t, p.getY(i) + ruido(ang * 6, t * 9, semilla) * 0.12, Math.sin(ang) * r * (b - 0.1) + desvio.z * t * t);
  }
  cono.computeVertexNormals();
  const piezas: THREE.BufferGeometry[] = [cono.toNonIndexed()];
  // piedras que sobresalen
  const n = Math.round(6 + (w + d) * 0.35);
  for (let i = 0; i < n; i++) {
    const ang = rnd() * Math.PI * 2;
    const t = 0.06 + rnd() * 0.5;
    const r = (0.6 + rnd() * 0.9) * Math.min(1.8, Math.min(w, d) / 7);
    // esfera indexada (normales suaves: piedras redondas, no facetadas)
    const g = new THREE.SphereGeometry(r, 20, 14);
    const q = g.getAttribute("position");
    for (let k = 0; k < q.count; k++) {
      const f = 1 + ruido(q.getX(k) * 2, q.getZ(k) * 2 + q.getY(k), semilla + i) * 0.08;
      q.setXYZ(k, q.getX(k) * f, q.getY(k) * f * 0.75, q.getZ(k) * f);
    }
    g.computeVertexNormals();
    const rr = radio(t, ang) * 0.95;
    g.translate(Math.cos(ang) * rr * (a - 0.1), -0.42 - t * prof, Math.sin(ang) * rr * (b - 0.1));
    piezas.push(g.index ? g.toNonIndexed() : g);
  }
  for (const g of piezas) if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2));
  const roca = mergeGeometries(piezas)!;
  // UV: alrededor (u) y hacia abajo (v), en unidades del mundo (la textura se repite cada ~5)
  const pr = roca.getAttribute("position");
  const uv = roca.getAttribute("uv") as THREE.BufferAttribute;
  const col = new Float32Array(pr.count * 3);
  const per = Math.max(5, Math.round((Math.PI * (a + b)) / 5) * 5); // vueltas enteras de textura: sin costura
  // roca de caramelo: musgo menta arriba, capas durazno y crema, y lila hacia la punta
  const musgo = new THREE.Color(tema.roca.musgo),
    piedra = new THREE.Color(tema.roca.piedra),
    crema = new THREE.Color(tema.roca.crema),
    hondo = new THREE.Color(tema.roca.hondo);
  const c = new THREE.Color();
  for (let i = 0; i < pr.count; i++) {
    const x = pr.getX(i),
      y = pr.getY(i),
      z = pr.getZ(i);
    const ang = Math.atan2(z, x);
    uv.setXY(i, ((ang / (Math.PI * 2)) * per) / 5, y / 5);
    const t = Math.min(1, Math.max(0, (-0.42 - y) / prof));
    c.copy(musgo).lerp(piedra, Math.min(1, t / 0.08));
    // capas: franjas suaves que alternan durazno y crema
    const capa = 0.5 + 0.5 * Math.sin(t * 22 + ruido(ang * 2, 0, semilla) * 1.5);
    if (t > 0.08) c.lerp(crema, capa * 0.6);
    if (t > 0.3) c.lerp(hondo, Math.min(1, (t - 0.3) / 0.7));
    col.set([c.r, c.g, c.b], i * 3);
  }
  // costura: los triángulos que cruzan ±180° tendrían la textura estirada; se corrigen
  const vuelta = per / 5;
  for (let i = 0; i < pr.count; i += 3) {
    const us = [uv.getX(i), uv.getX(i + 1), uv.getX(i + 2)];
    if (Math.max(...us) - Math.min(...us) > vuelta / 2) for (let k = 0; k < 3; k++) if (us[k] < 0) uv.setX(i + k, us[k] + vuelta);
  }
  roca.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return { tapa, roca, prof };
}

/** Nube suelta (decoración y enemigos): bolitas en fila con copetes. */
export function geoNube(ancho: number, alto: number, semilla: number, detalle = 2): THREE.BufferGeometry {
  const rnd = azar(semilla);
  const partes: THREE.BufferGeometry[] = [];
  const n = Math.max(3, Math.round(ancho / 1.1));
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const r = alto * (0.55 + rnd() * 0.35) * (1 - Math.abs(t - 0.5) * 0.5);
    const g = new THREE.IcosahedronGeometry(r, detalle);
    g.translate((t - 0.5) * (ancho - r * 1.2), -r * 0.35 + rnd() * 0.15, (rnd() - 0.5) * alto);
    partes.push(g);
  }
  for (let i = 0; i < Math.max(1, Math.round(n / 2)); i++) {
    const r = alto * (0.45 + rnd() * 0.3);
    const g = new THREE.IcosahedronGeometry(r, detalle);
    g.translate((rnd() - 0.5) * ancho * 0.6, r * 0.25, (rnd() - 0.5) * alto * 0.6);
    partes.push(g);
  }
  return unir(partes);
}

/** Bola de nube con bultos (cuerpo de los Nubarrones). */
/**
 * Cuerpo de nube para personajes (enemigos y jefes): una panza redonda un poco aplastada con bultos de
 * distinto tamaño puestos a propósito sin simetría (uno grande arriba a un lado, otro mediano al otro, un
 * remate y bultos atrás y a los lados) y un rulito encima. La cara (adelante, al centro) queda libre.
 * La `semilla` mueve un poco cada bulto y, si es impar, da vuelta el dibujo (así no son todos iguales).
 * Mide ~2r de ancho y está centrado en el origen.
 */
export function geoBolaNube(r: number, semilla: number): THREE.BufferGeometry {
  const rnd = azar(semilla);
  const espejo = semilla % 2 ? -1 : 1;
  const j = () => (rnd() - 0.5) * 0.12;
  const cuerpo = new THREE.SphereGeometry(r, 40, 28).scale(1, 0.88, 0.94).translate(0, -0.04 * r, 0);
  const partes: THREE.BufferGeometry[] = [cuerpo];
  // [x, y, z, radio] en unidades de r
  const bultos: [number, number, number, number][] = [
    [-0.34, 0.6, 0.02, 0.6], // el grande de arriba
    [0.4, 0.5, -0.06, 0.47], // el mediano del otro lado
    [0.04, 0.9, -0.14, 0.32], // remate
    [-0.86, 0.02, 0.0, 0.42], // costado
    [0.83, -0.1, 0.06, 0.35], // el otro costado, más chico
    [0.12, 0.28, -0.62, 0.52], // atrás
    [-0.5, -0.32, -0.42, 0.4], // atrás abajo
    [0.55, -0.42, -0.25, 0.3],
  ];
  for (const [x, y, z, rr] of bultos) {
    const k = rr * (0.92 + rnd() * 0.16);
    partes.push(new THREE.SphereGeometry(r * k, 28, 18).translate((x + j()) * r * espejo, (y + j()) * r, (z + j()) * r));
  }
  // rulito encima: tres bolitas que se curvan
  [
    [0.16, 1.14, 0, 0.15],
    [0.3, 1.25, 0.02, 0.11],
    [0.38, 1.2, 0.05, 0.075],
  ].forEach(([x, y, z, rr]) => partes.push(new THREE.SphereGeometry(r * rr, 16, 10).translate(x * r * espejo, y * r, z * r)));
  return unir(partes);
}

export function geoEstrella(radio = 0.46, grosor = 0.18): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radio * 0.45 : radio;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: true, bevelThickness: grosor * 0.4, bevelSize: radio * 0.1, bevelSegments: 1 });
  g.center();
  return g;
}

export function geoCorazon(tam = 0.5): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.9);
  s.bezierCurveTo(-0.2, -0.65, -1, -0.25, -1, 0.25);
  s.bezierCurveTo(-1, 0.75, -0.4, 0.95, 0, 0.5);
  s.bezierCurveTo(0.4, 0.95, 1, 0.75, 1, 0.25);
  s.bezierCurveTo(1, -0.25, 0.2, -0.65, 0, -0.9);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.14, bevelSegments: 3, curveSegments: 16 });
  g.center();
  g.scale(tam, tam, tam);
  return g;
}

/* ------------------------------ decoración ------------------------------ */
const matsCopa = new Map<number, THREE.MeshStandardMaterial>();
let matTronco: THREE.MeshStandardMaterial | null = null;
/** Material de las copas: liso y aterciopelado (brillo «sheen» en los bordes), compartido por color. */
export function materialFollaje(color: number): THREE.MeshStandardMaterial {
  let m = matsCopa.get(color);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.7, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.4, vertexColors: true });
    matsCopa.set(color, m);
  }
  return m;
}
/** Sombrea una geometría por altura (más oscura abajo, como oclusión): colores de vértice. */
export function sombrearPorAltura(g: THREE.BufferGeometry, y0: number, y1: number, abajo = 0.5) {
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0)));
    const k = abajo + (1 - abajo) * t * t * (3 - 2 * t);
    col.set([k, k, k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

/**
 * Árbol de algodón (como en las ilustraciones): tronco café con raíces y una copa tipo coliflor de muchas
 * bolitas de hojas, más oscura abajo. Mide ~3,5 de alto. La copa queda en `userData.copa` (se anima).
 */
export function arbol(semilla: number, liviano = false): THREE.Group {
  const rnd = azar(semilla);
  const g = new THREE.Group();
  if (!matTronco || matTronco.color.getHex() !== tema.tronco) matTronco = new THREE.MeshStandardMaterial({ color: tema.tronco, roughness: 0.6 });
  if (tema.arbol === "pino") return pino(semilla, rnd);
  if (tema.arbol === "cristal") return arbolCristal(semilla, rnd);
  // tronco un poco curvo
  const tg = new THREE.CylinderGeometry(0.15, 0.27, 2, 10, 6);
  const tp = tg.getAttribute("position");
  const curva = (rnd() - 0.5) * 0.3;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i) + 1;
    tp.setX(i, tp.getX(i) + Math.sin(y * 1.4) * curva);
  }
  tg.translate(0, 1, 0);
  tg.computeVertexNormals();
  const tronco = new THREE.Mesh(tg, matTronco);
  tronco.castShadow = true;
  g.add(tronco);
  // raíces
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 6), matTronco);
    const a = (i / 4) * Math.PI * 2 + rnd() * 0.5;
    r.position.set(Math.cos(a) * 0.24, 0.1, Math.sin(a) * 0.24);
    r.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
    g.add(r);
  }
  // copa: bolita grande al centro y muchas chicas alrededor (dirección de Fibonacci)
  const cy = 2.7;
  const partes: THREE.BufferGeometry[] = [];
  const centro = new THREE.IcosahedronGeometry(0.98, liviano ? 2 : 3);
  centro.scale(1, 0.85, 1);
  centro.translate(0, cy, 0);
  partes.push(centro.toNonIndexed());
  // (los de adorno de los bosques, con menos bolitas y más simples: son muchos)
  const n = liviano ? 18 : 26;
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    if (y < -0.6) continue;
    const r = Math.sqrt(1 - y * y);
    const th = i * 2.399963 + semilla;
    const b = new THREE.IcosahedronGeometry((0.34 + rnd() * 0.2) * (liviano ? 1.15 : 1), liviano ? 1 : 2);
    b.translate(Math.cos(th) * r * 0.95, cy + y * 0.78, Math.sin(th) * r * 0.95);
    partes.push(b.toNonIndexed());
  }
  const geo = mergeGeometries(partes)!;
  sombrearPorAltura(geo, cy - 1, cy + 0.9, 0.7);
  // el color sale del número de árbol (no del azar, que con semillas parecidas repetía siempre el mismo)
  const h = Math.sin(semilla * 12.9898) * 43758.5453;
  const colorCopa = tema.copas[Math.floor((h - Math.floor(h)) * tema.copas.length)];
  const copa = new THREE.Mesh(geo, tema.arbol === "brasa" ? materialBrasa(colorCopa) : materialFollaje(colorCopa));
  copa.castShadow = true;
  // la copa gira y escala desde su centro (para la animación)
  geo.translate(0, -cy, 0);
  copa.position.y = cy;
  g.add(copa);
  g.scale.setScalar(0.85 + rnd() * 0.3);
  g.userData.copa = copa;
  return g;
}

let matPared: THREE.MeshStandardMaterial | null = null;
const matsTecho = new Map<number, THREE.MeshStandardMaterial>();
/** Casita de nube con techo redondo, puerta y ventanas. Radio ~1.6. */
export function casa(techo: number): THREE.Group {
  const g = new THREE.Group();
  matPared ??= plastico(0xfffaf4, { rugosidad: 0.5 });
  const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 2.1, 32), matPared);
  cuerpo.position.y = 1.05;
  cuerpo.castShadow = true;
  cuerpo.receiveShadow = true;
  g.add(cuerpo);
  let mt = matsTecho.get(techo);
  if (!mt) {
    mt = new THREE.MeshPhysicalMaterial({ color: techo, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
    matsTecho.set(techo, mt);
  }
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1.75, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), mt);
  cupula.scale.y = 0.85;
  cupula.position.y = 2.05;
  cupula.castShadow = true;
  g.add(cupula);
  const copete = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), plastico(0xffe08a, { emisivo: 0xffd25a, brillo: 0.4 }));
  copete.position.y = 3.6;
  g.add(copete);
  const puerta = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 4, 12), plastico(0x7e92d6));
  puerta.position.set(0, 0.62, 1.5);
  puerta.scale.z = 0.35;
  g.add(puerta);
  for (const x of [-0.85, 0.85]) {
    const v = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    v.position.set(x, 1.35, 1.3);
    v.rotation.y = x * 0.55;
    v.position.z = Math.sqrt(1.55 * 1.55 - x * x) + 0.01;
    g.add(v);
  }
  return g;
}

/* ------------------------------ texturas de canvas ------------------------------ */
function lienzo(w: number, h: number, dibujar: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  // en las pruebas (Node) no hay lienzo: una textura vacía basta
  if (typeof document === "undefined") return new THREE.CanvasTexture(undefined as unknown as HTMLCanvasElement);
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  dibujar(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function texturaMarcaX(): THREE.CanvasTexture {
  return lienzo(128, 128, (c) => {
    c.lineCap = "round";
    c.strokeStyle = "rgba(120,100,190,.9)";
    c.lineWidth = 22;
    c.beginPath();
    c.moveTo(28, 28);
    c.lineTo(100, 100);
    c.moveTo(100, 28);
    c.lineTo(28, 100);
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 8;
    c.stroke();
  });
}
export function texturaArcoiris(): THREE.CanvasTexture {
  return lienzo(64, 64, (c) => {
    const col = ["#ff8fab", "#ffc46b", "#fff07a", "#8ee6a8", "#7cc8ff", "#b9a2ff"];
    col.forEach((k, i) => {
      c.fillStyle = k;
      c.fillRect(0, (i * 64) / col.length, 64, 64 / col.length + 1);
    });
  });
}
export function texturaLetrero(): THREE.CanvasTexture {
  return lienzo(128, 96, (c) => {
    c.fillStyle = "#fff7ec";
    c.fillRect(0, 0, 128, 96);
    c.fillStyle = "#ff8fb8";
    c.beginPath();
    c.arc(64, 48, 30, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.font = "900 46px system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("!", 64, 50);
  });
}
/** Cara simple de visor (Nubotines y amigos): ojos cian brillantes sobre fondo azul noche. */
export function texturaCaritaBot(feliz = true): THREE.CanvasTexture {
  return lienzo(128, 64, (c) => {
    c.fillStyle = "#14204a";
    c.fillRect(0, 0, 128, 64);
    c.strokeStyle = c.fillStyle = "#7ff3ff";
    c.shadowColor = "#7ff3ff";
    c.shadowBlur = 10;
    c.lineWidth = 8;
    c.lineCap = "round";
    if (feliz) {
      for (const x of [38, 90]) {
        c.beginPath();
        c.moveTo(x - 12, 34);
        c.quadraticCurveTo(x, 14, x + 12, 34);
        c.stroke();
      }
    } else {
      for (const x of [38, 90]) {
        c.beginPath();
        c.ellipse(x, 30, 7, 13, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.beginPath();
    c.moveTo(56, 46);
    c.quadraticCurveTo(64, 54, 72, 46);
    c.stroke();
  });
}
/** Ojos enojados de los Nubarrones (en un plano delante de la cara). */
export function texturaOjosEnojados(color = "#2b2350", cerrados = false): THREE.CanvasTexture {
  // ojo izquierdo más grande y con la ceja más baja; el derecho más chico con la ceja levantada: pícaro, no simétrico
  const ojos: [number, number, number, number][] = [
    // x, tamaño, giro de la ceja, alto de la ceja
    [37, 1, 0.5, 13],
    [92, 0.86, -0.28, 10],
  ];
  return lienzo(128, 64, (c) => {
    c.lineCap = "round";
    if (cerrados) {
      for (const [x, k, giro, alto] of ojos) {
        c.strokeStyle = color;
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(x - 15 * k, 38);
        c.quadraticCurveTo(x, 45, x + 15 * k, 38);
        c.stroke();
        c.save();
        c.translate(x, alto + 4);
        c.rotate(giro);
        c.lineWidth = 9;
        c.beginPath();
        c.moveTo(-17 * k, 0);
        c.lineTo(17 * k, 0);
        c.stroke();
        c.restore();
      }
      return;
    }
    for (const [x, k, giro, alto] of ojos) {
      const lado = x < 64 ? 1 : -1;
      // blanco del ojo con un borde suave
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, 37, 19 * k, 21 * k, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.ellipse(x, 37, 16.5 * k, 18.5 * k, 0, 0, Math.PI * 2);
      c.fill();
      // pupila grande que mira hacia el centro y abajo, con un degradado
      const g = c.createRadialGradient(x - lado * 4, 39, 1, x - lado * 4, 42, 12 * k);
      g.addColorStop(0, "#4a3d8a");
      g.addColorStop(1, color);
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(x - lado * 4, 41, 10 * k, 12 * k, 0, 0, Math.PI * 2);
      c.fill();
      // dos brillos
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x - lado * 7, 36, 3.6 * k, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(x - lado * 1, 47, 1.7 * k, 0, Math.PI * 2);
      c.fill();
      // párpado de arriba (enojado) y ceja gruesa curvada
      c.fillStyle = color;
      c.save();
      c.translate(x, 37);
      c.beginPath();
      c.ellipse(0, -18 * k, 20 * k, 9 * k, giro * 0.6, 0, Math.PI);
      c.fill();
      c.restore();
      c.save();
      c.translate(x, alto);
      c.rotate(giro);
      c.strokeStyle = color;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(-18 * k, 3);
      c.quadraticCurveTo(0, -4, 18 * k, 2);
      c.stroke();
      c.restore();
    }
  });
}


/* ------------------------------ árboles de otros reinos ------------------------------ */
const matsArbol = new Map<string, THREE.Material>();
/** Copa de brasas (reino del volcán): brilla desde adentro. */
function materialBrasa(color: number): THREE.MeshStandardMaterial {
  const k = `brasa-${color}`;
  if (!matsArbol.has(k)) matsArbol.set(k, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.5, vertexColors: true }));
  return matsArbol.get(k) as THREE.MeshStandardMaterial;
}

/** Pino nevado: tronco y tres o cuatro pisos de ramas con nieve en las puntas. Mide ~3,8. */
function pino(semilla: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 1.2, 8), matTronco!);
  tronco.position.y = 0.6;
  tronco.castShadow = true;
  g.add(tronco);
  const pisos = 3 + Math.floor(rnd() * 2);
  const partes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < pisos; i++) {
    const k = i / pisos;
    const r = 1.25 * (1 - k * 0.72);
    const alto = 1.25 * (1 - k * 0.35);
    const c = new THREE.ConeGeometry(r, alto, 16, 3);
    // bordes ondulados
    const p = c.getAttribute("position");
    for (let j = 0; j < p.count; j++) {
      const a = Math.atan2(p.getZ(j), p.getX(j));
      const f = 1 + 0.08 * Math.sin(a * 8 + semilla);
      p.setX(j, p.getX(j) * f);
      p.setZ(j, p.getZ(j) * f);
    }
    c.translate(0, 1.2 + k * 2.3 + alto / 2, 0);
    partes.push(c.toNonIndexed());
  }
  const geo = mergeGeometries(partes)!;
  geo.computeVertexNormals();
  // nieve arriba de cada piso (los vértices que miran hacia arriba y quedan en la parte alta de su piso)
  const p = geo.getAttribute("position");
  const n = geo.getAttribute("normal");
  const col = new Float32Array(p.count * 3);
  const verde = new THREE.Color(tema.copas[Math.floor(rnd() * tema.copas.length)]),
    nieve = new THREE.Color(0xffffff),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const piso = Math.min(pisos - 1, Math.floor(((y - 1.2) / 2.3) * pisos));
    const k0 = piso / pisos;
    const base = 1.2 + k0 * 2.3;
    const alto = 1.25 * (1 - k0 * 0.35);
    const arriba = (y - base) / alto;
    c.copy(verde).multiplyScalar(0.75 + 0.35 * Math.min(1, Math.max(0, arriba)));
    if (n.getY(i) > 0.3 && arriba > 0.15) c.lerp(nieve, Math.min(1, (arriba - 0.15) * 2.5));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const k = "pino";
  if (!matsArbol.has(k)) matsArbol.set(k, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.75 }));
  // la copa se anima desde su centro, como la de los árboles de algodón
  const cy = 2.4;
  geo.translate(0, -cy, 0);
  const copa = new THREE.Mesh(geo, matsArbol.get(k)!);
  copa.position.y = cy;
  copa.castShadow = true;
  g.add(copa);
  g.scale.setScalar(0.9 + rnd() * 0.35);
  g.userData.copa = copa;
  return g;
}

/** Árbol de cristal (reino estelar): tronco torcido y una copa de cristales que brillan. */
function arbolCristal(semilla: number, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const tg = new THREE.CylinderGeometry(0.1, 0.24, 2.2, 8, 6);
  const tp = tg.getAttribute("position");
  for (let i = 0; i < tp.count; i++) tp.setX(i, tp.getX(i) + Math.sin((tp.getY(i) + 1.1) * 2) * 0.12);
  tg.translate(0, 1.1, 0);
  tg.computeVertexNormals();
  const tronco = new THREE.Mesh(tg, matTronco!);
  tronco.castShadow = true;
  g.add(tronco);
  const color = tema.copas[Math.floor(Math.abs(Math.sin(semilla * 12.9898)) * tema.copas.length) % tema.copas.length];
  const partes: THREE.BufferGeometry[] = [];
  const cy = 2.7;
  for (let i = 0; i < 9; i++) {
    const c = new THREE.OctahedronGeometry(0.28 + rnd() * 0.3, 0);
    c.scale(0.7, 1.9, 0.7);
    const dir = new THREE.Vector3((rnd() - 0.5) * 1.6, 0.6 + rnd(), (rnd() - 0.5) * 1.6).normalize();
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    c.translate(dir.x * 0.55, dir.y * 0.5 - 0.1, dir.z * 0.55);
    partes.push(c.toNonIndexed());
  }
  const k = `cristal-${color}`;
  if (!matsArbol.has(k)) matsArbol.set(k, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, roughness: 0.2, flatShading: true }));
  const copa = new THREE.Mesh(mergeGeometries(partes)!, matsArbol.get(k)!);
  copa.position.y = cy;
  copa.castShadow = true;
  g.add(copa);
  g.scale.setScalar(0.9 + rnd() * 0.3);
  g.userData.copa = copa;
  return g;
}
