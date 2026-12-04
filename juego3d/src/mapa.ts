/**
 * El mapa del mundo en 3D: los siete reinos son islas-maqueta que flotan sobre un mar de nubes, cada una con
 * su paisaje en miniatura (pueblito, árboles gigantes, arcoíris, montañas nevadas, castillo, volcán, planeta).
 *  - Vista del mundo: la cámara mira todo desde arriba y se mece despacito. Clic en un reino descubierto →
 *    la cámara hace zoom hasta él y aparecen sus tres niveles (pedestales; el del jefe, con corona).
 *  - En el reino: clic en un nivel (o en su botón) para elegirlo y «¡Jugar!». «Ver el mundo» vuelve atrás.
 *  - Los reinos sin descubrir están tapados por nubes con un «?». Al derrotar al jefe, la próxima vez que se
 *    abre el mapa las nubes del reino nuevo se apartan y se desvanecen, y la cámara va a mostrarlo.
 * Usa su propio lienzo y renderizador (el juego se pausa mientras el mapa está abierto).
 */
import * as THREE from "three";
import { REINOS } from "./niveles";
import { caritaFeliz, crearBot } from "./objetos";
import { TEMAS, type NombreTema } from "./tema";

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

/** Dónde flota cada reino (un camino en espiral que sube). */
const SITIOS: [number, number, number][] = [
  [-18, 0, 12],
  [-4, 1, 15],
  [11, 0.5, 11],
  [19, 2, -1],
  [9, 3, -12],
  [-7, 2.5, -13],
  [-19, 4, -3],
];
/** Lugar de los tres niveles sobre cada isla. */
const NODOS: [number, number][] = [
  [-2.4, 1.6],
  [0.2, 2.6],
  [2.6, 0.6],
];

const mat = (color: number, o: { emisivo?: number; brillo?: number; rugosidad?: number; vertices?: boolean } = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: o.rugosidad ?? 0.6, emissive: o.emisivo ?? 0x000000, emissiveIntensity: o.brillo ?? 1, vertexColors: o.vertices ?? false });
const brilla = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });

/** Isla flotante: tapa de pasto y roca en punta con capas (colores del reino). */
function isla(tema: NombreTema, r: number): THREE.Group {
  const t = TEMAS[tema];
  const g = new THREE.Group();
  const tapa = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.97, 0.45, 48), mat(t.pasto.centro, { rugosidad: 0.8 }));
  tapa.position.y = -0.22;
  tapa.receiveShadow = tapa.castShadow = true;
  const prof = r * 1.5;
  const roca = new THREE.ConeGeometry(r * 0.98, prof, 48, 10);
  roca.rotateX(Math.PI);
  roca.translate(0, -0.45 - prof / 2, 0);
  const p = roca.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Color(t.roca.musgo),
    b = new THREE.Color(t.roca.piedra),
    c2 = new THREE.Color(t.roca.crema),
    d = new THREE.Color(t.roca.hondo),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = Math.min(1, Math.max(0, (-0.45 - p.getY(i)) / prof));
    const ang = Math.atan2(p.getZ(i), p.getX(i));
    const f = 1 + 0.08 * Math.sin(ang * 5 + k * 9) * (1 - k);
    p.setX(i, p.getX(i) * f);
    p.setZ(i, p.getZ(i) * f);
    c.copy(a).lerp(b, Math.min(1, k / 0.12));
    if (k > 0.12) c.lerp(c2, 0.5 + 0.5 * Math.sin(k * 20));
    if (k > 0.35) c.lerp(d, (k - 0.35) / 0.65);
    col.set([c.r, c.g, c.b], i * 3);
  }
  roca.setAttribute("color", new THREE.BufferAttribute(col, 3));
  roca.computeVertexNormals();
  const mr = new THREE.Mesh(roca, mat(0xffffff, { vertices: true, rugosidad: 0.7 }));
  mr.castShadow = true;
  g.add(tapa, mr);
  return g;
}

