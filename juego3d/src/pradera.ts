/**
 * La vegetación del Reino Nublar, toda instanciada (miles de piezas en pocas llamadas de dibujo):
 *  - pasto de hojas curvas con degradado (oscuro abajo, claro en la punta), más tupido en la orilla;
 *  - manchas de pasto de otros verdes para que el suelo no se vea plano;
 *  - margaritas y tulipanes de colores, arbustos con bayas, piedritas y hongos;
 *  - mariposas que revolotean.
 * El pasto y las flores se mecen con el viento y se apartan cuando Cinnabot pasa por encima (shader).
 */
import * as THREE from "three";
import { azar, plastico } from "./geometrias";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { tema, type Adorno } from "./tema";

export interface IslaVerde {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  forma: "elipse" | "caja";
  densidad: number;
  /** Manchas de otros verdes en el suelo (solo en islas de pasto). */
  manchas?: boolean;
  /** Suelo con relieve (tierra firme): la altura en cada punto, o null donde no va vegetación. */
  altura?: (x: number, z: number) => number | null;
  /** Cuánto pasto (multiplica la densidad; 1 por defecto). */
  pasto?: number;
  /** Cuántas flores, arbustos, piedras, hongos y adornos (multiplica; 1 por defecto). */
  decor?: number;
}
interface Libre {
  x: number;
  z: number;
  r: number;
}

