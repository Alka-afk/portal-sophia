/**
 * Piezas de dibujo del Reino Nublar: materiales «toon» (sombreado por escalones, como dibujo animado),
 * contorno, islas de nubes, nubes sueltas, árboles de algodón, casitas, estrellas y corazones.
 * Todo es geometría hecha aquí (sin modelos externos), salvo Cinnabot.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* ------------------------------ materiales ------------------------------ */
let gradienteCache: THREE.DataTexture | null = null;
/** Escalones de luz del sombreado toon (4 tonos). */
export function gradiente(): THREE.DataTexture {
  if (gradienteCache) return gradienteCache;
  const tonos = [118, 178, 222, 255];
  const datos = new Uint8Array(tonos.length * 4);
  tonos.forEach((v, i) => datos.set([v, v, v, 255], i * 4));
  const t = new THREE.DataTexture(datos, tonos.length, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  gradienteCache = t;
  return t;
}

const cacheToon = new Map<string, THREE.MeshToonMaterial>();
/** Material toon compartido por color (barato: se reutiliza). */
export function toon(color: number, opciones: { emisivo?: number; brillo?: number } = {}): THREE.MeshToonMaterial {
  const clave = `${color}-${opciones.emisivo ?? 0}-${opciones.brillo ?? 0}`;
  let m = cacheToon.get(clave);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: gradiente() });
    if (opciones.emisivo != null) {
      m.emissive = new THREE.Color(opciones.emisivo);
      m.emissiveIntensity = opciones.brillo ?? 0.35;
    }
    cacheToon.set(clave, m);
  }
  return m;
}
/** Material toon propio (para lo que cambia de color, como el destello al recibir un golpe). */
export function toonUnico(color: number): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color, gradientMap: gradiente(), emissive: new THREE.Color(0x000000) });
}

const cacheContorno = new Map<string, THREE.MeshBasicMaterial>();
/** Contorno de dibujo animado: la misma malla, inflada hacia afuera y dibujada por dentro. */
export function materialContorno(color = 0x5470c6, grosor = 0.03): THREE.MeshBasicMaterial {
  const clave = `${color}-${grosor}`;
  let m = cacheContorno.get(clave);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = vec3(position) + normalize(normal) * ${grosor.toFixed(4)};`);
    };
    m.customProgramCacheKey = () => `contorno-${grosor}`;
    cacheContorno.set(clave, m);
  }
  return m;
}
export function conContorno(malla: THREE.Mesh, color?: number, grosor?: number): THREE.Mesh {
  const c = new THREE.Mesh(malla.geometry, materialContorno(color, grosor));
  c.castShadow = false;
  c.receiveShadow = false;
  c.userData.contorno = true;
  malla.add(c);
  return c;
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
export function geoBolaNube(r: number, semilla: number): THREE.BufferGeometry {
  const rnd = azar(semilla);
  const partes: THREE.BufferGeometry[] = [new THREE.IcosahedronGeometry(r, 3)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd() * 0.4;
    const y = (rnd() - 0.3) * r * 0.8;
    const rr = r * (0.42 + rnd() * 0.18);
    const g = new THREE.IcosahedronGeometry(rr, 2);
    g.translate(Math.cos(a) * r * 0.78, y, Math.sin(a) * r * 0.78);
    partes.push(g);
  }
  const top = new THREE.IcosahedronGeometry(r * 0.55, 2);
  top.translate(r * 0.15, r * 0.75, 0);
  partes.push(top);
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
const COPAS = [0xffc4e1, 0xc9f2d8, 0xe2d4ff, 0xffe3b8];
/** Árbol de algodón: tronquito y copa de bolitas pastel. Mide ~3 de alto. */
export function arbol(semilla: number): THREE.Group {
  const rnd = azar(semilla);
  const g = new THREE.Group();
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 1.5, 8), toon(0xc9a7c7));
  tronco.position.y = 0.75;
  tronco.castShadow = true;
  g.add(tronco);
  const color = COPAS[Math.floor(rnd() * COPAS.length)];
  const partes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const r = 0.55 + rnd() * 0.35;
    const b = new THREE.IcosahedronGeometry(r, 2);
    const a = (i / 5) * Math.PI * 2;
    b.translate(i === 0 ? 0 : Math.cos(a) * 0.55, i === 0 ? 2.55 : 1.9 + rnd() * 0.5, i === 0 ? 0 : Math.sin(a) * 0.55);
    partes.push(b);
  }
  const copa = new THREE.Mesh(unir(partes), toon(color));
  copa.castShadow = true;
  conContorno(copa, 0x9a86c9, 0.04);
  g.add(copa);
  g.scale.setScalar(0.85 + rnd() * 0.35);
  g.userData.copa = copa;
  return g;
}

/** Casita de nube con techo redondo, puerta y ventanas. Radio ~1.6. */
export function casa(techo: number): THREE.Group {
  const g = new THREE.Group();
  const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 2.1, 24), toon(0xfdfcff));
  cuerpo.position.y = 1.05;
  cuerpo.castShadow = true;
  cuerpo.receiveShadow = true;
  conContorno(cuerpo, 0x8aa0d8, 0.035);
  g.add(cuerpo);
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(techo));
  cupula.scale.y = 0.85;
  cupula.position.y = 2.05;
  cupula.castShadow = true;
  conContorno(cupula, 0x6b7fc0, 0.035);
  g.add(cupula);
  const copete = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), toon(0xffe08a, { emisivo: 0xffd25a, brillo: 0.4 }));
  copete.position.y = 3.6;
  g.add(copete);
  const puerta = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 4, 12), toon(0x7e92d6));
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
  return lienzo(128, 64, (c) => {
    if (cerrados) {
      // parpadeo: dos rayitas con la ceja enojada
      for (const [x, lado] of [
        [36, 1],
        [92, -1],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = 6;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x - 15, 38);
        c.quadraticCurveTo(x, 44, x + 15, 38);
        c.stroke();
        c.fillStyle = color;
        c.save();
        c.translate(x, 18);
        c.rotate(lado * 0.42);
        c.fillRect(-20, -5, 40, 10);
        c.restore();
      }
      return;
    }
    for (const [x, lado] of [
      [36, 1],
      [92, -1],
    ] as const) {
      c.fillStyle = "#fff";
      c.beginPath();
      c.ellipse(x, 36, 17, 19, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x - lado * 3, 40, 9, 11, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x - lado * 6, 36, 3, 0, Math.PI * 2);
      c.fill();
      // ceja enojada
      c.fillStyle = color;
      c.save();
      c.translate(x, 14);
      c.rotate(lado * 0.42);
      c.fillRect(-20, -5, 40, 10);
      c.restore();
    }
  });
}