function arbolito(copa: number, tronco: number, s = 1): THREE.Group {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 0.7 * s, 8), mat(tronco));
  tr.position.y = 0.35 * s;
  const cp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 * s, 2), mat(copa, { rugosidad: 0.8 }));
  cp.position.y = 0.95 * s;
  tr.castShadow = cp.castShadow = true;
  g.add(tr, cp);
  return g;
}
function pino(s = 1): THREE.Group {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 0.4 * s, 6), mat(0x8f6a58));
  tr.position.y = 0.2 * s;
  g.add(tr);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry((0.5 - i * 0.13) * s, 0.5 * s, 10), mat(i === 2 ? 0xffffff : 0x4f9c84));
    c.position.y = (0.55 + i * 0.32) * s;
    c.castShadow = true;
    g.add(c);
  }
  return g;
}

/** El paisaje en miniatura de cada reino. Devuelve lo que se anima cada cuadro. */
function paisaje(i: number, g: THREE.Group): (t: number) => void {
  const t = TEMAS[REINOS[i].tema ?? "primavera"];
  switch (t.fondo) {
    case "nubes": {
      for (const [x, z, c] of [
        [-1.6, -1.2, 0xffc4dd],
        [1.2, -1.8, 0xb9eb94],
      ] as const) {
        const casa = new THREE.Group();
        const pared = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.6, 14), mat(0xfffaf4));
        pared.position.y = 0.3;
        const techo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(c));
        techo.position.y = 0.6;
        pared.castShadow = techo.castShadow = true;
        casa.add(pared, techo);
        casa.position.set(x, 0, z);
        g.add(casa);
      }
      for (const [x, z, k] of [
        [-3, 0.4, 0],
        [3.2, -0.6, 1],
        [0.2, -3, 2],
      ] as const) {
        const a = arbolito(t.copas[k], t.tronco);
        a.position.set(x, 0, z);
        g.add(a);
      }
      return () => {};
    }
    case "arboles": {
      const copas: THREE.Mesh[] = [];
      for (const [x, z, h, k] of [
        [-2, -1.6, 5, 0],
        [1.2, -2.4, 6.5, 1],
        [3, 0.2, 4.2, 2],
      ] as const) {
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, h, 12), mat(t.tronco));
        tr.position.set(x, h / 2, z);
        tr.castShadow = true;
        const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 2), mat(t.copas[k], { rugosidad: 0.8 }));
        c.position.set(x, h + 0.6, z);
        c.scale.y = 0.8;
        c.castShadow = true;
        g.add(tr, c);
        copas.push(c);
      }
      const nube = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.35, 10, 32), mat(0xffffff, { rugosidad: 1 }));
      nube.rotation.x = Math.PI / 2;
      nube.position.y = 2.4;
      g.add(nube);
      return (tt) => copas.forEach((c, k) => (c.rotation.y = Math.sin(tt * 0.6 + k) * 0.1));
    }
    case "arcoiris": {
      [0xff7f9a, 0xffa86b, 0xffe27a, 0x8fe8a0, 0x7fcfff, 0x9a94ff].forEach((c, k) => {
        const b = new THREE.Mesh(new THREE.TorusGeometry(2.6 - k * 0.16, 0.08, 8, 48, Math.PI), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4 }));
        b.position.set(0, 0, -1.4);
        g.add(b);
      });
      for (const s of [-1, 1]) {
        const n = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 2), mat(0xffffff));
        n.position.set(s * 2.4, 0.1, -1.4);
        g.add(n);
      }
      const burbujas: THREE.Mesh[] = [];
      for (let k = 0; k < 4; k++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, emissive: [0xff9fd8, 0x9ae8ff, 0xfff27a, 0xc8a8ff][k], emissiveIntensity: 0.6 }));
        g.add(b);
        burbujas.push(b);
      }
      return (tt) => burbujas.forEach((b, k) => b.position.set(Math.cos(tt * 0.5 + k * 1.6) * 2.6, 1.5 + Math.sin(tt + k) * 0.4, Math.sin(tt * 0.5 + k * 1.6) * 2.2));
    }
    case "montanas": {
      for (const [x, z, h, r] of [
        [-1.6, -1.8, 3.2, 1.6],
        [1.2, -2.2, 4.2, 1.9],
        [3, -0.4, 2.4, 1.2],
      ] as const) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 16), mat(0x9aa8d6, { rugosidad: 0.8 }));
        m.position.set(x, h / 2, z);
        const n = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 16), mat(0xffffff));
        n.position.set(x, h - h * 0.21 + 0.01, z);
        m.castShadow = true;
        g.add(m, n);
      }
      for (const [x, z] of [
        [-3, 0.6],
        [-0.4, 0.4],
        [2.2, 2],
      ] as const) {
        const p = pino(1);
        p.position.set(x, 0, z);
        g.add(p);
      }
      return () => {};
    }
    case "castillo": {
      const muro = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 1.6), mat(0xfbf2ea));
      muro.position.set(0, 0.5, -1.6);
      muro.castShadow = true;
      g.add(muro);
      const banderas: THREE.Mesh[] = [];
      for (const [x, h, r, c] of [
        [-1.8, 2.6, 0.5, 0xff8fb8],
        [0, 3.8, 0.7, 0x8fb8ff],
        [1.8, 2.8, 0.5, 0xc3a2ff],
      ] as const) {
        const torre = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 16), mat(0xfbf2ea));
        torre.position.set(x, h / 2, -1.6);
        const techo = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, r * 2, 16), mat(c, { rugosidad: 0.4 }));
        techo.position.set(x, h + r, -1.6);
        const ventana = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.14, 2, 6), brilla(0xffd27a, 2));
        ventana.position.set(x, h * 0.6, -1.6 + r * 0.95);
        const bandera = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshBasicMaterial({ color: 0xff6f9a, side: THREE.DoubleSide }));
        bandera.position.set(x + 0.25, h + r * 2 + 0.25, -1.6);
        torre.castShadow = techo.castShadow = true;
        g.add(torre, techo, ventana, bandera);
        banderas.push(bandera);
      }
      return (tt) => banderas.forEach((b, k) => (b.rotation.y = Math.sin(tt * 3 + k) * 0.4));
    }
    case "volcan": {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.6, 3.4, 24, 1, true), mat(0x3e3036, { rugosidad: 0.9 }));
      v.position.set(0.4, 1.7, -1.6);
      v.castShadow = true;
      const crater = new THREE.Mesh(new THREE.CircleGeometry(0.58, 20), brilla(0xff6a1a, 2.4));
      crater.rotation.x = -Math.PI / 2;
      crater.position.set(0.4, 3.35, -1.6);
      g.add(v, crater);
      for (let k = 0; k < 3; k++) {
        const a = 0.6 + k * 0.7;
        const rio = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 2.6, 2, 6), brilla(0xff7a2a, 2));
        rio.position.set(0.4 + Math.cos(a) * 1.4, 1.7, -1.6 + Math.sin(a) * 1.4);
        rio.lookAt(0.4, 3.4, -1.6);
        rio.rotateX(Math.PI / 2);
        g.add(rio);
      }
      const humo: THREE.Mesh[] = [];
      for (let k = 0; k < 5; k++) {
        const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), mat(0x5a4a56, { rugosidad: 1 }));
        g.add(h);
        humo.push(h);
      }
      const luz = new THREE.PointLight(0xff7a3a, 6, 8, 1.5);
      luz.position.set(0.4, 4, -1.6);
      g.add(luz);
      return (tt) =>
        humo.forEach((h, k) => {
          const f = (tt * 0.25 + k / 5) % 1;
          h.position.set(0.4 + f * 1.2, 3.5 + f * 3, -1.6 - f * 0.4);
          h.scale.setScalar(0.5 + f * 1.4);
        });
    }
    default: {
      // estelar: cristales y un planeta con anillo que flota encima
      for (const [x, z, c] of [
        [-2.2, -1.2, 0x9ae8ff],
        [2.4, -1, 0xff9ae8],
        [0.4, -2.6, 0xc8a8ff],
      ] as const) {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, flatShading: true }));
        cr.scale.y = 2.2;
        cr.position.set(x, 1, z);
        g.add(cr);
      }
      const planeta = new THREE.Group();
      const esfera = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat(0xffb4d8, { emisivo: 0x6a3a8a, brillo: 0.3 }));
      const anillo = new THREE.Mesh(new THREE.RingGeometry(1.4, 2, 40), new THREE.MeshBasicMaterial({ color: 0xffe0b8, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
      anillo.rotation.x = -Math.PI / 2 + 0.4;
      planeta.add(esfera, anillo);
      planeta.position.set(0, 4.2, -1.2);
      g.add(planeta);
      const estrellas: THREE.Mesh[] = [];
      for (let k = 0; k < 6; k++) {
        const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), brilla(0xfff6c0, 2.5));
        e.position.set(Math.cos(k) * 3.4, 2 + (k % 3), Math.sin(k * 1.7) * 3);
        g.add(e);
        estrellas.push(e);
      }
      return (tt) => {
        planeta.rotation.y = tt * 0.4;
        planeta.position.y = 4.2 + Math.sin(tt) * 0.2;
        estrellas.forEach((e, k) => e.scale.setScalar(0.6 + 0.5 * Math.abs(Math.sin(tt * 2 + k))));
      };
    }
  }
}