/* ------------------------------ geometrías ------------------------------ */
/** Mechón de pasto: varias hojas curvas con color de la base a la punta. */
function geoMechon(hojas: number, semilla: number): THREE.BufferGeometry {
  const rnd = azar(semilla);
  const pos: number[] = [];
  const col: number[] = [];
  const nor: number[] = [];
  const base = new THREE.Color(tema.pasto.hoja);
  const punta = new THREE.Color(tema.pasto.punta);
  for (let h = 0; h < hojas; h++) {
    const ang = (h / hojas) * Math.PI * 2 + rnd() * 0.8;
    const alto = 0.2 + rnd() * 0.22;
    const ancho = 0.05 + rnd() * 0.025;
    const curva = 0.12 + rnd() * 0.16;
    const ox = Math.cos(ang) * 0.06,
      oz = Math.sin(ang) * 0.06;
    const dx = Math.cos(ang),
      dz = Math.sin(ang);
    // perpendicular (ancho de la hoja)
    const px = -dz * ancho,
      pz = dx * ancho;
    const p = (t: number, lado: number) => {
      const w = 1 - t * 0.85;
      return [ox + dx * curva * t * t + px * lado * w, alto * t, oz + dz * curva * t * t + pz * lado * w];
    };
    const segs = 3;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs,
        t1 = (i + 1) / segs;
      const a = p(t0, -1),
        b = p(t0, 1),
        c = p(t1, -1),
        d = i === segs - 1 ? [ox + dx * curva, alto, oz + dz * curva] : p(t1, 1);
      const quad = i === segs - 1 ? [a, b, d] : [a, b, d, a, d, c];
      const ts = i === segs - 1 ? [t0, t0, 1] : [t0, t0, t1, t0, t1, t1];
      quad.forEach((v, k) => {
        pos.push(...v);
        const cc = base.clone().lerp(punta, ts[k]);
        col.push(cc.r, cc.g, cc.b);
        nor.push(0, 1, 0); // normales hacia arriba: el pasto se ilumina parejo, como en los dibujos
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function unir(partes: { g: THREE.BufferGeometry; color: THREE.Color }[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  for (const { g, color } of partes) {
    const n = g.index ? g.toNonIndexed() : g;
    const p = n.getAttribute("position").array as Float32Array;
    const q = n.getAttribute("normal").array as Float32Array;
    pos.push(...p);
    nor.push(...q);
    for (let i = 0; i < p.length / 3; i++) col.push(color.r, color.g, color.b);
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  r.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  r.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return r;
}
const C = (h: number) => new THREE.Color(h);

function geoTallo(): THREE.BufferGeometry {
  const t = new THREE.CylinderGeometry(0.022, 0.03, 0.46, 5);
  t.translate(0, 0.23, 0);
  const hoja = new THREE.SphereGeometry(0.07, 6, 4);
  hoja.scale(1.6, 0.35, 0.7);
  hoja.translate(0.07, 0.14, 0);
  return unir([
    { g: t, color: C(0x5fae73) },
    { g: hoja, color: C(0x74c487) },
  ]);
}
/** Margarita: pétalos claros alrededor de un centro amarillo. */
function geoMargarita(): THREE.BufferGeometry {
  const partes: { g: THREE.BufferGeometry; color: THREE.Color }[] = [];
  for (let i = 0; i < 7; i++) {
    const p = new THREE.SphereGeometry(0.07, 6, 4);
    p.scale(1.4, 0.35, 0.6);
    p.translate(0.085, 0, 0);
    p.rotateY((i / 7) * Math.PI * 2);
    p.translate(0, 0.47, 0);
    partes.push({ g: p, color: C(0xffffff) });
  }
  const centro = new THREE.SphereGeometry(0.055, 8, 6);
  centro.scale(1, 0.6, 1);
  centro.translate(0, 0.49, 0);
  partes.push({ g: centro, color: C(0xffd84a) });
  return unir(partes);
}
/** Tulipán: copa de pétalos (el color lo pone cada instancia). */
function geoTulipan(): THREE.BufferGeometry {
  const partes: { g: THREE.BufferGeometry; color: THREE.Color }[] = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.SphereGeometry(0.075, 8, 6);
    p.scale(0.75, 1.35, 0.75);
    p.translate(0.035, 0.52, 0);
    p.rotateY((i / 3) * Math.PI * 2);
    partes.push({ g: p, color: C(0xffffff) });
  }
  return unir(partes);
}
function geoArbusto(semilla: number): THREE.BufferGeometry {
  const rnd = azar(semilla);
  const partes: { g: THREE.BufferGeometry; color: THREE.Color }[] = [];
  // mata redonda de muchas bolitas de hojas, más oscura abajo
  for (let i = 0; i < 9; i++) {
    const r = i === 0 ? 0.42 : 0.24 + rnd() * 0.12;
    const b = new THREE.IcosahedronGeometry(r, 2);
    const a = (i / 8) * Math.PI * 2 + rnd() * 0.3;
    const alto = i === 0 ? 0.42 : 0.22 + (i % 2) * 0.22;
    b.translate(i === 0 ? 0 : Math.cos(a) * 0.36, alto, i === 0 ? 0 : Math.sin(a) * 0.36);
    partes.push({ g: b, color: C(alto > 0.4 ? tema.arbusto[0] : alto > 0.3 ? tema.arbusto[1] : tema.arbusto[2]) });
  }
  for (let i = 0; i < 6; i++) {
    const baya = new THREE.SphereGeometry(0.05, 6, 4);
    const a = rnd() * Math.PI * 2;
    baya.translate(Math.cos(a) * 0.42, 0.25 + rnd() * 0.35, Math.sin(a) * 0.42);
    partes.push({ g: baya, color: C(0xff8fb8) });
  }
  return unir(partes);
}
function geoHongo(): THREE.BufferGeometry {
  const pie = new THREE.CylinderGeometry(0.05, 0.07, 0.2, 8);
  pie.translate(0, 0.1, 0);
  const som = new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  som.scale(1, 0.75, 1);
  som.translate(0, 0.19, 0);
  const partes = [
    { g: pie, color: C(0xfff3e0) },
    { g: som, color: C(0xff9ec4) },
  ];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.SphereGeometry(0.03, 5, 4);
    const a = (i / 4) * Math.PI * 2 + 0.4;
    p.translate(Math.cos(a) * 0.09, 0.27, Math.sin(a) * 0.09);
    partes.push({ g: p, color: C(0xffffff) });
  }
  return unir(partes);
}

/* ------------------------------ material con viento ------------------------------ */
const uniformes = { uT: { value: 0 }, uJ: { value: new THREE.Vector3(0, -99, 0) } };
function materialViento(opc: { lado?: THREE.Side; fuerza?: number; aparta?: boolean; follaje?: boolean } = {}): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, side: opc.lado ?? THREE.FrontSide });
  if (opc.follaje) mat.roughness = 0.5;
  const fuerza = (opc.fuerza ?? 1).toFixed(2);
  const aparta = opc.aparta === false ? "0.0" : "1.0";
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = uniformes.uT;
    s.uniforms.uJ = uniformes.uJ;
    s.vertexShader =
      "uniform float uT;\nuniform vec3 uJ;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        /* glsl */ `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 mundo = modelMatrix * mvPosition;
        float alto = max(0.0, transformed.y) * ${fuerza};
        // ráfagas que recorren la pradera como olas (se ven pasar) + el temblor de cada hoja
        float rafaga = pow(sin(uT * 0.9 + mundo.x * 0.11 - mundo.z * 0.07) * 0.5 + 0.5, 3.0);
        float viento = (sin(uT * 2.6 + mundo.x * 0.6 + mundo.z * 0.45) * 0.08 + sin(uT * 5.1 + mundo.z * 1.3) * 0.025 + rafaga * 0.2) * alto;
        vec3 d = mundo.xyz - uJ;
        float dist = length(d.xz);
        float empuje = ${aparta} * smoothstep(1.2, 0.1, dist) * step(abs(d.y), 1.2) * alto * 1.1;
        vec2 hacia = dist > 0.001 ? d.xz / dist : vec2(0.0);
        mundo.x += viento + hacia.x * empuje;
        mundo.z += viento * 0.6 + hacia.y * empuje;
        mundo.y -= empuje * 0.4;
        mvPosition = viewMatrix * mundo;
        gl_Position = projectionMatrix * mvPosition;
        `,
      );
  };
  mat.customProgramCacheKey = () => `viento-${fuerza}-${aparta}-${opc.lado ?? 0}-${opc.follaje ? 1 : 0}`;
  return mat;
}

/* ------------------------------ la pradera ------------------------------ */
export class Pradera {
  readonly grupo = new THREE.Group();
  private mariposas: { g: THREE.Group; alas: THREE.Mesh[]; c: THREE.Vector3; r: number; f: number; v: number }[] = [];

  constructor(islas: IslaVerde[], libres: Libre[], liviano: boolean) {
    const rnd = azar(11);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const arriba = new THREE.Vector3(0, 1, 0);
    const esc = new THREE.Vector3();
    const color = new THREE.Color();
    type Pieza = { x: number; y: number; z: number; s: number; giro: number; color?: number; sy?: number };
    const pasto: Pieza[] = [];
    const manchas: Pieza[] = [];
    const margaritas: Pieza[] = [];
    const tulipanes: Pieza[] = [];
    const arbustos: Pieza[] = [];
    const piedras: Pieza[] = [];
    const hongos: Pieza[] = [];
    const adornos: (Pieza & { tipo: Adorno })[] = [];
    const factor = liviano ? 0.35 : 1;

    const dentro = (isla: IslaVerde, r: number, a: number) => ({
      x: isla.x + (isla.forma === "elipse" ? Math.cos(a) * r * (isla.w / 2) : (rnd() - 0.5) * isla.w * 0.92),
      z: isla.z + (isla.forma === "elipse" ? Math.sin(a) * r * (isla.d / 2) : (rnd() - 0.5) * isla.d * 0.92),
    });
    const libre = (x: number, z: number, extra = 0) => !libres.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + extra);

    // la altura del suelo en cada punto (las islas son planas; la tierra firme tiene relieve)
    const yDe = (isla: IslaVerde, x: number, z: number) => (isla.altura ? isla.altura(x, z) : isla.y);
    for (const isla of islas) {
      const area = isla.w * isla.d * (isla.forma === "elipse" ? 0.785 : 1);
      // pasto parejo en toda la isla (no solo en la orilla), en matas: unas más altas y otras bajitas
      const n = Math.round(area * 6 * Math.max(0.5, isla.densidad) * factor * tema.pastoDensidad * (isla.pasto ?? 1));
      for (let i = 0; i < n; i++) {
        const r = Math.sqrt(rnd()) * 0.96;
        const p = dentro(isla, r, rnd() * Math.PI * 2);
        const y = yDe(isla, p.x, p.z);
        if (y == null || !libre(p.x, p.z)) continue;
        const mata = rnd() < 0.18;
        pasto.push({ ...p, y, s: mata ? 1.1 + rnd() * 0.5 : 0.55 + rnd() * 0.45, giro: rnd() * 6.28, color: [0xffffff, 0xeefbe8, 0xf4ffe8, 0xfff8e8][Math.floor(rnd() * 4)] });
      }
      // (las manchas ya casi no hacen falta: la textura del pasto trae sus propias luces y sombras)
      const nm = 0;
      for (let i = 0; i < nm; i++) {
        const p = dentro(isla, Math.sqrt(rnd()) * 0.8, rnd() * Math.PI * 2);
        manchas.push({ ...p, y: isla.y + 0.012, s: 0.7 + rnd() * 1.4, sy: 0.5 + rnd() * 0.5, giro: rnd() * 6.28, color: [0x5cb83a, 0x67bf42, 0x56b038, 0x6cc546][Math.floor(rnd() * 4)] });
      }
      // flores en ramitos (como canteros): varios centros con 5–10 flores alrededor, más algunas sueltas
      const dec = isla.decor ?? 1;
      const ramos = Math.round(area * 0.045 * isla.densidad * factor * tema.floresDensidad * dec);
      for (let k = 0; k < ramos; k++) {
        const c = dentro(isla, Math.sqrt(rnd()) * 0.85, rnd() * Math.PI * 2);
        const colorRamo = tema.flores[Math.floor(rnd() * tema.flores.length)];
        const margarita = rnd() < 0.45;
        const cuantas = 5 + Math.floor(rnd() * 6);
        for (let i = 0; i < cuantas; i++) {
          const a = rnd() * Math.PI * 2,
            r = Math.sqrt(rnd()) * 0.7;
          const p = { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
          const y = yDe(isla, p.x, p.z);
          if (y == null || !libre(p.x, p.z)) continue;
          const pieza = { ...p, y, s: 0.75 + rnd() * 0.5, giro: rnd() * 6.28, color: rnd() < 0.8 ? colorRamo : 0xffffff };
          (margarita || rnd() < 0.25 ? margaritas : tulipanes).push(pieza);
        }
      }
      const nf = Math.round(area * 0.12 * isla.densidad * factor * tema.floresDensidad * dec);
      for (let i = 0; i < nf; i++) {
        const p = dentro(isla, Math.sqrt(rnd()) * 0.92, rnd() * Math.PI * 2);
        const y = yDe(isla, p.x, p.z);
        if (y == null || !libre(p.x, p.z)) continue;
        const pieza = { ...p, y, s: 0.8 + rnd() * 0.5, giro: rnd() * 6.28, color: tema.flores[Math.floor(rnd() * tema.flores.length)] };
        (rnd() < 0.5 ? margaritas : tulipanes).push(pieza);
      }
      if (isla.densidad >= 1) {
        const na = Math.round((area / 24) * dec);
        for (let i = 0; i < na; i++) {
          const p = dentro(isla, i % 3 === 0 ? Math.sqrt(rnd()) * 0.7 : 0.72 + rnd() * 0.2, rnd() * Math.PI * 2);
          // los de adentro, lejos del camino del medio (no tapan el paso)
          if (Math.abs(p.x - isla.x) < 2 && Math.hypot((p.x - isla.x) / isla.w, (p.z - isla.z) / isla.d) < 0.35) continue;
          const y = yDe(isla, p.x, p.z);
          if (y != null && libre(p.x, p.z, 0.7)) arbustos.push({ ...p, y, s: 0.9 + rnd() * 0.7, giro: rnd() * 6.28 });
        }
        const np = Math.round((area / 30) * dec);
        for (let i = 0; i < np; i++) {
          const p = dentro(isla, 0.4 + rnd() * 0.55, rnd() * Math.PI * 2);
          const y = yDe(isla, p.x, p.z);
          if (y != null && libre(p.x, p.z, 0.3)) piedras.push({ ...p, y, s: 0.12 + rnd() * 0.2, sy: 0.5 + rnd() * 0.3, giro: rnd() * 6.28 });
        }
        // adornos del tema (faroles, hongos gigantes, cristales, juncos, troncos)
        const nad = Math.round((area / (tema.pastoDensidad < 0.5 ? 28 : 45)) * dec);
        for (let i = 0; i < nad; i++) {
          const p = dentro(isla, 0.62 + rnd() * 0.3, rnd() * Math.PI * 2);
          if (Math.abs(p.x - isla.x) < 2.2 && Math.hypot((p.x - isla.x) / isla.w, (p.z - isla.z) / isla.d) < 0.4) continue;
          const y = yDe(isla, p.x, p.z);
          if (y != null && libre(p.x, p.z, 0.8)) adornos.push({ ...p, y, s: 0.85 + rnd() * 0.4, giro: rnd() * 6.28, tipo: tema.adornos[Math.floor(rnd() * tema.adornos.length)] });
        }
        const nh = Math.round((area / 55) * dec);
        for (let i = 0; i < nh; i++) {
          const p = dentro(isla, 0.5 + rnd() * 0.45, rnd() * Math.PI * 2);
          const y = yDe(isla, p.x, p.z);
          if (y != null && libre(p.x, p.z, 0.3))
            for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) hongos.push({ x: p.x + (rnd() - 0.5) * 0.5, y, z: p.z + (rnd() - 0.5) * 0.5, s: 0.7 + rnd() * 0.6, giro: rnd() * 6.28 });
        }
      }
    }

    // en trozos a lo largo del nivel (los niveles de tierra firme son largos): la cámara solo dibuja los que ve
    const instanciar = (geo: THREE.BufferGeometry, mat: THREE.Material, todas: Pieza[], plano = false, sombra = false) => {
      const trozos = new Map<number, Pieza[]>();
      for (const p of todas) {
        const k = Math.floor(p.z / 40);
        let l = trozos.get(k);
        if (!l) trozos.set(k, (l = []));
        l.push(p);
      }
      for (const piezas of trozos.values()) instanciarTrozo(geo, mat, piezas, plano, sombra);
    };
    const instanciarTrozo = (geo: THREE.BufferGeometry, mat: THREE.Material, piezas: Pieza[], plano = false, sombra = false) => {
      if (!piezas.length) return;
      const im = new THREE.InstancedMesh(geo, mat, piezas.length);
      piezas.forEach((p, i) => {
        if (plano) q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, p.giro));
        else q.setFromAxisAngle(arriba, p.giro);
        esc.set(p.s, plano ? p.s * (p.sy ?? 1) : p.s * (p.sy ?? 1), p.s);
        if (plano) esc.set(p.s, p.s * (p.sy ?? 1), 1);
        m.compose(new THREE.Vector3(p.x, p.y, p.z), q, esc);
        im.setMatrixAt(i, m);
        if (p.color != null) im.setColorAt(i, color.setHex(p.color));
      });
      im.receiveShadow = true;
      im.castShadow = sombra;
      // (con margen: el pasto se mece con el viento en el shader)
      im.computeBoundingSphere();
      if (im.boundingSphere) im.boundingSphere.radius += 1.5;
      this.grupo.add(im);
      return im;
    };

    // flecos de pasto que cuelgan por la orilla de las islas de pasto (como una alfombra que se derrama)
    const flecos: THREE.Matrix4[] = [];
    for (const isla of islas) {
      if (isla.forma !== "elipse" || isla.manchas === false) continue;
      const per = Math.PI * (isla.w + isla.d) * 0.5;
      const n = Math.round((per / 0.09) * factor);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.03;
        const ex = Math.cos(a) * (isla.w / 2),
          ez = Math.sin(a) * (isla.d / 2);
        // hacia afuera (normal de la elipse) y caído hacia abajo
        const nx = Math.cos(a) / (isla.w / 2),
          nz = Math.sin(a) / (isla.d / 2);
        const l = Math.hypot(nx, nz);
        const afuera = new THREE.Vector3(nx / l, 0, nz / l);
        const eje = new THREE.Vector3().crossVectors(arriba, afuera).normalize();
        const qq = new THREE.Quaternion().setFromAxisAngle(eje, 1.15 + rnd() * 0.9);
        qq.multiply(new THREE.Quaternion().setFromAxisAngle(arriba, rnd() * 6.28));
        const s = 0.85 + rnd() * 0.75;
        flecos.push(new THREE.Matrix4().compose(new THREE.Vector3(isla.x + ex - afuera.x * 0.05, isla.y - 0.1 - rnd() * 0.12, isla.z + ez - afuera.z * 0.05), qq, new THREE.Vector3(s, s * 1.3, s)));
      }
    }
    if (flecos.length) {
      const im = new THREE.InstancedMesh(geoMechon(6, 21), materialViento({ lado: THREE.DoubleSide, fuerza: 0.4, aparta: false }), flecos.length);
      flecos.forEach((f, i) => im.setMatrixAt(i, f));
      im.frustumCulled = false;
      im.receiveShadow = true;
      this.grupo.add(im);
    }

    // manchas (debajo de todo)
    const matMancha = new THREE.MeshStandardMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    instanciar(new THREE.CircleGeometry(1, 18), matMancha, manchas, true);
    // pasto: dos formas de mechón para que no se repita
    const matPasto = materialViento({ lado: THREE.DoubleSide });
    const mitad = Math.floor(pasto.length / 2);
    instanciar(geoMechon(6, 3), matPasto, pasto.slice(0, mitad));
    instanciar(geoMechon(5, 8), matPasto, pasto.slice(mitad));
    // flores: el tallo verde y la cabeza aparte (así el color de cada flor no tiñe el tallo)
    const matTallo = materialViento();
    const matFlor = materialViento();
    instanciar(geoTallo(), matTallo, [...margaritas, ...tulipanes].map((p) => ({ ...p, color: undefined })));
    instanciar(geoMargarita(), matFlor, margaritas.map((p) => ({ ...p, color: [0xffffff, 0xfff0f6, 0xfffbe0][Math.floor(p.giro) % 3] })));
    instanciar(geoTulipan(), matFlor, tulipanes);
    // arbustos, piedras y hongos
    const matQuieto = materialViento({ fuerza: 0.15, follaje: true });
    instanciar(geoArbusto(5), matQuieto, arbustos, false, !liviano);
    const matPiedra = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const geoPiedra = new THREE.DodecahedronGeometry(1, 0);
    geoPiedra.translate(0, 0.35, 0);
    instanciar(geoPiedra, matPiedra, piedras.map((p, i) => ({ ...p, color: [0xd9d3f0, 0xe6e0f7, 0xcfd8ee][i % 3] })), false, !liviano);
    instanciar(geoHongo(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true }), hongos, false, !liviano);

    // adornos del tema: cada tipo es un InstancedMesh con su parte que brilla (el brillo pasa el bloom)
    for (const tipo of new Set(adornos.map((a) => a.tipo))) {
      const piezasT = adornos.filter((a) => a.tipo === tipo);
      for (const [geo, mat, sombra] of geoAdorno(tipo)) instanciar(geo, mat, piezasT, false, sombra && !liviano);
    }

    // mariposas
    const alaTex = texturaAla();
    const nMar = liviano ? 6 : 14;
    const islasFlores = islas.filter((i) => i.densidad >= 1);
    for (let i = 0; i < nMar && islasFlores.length; i++) {
      const isla = islasFlores[i % islasFlores.length];
      const g = new THREE.Group();
      const alas: THREE.Mesh[] = [];
      const mat = new THREE.MeshBasicMaterial({ map: alaTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: [0xffb3d6, 0xffe27a, 0xb9e3ff, 0xd4bfff][i % 4] });
      for (const s of [-1, 1]) {
        const ala = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.2), mat);
        ala.geometry.rotateX(-Math.PI / 2); // acostada (las alas se abren hacia arriba)
        ala.geometry.translate(0.12 * s, 0, 0);
        const piv = new THREE.Group();
        piv.add(ala);
        g.add(piv);
        alas.push(ala);
      }
      g.scale.setScalar(1.1);
      this.grupo.add(g);
      const a = rnd() * Math.PI * 2;
      const cx = isla.x + Math.cos(a) * isla.w * 0.25,
        cz = isla.z + Math.sin(a) * isla.d * 0.25;
      this.mariposas.push({ g, alas, c: new THREE.Vector3(cx, (yDe(isla, cx, cz) ?? isla.y) + 0.9, cz), r: 1.2 + rnd() * 2, f: rnd() * 10, v: 0.5 + rnd() * 0.4 });
    }
  }

  actualizar(t: number, jugador: THREE.Vector3) {
    uniformes.uT.value = t;
    uniformes.uJ.value.copy(jugador);
    for (const b of this.mariposas) {
      const k = t * b.v + b.f;
      let x = b.c.x + Math.cos(k) * b.r + Math.sin(k * 2.3) * 0.4,
        z = b.c.z + Math.sin(k * 1.3) * b.r;
      let y = b.c.y + Math.sin(k * 3.1) * 0.35 + 0.3;
      // se alejan un poco si Cinnabot se acerca
      const dx = x - jugador.x,
        dz = z - jugador.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.6 && Math.abs(jugador.y - b.c.y) < 2) {
        x += (dx / (d || 1)) * (1.6 - d);
        z += (dz / (d || 1)) * (1.6 - d);
        y += (1.6 - d) * 0.6;
      }
      const ant = b.g.position.clone();
      b.g.position.set(x, y, z);
      b.g.rotation.y = Math.atan2(x - ant.x, z - ant.z);
      const aleteo = Math.sin(t * 24 + b.f) * 1.1;
      (b.alas[0].parent as THREE.Group).rotation.z = aleteo;
      (b.alas[1].parent as THREE.Group).rotation.z = -aleteo;
    }
  }
}

function texturaAla(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  x.beginPath();
  x.ellipse(32, 24, 26, 20, 0, 0, Math.PI * 2);
  x.ellipse(28, 48, 16, 13, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = "rgba(255,255,255,.55)";
  x.beginPath();
  x.arc(36, 22, 8, 0, Math.PI * 2);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------ adornos del tema ------------------------------ */
const BRILLO = (c: number, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
/** Piezas de cada adorno: [geometría, material, ¿da sombra?]. Las partes que brillan pasan el umbral del bloom. */
function geoAdorno(tipo: Adorno): [THREE.BufferGeometry, THREE.Material, boolean][] {
  switch (tipo) {
    case "farol": {
      const poste = new THREE.CylinderGeometry(0.05, 0.07, 1.5, 8);
      poste.translate(0, 0.75, 0);
      const techo = new THREE.ConeGeometry(0.24, 0.2, 8);
      techo.translate(0, 1.82, 0);
      const luz = new THREE.SphereGeometry(0.15, 12, 8);
      luz.translate(0, 1.6, 0);
      return [
        [poste, plastico(0x8a6a9a, { rugosidad: 0.5 }), true],
        [techo, plastico(0x6e5a8a, { rugosidad: 0.4 }), true],
        [luz, BRILLO(0xffd58a), false],
      ];
    }
    case "hongoGrande": {
      const pie = new THREE.CylinderGeometry(0.16, 0.24, 0.9, 12);
      pie.translate(0, 0.45, 0);
      const som = new THREE.SphereGeometry(0.62, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      som.scale(1, 0.75, 1);
      som.translate(0, 0.85, 0);
      const puntos = new THREE.SphereGeometry(0.08, 8, 6);
      const ps: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const g = puntos.clone();
        g.translate(Math.cos(a) * 0.38, 1.18, Math.sin(a) * 0.38);
        ps.push(g);
      }
      return [
        [pie, plastico(0xfff3e0, { rugosidad: 0.4 }), true],
        [som, plastico(0xff8a5c, { rugosidad: 0.3 }), true],
        [mergeGeometries(ps)!, BRILLO(0xfff2b0, 1.8), false],
      ];
    }
    case "cristales": {
      const ps: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 4; i++) {
        const g = new THREE.OctahedronGeometry(0.22 + (i % 2) * 0.1, 0);
        g.scale(0.7, 2, 0.7);
        g.rotateZ((i - 1.5) * 0.35);
        g.translate((i - 1.5) * 0.18, 0.4, (i % 2) * 0.15);
        ps.push(g);
      }
      return [[mergeGeometries(ps)!, BRILLO(tema.brillo, 1.6), false]];
    }
    case "munecoNieve": {
      const cuerpo = mergeGeometries([new THREE.SphereGeometry(0.42, 18, 12).translate(0, 0.38, 0), new THREE.SphereGeometry(0.3, 18, 12).translate(0, 0.98, 0)])!;
      const nariz = new THREE.ConeGeometry(0.06, 0.28, 8).rotateX(Math.PI / 2).translate(0, 0.98, 0.36);
      const ojos = mergeGeometries([new THREE.SphereGeometry(0.04, 6, 4).translate(-0.1, 1.06, 0.27), new THREE.SphereGeometry(0.04, 6, 4).translate(0.1, 1.06, 0.27), new THREE.SphereGeometry(0.035, 6, 4).translate(0, 0.62, 0.38), new THREE.SphereGeometry(0.035, 6, 4).translate(0, 0.45, 0.41)])!;
      const gorro = mergeGeometries([new THREE.CylinderGeometry(0.2, 0.22, 0.3, 14).translate(0, 1.36, 0), new THREE.CylinderGeometry(0.3, 0.3, 0.04, 14).translate(0, 1.22, 0)])!;
      const bufanda = new THREE.TorusGeometry(0.25, 0.06, 6, 18).rotateX(Math.PI / 2).translate(0, 0.76, 0);
      return [
        [cuerpo, plastico(0xffffff, { rugosidad: 0.7 }), true],
        [nariz, plastico(0xff8a3a), false],
        [ojos, plastico(0x2b2350), false],
        [gorro, plastico(0x5a6ad8), true],
        [bufanda, plastico(0xff6f9a), false],
      ];
    }
    case "pinito": {
      const tronco = new THREE.CylinderGeometry(0.06, 0.08, 0.3, 6).translate(0, 0.15, 0);
      const copa = mergeGeometries([new THREE.ConeGeometry(0.42, 0.7, 10).translate(0, 0.6, 0), new THREE.ConeGeometry(0.3, 0.55, 10).translate(0, 0.98, 0)])!;
      const nieve = mergeGeometries([new THREE.ConeGeometry(0.2, 0.25, 10).translate(0, 1.15, 0), new THREE.ConeGeometry(0.3, 0.12, 10).translate(0, 0.86, 0)])!;
      return [
        [tronco, plastico(0x8f6a58), false],
        [copa, plastico(tema.copas[0], { rugosidad: 0.7 }), true],
        [nieve, plastico(0xffffff, { rugosidad: 0.7 }), false],
      ];
    }
    case "banderin": {
      const palo = new THREE.CylinderGeometry(0.035, 0.04, 2, 6).translate(0, 1, 0);
      const bola = new THREE.SphereGeometry(0.07, 8, 6).translate(0, 2.03, 0);
      const tela = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.95, 0), new THREE.Vector3(0.7, 1.75, 0), new THREE.Vector3(0, 1.55, 0)]);
      tela.computeVertexNormals();
      return [
        [palo, plastico(0xf6e8da), true],
        [bola, plastico(0xffd25a, { emisivo: 0xffb020, brillo: 0.4 }), false],
        [tela, new THREE.MeshStandardMaterial({ color: 0xff6f9a, side: THREE.DoubleSide, roughness: 0.6 }), false],
      ];
    }
    case "maceta": {
      const maceta = new THREE.CylinderGeometry(0.32, 0.24, 0.42, 14).translate(0, 0.21, 0);
      const borde = new THREE.TorusGeometry(0.32, 0.05, 6, 16).rotateX(Math.PI / 2).translate(0, 0.42, 0);
      const bola = new THREE.IcosahedronGeometry(0.42, 2).translate(0, 0.82, 0);
      const flores = mergeGeometries([0, 1, 2, 3, 4].map((i) => new THREE.SphereGeometry(0.07, 6, 4).translate(Math.cos(i * 1.3) * 0.33, 0.85 + Math.sin(i * 2.1) * 0.2, Math.sin(i * 1.3) * 0.33)))!;
      return [
        [mergeGeometries([maceta, borde.toNonIndexed().index ? borde : borde])!, plastico(0xe6ad94, { rugosidad: 0.6 }), true],
        [bola, plastico(tema.arbusto[0], { rugosidad: 0.7 }), true],
        [flores, plastico(0xff8fb8), false],
      ];
    }
    case "rocaBrasa": {
      const roca = new THREE.DodecahedronGeometry(0.5, 1);
      roca.scale(1, 0.7, 1);
      roca.translate(0, 0.28, 0);
      const grieta = mergeGeometries([0, 1, 2].map((i) => new THREE.BoxGeometry(0.06, 0.04, 0.6).rotateY(i * 1.1).translate(0, 0.62, 0)))!;
      const humo = new THREE.SphereGeometry(0.09, 6, 4).translate(0.1, 0.66, 0.05);
      return [
        [roca, plastico(0x3e3036, { rugosidad: 0.9 }), true],
        [mergeGeometries([grieta, humo.toNonIndexed().index ? humo : humo])!, BRILLO(0xff6a1a, 2.4), false],
      ];
    }
    case "estrellita": {
      const palo = new THREE.CylinderGeometry(0.025, 0.03, 1.1, 5).translate(0, 0.55, 0);
      const forma = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.12 : 0.28;
        const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
        if (i === 0) forma.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else forma.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const estrella = new THREE.ExtrudeGeometry(forma, { depth: 0.08, bevelEnabled: false }).translate(0, 1.3, -0.04);
      return [
        [palo, plastico(0x9a8ad8), false],
        [estrella, BRILLO(0xfff27a, 2), false],
      ];
    }
    case "juncos": {
      const ps: THREE.BufferGeometry[] = [];
      const puntas: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 5; i++) {
        const alto = 0.9 + (i % 3) * 0.3;
        const g = new THREE.CylinderGeometry(0.025, 0.04, alto, 5);
        g.translate((i - 2) * 0.1, alto / 2, ((i * 7) % 3) * 0.08 - 0.08);
        ps.push(g);
        const p = new THREE.CapsuleGeometry(0.06, 0.22, 3, 6);
        p.translate((i - 2) * 0.1, alto, ((i * 7) % 3) * 0.08 - 0.08);
        puntas.push(p);
      }
      return [
        [mergeGeometries(ps)!, plastico(0x4fae86, { rugosidad: 0.5 }), true],
        [mergeGeometries(puntas)!, plastico(0x9a6a4f, { rugosidad: 0.6 }), true],
      ];
    }
    case "tronco": {
      const g = new THREE.CylinderGeometry(0.3, 0.32, 1.6, 14);
      g.rotateZ(Math.PI / 2);
      g.translate(0, 0.3, 0);
      const anillos = new THREE.CircleGeometry(0.28, 14);
      const a1 = anillos.clone();
      a1.rotateY(Math.PI / 2);
      a1.translate(0.81, 0.3, 0);
      const a2 = anillos.clone();
      a2.rotateY(-Math.PI / 2);
      a2.translate(-0.81, 0.3, 0);
      return [
        [g, plastico(0xa8714f, { rugosidad: 0.6 }), true],
        [mergeGeometries([a1, a2])!, plastico(0xf2cfa0, { rugosidad: 0.6 }), false],
      ];
    }
  }
}
