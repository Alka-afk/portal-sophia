/**
 * La pantalla de la Máquina de la Suerte (desde el PR #66): al usar la máquina de la plaza de Cinnaria se
 * abre esta escena propia, con la vista **dentro de la máquina**, desde arriba y adelante, mirando un pozo
 * lleno de esferas de colores (como las máquinas de garra de los juegos de celular).
 *
 *  - Las esferas tienen física de verdad (simple, de posiciones): caen, se apilan, ruedan, se acomodan en
 *    el hueco que deja una que se lleva la garra y rebotan si se le resbala una.
 *  - La garra (dorada, de tres dedos) cuelga de un carro que se mueve por rieles: se maneja con la palanca
 *    (o WASD/flechas) y baja con el botón grande hasta tocar las esferas; se cierra, sube y vuelve a la
 *    salida (esquina de adelante a la izquierda). Si agarró una, cae por la salida y aparece frente a la
 *    cámara: gira, se abre y trae un premio de la colección (canje.ts).
 *  - El color de la esfera dice su rareza (celeste común, rosa rara, lila épica, dorada legendaria); las
 *    raras resbalan más; desde el segundo tiro fallido seguido, la garra agarra seguro.
 *
 * Coordenadas propias: el pozo va de −ANCHO a ANCHO en x y de −FONDO (atrás) a FONDO (adelante, hacia la
 * cámara) en z; el piso está en y = 0.
 */
import * as THREE from "three";
import { ALCANCE_GARRA, RAREZAS, agarra, rarezaAlAzar, type Rareza } from "./canje";
import { Particulas } from "./efectos";

export const POZO = {
  ancho: 1.1,
  fondo: 0.85,
  alto: 1.25,
  /** Radio de las esferas. */
  r: 0.13,
  /** La salida: un cajón transparente en la esquina de adelante a la izquierda. */
  salida: { x0: -1.1, x1: -0.54, z0: 0.29, z1: 0.85 },
  /** Altura de los rieles (el carro de la garra va colgado de ellos). */
  riel: 1.95,
  /** La garra en reposo (el centro de su cabeza). */
  arriba: 1.62,
  /** Largo de los dedos. */
  dedo: 0.3,
  tiempo: 20,
  vel: 0.85,
};
const S = POZO.salida;
const SALIDA_X = (S.x0 + S.x1) / 2,
  SALIDA_Z = (S.z0 + S.z1) / 2;

export type FaseGarra = "libre" | "mueve" | "baja" | "cierra" | "sube" | "vuelve" | "suelta" | "cae" | "abre" | "premio";

export interface EventosGarra {
  sonido(n: "moneda" | "nota" | "golpe" | "error" | "caja" | "rebote" | "mision" | "canonCarga" | "cristal", k?: number): void;
  aviso(texto: string): void;
  /** La esfera se abrió: qué rareza traía (Juego sortea el premio y muestra la tarjeta). */
  premio(rareza: Rareza): void;
  /** El tiro terminó sin premio. */
  fallo(casi: boolean): void;
}

/** Estado de cada esfera. */
const LIBRE = 0,
  LLEVADA = 1,
  CAYENDO = 2,
  FUERA = 3;

/** Lienzo para texturas (null en las pruebas). */
function lienzo(w: number, h: number) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}
function textura(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** El fondo del pozo: cielo de Cinnaria al amanecer con nubes y estrellitas. */
function texturaCielo(): THREE.Texture | null {
  const l = lienzo(1024, 512);
  if (!l) return null;
  const { c, g } = l;
  const f = g.createLinearGradient(0, 0, 0, 512);
  f.addColorStop(0, "#9fc4ff");
  f.addColorStop(0.55, "#e9c8ff");
  f.addColorStop(1, "#ffd3e6");
  g.fillStyle = f;
  g.fillRect(0, 0, 1024, 512);
  // nubes redondas
  const nube = (x: number, y: number, s: number) => {
    g.fillStyle = "rgba(255,255,255,0.92)";
    for (const [dx, dy, r] of [
      [-1.1, 0.2, 0.55],
      [-0.4, -0.25, 0.75],
      [0.45, -0.1, 0.65],
      [1.1, 0.25, 0.5],
      [0, 0.3, 0.6],
    ]) {
      g.beginPath();
      g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      g.fill();
    }
  };
  nube(150, 330, 70);
  nube(520, 250, 90);
  nube(880, 340, 75);
  nube(330, 120, 45);
  nube(760, 110, 50);
  // estrellitas
  g.fillStyle = "#fff8c2";
  for (let i = 0; i < 40; i++) {
    const x = (i * 197) % 1024,
      y = (i * 89) % 240;
    g.beginPath();
    g.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    g.fill();
  }
  // la ciudad a lo lejos (siluetas suaves)
  g.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 14; i++) {
    const x = 40 + i * 72,
      h = 40 + ((i * 37) % 60);
    g.fillRect(x, 512 - h, 46, h);
    g.beginPath();
    g.moveTo(x - 6, 512 - h);
    g.lineTo(x + 23, 512 - h - 26);
    g.lineTo(x + 52, 512 - h);
    g.fill();
  }
  return textura(c);
}
/** Las paredes de los lados: rayas pastel con un borde de festón. */
function texturaPared(): THREE.Texture | null {
  const l = lienzo(512, 256);
  if (!l) return null;
  const { c, g } = l;
  for (let i = 0; i < 16; i++) {
    g.fillStyle = i % 2 ? "#e6dcff" : "#f4eeff";
    g.fillRect(i * 32, 0, 32, 256);
  }
  g.fillStyle = "#ff9ec8";
  g.fillRect(0, 0, 512, 34);
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 16; i++) {
    g.beginPath();
    g.arc(16 + i * 32, 34, 16, 0, Math.PI);
    g.fill();
  }
  return textura(c);
}
/** Letrerito de la salida. */
function texturaSalida(): THREE.Texture | null {
  const l = lienzo(256, 96);
  if (!l) return null;
  const { c, g } = l;
  g.fillStyle = "#ffd65a";
  g.beginPath();
  g.roundRect(4, 4, 248, 88, 30);
  g.fill();
  g.font = "800 50px 'Baloo 2', 'Nunito', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#7a4a00";
  g.fillText("★ SALIDA ★", 128, 52);
  return textura(c);
}

