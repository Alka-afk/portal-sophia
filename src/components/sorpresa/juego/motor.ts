/**
 * Motor del juego de nubes (three.js). Plataformas en 3D: la Nubecita se mueve en todas direcciones sobre
 * islas de nubes; la cámara la mira desde arriba e inclinada, siempre con el mismo ángulo (no gira), y solo la sigue.
 *
 * La Nubecita (personaje original): corre, salta, hace un segundo salto en el aire y, si mantiene el salto
 * mientras cae, planea. Pisar a un Nubarrón lo hace desaparecer; tocarlo de lado quita un corazón.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Nivel, Plataforma, Punto } from "./nivel";

export interface EstadoJuego {
  vidas: number;
  estrellas: number;
  total: number;
  tiempo: number;
  fase: "jugando" | "ganado" | "pausa";
  avance: number; // 0..1 del nivel
}
/** x: −1 izquierda … 1 derecha; z: −1 hacia el fondo («arriba» en pantalla) … 1 hacia la cámara. */
export interface Entrada {
  x: number;
  z: number;
  salto: boolean;
}

/* ------------------------------ física ------------------------------ */
const GRAV = 38;
const GRAV_PLANEO = 7;
const SALTO = 13.2;
const SALTO2 = 11.5;
const REBOTE = 21;
const VEL = 7;
const ACEL = 48;
const FRENO = 36;
const CAIDA_MAX = 19;
const RADIO = 0.45; // de la Nubecita
/** Cámara: dónde queda respecto de la Nubecita (arriba y atrás). Siempre la misma dirección: no gira. */
const CAM = new THREE.Vector3(0, 13, 12);
const CAM_ANGOSTA = new THREE.Vector3(0, 18, 16);

const C = {
  nube: 0xffffff,
  rebote: 0xffb3d9,
  cae: 0xfff1c4,
  movil: 0xd6ecff,
  cuerpo: 0x9fd8ff,
  mejilla: 0xff9ec7,
  pie: 0xffffff,
  ojo: 0x1e293b,
  estrella: 0xffd23f,
  enemigo: 0x8e9bb5,
};

function texturaCielo(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#7ec4ff");
  gr.addColorStop(0.5, "#c7e6ff");
  gr.addColorStop(0.85, "#ffe0f0");
  gr.addColorStop(1, "#ffd1e8");
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function azar(semilla: number) {
  let s = Math.abs(Math.round(semilla)) * 9301 + 49297;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

/**
 * Isla de nubes: una «almohada» lisa arriba (donde se camina, fácil de leer desde la cámara), bolitas de
 * nube alrededor del borde y una panza esponjosa abajo. Todo en una sola geometría (barata de dibujar).
 */
function geoIsla(w: number, d: number, semilla: number, detalle = 3): THREE.BufferGeometry {
  const rnd = azar(semilla);
  const partes: THREE.BufferGeometry[] = [];
  // la almohada de arriba
  const top = new THREE.SphereGeometry(1, 40, 16);
  top.scale(w / 2 + 0.25, 0.55, d / 2 + 0.25);
  top.translate(0, -0.5, 0);
  partes.push(top);
  // bolitas por el borde
  const perimetro = 2 * (w + d);
  const n = Math.max(6, Math.round(perimetro / 1.3));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.2;
    const x = Math.cos(a) * (w / 2 + 0.1),
      z = Math.sin(a) * (d / 2 + 0.1);
    const r = 0.55 + rnd() * 0.3;
    const g = new THREE.IcosahedronGeometry(r, detalle - 1);
    g.translate(x, -0.75 - rnd() * 0.25, z);
    partes.push(g);
  }
  // panza
  const nb = Math.max(2, Math.round((w * d) / 8));
  for (let i = 0; i < nb; i++) {
    const r = 0.8 + rnd() * 0.8;
    const g = new THREE.IcosahedronGeometry(r, detalle - 1);
    g.translate((rnd() - 0.5) * w * 0.6, -1.4 - rnd() * 0.7, (rnd() - 0.5) * d * 0.6);
    partes.push(g);
  }
  const m = mergeGeometries(partes.map((g) => (g.index ? g.toNonIndexed() : g)));
  partes.forEach((p) => p.dispose());
  return m;
}
/** Nube suelta (decoración y enemigos): bolitas en fila con copetes. */
function geoNube(ancho: number, alto: number, semilla: number, detalle = 2): THREE.BufferGeometry {
  const rnd = azar(semilla);
  const partes: THREE.BufferGeometry[] = [];
  const n = Math.max(3, Math.round(ancho / 1.1));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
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
  const m = mergeGeometries(partes);
  partes.forEach((p) => p.dispose());
  return m;
}
function geoEstrella(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.2 : 0.46;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 1 });
  g.center();
  return g;
}

