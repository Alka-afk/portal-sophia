/**
 * De qué están hechas las islas en cada reino (ver tema.ts → `isla`):
 *  - roca: la roca de caramelo de siempre (geometrias.ts);
 *  - nieve: la misma roca con nieve arriba y carámbanos que cuelgan de la orilla;
 *  - lava: roca volcánica oscura con vetas y gotas de lava que brillan;
 *  - cristal: roca violeta con racimos de cristales que brillan;
 *  - ladrillo: en vez de roca, una TORRE de ladrillos con un techo de pizarra hacia abajo y una bola dorada
 *    en la punta (como si cada isla fuera una torre del castillo que flota).
 * También están las losas de ladrillo para las plataformas sueltas del reino del castillo, y el hielo
 * resbaloso.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { azar, plastico, ruido } from "./geometrias";
import { tema } from "./tema";

const mats = new Map<string, THREE.Material>();
function mat<T extends THREE.Material>(clave: string, crear: () => T): T {
  const k = `${clave}-${tema.reino}`;
  if (!mats.has(k)) mats.set(k, crear());
  return mats.get(k) as T;
}
const brilla = (c: number, k = 2) => mat(`brilla-${c}-${k}`, () => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false }));

/** Material de ladrillos: dibuja las juntas en el shader a partir del atributo `lad` (u = alrededor, v = alto). */
export function materialLadrillo(): THREE.MeshStandardMaterial {
  return mat("ladrillo", () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, vertexColors: true });
    const mortero = new THREE.Color(tema.roca.crema);
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 lad;\nvarying vec2 vLad;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLad = lad;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vLad;").replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 b = vLad / vec2(0.95, 0.42);
          float fila = floor(b.y);
          b.x += mod(fila, 2.0) * 0.5;
          vec2 f = fract(b);
          float junta = max(1.0 - smoothstep(0.03, 0.07, min(f.x, 1.0 - f.x)), 1.0 - smoothstep(0.05, 0.11, min(f.y, 1.0 - f.y)));
          float var = fract(sin(dot(floor(b), vec2(12.9898, 78.233))) * 43758.5453);
          vec3 ladrillo = diffuseColor.rgb * (0.86 + var * 0.24);
          diffuseColor.rgb = mix(ladrillo, vec3(${mortero.r.toFixed(3)}, ${mortero.g.toFixed(3)}, ${mortero.b.toFixed(3)}), junta * 0.85);
        }`,
      );
    };
    m.customProgramCacheKey = () => "ladrillo-" + mortero.getHexString();
    return m;
  });
}

/** Pone el atributo `lad` a una geometría: alrededor de un centro (u) y hacia arriba (v). */
function ladrilloCilindro(g: THREE.BufferGeometry, radioMedio: number) {
  const p = g.getAttribute("position");
  const lad = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) lad.set([Math.atan2(p.getZ(i), p.getX(i)) * radioMedio, p.getY(i)], i * 2);
  // costura de ±180°: los triángulos que la cruzan se corrigen
  if (!g.index)
    for (let i = 0; i < p.count; i += 3) {
      const us = [lad[i * 2], lad[i * 2 + 2], lad[i * 2 + 4]];
      if (Math.max(...us) - Math.min(...us) > Math.PI * radioMedio) for (let k = 0; k < 3; k++) if (us[k] < 0) lad[(i + k) * 2] += Math.PI * 2 * radioMedio;
    }
  g.setAttribute("lad", new THREE.BufferAttribute(lad, 2));
}
function ladrilloCaja(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const lad = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const u = Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i);
    lad.set([u, p.getY(i)], i * 2);
  }
  g.setAttribute("lad", new THREE.BufferAttribute(lad, 2));
}
/** Colores de vértice para los ladrillos: ladrillo arriba y más lila hacia abajo. */
function colorAlto(g: THREE.BufferGeometry, y0: number, y1: number, arriba: number, abajo: number) {
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Color(arriba),
    b = new THREE.Color(abajo),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (y1 - p.getY(i)) / (y1 - y0)));
    c.copy(a).lerp(b, Math.pow(t, 1.4) * 0.75);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

/** La torre de ladrillos que reemplaza a la roca bajo una isla del castillo. */
export function torreLadrillo(w: number, d: number, alto: number, semilla: number): THREE.Group {
  const g = new THREE.Group();
  const a = w / 2 - 0.15,
    b = d / 2 - 0.15;
  const largo = Math.max(alto * 1.3, Math.min(w, d) * 0.45) + 0.6;
  const cuerpo = new THREE.CylinderGeometry(1, 0.94, largo, 48, 1, true);
  cuerpo.translate(0, -largo / 2 - 0.4, 0);
  cuerpo.scale(a, 1, b);
  const nc = cuerpo.toNonIndexed();
  ladrilloCilindro(nc, (a + b) / 2);
  colorAlto(nc, -largo - 0.4, -0.4, tema.roca.piedra, tema.roca.hondo);
  const torre = new THREE.Mesh(nc, materialLadrillo());
  torre.castShadow = torre.receiveShadow = true;
  // cornisa de piedra bajo el pasto
  const cornisa = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1, 0.35, 48), plastico(tema.roca.musgo, { rugosidad: 0.6 }));
  cornisa.scale.set(a, 1, b);
  cornisa.position.y = -0.55;
  cornisa.castShadow = true;
  // techo de pizarra hacia abajo con bola dorada
  const hondo = Math.min(w, d) * 0.55 + 1;
  const techo = new THREE.Mesh(new THREE.ConeGeometry(1.06, hondo, 48, 4), plastico(0x8f86c8, { rugosidad: 0.45 }));
  techo.scale.set(a, 1, b);
  techo.rotation.x = Math.PI;
  techo.position.y = -largo - 0.4 - hondo / 2;
  const bola = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), plastico(0xffd25a, { emisivo: 0xffb020, brillo: 0.4, metal: 0.4, rugosidad: 0.3 }));
  bola.position.y = -largo - 0.4 - hondo - 0.2;
  g.add(torre, cornisa, techo, bola);
  // ventanitas encendidas mirando a la cámara
  const rnd = azar(semilla);
  const nv = Math.max(1, Math.round((w + d) / 12));
  for (let i = 0; i < nv; i++) {
    const ang = Math.PI / 2 + (rnd() - 0.5) * 1.6;
    const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 3, 8), brilla(0xffd27a, 2));
    v.position.set(Math.cos(ang) * a * 0.99, -1.1 - rnd() * largo * 0.5, Math.sin(ang) * b * 0.99);
    v.lookAt(v.position.x * 2, v.position.y, v.position.z * 2);
    v.scale.z = 0.3;
    g.add(v);
  }
  return g;
}

/** Losa de ladrillos para las plataformas sueltas (nubes, ascensores) del reino del castillo. */
export function losaLadrillo(w: number, d: number, alto: number, forma: "elipse" | "caja"): THREE.Group {
  const g = new THREE.Group();
  const grosor = Math.max(0.7, alto);
  let cuerpo: THREE.BufferGeometry;
  if (forma === "caja") {
    cuerpo = new THREE.BoxGeometry(w, grosor, d).toNonIndexed();
    cuerpo.translate(0, -grosor / 2 - 0.2, 0);
    ladrilloCaja(cuerpo);
  } else {
    cuerpo = new THREE.CylinderGeometry(1, 0.85, grosor, 36).toNonIndexed();
    cuerpo.scale(w / 2, 1, d / 2);
    cuerpo.translate(0, -grosor / 2 - 0.2, 0);
    ladrilloCilindro(cuerpo, (w + d) / 4);
  }
  colorAlto(cuerpo, -grosor - 0.2, -0.2, tema.roca.piedra, tema.roca.hondo);
  const m = new THREE.Mesh(cuerpo, materialLadrillo());
  m.castShadow = m.receiveShadow = true;
  const tapa = forma === "caja" ? new THREE.BoxGeometry(w + 0.12, 0.22, d + 0.12) : new THREE.CylinderGeometry(1, 1, 0.22, 36);
  if (forma !== "caja") tapa.scale(w / 2 + 0.06, 1, d / 2 + 0.06);
  tapa.translate(0, -0.11, 0);
  const t = new THREE.Mesh(tapa, plastico(tema.plataforma.tapa, { rugosidad: 0.55 }));
  t.castShadow = t.receiveShadow = true;
  // piquito de pizarra abajo
  const pico = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.35, Math.min(w, d) * 0.6, 16), plastico(0x8f86c8, { rugosidad: 0.45 }));
  pico.rotation.x = Math.PI;
  pico.position.y = -grosor - 0.2 - Math.min(w, d) * 0.3;
  g.add(m, t, pico);
  return g;
}

/** Lo que se agrega a una isla de roca según el reino (carámbanos, brasas o cristales). */
export function extrasIsla(w: number, d: number, prof: number, semilla: number): THREE.Object3D[] {
  const rnd = azar(semilla + 5);
  const a = w / 2,
    b = d / 2;
  const salida: THREE.Object3D[] = [];
  if (tema.isla === "nieve") {
    // carámbanos que cuelgan de la orilla
    const per = Math.PI * (a + b);
    const n = Math.round(per / 0.7);
    const piezas: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rnd() * 0.2;
      const largo = 0.35 + Math.pow(rnd(), 2) * 1.5;
      const c = new THREE.ConeGeometry(0.07 + largo * 0.06, largo, 6);
      c.rotateX(Math.PI);
      c.translate(Math.cos(ang) * (a - 0.25), -0.5 - largo / 2, Math.sin(ang) * (b - 0.25));
      piezas.push(c);
    }
    const m = new THREE.Mesh(mergeGeometries(piezas)!, mat("hielo", () => new THREE.MeshStandardMaterial({ color: 0xdff4ff, emissive: 0x7fc8f0, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.9 })));
    m.castShadow = true;
    salida.push(m);
  } else if (tema.isla === "lava") {
    // vetas de lava que bajan por la roca y gotas encendidas abajo
    const vetas: THREE.BufferGeometry[] = [];
    const nv = Math.round(3 + (w + d) * 0.15);
    for (let i = 0; i < nv; i++) {
      const ang = rnd() * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 8; k++) {
        const t = 0.05 + (k / 8) * 0.75;
        const r = (1 - Math.pow(t, 1.5)) * 1.01;
        const aa = ang + ruido(t * 4, i, semilla) * 0.25;
        pts.push(new THREE.Vector3(Math.cos(aa) * r * (a - 0.1), -0.42 - t * prof, Math.sin(aa) * r * (b - 0.1)));
      }
      vetas.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.07 + rnd() * 0.06, 5, false));
    }
    const punta = new THREE.ConeGeometry(Math.min(a, b) * 0.18, prof * 0.25, 10);
    punta.rotateX(Math.PI);
    punta.translate(0, -0.42 - prof * 0.92, 0);
    vetas.push(punta);
    salida.push(new THREE.Mesh(mergeGeometries(vetas.map((v) => (v.index ? v.toNonIndexed() : v)))!, brilla(0xff6a1a, 2.3)));
  } else if (tema.isla === "cristal") {
    // racimos de cristales que salen de la roca
    const nc = Math.round(4 + (w + d) * 0.25);
    const colores = [0x9ae8ff, 0xff9ae8, 0xc8a8ff];
    const porColor: THREE.BufferGeometry[][] = [[], [], []];
    for (let i = 0; i < nc; i++) {
      const ang = rnd() * Math.PI * 2;
      const t = 0.15 + rnd() * 0.6;
      const r = (1 - Math.pow(t, 1.5)) * 0.95;
      const cx = Math.cos(ang) * r * (a - 0.1),
        cz = Math.sin(ang) * r * (b - 0.1),
        cy = -0.42 - t * prof;
      for (let k = 0; k < 3; k++) {
        const g = new THREE.OctahedronGeometry(0.25 + rnd() * 0.3, 0);
        g.scale(0.6, 2.2, 0.6);
        const dir = new THREE.Vector3(Math.cos(ang) + (rnd() - 0.5) * 0.8, (rnd() - 0.6) * 1.2, Math.sin(ang) + (rnd() - 0.5) * 0.8).normalize();
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
        g.translate(cx + dir.x * 0.3, cy + dir.y * 0.3, cz + dir.z * 0.3);
        porColor[i % 3].push(g.toNonIndexed());
      }
    }
    const tip = new THREE.OctahedronGeometry(Math.min(a, b) * 0.22, 0);
    tip.scale(0.7, 2.4, 0.7);
    tip.translate(0, -0.42 - prof * 0.95, 0);
    porColor[0].push(tip.toNonIndexed());
    porColor.forEach((gs, i) => {
      if (!gs.length) return;
      salida.push(new THREE.Mesh(mergeGeometries(gs)!, mat(`cristal-${i}`, () => new THREE.MeshStandardMaterial({ color: colores[i], emissive: colores[i], emissiveIntensity: 0.9, roughness: 0.2, flatShading: true }))));
    });
  }
  return salida;
}

/** Tapa de hielo (lago congelado): resbalosa, lisa y brillante. */
export function materialHielo(): THREE.MeshStandardMaterial {
  return mat("tapaHielo", () => new THREE.MeshStandardMaterial({ color: 0xd8f0ff, roughness: 0.08, metalness: 0.15, emissive: 0x5aa8e0, emissiveIntensity: 0.15 }));
}