export class PantallaGarra {
  readonly escena = new THREE.Scene();
  readonly camara = new THREE.PerspectiveCamera(50, 16 / 9, 0.05, 40);
  fase: FaseGarra = "libre";
  /** Segundos que quedan para mover la garra. */
  resta = 0;
  /** Tiros fallidos seguidos (los pone Juego desde la billetera: la garra se apiada). */
  fallos = 0;

  /* ---- las esferas (física de posiciones: posición actual y anterior) ---- */
  readonly n: number;
  private p: Float32Array;
  private o: Float32Array;
  private estado: Uint8Array;
  private rareza: Rareza[] = [];
  private giro: THREE.Quaternion[] = [];
  private quieta = 0;
  private dormidas = false;
  private tapas: THREE.InstancedMesh;
  private fondos: THREE.InstancedMesh;
  private aros: THREE.InstancedMesh;

  /* ---- la garra ---- */
  private gx = SALIDA_X;
  private gz = SALIDA_Z;
  /** Altura del centro de la cabeza. */
  private gy = POZO.arriba;
  private bajarHasta = 0;
  private abierta = 0.6;
  private puente = new THREE.Group();
  private carro = new THREE.Group();
  private soga: THREE.Mesh;
  private cabeza = new THREE.Group();
  private dedos: THREE.Group[] = [];
  private llevada = -1;
  private agarre: "firme" | "resbala" | "nada" = "nada";
  private tFase = 0;
  private t = 0;
  private luces: THREE.Mesh[] = [];
  /** La esfera que se abre frente a la cámara. */
  private revela: { grupo: THREE.Group; tapa: THREE.Mesh; rareza: Rareza } | null = null;
  private brillo: THREE.PointLight;
  readonly particulas: Particulas;
  private azar: () => number;