/* ------------------------------ piezas vivas ------------------------------ */
interface PlataformaViva extends Plataforma {
  base: Punto;
  malla: THREE.Group;
  dx: number; // movimiento de este cuadro (para llevar a la Nubecita)
  dy: number;
  dz: number;
  fase: number;
  pisada: number;
  caida: number;
  activa: boolean;
}
interface EnemigoVivo {
  x: number;
  y: number;
  z: number;
  eje: "x" | "z";
  desde: number;
  hasta: number;
  dir: number;
  vivo: boolean;
  malla: THREE.Group;
  muerte: number;
  origen: number;
}
interface EstrellaViva {
  x: number;
  y: number;
  z: number;
  malla: THREE.Mesh;
  tomada: boolean;
  t: number;
}
interface Chispa {
  m: THREE.Mesh;
  v: THREE.Vector3;
  vida: number;
}

export class JuegoNubes {
  private renderer: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara: THREE.PerspectiveCamera;
  private reloj = new THREE.Clock();
  private raf = 0;
  private nivel: Nivel;
  private plats: PlataformaViva[] = [];
  private enemigos: EnemigoVivo[] = [];
  private estrellas: EstrellaViva[] = [];
  private chispas: Chispa[] = [];
  private jugador!: THREE.Group;
  private cuerpo!: THREE.Mesh;
  private pies: THREE.Mesh[] = [];
  private sombra!: THREE.Mesh;
  private meta!: THREE.Group;
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private offsetCam = CAM;