/** Nubes que tapan un reino sin descubrir (se apartan al descubrirlo). */
function tapaNubes(): { g: THREE.Group; copos: { m: THREE.Mesh; dir: THREE.Vector3 }[]; signo: THREE.Sprite; mat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true });
  const copos: { m: THREE.Mesh; dir: THREE.Vector3 }[] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const r = k % 2 ? 3.6 : 2;
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + (k % 3) * 0.5, 2), m);
    c.position.set(Math.cos(a) * r, 0.8 + (k % 4) * 0.6, Math.sin(a) * r);
    c.castShadow = true;
    g.add(c);
    copos.push({ m: c, dir: new THREE.Vector3(Math.cos(a), 0.3, Math.sin(a)) });
  }
  const centro = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 2), m);
  centro.position.y = 2.2;
  g.add(centro);
  copos.push({ m: centro, dir: new THREE.Vector3(0, 1, 0) });
  // un «?» flotando
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  c.font = "bold 96px 'Baloo 2', sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#9aa8dc";
  c.fillText("?", 64, 70);
  const signo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false }));
  signo.scale.setScalar(2.4);
  signo.position.y = 5.4;
  g.add(signo);
  return { g, copos, signo, mat: m };
}

export interface Mapa {
  cerrar(): void;
}

/** Abre el mapa 3D dentro de `contenedor`; `panel` muestra el mundo o el reino elegido con sus niveles. */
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
  renderer.toneMappingExposure = 1.05;
  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog(0xd4e2ff, 45, 110);
  const camara = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  escena.add(new THREE.HemisphereLight(0xe6f0ff, 0xb8a0d8, 1.1));
  const sol = new THREE.DirectionalLight(0xfff0dc, 2.4);
  sol.position.set(-20, 40, 18);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 120 });
  sol.shadow.bias = -0.0008;
  escena.add(sol);

  // cielo con degradado
  const cielo = new THREE.Mesh(
    new THREE.SphereGeometry(200, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vD; void main(){ float y = vD.y; vec3 c = mix(vec3(0.8,0.86,1.0), mix(vec3(0.72,0.84,1.0), vec3(0.36,0.6,0.98), smoothstep(0.1,0.7,y)), smoothstep(-0.2,0.15,y)); gl_FragColor = vec4(c,1.0); }`,
    }),
  );
  escena.add(cielo);

  // mar de nubes
  const geoCopo = new THREE.IcosahedronGeometry(1, 2);
  const nMar = 300;
  const mar = new THREE.InstancedMesh(geoCopo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), nMar);
  const datosMar: { x: number; y: number; z: number; s: number; v: number }[] = [];
  for (let k = 0; k < nMar; k++) {
    const a = Math.random() * Math.PI * 2,
      r = Math.sqrt(Math.random()) * 62;
    datosMar.push({ x: Math.cos(a) * r, y: -8 - Math.random() * 4, z: Math.sin(a) * r, s: 3 + Math.random() * 4, v: 0.2 + Math.random() * 0.4 });
  }
  mar.receiveShadow = true;
  escena.add(mar);

  const abiertos = Math.min(REINOS.length, Math.floor((o.avance - 1) / 3) + 1);
  const yaVistos = Math.min(o.vistos, abiertos);
  const animar: ((t: number) => void)[] = [];
  const islas: THREE.Group[] = [];
  const nodos: { g: THREE.Group; n: number }[] = [];
  const tapas: (ReturnType<typeof tapaNubes> & { abriendo: number })[] = [];
  const nombres: HTMLDivElement[] = [];

  REINOS.forEach((r, i) => {
    const [x, y, z] = SITIOS[i];
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(isla(r.tema ?? "primavera", 4.6));
    animar.push(paisaje(i, g));
    g.userData.reino = i;
    g.userData.fase = i * 1.3;
    escena.add(g);
    islas.push(g);
    // los tres niveles (pedestales: rosado = abierto, dorado = terminado, gris = cerrado; corona = jefe)
    NODOS.forEach(([nx, nz], k) => {
      const n = i * 3 + k + 1;
      const jefe = k === 2;
      const ng = new THREE.Group();
      const hecho = n < o.avance,
        abierto = n <= o.avance;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(jefe ? 0.6 : 0.45, jefe ? 0.7 : 0.55, 0.3, 24), mat(hecho ? 0xffd04a : abierto ? 0xff8fc3 : 0xd8dcf0, { rugosidad: 0.35, emisivo: hecho ? 0xffb020 : abierto ? 0xff6fa8 : 0x000000, brillo: 0.25 }));
      base.position.y = 0.15;
      base.castShadow = true;
      ng.add(base);
      if (jefe) {
        const oro = mat(0xffd25a, { emisivo: 0xffb020, brillo: 0.5, rugosidad: 0.3 });
        oro.side = THREE.DoubleSide;
        const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.28, 8, 1, true), oro);
        corona.position.y = 0.6;
        for (let p = 0; p < 5; p++) {
          const punta = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), oro);
          const a = (p / 5) * Math.PI * 2;
          punta.position.set(Math.cos(a) * 0.3, 0.84, Math.sin(a) * 0.3);
          ng.add(punta);
        }
        ng.add(corona);
      } else if (hecho) {
        const est = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mat(0xffe066, { emisivo: 0xffc020, brillo: 0.6 }));
        est.position.y = 0.6;
        ng.add(est);
      }
      ng.position.set(nx, 0, nz);
      ng.userData.nivel = n;
      g.add(ng);
      nodos.push({ g: ng, n });
    });
    // el caminito entre los niveles
    for (let k = 0; k < 2; k++)
      for (let s = 1; s < 5; s++) {
        const [ax, az] = NODOS[k],
          [bx, bz] = NODOS[k + 1];
        const pt = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0xffffff));
        pt.position.set(ax + ((bx - ax) * s) / 5, 0.05, az + ((bz - az) * s) / 5);
        g.add(pt);
      }
    // nubes que lo tapan
    const tp = { ...tapaNubes(), abriendo: -1 };
    tp.g.position.copy(g.position);
    escena.add(tp.g);
    if (i < yaVistos) tp.g.visible = false;
    tapas.push(tp);
    // nombre (etiqueta en pantalla)
    const et = document.createElement("div");
    et.className = "mapa-etiqueta";
    et.textContent = i < yaVistos ? r.nombre : "???";
    etiquetas.append(et);
    nombres.push(et);
  });
  // puentes de nubecitas entre reinos
  for (let i = 0; i < REINOS.length - 1; i++) {
    const a = new THREE.Vector3(...SITIOS[i]),
      b = new THREE.Vector3(...SITIOS[i + 1]);
    for (let s = 1; s < 8; s++) {
      const p = a.clone().lerp(b, s / 8);
      p.y -= 0.6 + Math.sin((s / 8) * Math.PI) * 0.8;
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), mat(i + 1 < abiertos ? 0xffffff : 0xdde4f8));
      c.position.copy(p);
      escena.add(c);
    }
  }

  // Cinnabot en el nivel elegido
  const bot = crearBot(0xffffff, 1.1);
  bot.visor.map = caritaFeliz();
  escena.add(bot.grupo);

  // cámara: vista del mundo o zoom a un reino
  const vistaMundo = { pos: new THREE.Vector3(0, 36, 36), mira: new THREE.Vector3(0, 0, 2) };
  const camPos = vistaMundo.pos.clone(),
    camMira = vistaMundo.mira.clone();
  const meta = { pos: vistaMundo.pos.clone(), mira: vistaMundo.mira.clone() };
  let reinoAbierto = -1;
  let elegido = Math.min(o.actual, o.avance);
  const t0 = performance.now();

  function ponerBot(n: number) {
    const p = new THREE.Vector3();
    nodos[n - 1].g.getWorldPosition(p);
    bot.grupo.userData.meta = p.add(new THREE.Vector3(0, 0.3, 0));
  }
  function verMundo() {
    reinoAbierto = -1;
    meta.pos.copy(vistaMundo.pos);
    meta.mira.copy(vistaMundo.mira);
    panel.innerHTML = `<div><small>Vista del mundo</small><b>Elige un reino</b><span>${abiertos} de ${REINOS.length} reinos descubiertos</span></div>`;
  }
  function verReino(i: number) {
    reinoAbierto = i;
    const c = islas[i].position;
    meta.pos.set(c.x + 1, c.y + 11, c.z + 10.5);
    meta.mira.set(c.x, c.y + 1, c.z - 0.5);
    elegir(Math.floor((elegido - 1) / 3) === i ? elegido : Math.min(o.avance, i * 3 + 1), false);
  }
  function elegir(n: number, mover = true) {
    if (n > o.avance) return;
    elegido = n;
    ponerBot(n);
    const i = Math.floor((n - 1) / 3);
    if (mover && reinoAbierto !== i) return verReino(i);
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

  // clic en un reino o en un nivel
  const ray = new THREE.Raycaster();
  const puntero = new THREE.Vector2();
  lienzo.addEventListener("pointerdown", (e) => {
    const r = lienzo.getBoundingClientRect();
    puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(puntero, camara);
    for (const h of ray.intersectObjects([...islas, ...tapas.filter((t) => t.g.visible).map((t) => t.g)], true)) {
      let ob: THREE.Object3D | null = h.object;
      let nivel = 0;
      while (ob && ob.userData.reino === undefined && !islas.includes(ob as THREE.Group) && !tapas.some((t) => t.g === ob)) {
        if (ob.userData.nivel) nivel = ob.userData.nivel;
        ob = ob.parent;
      }
      if (!ob || ob.userData.reino === undefined) return; // nubes: reino sin descubrir
      const i = ob.userData.reino as number;
      if (i >= abiertos) return;
      if (nivel && reinoAbierto === i) elegir(nivel);
      else verReino(i);
      return;
    }
  });
  contenedor.onkeydown = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") elegir(Math.min(o.avance, elegido + 1));
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") elegir(Math.max(1, elegido - 1));
    else if (e.key === "Enter") {
      if (reinoAbierto >= 0) o.alJugar(elegido);
      else verReino(Math.floor((elegido - 1) / 3));
    } else if (e.key === "Escape" && reinoAbierto >= 0) verMundo();
  };

  // reinos recién descubiertos: primero el mundo, se abren las nubes y la cámara va al reino nuevo
  const nuevos: number[] = [];
  for (let i = yaVistos; i < abiertos; i++) nuevos.push(i);
  ponerBot(elegido);
  if (nuevos.length) {
    verMundo();
    nuevos.forEach((i, k) =>
      setTimeout(
        () => {
          tapas[i].abriendo = 0;
          nombres[i].textContent = REINOS[i].nombre;
          nombres[i].classList.add("nuevo");
        },
        1000 + k * 1600,
      ),
    );
    setTimeout(
      () => {
        o.alVer(abiertos);
        verReino(nuevos[nuevos.length - 1]);
      },
      1000 + nuevos.length * 1600 + 1600,
    );
  } else {
    o.alVer(abiertos);
    verReino(Math.floor((elegido - 1) / 3));
  }

  // cuadro a cuadro
  let vivo = true;
  let antes = performance.now();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const bajo = new THREE.Vector3(0, -2.4, 4.6);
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
    // el mar de nubes se mueve despacito
    datosMar.forEach((d, k) => {
      v.set(((d.x + t * d.v + 70) % 140) - 70, d.y + Math.sin(t * 0.4 + k) * 0.2, d.z);
      sv.set(d.s, d.s * 0.45, d.s);
      m4.compose(v, q, sv);
      mar.setMatrixAt(k, m4);
    });
    mar.instanceMatrix.needsUpdate = true;
    // islas que flotan
    islas.forEach((g, i) => {
      g.position.y = SITIOS[i][1] + Math.sin(t * 0.6 + g.userData.fase) * 0.25;
      animar[i](t);
      tapas[i].g.position.y = g.position.y;
    });
    // nubes que se abren: se apartan, crecen y se desvanecen
    for (const tp of tapas) {
      if (tp.abriendo < 0) continue;
      tp.abriendo += dt;
      const k = Math.min(1, tp.abriendo / 2.4);
      const e = 1 - Math.pow(1 - k, 3);
      for (const c of tp.copos) {
        if (!c.m.userData.p0) c.m.userData.p0 = c.m.position.clone();
        c.m.position.copy(c.m.userData.p0).addScaledVector(c.dir, e * 9);
        c.m.scale.setScalar(1 + e * 0.6);
      }
      tp.mat.opacity = 1 - Math.max(0, (k - 0.25) / 0.75);
      tp.signo.material.opacity = 1 - Math.min(1, k * 3);
      if (k >= 1) {
        tp.g.visible = false;
        tp.abriendo = -1;
      }
    }
    // Cinnabot salta hacia su nivel
    const mb = bot.grupo.userData.meta as THREE.Vector3 | undefined;
    if (mb) {
      const lejos = bot.grupo.position.distanceTo(mb);
      bot.grupo.position.lerp(mb, 1 - Math.exp(-dt * 6));
      bot.grupo.position.y = mb.y + Math.abs(Math.sin(t * 4)) * 0.25 + Math.min(3, lejos * 0.3);
      bot.grupo.rotation.y = Math.sin(t * 1.5) * 0.4;
    }
    // cámara suave (en la vista del mundo se mece un poquito)
    const mp = meta.pos.clone();
    if (reinoAbierto < 0) mp.x += Math.sin(t * 0.15) * 4;
    camPos.lerp(mp, 1 - Math.exp(-dt * 2.4));
    camMira.lerp(meta.mira, 1 - Math.exp(-dt * 2.8));
    camara.position.copy(camPos);
    camara.lookAt(camMira);
    // nombre de cada reino bajo su isla (en el zoom, solo el del reino abierto)
    islas.forEach((g, i) => {
      v.copy(g.position).add(bajo).project(camara);
      const et = nombres[i];
      et.style.display = v.z < 1 && (reinoAbierto < 0 || reinoAbierto === i) ? "" : "none";
      et.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    });
    renderer.render(escena, camara);
  }
  cuadro();

  return {
    cerrar() {
      vivo = false;
      escena.traverse((ob) => (ob as THREE.Mesh).geometry?.dispose());
      renderer.dispose();
      contenedor.innerHTML = "";
    },
  };
}