  constructor(
    private ev: EventosGarra,
    o: { esferas?: number; sombras?: boolean; azar?: () => number } = {},
  ) {
    this.azar = o.azar ?? Math.random;
    this.n = o.esferas ?? 150;
    this.p = new Float32Array(this.n * 3);
    this.o = new Float32Array(this.n * 3);
    this.estado = new Uint8Array(this.n);
    const e = this.escena;
    e.background = new THREE.Color(0xe4dcff);
    // luz: cielo y piso, un sol de arriba con sombras suaves y un brillo rosado de frente
    e.add(new THREE.HemisphereLight(0xffffff, 0xffd6ea, 1.25));
    const sol = new THREE.DirectionalLight(0xfff6ee, 2.1);
    sol.position.set(-1.2, 4, 1.6);
    sol.target.position.set(0, 0, 0);
    if (o.sombras !== false) {
      sol.castShadow = true;
      sol.shadow.mapSize.set(1024, 1024);
      const c = sol.shadow.camera;
      c.left = -1.6;
      c.right = 1.6;
      c.top = 1.6;
      c.bottom = -1.6;
      c.near = 1;
      c.far = 8;
      sol.shadow.bias = -0.0015;
      sol.shadow.radius = 3;
    }
    e.add(sol, sol.target);
    const frente = new THREE.PointLight(0xffc4e4, 6, 6, 1.5);
    frente.position.set(0, 1.4, 2.2);
    e.add(frente);
    this.brillo = new THREE.PointLight(0xfff2b0, 0, 4, 1.5);
    e.add(this.brillo);
    this.armarPozo();
    this.armarGarra();
    this.soga = this.carro.getObjectByName("soga") as THREE.Mesh;
    // las esferas: tres mallas instanciadas (tapa de color, fondo blanco y el aro)
    const r = POZO.r;
    const brillante = new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    this.tapas = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), brillante, this.n);
    this.fondos = new THREE.InstancedMesh(
      new THREE.SphereGeometry(r * 0.995, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.6, transmission: 0, transparent: false }),
      this.n,
    );
    const aroGeo = new THREE.TorusGeometry(r * 1.005, r * 0.07, 6, 28);
    aroGeo.rotateX(Math.PI / 2);
    this.aros = new THREE.InstancedMesh(aroGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), this.n);
    for (const m of [this.tapas, this.fondos, this.aros]) {
      m.castShadow = m.receiveShadow = o.sombras !== false;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      e.add(m);
    }
    this.llenar();
    this.particulas = new Particulas(1);
    e.add(this.particulas.puntos);
    this.colocarGarra();
    this.ajustar(16 / 9);
  }

  /* ============================ el pozo ============================ */
  private armarPozo() {
    const e = this.escena;
    const A = POZO.ancho,
      F = POZO.fondo,
      H = POZO.alto;
    const mat = (color: number, rug = 0.5) => new THREE.MeshStandardMaterial({ color, roughness: rug });
    const sombra = (m: THREE.Mesh) => {
      m.receiveShadow = true;
      return m;
    };
    // piso de terciopelo rosado
    const piso = sombra(new THREE.Mesh(new THREE.BoxGeometry(A * 2 + 0.2, 0.1, F * 2 + 0.2), mat(0xffc6dc, 0.95)));
    piso.position.y = -0.05;
    e.add(piso);
    // el cielo de Cinnaria pintado atrás
    const cielo = texturaCielo();
    const fondo = sombra(new THREE.Mesh(new THREE.PlaneGeometry(A * 2 + 0.2, H + 0.6), cielo ? new THREE.MeshStandardMaterial({ map: cielo, roughness: 0.8 }) : mat(0xd8ccff)));
    fondo.position.set(0, (H + 0.6) / 2 - 0.05, -F - 0.02);
    e.add(fondo);
    // paredes de los lados (rayas con festón)
    const pared = texturaPared();
    for (const s of [-1, 1]) {
      const p = sombra(new THREE.Mesh(new THREE.PlaneGeometry(F * 2 + 0.1, H + 0.6), pared ? new THREE.MeshStandardMaterial({ map: pared, roughness: 0.7 }) : mat(0xe6dcff)));
      p.position.set(s * (A + 0.02), (H + 0.6) / 2 - 0.05, 0);
      p.rotation.y = -s * (Math.PI / 2);
      e.add(p);
    }
    // columnas de las esquinas y el marco de arriba
    const lila = mat(0xb9a2ff, 0.35);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, POZO.riel + 0.3, 16), lila);
        c.position.set(sx * (A + 0.02), (POZO.riel + 0.3) / 2 - 0.05, sz * (F + 0.02));
        c.castShadow = true;
        e.add(c);
      }
    const plata = new THREE.MeshStandardMaterial({ color: 0xdfe3f2, roughness: 0.25, metalness: 0.6 });
    for (const sz of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(A * 2 + 0.1, 0.05, 0.06), plata);
      r.position.set(0, POZO.riel, sz * (F - 0.02));
      e.add(r);
    }
    // el borde de adelante (lo primero que se ve, abajo en la pantalla): un rodillo rosado mullido
    const borde = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, A * 2, 8, 24), mat(0xff9ec8, 0.4));
    borde.rotation.z = Math.PI / 2;
    borde.position.set(0, 0.24, F + 0.1);
    borde.castShadow = true;
    e.add(borde);
    const zocalo = new THREE.Mesh(new THREE.BoxGeometry(A * 2 + 0.2, 0.26, 0.12), mat(0xffb3d4, 0.5));
    zocalo.position.set(0, 0.08, F + 0.1);
    e.add(zocalo);
    // lucecitas en el borde de arriba (atrás y a los lados)
    const colores = [0xff9ec8, 0xfff07a, 0x9fe3ff, 0xb9a2ff];
    let k = 0;
    const foco = (x: number, y: number, z: number) => {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: colores[k % 4], emissive: colores[k % 4], emissiveIntensity: 0.8 }));
      l.position.set(x, y, z);
      e.add(l);
      this.luces.push(l);
      k++;
    };
    for (let i = 0; i <= 14; i++) foco(-A + (i / 14) * 2 * A, H + 0.5, -F + 0.02);
    for (const s of [-1, 1]) for (let i = 1; i < 8; i++) foco(s * (A - 0.0), H + 0.5, -F + (i / 8) * 2 * F);
    // la salida: un cajón de acrílico con borde dorado, el hoyo oscuro y su letrerito
    const acrilico = new THREE.MeshPhysicalMaterial({ color: 0xeaf6ff, roughness: 0.05, transmission: 0.6, thickness: 0.02, transparent: true, opacity: 0.55, depthWrite: false });
    const altoS = 0.55;
    const paneles: [number, number, number, number][] = [
      [S.x1, SALIDA_Z, 0, S.z1 - S.z0],
      [SALIDA_X, S.z0, Math.PI / 2, S.x1 - S.x0],
    ];
    for (const [x, z, ry, l] of paneles) {
      const pa = new THREE.Mesh(new THREE.BoxGeometry(0.02, altoS, l), acrilico);
      pa.position.set(x, altoS / 2, z);
      pa.rotation.y = ry;
      pa.renderOrder = 3;
      e.add(pa);
    }
    const oro = new THREE.MeshStandardMaterial({ color: 0xffd65a, roughness: 0.25, metalness: 0.7 });
    // el borde dorado da toda la vuelta al cajón
    const bordes: [number, number, number, number][] = [...paneles, [S.x0 + 0.02, SALIDA_Z, 0, S.z1 - S.z0], [SALIDA_X, S.z1 - 0.02, Math.PI / 2, S.x1 - S.x0]];
    for (const [x, z, ry, l] of bordes) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, l + 0.045), oro);
      b.position.set(x, altoS, z);
      b.rotation.y = ry;
      e.add(b);
    }
    const hoyo = new THREE.Mesh(new THREE.PlaneGeometry(S.x1 - S.x0 - 0.06, S.z1 - S.z0 - 0.06), new THREE.MeshBasicMaterial({ color: 0x3a2c6e }));
    hoyo.rotation.x = -Math.PI / 2;
    hoyo.position.set(SALIDA_X, 0.005, SALIDA_Z);
    e.add(hoyo);
    const tex = texturaSalida();
    if (tex) {
      const letrero = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      letrero.position.set(SALIDA_X + 0.05, altoS + 0.16, S.z0 + 0.01);
      e.add(letrero);
    }
  }

  private armarGarra() {
    const plata = new THREE.MeshStandardMaterial({ color: 0xdfe3f2, roughness: 0.25, metalness: 0.6 });
    const oro = new THREE.MeshStandardMaterial({ color: 0xffd65a, roughness: 0.22, metalness: 0.75 });
    const viga = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, POZO.fondo * 2), plata);
    viga.castShadow = true;
    this.puente.add(viga);
    this.puente.position.y = POZO.riel;
    this.escena.add(this.puente);
    const caja = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.2), new THREE.MeshStandardMaterial({ color: 0xff8fc3, roughness: 0.35 }));
    caja.position.y = -0.06;
    caja.castShadow = true;
    this.carro.add(caja);
    const soga = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 6), plata);
    soga.name = "soga";
    this.carro.add(soga);
    this.puente.add(this.carro);
    // la cabeza: un cubo dorado con una estrella, y tres dedos con codo y punta curva
    const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.12, 18), oro);
    cubo.castShadow = true;
    this.cabeza.add(cubo);
    const tapa = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), oro);
    tapa.position.y = 0.06;
    this.cabeza.add(tapa);
    const estrella = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshStandardMaterial({ color: 0xff8fc3, emissive: 0xff5fa0, emissiveIntensity: 0.6 }));
    estrella.position.set(0, 0, 0.1);
    this.cabeza.add(estrella);
    for (let k = 0; k < 3; k++) {
      const giro = new THREE.Group();
      giro.rotation.y = (k / 3) * Math.PI * 2 + Math.PI / 6;
      const bisagra = new THREE.Group();
      bisagra.position.set(0, -0.05, 0.075);
      const brazo = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.17, 0.04), oro);
      brazo.position.y = -0.085;
      brazo.castShadow = true;
      bisagra.add(brazo);
      const codo = new THREE.Group();
      codo.position.y = -0.17;
      codo.rotation.x = -0.45;
      const ante = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.15, 0.036), plata);
      ante.position.y = -0.075;
      ante.castShadow = true;
      codo.add(ante);
      const una = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff8fc3, roughness: 0.3 }));
      una.position.y = -0.15;
      codo.add(una);
      bisagra.add(codo);
      giro.add(bisagra);
      this.cabeza.add(giro);
      this.dedos.push(bisagra);
    }
    this.carro.add(this.cabeza);
  }

  /* ============================ las esferas ============================ */
  /** Llena el pozo: capas un poco separadas que caen y se acomodan. */
  private llenar() {
    const r = POZO.r;
    let i = 0;
    for (let capa = 0; i < this.n && capa < 12; capa++) {
      const off = capa % 2 ? r : 0;
      for (let x = -POZO.ancho + r + off; x <= POZO.ancho - r && i < this.n; x += 2 * r * 1.04)
        for (let z = -POZO.fondo + r + off; z <= POZO.fondo - r && i < this.n; z += 2 * r * 1.04) {
          if (this.enSalida(x, z, r)) continue;
          this.ponerEsfera(i++, x + (this.azar() - 0.5) * 0.02, r + capa * 2 * r * 0.9 + 0.01, z + (this.azar() - 0.5) * 0.02, rarezaAlAzar(this.azar()));
        }
    }
    // siempre hay al menos una legendaria (arriba del montón, al fondo a la derecha)
    this.paso(1 / 120, 420);
    if (!this.rareza.includes("legendaria")) {
      let mejor = 0,
        val = -1e9;
      for (let k = 0; k < this.n; k++) {
        const v = this.p[k * 3 + 1] * 2 - this.p[k * 3 + 2] + this.p[k * 3] * 0.5;
        if (v > val) {
          val = v;
          mejor = k;
        }
      }
      this.rareza[mejor] = "legendaria";
    }
    this.pintar(true);
  }
  private ponerEsfera(i: number, x: number, y: number, z: number, rz: Rareza) {
    this.p.set([x, y, z], i * 3);
    this.o.set([x, y, z], i * 3);
    this.estado[i] = LIBRE;
    this.rareza[i] = rz;
    this.giro[i] = new THREE.Quaternion().setFromEuler(new THREE.Euler((this.azar() - 0.5) * 0.9, this.azar() * 6.28, (this.azar() - 0.5) * 0.9));
    this.dormidas = false;
  }
  private enSalida(x: number, z: number, m: number) {
    return x < S.x1 + m && z > S.z0 - m;
  }

  /** La física: `veces` pasos de `h` segundos. */
  private paso(h: number, veces = 1) {
    const r = POZO.r,
      d2 = 2 * r;
    const p = this.p,
      o = this.o,
      n = this.n;
    const cabeza = this.cabezaPos();
    for (let v = 0; v < veces; v++) {
      let mov = 0;
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        if (this.estado[i] === LLEVADA || this.estado[i] === FUERA) continue;
        if (this.estado[i] === CAYENDO) {
          // por el hoyo de la salida: solo cae
          const vy = (p[k + 1] - o[k + 1]) - 9.8 * h * h;
          o[k + 1] = p[k + 1];
          p[k + 1] += vy;
          p[k] += (SALIDA_X - p[k]) * 0.1;
          p[k + 2] += (SALIDA_Z - p[k + 2]) * 0.1;
          if (p[k + 1] < -0.6) this.estado[i] = FUERA;
          mov = 1;
          continue;
        }
        const vx = (p[k] - o[k]) * 0.993,
          vy = (p[k + 1] - o[k + 1]) * 0.993,
          vz = (p[k + 2] - o[k + 2]) * 0.993;
        o[k] = p[k];
        o[k + 1] = p[k + 1];
        o[k + 2] = p[k + 2];
        p[k] += vx;
        p[k + 1] += vy - 9.8 * h * h;
        p[k + 2] += vz;
      }
      for (let it = 0; it < 4; it++) {
        // entre esferas
        for (let i = 0; i < n; i++) {
          if (this.estado[i] !== LIBRE && this.estado[i] !== LLEVADA) continue;
          const ki = i * 3;
          for (let j = i + 1; j < n; j++) {
            if (this.estado[j] !== LIBRE && this.estado[j] !== LLEVADA) continue;
            const kj = j * 3;
            const dx = p[kj] - p[ki];
            if (dx > d2 || dx < -d2) continue;
            const dz = p[kj + 2] - p[ki + 2];
            if (dz > d2 || dz < -d2) continue;
            const dy = p[kj + 1] - p[ki + 1];
            const dd = dx * dx + dy * dy + dz * dz;
            if (dd >= d2 * d2 || dd < 1e-10) continue;
            const l = Math.sqrt(dd);
            const em = (d2 - l) / l;
            // la que lleva la garra no se mueve: empuja a las demás
            const wi = this.estado[i] === LLEVADA ? 0 : this.estado[j] === LLEVADA ? 1 : 0.5;
            const wj = 1 - wi;
            p[ki] -= dx * em * wi;
            p[ki + 1] -= dy * em * wi;
            p[ki + 2] -= dz * em * wi;
            p[kj] += dx * em * wj;
            p[kj + 1] += dy * em * wj;
            p[kj + 2] += dz * em * wj;
          }
        }
        // paredes, piso, el cajón de la salida y la cabeza de la garra
        for (let i = 0; i < n; i++) {
          if (this.estado[i] !== LIBRE) continue;
          const k = i * 3;
          if (p[k + 1] < r) {
            p[k + 1] = r;
            // roce con el piso
            o[k] = p[k] - (p[k] - o[k]) * 0.8;
            o[k + 2] = p[k + 2] - (p[k + 2] - o[k + 2]) * 0.8;
          }
          p[k] = Math.min(POZO.ancho - r, Math.max(-POZO.ancho + r, p[k]));
          p[k + 2] = Math.min(POZO.fondo - r, Math.max(-POZO.fondo + r, p[k + 2]));
          if (this.enSalida(p[k], p[k + 2], r)) {
            // afuera del cajón, por el lado más corto
            const ax = S.x1 + r - p[k],
              az = p[k + 2] - (S.z0 - r);
            if (ax < az) p[k] = S.x1 + r;
            else p[k + 2] = S.z0 - r;
          }
          const cx = p[k] - cabeza.x,
            cy = p[k + 1] - cabeza.y,
            cz = p[k + 2] - cabeza.z;
          const cd = Math.hypot(cx, cy, cz);
          if (cd < r + 0.1 && cd > 1e-6) {
            const em = (r + 0.1 - cd) / cd;
            p[k] += cx * em;
            p[k + 1] += cy * em;
            p[k + 2] += cz * em;
          }
        }
      }
      for (let i = 0; i < n; i++) {
        if (this.estado[i] !== LIBRE) continue;
        const k = i * 3;
        mov = Math.max(mov, Math.abs(p[k] - o[k]) + Math.abs(p[k + 1] - o[k + 1]) + Math.abs(p[k + 2] - o[k + 2]));
      }
      this.quieta = mov < 2e-4 ? this.quieta + 1 : 0;
    }
    if (this.quieta > 90) this.dormidas = true;
  }
  /** Despierta la física (algo se movió). */
  private despertar() {
    this.dormidas = false;
    this.quieta = 0;
  }

  /** Copia las posiciones a las mallas (y hace rodar las esferas según cuánto se movieron). */
  private pintar(todo = false) {
    const m = new THREE.Matrix4(),
      s = new THREE.Vector3(1, 1, 1),
      pos = new THREE.Vector3(),
      eje = new THREE.Vector3(),
      q = new THREE.Quaternion(),
      cero = new THREE.Vector3(0, 0, 0);
    const color = new THREE.Color();
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      pos.set(this.p[k], this.p[k + 1], this.p[k + 2]);
      // rodar
      const dx = this.p[k] - this.o[k],
        dz = this.p[k + 2] - this.o[k + 2];
      const d = Math.hypot(dx, dz);
      if (d > 1e-5 && this.estado[i] === LIBRE) {
        eje.set(dz, 0, -dx).normalize();
        this.giro[i].premultiply(q.setFromAxisAngle(eje, d / POZO.r));
      }
      const oculta = this.estado[i] === FUERA;
      m.compose(pos, this.giro[i], oculta ? cero : s);
      this.tapas.setMatrixAt(i, m);
      this.fondos.setMatrixAt(i, m);
      this.aros.setMatrixAt(i, m);
      if (todo) this.tapas.setColorAt(i, color.setHex(RAREZAS[this.rareza[i]].color));
    }
    this.tapas.instanceMatrix.needsUpdate = true;
    this.fondos.instanceMatrix.needsUpdate = true;
    this.aros.instanceMatrix.needsUpdate = true;
    if (todo && this.tapas.instanceColor) this.tapas.instanceColor.needsUpdate = true;
  }

  /* ============================ la garra ============================ */
  private cabezaPos() {
    return { x: this.gx, y: this.gy, z: this.gz };
  }
  private colocarGarra() {
    this.puente.position.x = this.gx;
    this.carro.position.z = this.gz;
    const largo = POZO.riel - 0.12 - this.gy - 0.06;
    this.soga.scale.y = Math.max(0.01, largo);
    this.soga.position.y = -0.12 - largo / 2;
    this.cabeza.position.y = this.gy - POZO.riel;
    // dedos: abiertos hacia afuera o cerrados (más cerrados si llevan una esfera)
    const cerrado = this.llevada >= 0 ? 0.32 : -0.08;
    const a = THREE.MathUtils.lerp(cerrado, 0.75, this.abierta);
    for (const d of this.dedos) d.rotation.x = a;
    if (this.llevada >= 0) {
      const k = this.llevada * 3;
      this.p[k] = this.o[k] = this.gx;
      this.p[k + 1] = this.o[k + 1] = this.gy - 0.2;
      this.p[k + 2] = this.o[k + 2] = this.gz;
    }
  }
  /** Cuánto puede bajar: hasta que las uñas toquen la esfera más alta debajo (o el piso). */
  private topeDebajo() {
    let tope = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.estado[i] !== LIBRE) continue;
      const k = i * 3;
      const d = Math.hypot(this.p[k] - this.gx, this.p[k + 2] - this.gz);
      if (d < POZO.r + 0.06) tope = Math.max(tope, this.p[k + 1] + Math.sqrt(Math.max(0, (POZO.r + 0.06) ** 2 - d * d)) * 0.8);
    }
    // la cabeza queda un poco arriba del tope: los dedos abrazan la esfera
    return Math.max(tope + 0.12, POZO.r + 0.16);
  }

  /** Empieza un tiro (la ficha ya se gastó). */
  empezar() {
    if (this.fase !== "libre") return;
    this.fase = "mueve";
    this.tFase = 0;
    this.resta = POZO.tiempo;
    this.ev.sonido("moneda", 0.8);
  }
  get ocupada() {
    return this.fase !== "libre";
  }
  private cambiar(f: FaseGarra) {
    this.fase = f;
    this.tFase = 0;
  }
  /** Se cerró la tarjeta del premio: la esfera se va y entra otra por arriba. */
  cerrarPremio() {
    if (this.revela) {
      this.escena.remove(this.revela.grupo);
      this.revela = null;
    }
    this.brillo.intensity = 0;
    if (this.fase === "premio") this.cambiar("libre");
  }

  /**
   * Cada cuadro. `x`, `z`: la palanca (−1…1; z positivo = hacia la cámara). `boton`: se apretó el botón
   * grande en este cuadro.
   */
  actualizar(dt: number, x: number, z: number, boton: boolean) {
    dt = Math.min(dt, 1 / 20);
    this.t += dt;
    this.tFase += dt;
    this.luces.forEach((l, i) => ((l.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25 + 0.9 * Math.max(0, Math.sin(this.t * (this.ocupada ? 9 : 3) - i * 0.7))));
    switch (this.fase) {
      case "mueve": {
        this.resta -= dt;
        const lim = 0.08;
        this.gx = THREE.MathUtils.clamp(this.gx + x * POZO.vel * dt, -POZO.ancho + lim + 0.06, POZO.ancho - lim - 0.06);
        this.gz = THREE.MathUtils.clamp(this.gz + z * POZO.vel * dt, -POZO.fondo + lim + 0.06, POZO.fondo - lim - 0.06);
        // la garra se mece un poquito al moverse
        this.cabeza.rotation.z = THREE.MathUtils.lerp(this.cabeza.rotation.z, -x * 0.12, 1 - Math.exp(-dt * 6));
        this.cabeza.rotation.x = THREE.MathUtils.lerp(this.cabeza.rotation.x, z * 0.12, 1 - Math.exp(-dt * 6));
        if ((boton && this.tFase > 0.25) || this.resta <= 0) {
          this.cambiar("baja");
          this.ev.sonido("canonCarga", 0.7);
        }
        break;
      }
      case "baja": {
        this.abierta = Math.min(1, this.abierta + dt * 2.5);
        this.cabeza.rotation.z *= 0.9;
        this.cabeza.rotation.x *= 0.9;
        this.bajarHasta = this.topeDebajo();
        this.gy = Math.max(this.bajarHasta, this.gy - dt * 0.75);
        if (this.gy <= this.bajarHasta + 1e-4 && this.abierta >= 1) {
          this.cambiar("cierra");
          this.ev.sonido("golpe", 0.6);
          this.despertar();
        }
        break;
      }
      case "cierra": {
        this.abierta = Math.max(0, 1 - this.tFase / 0.5);
        if (this.tFase >= 0.5) {
          // ¿agarró una? la más alta que quedó entre los dedos, y de esas, la más centrada
          let mejor = -1,
            dm = 1e9;
          for (let i = 0; i < this.n; i++) {
            if (this.estado[i] !== LIBRE) continue;
            const k = i * 3;
            const d = Math.hypot(this.p[k] - this.gx, this.p[k + 2] - this.gz);
            if (d > ALCANCE_GARRA || this.p[k + 1] < this.gy - 0.36) continue;
            const v = d - (this.p[k + 1] - this.gy) * 0.3;
            if (v < dm) {
              dm = v;
              mejor = i;
            }
          }
          const d = mejor >= 0 ? Math.hypot(this.p[mejor * 3] - this.gx, this.p[mejor * 3 + 2] - this.gz) : 1;
          this.agarre = mejor >= 0 ? agarra(d, this.rareza[mejor], this.fallos, this.azar()) : "nada";
          if (mejor >= 0 && this.agarre !== "nada") {
            this.llevada = mejor;
            this.estado[mejor] = LLEVADA;
          }
          this.despertar();
          this.cambiar("sube");
        }
        break;
      }
      case "sube":
        this.gy = Math.min(POZO.arriba, this.gy + dt * 0.6);
        if (this.llevada >= 0 && this.agarre === "resbala" && this.gy > this.bajarHasta + (POZO.arriba - this.bajarHasta) * 0.55) this.soltar(false);
        if (this.gy >= POZO.arriba) this.cambiar("vuelve");
        break;
      case "vuelve": {
        const dx = SALIDA_X - this.gx,
          dz = SALIDA_Z - this.gz;
        const d = Math.hypot(dx, dz);
        const v = Math.min(d, dt * 0.7);
        if (d > 1e-5) {
          this.gx += (dx / d) * v;
          this.gz += (dz / d) * v;
        }
        // se mece al frenar
        this.cabeza.rotation.z = Math.sin(this.tFase * 6) * 0.05 * Math.min(1, d * 4);
        if (d < 0.005) {
          this.cambiar("suelta");
          this.ev.sonido("nota", 0.8);
        }
        break;
      }
      case "suelta":
        this.abierta = Math.min(1, this.tFase / 0.35);
        if (this.tFase >= 0.35) {
          this.despertar();
          if (this.llevada >= 0) {
            this.estado[this.llevada] = CAYENDO;
            const k = this.llevada * 3;
            this.o[k + 1] = this.p[k + 1];
            this.revelando = this.llevada;
            this.llevada = -1;
            this.cambiar("cae");
            this.ev.sonido("caja", 1.3);
          } else {
            this.cambiar("libre");
            this.abierta = 0.6;
            this.ev.sonido("error");
            this.ev.fallo(this.agarre === "resbala");
          }
        }
        break;
      case "cae":
        if (this.tFase > 0.9) this.empezarRevelar();
        break;
      case "abre":
        this.animarRevelar(dt);
        break;
      case "premio":
        if (this.revela) {
          this.revela.grupo.rotation.y += dt * 0.8;
          this.revela.grupo.position.y += Math.sin(this.t * 2.4) * 0.0008;
        }
        break;
    }
    if (!this.dormidas || this.llevada >= 0 || this.fase === "baja" || this.fase === "cierra") {
      this.paso(dt / 2, 2);
      this.pintar();
    }
    this.colocarGarra();
    this.particulas.actualizar(dt);
  }
  private revelando = -1;

  /** Se le resbaló: vuelve a la física desde donde está (cae y rebota). */
  private soltar(fin: boolean) {
    const i = this.llevada;
    if (i < 0) return;
    this.estado[i] = LIBRE;
    const k = i * 3;
    // un empujoncito hacia un lado
    this.o[k] = this.p[k] - (this.azar() - 0.5) * 0.01;
    this.o[k + 2] = this.p[k + 2] - (this.azar() - 0.5) * 0.01;
    this.llevada = -1;
    this.despertar();
    this.ev.sonido("rebote", 0.9);
    if (!fin) this.ev.aviso("¡Casi! Se le resbaló");
  }

  /** La esfera aparece frente a la cámara (grande), gira y se abre. */
  private empezarRevelar() {
    const i = this.revelando;
    const rz = this.rareza[i];
    const g = new THREE.Group();
    const r = POZO.r;
    const color = RAREZAS[rz].color;
    const tapa = new THREE.Mesh(
      new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, clearcoat: 1, emissive: color, emissiveIntensity: rz === "legendaria" ? 0.35 : 0.08 }),
    );
    const fondo = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 1 }));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(r * 1.01, r * 0.07, 8, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
    aro.rotation.x = Math.PI / 2;
    // adentro, un brillo del color de la rareza
    const luz = new THREE.Mesh(new THREE.SphereGeometry(r * 0.7, 20, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    luz.name = "luz";
    luz.scale.setScalar(0.01);
    g.add(tapa, fondo, aro, luz);
    // frente a la cámara
    const dir = new THREE.Vector3();
    this.camara.getWorldDirection(dir);
    g.position.copy(this.camara.position).addScaledVector(dir, 1.15);
    g.position.y += 0.04;
    g.scale.setScalar(0.01);
    this.escena.add(g);
    this.revela = { grupo: g, tapa, rareza: rz };
    this.brillo.position.copy(g.position).add(new THREE.Vector3(0, 0.2, 0.3));
    this.cambiar("abre");
    this.ev.sonido("rebote", 1.2);
    // y por arriba entra otra esfera (la máquina nunca se vacía)
    this.rellenar(i);
  }
  private animarRevelar(dt: number) {
    const v = this.revela!;
    const t = this.tFase;
    // aparece con un saltito, gira cada vez más rápido y se abre
    const s = t < 0.35 ? 1 - Math.pow(1 - t / 0.35, 3) * 1.0 : 1 + Math.sin(Math.min(1, (t - 0.35) / 0.25) * Math.PI) * 0.08;
    v.grupo.scale.setScalar(Math.max(0.01, s) * 1.25);
    v.grupo.rotation.y += dt * (4 + t * 10);
    v.grupo.rotation.z = Math.sin(t * 20) * 0.08 * Math.min(1, t);
    this.brillo.intensity = Math.min(1, t) * 3;
    const abre = Math.max(0, (t - 1.1) / 0.35);
    if (abre > 0) {
      const k = Math.min(1, abre);
      v.grupo.rotation.z = 0;
      v.tapa.position.set(0, k * 0.14, -k * 0.04);
      v.tapa.rotation.x = -k * 1.6;
      const luz = v.grupo.getObjectByName("luz")!;
      luz.scale.setScalar(0.01 + k * 1.4);
      ((luz as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(k < 1 ? 0xffffff : RAREZAS[v.rareza].color).lerp(new THREE.Color(0xffffff), 0.5);
    }
    if (t >= 1.5) {
      const p = v.grupo.position;
      const c = RAREZAS[v.rareza].color;
      this.particulas.emitir(p.x, p.y, p.z, { n: v.rareza === "legendaria" ? 120 : 70, color: [c, 0xffffff, 0xfff07a, 0xff9fd0], vel: 1.6, arriba: 1.2, tam: 0.045, vida: 1.4, gravedad: 1.2 });
      this.brillo.intensity = 4;
      this.cambiar("premio");
      this.ev.sonido("mision");
      this.ev.premio(v.rareza);
    }
  }
  /** Vuelve a poner una esfera (la que salió) arriba, para que caiga sobre el montón. */
  private rellenar(i: number) {
    const x = (this.azar() - 0.5) * 1.4 + 0.2,
      z = (this.azar() - 0.5) * 1.0 - 0.2;
    this.ponerEsfera(i, x, POZO.alto + 0.2, z, rarezaAlAzar(this.azar()));
    const c = new THREE.Color(RAREZAS[this.rareza[i]].color);
    this.tapas.setColorAt(i, c);
    if (this.tapas.instanceColor) this.tapas.instanceColor.needsUpdate = true;
  }

  /** Ajusta la cámara a la pantalla (en un celular parado se aleja y mira más desde arriba). */
  ajustar(aspecto: number) {
    const c = this.camara;
    c.aspect = aspecto;
    if (aspecto >= 1.2) {
      c.fov = 50;
      c.position.set(0, 1.95, 2.05);
    } else if (aspecto >= 0.8) {
      c.fov = 56;
      c.position.set(0, 2.35, 2.35);
    } else {
      c.fov = 64;
      c.position.set(0, 2.9, 2.55);
    }
    c.lookAt(0, 0.18, -0.12);
    c.updateProjectionMatrix();
  }

  /* ---------------- para las pruebas ---------------- */
  /** Las esferas que se ven arriba del montón (x, z, rareza). */
  arriba(): { x: number; z: number; y: number; rareza: Rareza; i: number }[] {
    const out: { x: number; z: number; y: number; rareza: Rareza; i: number }[] = [];
    for (let i = 0; i < this.n; i++) {
      if (this.estado[i] !== LIBRE) continue;
      const k = i * 3;
      const x = this.p[k],
        y = this.p[k + 1],
        z = this.p[k + 2];
      let tapada = false;
      for (let j = 0; j < this.n && !tapada; j++) {
        if (j === i || this.estado[j] !== LIBRE) continue;
        const kj = j * 3;
        if (this.p[kj + 1] > y + 0.05 && Math.hypot(this.p[kj] - x, this.p[kj + 2] - z) < POZO.r * 1.5) tapada = true;
      }
      if (!tapada) out.push({ x, y, z, rareza: this.rareza[i], i });
    }
    return out;
  }
  /** Las esferas que siguen en el pozo. */
  enPozo() {
    let c = 0;
    for (let i = 0; i < this.n; i++) if (this.estado[i] === LIBRE) c++;
    return c;
  }
  /** La esfera más alta (la cima del montón) y cuánto se salen las esferas de las paredes. */
  medidas() {
    let alto = 0,
      fuera = 0,
      encima = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.estado[i] !== LIBRE) continue;
      const k = i * 3;
      alto = Math.max(alto, this.p[k + 1]);
      fuera = Math.max(fuera, Math.abs(this.p[k]) + POZO.r - POZO.ancho, Math.abs(this.p[k + 2]) + POZO.r - POZO.fondo, POZO.r - this.p[k + 1]);
      for (let j = i + 1; j < this.n; j++) {
        if (this.estado[j] !== LIBRE) continue;
        const kj = j * 3;
        encima = Math.max(encima, 2 * POZO.r - Math.hypot(this.p[kj] - this.p[k], this.p[kj + 1] - this.p[k + 1], this.p[kj + 2] - this.p[k + 2]));
      }
    }
    return { alto, fuera, encima };
  }
  ponerGarra(x: number, z: number) {
    this.gx = x;
    this.gz = z;
  }
}