  private p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, suelo: null as PlataformaViva | null, coyote: 0, buffer: 0, saltos: 0, giro: 0, invul: 0, aplasta: 0 };
  private saltoAntes = false;
  private checkpoint: Punto = { x: 0, y: 0, z: 0 };
  private estado: EstadoJuego;
  private ultimoAviso = 0;
  private decoT = 0;
  private cam = new THREE.Vector3();
  entrada: Entrada = { x: 0, z: 0, salto: false };

  constructor(
    private lienzo: HTMLCanvasElement,
    nivel: Nivel,
    private alCambiar: (e: EstadoJuego) => void,
    opciones: { liviano?: boolean } = {},
  ) {
    this.nivel = nivel;
    this.renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: !opciones.liviano, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opciones.liviano ? 1 : 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camara = new THREE.PerspectiveCamera(40, 1, 0.5, 400);
    this.estado = { vidas: 3, estrellas: 0, total: nivel.estrellas.length, tiempo: 0, fase: "jugando", avance: 0 };
    this.armarMundo();
    this.reiniciar();
    this.redimensionar();
    this.cam.set(this.p.x, this.p.y, this.p.z - 1.5);
  }

  private mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }
  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  /* ---------- mundo ---------- */
  private armarMundo() {
    const e = this.escena;
    e.background = texturaCielo();
    e.fog = new THREE.Fog(0xcfe3ff, 30, 70);
    e.add(new THREE.HemisphereLight(0xffffff, 0xffd6ec, 1.9));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6);
    sol.position.set(-8, 16, 10);
    e.add(sol);

    const matNube = this.mat(new THREE.MeshLambertMaterial({ color: C.nube }));
    // lo de abajo y lo lejano va en lila/celeste suave, para que las islas blancas resalten
    const matLejos = this.mat(new THREE.MeshLambertMaterial({ color: 0xd9defc, transparent: true, opacity: 0.8 }));
    const matMar = this.mat(new THREE.MeshLambertMaterial({ color: 0xc4d2fb }));
    const matsTipo: Record<string, THREE.Material> = {
      nube: matNube,
      movil: this.mat(new THREE.MeshLambertMaterial({ color: C.movil })),
      cae: this.mat(new THREE.MeshLambertMaterial({ color: C.cae })),
      rebote: this.mat(new THREE.MeshLambertMaterial({ color: C.rebote })),
    };
    const mOjo = this.mat(new THREE.MeshBasicMaterial({ color: C.ojo }));
    const mBlanco = this.mat(new THREE.MeshBasicMaterial({ color: 0xffffff }));

    // islas
    this.nivel.plataformas.forEach((pl, i) => {
      const grupo = new THREE.Group();
      grupo.add(new THREE.Mesh(this.geo(geoIsla(pl.w, pl.d, i + 3)), matsTipo[pl.tipo || "nube"]));
      if (pl.tipo === "rebote") {
        const gO = this.geo(new THREE.SphereGeometry(0.12, 10, 8));
        for (const dx of [-0.4, 0.4]) {
          const o = new THREE.Mesh(gO, mOjo);
          o.position.set(dx, -0.45, pl.d / 2 + 0.2);
          grupo.add(o);
        }
      }
      grupo.position.set(pl.x, pl.y, pl.z);
      e.add(grupo);
      this.plats.push({ ...pl, base: { x: pl.x, y: pl.y, z: pl.z }, malla: grupo, dx: 0, dy: 0, dz: 0, fase: i * 1.3, pisada: 0, caida: 0, activa: true });
    });

    // mar de nubes abajo y nubes que flotan a los lados
    const zMin = this.nivel.meta.z - 30,
      zMax = this.nivel.inicio.z + 20;
    let n = 0;
    for (let z = zMax; z > zMin; z -= 11)
      for (let x = -42; x <= 42; x += 14) {
        const m = new THREE.Mesh(this.geo(geoNube(16, 4.5, 300 + n++, 1)), matMar);
        m.position.set(x + (n % 6), -28 - (n % 3), z);
        e.add(m);
      }
    for (let i = 0; i < 30; i++) {
      const m = new THREE.Mesh(this.geo(geoNube(6 + (i % 4) * 2.5, 2 + (i % 3) * 0.6, 100 + i, 1)), matLejos);
      const lado = i % 2 ? 1 : -1;
      m.position.set(lado * (22 + ((i * 7) % 14)), -14 + ((i * 5) % 6), zMax - ((i * 37) % (zMax - zMin)));
      e.add(m);
    }
    // arcoíris al fondo, de frente a la cámara
    [0xff9aa2, 0xffc48c, 0xfff1a6, 0xb5ead7, 0xa7c7ff, 0xc7b3ff].forEach((c, k) => {
      const m = new THREE.Mesh(this.geo(new THREE.TorusGeometry(34 - k * 1.4, 0.7, 6, 56, Math.PI)), this.mat(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6 })));
      m.position.set(0, -8, this.nivel.meta.z - 45);
      e.add(m);
    });

    // estrellas
    const gEst = this.geo(geoEstrella());
    const mEst = this.mat(new THREE.MeshLambertMaterial({ color: C.estrella, emissive: 0x6b4b00 }));
    for (const [x, y, z] of this.nivel.estrellas) {
      const m = new THREE.Mesh(gEst, mEst);
      m.position.set(x, y, z);
      e.add(m);
      this.estrellas.push({ x, y, z, malla: m, tomada: false, t: Math.random() * 6 });
    }

    // Nubarrones (nubes grises enojadas)
    const gEn = this.geo(geoNube(1.3, 0.75, 777, 2));
    const mEn = this.mat(new THREE.MeshLambertMaterial({ color: C.enemigo }));
    const gOjoB = this.geo(new THREE.SphereGeometry(0.15, 10, 8));
    const gOjo = this.geo(new THREE.SphereGeometry(0.08, 8, 6));
    const gCeja = this.geo(new THREE.BoxGeometry(0.26, 0.06, 0.05));
    for (const en of this.nivel.enemigos) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(gEn, mEn);
      b.position.y = 0.5;
      g.add(b);
      for (const dx of [-0.22, 0.22]) {
        const ob = new THREE.Mesh(gOjoB, mBlanco);
        ob.position.set(dx, 0.62, 0.6);
        const o = new THREE.Mesh(gOjo, mOjo);
        o.position.set(dx, 0.6, 0.72);
        const c = new THREE.Mesh(gCeja, mOjo);
        c.position.set(dx, 0.82, 0.68);
        c.rotation.z = dx < 0 ? -0.5 : 0.5;
        g.add(ob, o, c);
      }
      e.add(g);
      this.enemigos.push({ ...en, dir: 1, vivo: true, malla: g, muerte: 0, origen: en.eje === "x" ? en.x : en.z });
    }

    // meta: corazón grande que gira sobre un aro
    this.meta = new THREE.Group();
    const cor = new THREE.Shape();
    cor.moveTo(0, -0.9);
    cor.bezierCurveTo(-1.6, 0.1, -0.9, 1.3, 0, 0.55);
    cor.bezierCurveTo(0.9, 1.3, 1.6, 0.1, 0, -0.9);
    const gCor = this.geo(new THREE.ExtrudeGeometry(cor, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 2 }));
    gCor.center();
    const mc = new THREE.Mesh(gCor, this.mat(new THREE.MeshLambertMaterial({ color: 0xff7eb6, emissive: 0x5a0f30 })));
    mc.position.y = 3;
    mc.scale.setScalar(1.3);
    const aro = new THREE.Mesh(this.geo(new THREE.TorusGeometry(1.6, 0.12, 8, 40)), this.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })));
    aro.rotation.x = -Math.PI / 2;
    aro.position.y = 0.08;
    this.meta.add(aro, mc);
    this.meta.position.set(this.nivel.meta.x, this.nivel.meta.y, this.nivel.meta.z);
    e.add(this.meta);

    // la Nubecita (personaje original: bolita celeste con copete de nube)
    this.jugador = new THREE.Group();
    this.cuerpo = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.5, 24, 18)), this.mat(new THREE.MeshLambertMaterial({ color: C.cuerpo })));
    this.cuerpo.position.y = 0.5;
    const copete = new THREE.Mesh(this.geo(geoNube(0.55, 0.28, 42, 2)), this.mat(new THREE.MeshLambertMaterial({ color: 0xffffff })));
    copete.position.set(0, 0.48, 0);
    this.cuerpo.add(copete);
    const gOjoN = this.geo(new THREE.SphereGeometry(0.07, 10, 8));
    gOjoN.scale(0.8, 1.5, 0.6);
    const gBrillo = this.geo(new THREE.SphereGeometry(0.025, 6, 4));
    const gMej = this.geo(new THREE.SphereGeometry(0.075, 10, 6));
    gMej.scale(1.4, 0.7, 0.4);
    const mMej = this.mat(new THREE.MeshBasicMaterial({ color: C.mejilla }));
    for (const dx of [-0.15, 0.15]) {
      const o = new THREE.Mesh(gOjoN, mOjo);
      o.position.set(dx, 0.06, 0.46);
      const br = new THREE.Mesh(gBrillo, mBlanco);
      br.position.set(dx + 0.02, 0.11, 0.51);
      const mj = new THREE.Mesh(gMej, mMej);
      mj.position.set(dx * 1.85, -0.07, 0.42);
      this.cuerpo.add(o, br, mj);
    }
    const gPie = this.geo(new THREE.SphereGeometry(0.16, 12, 8));
    gPie.scale(1, 0.7, 1.35);
    const mPie = this.mat(new THREE.MeshLambertMaterial({ color: C.pie }));
    for (const dx of [-0.2, 0.2]) {
      const pie = new THREE.Mesh(gPie, mPie);
      pie.position.set(dx, 0.07, 0.05);
      this.pies.push(pie);
      this.jugador.add(pie);
    }
    this.jugador.add(this.cuerpo);
    e.add(this.jugador);

    // sombra redonda (en 3D es la que dice dónde va a caer)
    this.sombra = new THREE.Mesh(this.geo(new THREE.CircleGeometry(0.5, 24)), this.mat(new THREE.MeshBasicMaterial({ color: 0x4f6fa8, transparent: true, opacity: 0.28, depthWrite: false })));
    this.sombra.rotation.x = -Math.PI / 2;
    e.add(this.sombra);

    // chispas (reutilizadas)
    const gCh = this.geo(new THREE.IcosahedronGeometry(0.12, 0));
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(gCh, this.mat(new THREE.MeshBasicMaterial({ color: 0xffffff })));
      m.visible = false;
      e.add(m);
      this.chispas.push({ m, v: new THREE.Vector3(), vida: 0 });
    }
  }

  private chispazo(x: number, y: number, z: number, n: number, color: number) {
    let k = 0;
    for (const c of this.chispas) {
      if (c.vida > 0) continue;
      const a = (k / n) * Math.PI * 2;
      c.v.set(Math.cos(a) * (2.5 + Math.random() * 2), 3 + Math.random() * 2.5, Math.sin(a) * (2.5 + Math.random() * 2));
      c.vida = 0.55;
      c.m.position.set(x, y, z);
      c.m.visible = true;
      (c.m.material as THREE.MeshBasicMaterial).color.setHex(color);
      if (++k >= n) break;
    }
  }

  /* ---------- control ---------- */
  /** Solo para pruebas: dónde está la Nubecita y si está parada. */
  get jugadora() {
    const p = this.p;
    return { x: p.x, y: p.y, z: p.z, parada: !!p.suelo, vidas: this.estado.vidas };
  }
  /** Solo para pruebas: ponerla en un punto. */
  teletransportar(x: number, y: number, z: number) {
    Object.assign(this.p, { x, y, z, vx: 0, vy: 0, vz: 0, suelo: null });
  }
  get fase() {
    return this.estado.fase;
  }
  reiniciar() {
    this.checkpoint = { ...this.nivel.inicio };
    this.estado = { vidas: 3, estrellas: 0, total: this.nivel.estrellas.length, tiempo: 0, fase: "jugando", avance: 0 };
    this.estrellas.forEach((s) => ((s.tomada = false), (s.malla.visible = true)));
    this.enemigos.forEach((en) => {
      if (en.eje === "x") en.x = en.origen;
      else en.z = en.origen;
      Object.assign(en, { vivo: true, muerte: 0 });
      en.malla.visible = true;
      en.malla.scale.setScalar(1);
    });
    this.plats.forEach((p) => {
      Object.assign(p, { activa: true, caida: 0, pisada: 0, x: p.base.x, y: p.base.y, z: p.base.z });
      p.malla.visible = true;
    });
    this.revivir();
    this.avisar(true);
  }
  private revivir() {
    Object.assign(this.p, { x: this.checkpoint.x, y: this.checkpoint.y + 0.6, z: this.checkpoint.z, vx: 0, vy: 0, vz: 0, suelo: null, saltos: 0, invul: 1.4, giro: Math.PI });
  }
  pausar(si: boolean) {
    if (this.estado.fase === "ganado") return;
    this.estado.fase = si ? "pausa" : "jugando";
    if (!si) this.reloj.getDelta();
    this.avisar(true);
  }
  iniciar() {
    this.reloj.start();
    const bucle = () => {
      this.raf = requestAnimationFrame(bucle);
      if (document.hidden) return;
      // en equipos lentos el cuadro dura más: se divide en pasos chicos para que el juego no vaya en cámara lenta
      const dt = Math.min(this.reloj.getDelta(), 1 / 12);
      const n = Math.max(1, Math.ceil(dt / (1 / 60)));
      for (let i = 0; i < n && this.estado.fase === "jugando"; i++) this.paso(dt / n);
      this.animar(dt);
      this.renderer.render(this.escena, this.camara);
    };
    bucle();
  }
  redimensionar() {
    const w = this.lienzo.clientWidth || window.innerWidth;
    const h = this.lienzo.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.offsetCam = w / h < 0.9 ? CAM_ANGOSTA : CAM; // en celular vertical la cámara sube para ver más
    this.camara.updateProjectionMatrix();
  }
  destruir() {
    cancelAnimationFrame(this.raf);
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    (this.escena.background as THREE.Texture | null)?.dispose?.();
    this.renderer.dispose();
  }
  private avisar(ya = false) {
    const ahora = performance.now();
    if (!ya && ahora - this.ultimoAviso < 200) return;
    this.ultimoAviso = ahora;
    const largo = this.nivel.inicio.z - this.nivel.meta.z;
    this.estado.avance = Math.max(0, Math.min(1, (this.nivel.inicio.z - this.p.z) / largo));
    this.alCambiar({ ...this.estado });
  }
  private herir(desdeX: number, desdeZ: number) {
    if (this.p.invul > 0) return;
    this.estado.vidas -= 1;
    const dx = this.p.x - desdeX,
      dz = this.p.z - desdeZ,
      l = Math.hypot(dx, dz) || 1;
    Object.assign(this.p, { invul: 1.5, vy: 9, vx: (dx / l) * 7, vz: (dz / l) * 7, suelo: null });
    this.chispazo(this.p.x, this.p.y + 0.5, this.p.z, 8, 0xff9ec7);
    if (this.estado.vidas <= 0) {
      this.estado.vidas = 3; // sin castigo duro: vuelve al último punto con los corazones llenos
      this.revivir();
    }
    this.avisar(true);
  }
  private dentro(pl: PlataformaViva, x: number, z: number, margen = RADIO * 0.5) {
    return Math.abs(x - pl.x) <= pl.w / 2 + margen && Math.abs(z - pl.z) <= pl.d / 2 + margen;
  }

  /* ---------- un paso de juego ---------- */
  private paso(dt: number) {
    const p = this.p;
    const e = this.entrada;
    this.estado.tiempo += dt;

    // islas que se mueven o se caen
    for (const pl of this.plats) {
      const ax = pl.x,
        ay = pl.y,
        az = pl.z;
      if (pl.mueve) {
        pl.fase += dt * pl.mueve.vel * Math.PI;
        const s = Math.sin(pl.fase);
        pl.x = pl.base.x + s * (pl.mueve.dx || 0);
        pl.y = pl.base.y + s * (pl.mueve.dy || 0);
        pl.z = pl.base.z + s * (pl.mueve.dz || 0);
      }
      let tiembla = 0;
      if (pl.tipo === "cae") {
        if (pl.activa && p.suelo === pl) pl.pisada += dt;
        if (pl.activa && pl.pisada > 0.6) Object.assign(pl, { activa: false, caida: 3.2 });
        if (!pl.activa) {
          pl.caida -= dt;
          pl.y -= dt * 9;
          if (pl.caida <= 0) Object.assign(pl, { activa: true, pisada: 0, x: pl.base.x, y: pl.base.y, z: pl.base.z });
        }
        pl.malla.visible = pl.activa || pl.caida > 2.2;
        if (pl.activa && pl.pisada > 0.12) tiembla = Math.sin(this.estado.tiempo * 60) * 0.07;
      }
      pl.malla.position.set(pl.x + tiembla, pl.y, pl.z);
      pl.dx = pl.x - ax;
      pl.dy = pl.y - ay;
      pl.dz = pl.z - az;
    }
    if (p.suelo) {
      p.x += p.suelo.dx;
      p.y += p.suelo.dy;
      p.z += p.suelo.dz;
    }

    // moverse: las direcciones son las de la pantalla (la cámara nunca gira)
    let ix = e.x,
      iz = e.z;
    const fuerza = Math.min(1, Math.hypot(ix, iz));
    if (fuerza > 0.1) {
      const l = Math.hypot(ix, iz);
      ix /= l;
      iz /= l;
      p.vx += ix * ACEL * dt;
      p.vz += iz * ACEL * dt;
      p.giro = Math.atan2(ix, iz);
    } else {
      const v = Math.hypot(p.vx, p.vz);
      const f = FRENO * dt * (p.suelo ? 1 : 0.35);
      const k = v <= f ? 0 : (v - f) / v;
      p.vx *= k;
      p.vz *= k;
    }
    const v = Math.hypot(p.vx, p.vz);
    const tope = fuerza > 0.1 ? VEL * fuerza : VEL; // con joystick, poco empuje = caminar lento
    if (v > tope) {
      p.vx *= tope / v;
      p.vz *= tope / v;
    }

    // saltar (con margen al borde y al apretar justo antes de tocar el suelo)
    const apreto = e.salto && !this.saltoAntes;
    this.saltoAntes = e.salto;
    p.coyote = p.suelo ? 0.1 : Math.max(0, p.coyote - dt);
    p.buffer = apreto ? 0.12 : Math.max(0, p.buffer - dt);
    if (p.buffer > 0 && (p.suelo || p.coyote > 0)) {
      Object.assign(p, { vy: SALTO, suelo: null, coyote: 0, buffer: 0, saltos: 1, aplasta: -0.25 });
    } else if (apreto && !p.suelo && p.saltos < 2) {
      Object.assign(p, { vy: SALTO2, saltos: 2, buffer: 0, aplasta: -0.2 });
      this.chispazo(p.x, p.y, p.z, 6, 0xffffff);
    }
    if (!e.salto && p.vy > 4) p.vy -= GRAV * dt * 1.4; // salto corto si se suelta
    const planea = e.salto && p.vy < 0 && p.saltos >= 2;
    p.vy -= (planea ? GRAV_PLANEO : GRAV) * dt;
    p.vy = Math.max(p.vy, planea ? -2.6 : -CAIDA_MAX);

    // mover y aterrizar (las nubes se atraviesan desde abajo y se pisan desde arriba)
    const antes = p.y;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.y += p.vy * dt;
    if (p.suelo) {
      if (!p.suelo.activa || !this.dentro(p.suelo, p.x, p.z)) p.suelo = null;
      else (p.y = p.suelo.y), (p.vy = 0);
    }
    if (!p.suelo && p.vy <= 0) {
      for (const pl of this.plats) {
        if (!pl.activa || !this.dentro(pl, p.x, p.z)) continue;
        if (antes >= pl.y - 0.05 - Math.max(0, -pl.dy) && p.y <= pl.y) {
          p.y = pl.y;
          if (pl.tipo === "rebote") {
            Object.assign(p, { vy: REBOTE, saltos: 1, aplasta: 0.35 });
            this.chispazo(p.x, p.y, p.z, 8, 0xffb3d9);
            pl.malla.children[0].scale.set(1.12, 0.65, 1.12);
          } else {
            if (p.vy < -8) p.aplasta = 0.3;
            Object.assign(p, { vy: 0, suelo: pl, saltos: 0 });
          }
          break;
        }
      }
    }

    // estrellas
    for (const s of this.estrellas) {
      if (s.tomada) continue;
      if (Math.hypot(s.x - p.x, s.z - p.z) < 0.85 && Math.abs(s.y - (p.y + 0.5)) < 0.95) {
        s.tomada = true;
        s.malla.visible = false;
        this.estado.estrellas++;
        this.chispazo(s.x, s.y, s.z, 6, 0xffd23f);
      }
    }

    // Nubarrones
    for (const en of this.enemigos) {
      if (!en.vivo) {
        if (en.muerte > 0) {
          en.muerte -= dt;
          const k = 1 + (0.5 - en.muerte) * 1.5;
          en.malla.scale.set(k, Math.max(0.05, en.muerte * 2), k);
          if (en.muerte <= 0) en.malla.visible = false;
        }
        continue;
      }
      const eje = en.eje;
      en[eje] += en.dir * 1.7 * dt;
      if (en[eje] > en.hasta) (en[eje] = en.hasta), (en.dir = -1);
      if (en[eje] < en.desde) (en[eje] = en.desde), (en.dir = 1);
      en.malla.position.set(en.x, en.y + Math.abs(Math.sin(this.estado.tiempo * 5 + en.desde)) * 0.15, en.z);
      en.malla.rotation.y = eje === "x" ? en.dir * 0.9 : en.dir > 0 ? 0 : Math.PI;
      const dist = Math.hypot(en.x - p.x, en.z - p.z),
        dy = p.y - en.y;
      if (dist < 0.95 && dy > -0.8 && dy < 1.1) {
        if (p.vy < 0 && dy > 0.45) {
          Object.assign(en, { vivo: false, muerte: 0.5 });
          Object.assign(p, { vy: 11, saltos: 1 });
          this.chispazo(en.x, en.y + 0.5, en.z, 10, 0xdfe9ff);
        } else this.herir(en.x, en.z);
      }
    }

    // caer del mundo
    if (p.y < this.nivel.caida) {
      this.estado.vidas -= 1;
      if (this.estado.vidas <= 0) this.estado.vidas = 3;
      this.revivir();
      this.avisar(true);
    }
    // puntos de guardado: al pasarlos parada en una nube
    for (const c of this.nivel.checkpoints) if (p.suelo && p.z < c.z + 1.5 && c.z < this.checkpoint.z - 0.1) this.checkpoint = { ...c };
    // meta
    if (Math.hypot(p.x - this.nivel.meta.x, p.z - this.nivel.meta.z) < 1.6 && p.y < this.nivel.meta.y + 4) {
      this.estado.fase = "ganado";
      this.chispazo(this.nivel.meta.x, this.nivel.meta.y + 3, this.nivel.meta.z, 24, 0xff7eb6);
      this.avisar(true);
    }
    p.invul = Math.max(0, p.invul - dt);
    this.avisar();
  }

  /* ---------- animaciones (también en pausa) y cámara ---------- */
  private animar(dt: number) {
    const t = (this.decoT += dt);
    const p = this.p;
    p.aplasta += (0 - p.aplasta) * Math.min(1, dt * 10);
    const corriendo = !!p.suelo && Math.hypot(p.vx, p.vz) > 0.6;
    const sy = 1 - p.aplasta + (p.suelo ? 0 : Math.min(0.18, Math.max(-0.12, p.vy * 0.012)));
    this.cuerpo.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    this.cuerpo.position.y = 0.5 + (corriendo ? Math.abs(Math.sin(t * 16)) * 0.08 : 0);
    this.jugador.position.set(p.x, p.y, p.z);
    // el cuerpo gira hacia donde camina (por el lado más corto); la cámara no
    let dg = p.giro - this.jugador.rotation.y;
    dg = Math.atan2(Math.sin(dg), Math.cos(dg));
    this.jugador.rotation.y += dg * Math.min(1, dt * 14);
    this.jugador.rotation.z = !p.suelo && p.saltos >= 2 && p.vy < 0 ? Math.sin(t * 10) * 0.12 : 0;
    this.jugador.visible = !(p.invul > 0 && Math.floor(t * 14) % 2 === 0);
    this.pies.forEach((pie, k) => (pie.position.z = 0.05 + (corriendo ? Math.sin(t * 16 + k * Math.PI) * 0.14 : 0)));

    // sombra en la nube de abajo
    let suelo = -Infinity;
    for (const pl of this.plats) if (pl.activa && this.dentro(pl, p.x, p.z, 0) && pl.y <= p.y + 0.01 && pl.y > suelo) suelo = pl.y;
    this.sombra.visible = suelo > -Infinity;
    if (this.sombra.visible) {
      this.sombra.position.set(p.x, suelo + 0.04, p.z);
      this.sombra.scale.setScalar(Math.max(0.35, 1 - (p.y - suelo) * 0.09));
    }

    for (const s of this.estrellas) {
      if (s.tomada) continue;
      s.t += dt;
      s.malla.rotation.y = s.t * 2.2;
      s.malla.position.y = s.y + Math.sin(s.t * 3) * 0.1;
    }
    const cor = this.meta.children[1];
    cor.scale.setScalar(1.3 * (1 + Math.sin(t * 5) * 0.07));
    cor.rotation.y = t * 1.2;
    for (const pl of this.plats) if (pl.tipo === "rebote") pl.malla.children[0].scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 8));
    for (const c of this.chispas) {
      if (c.vida <= 0) continue;
      c.vida -= dt;
      c.v.y -= 12 * dt;
      c.m.position.addScaledVector(c.v, dt);
      c.m.scale.setScalar(Math.max(0.01, c.vida * 2));
      if (c.vida <= 0) c.m.visible = false;
    }

    // cámara: arriba e inclinada, siempre el mismo ángulo; solo se desliza siguiendo a la Nubecita
    const objY = p.suelo ? p.y : Math.min(p.y, this.cam.y + 3);
    this.cam.x += (p.x - this.cam.x) * Math.min(1, dt * 4);
    this.cam.z += (p.z - 1.5 - this.cam.z) * Math.min(1, dt * 4);
    this.cam.y += (Math.max(-2, objY) - this.cam.y) * Math.min(1, dt * 2.5);
    this.camara.position.set(this.cam.x + this.offsetCam.x, this.cam.y + this.offsetCam.y, this.cam.z + this.offsetCam.z);
    this.camara.lookAt(this.cam.x, this.cam.y, this.cam.z);
  }
}
