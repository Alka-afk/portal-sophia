/**
 * Cinnabot, el protagonista: el mismo modelo 3D de la app de clases (clase3d/public/cinnabot.glb), con
 * sombreado toon, contorno y su cara animada en la pantalla… y patitas nuevas para correr y saltar.
 *
 * Todas las animaciones son procedurales (se calculan con senos y resortes en cada cuadro): no hace falta
 * animar el modelo en Blender. Partes que se mueven: cuerpo, cabeza, brazos, orejas (¡sirven de hélice para
 * planear!), antena con resorte y las patas.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import urlModelo from "../../clase3d/public/cinnabot.glb?url";
import { Cara, type Expresion } from "./cara";
import { gradiente, materialContorno } from "./geometrias";

export type EstadoAnim =
  | "quieto"
  | "corre"
  | "aire"
  | "planeo"
  | "golpe"
  | "carga"
  | "giro"
  | "bomba"
  | "bombaCae"
  | "aterriza"
  | "largo"
  | "mortal"
  | "voltereta"
  | "agachado"
  | "herido"
  | "celebra";

export interface Pose {
  estado: EstadoAnim;
  /** Segundos en el estado actual. */
  t: number;
  /** Rapidez horizontal (unidades por segundo). */
  rapidez: number;
  vy: number;
  enSuelo: boolean;
  /** 0..1 cuánto lleva cargado el giro. */
  carga: number;
  /** Para parpadear mientras es invulnerable. */
  invulnerable: boolean;
}

/** Tamaño del modelo en el juego: Cinnabot queda de ~1,35 de alto. */
const ESCALA = 0.5;
/** Cuánto se sube el modelo (en unidades del modelo) para que quepan las patas. */
const SUBIR = 0.28;
/** Centro de giro para volteretas (en unidades del juego, desde los pies). */
export const CENTRO = 0.62;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (dt: number, rapidez: number) => 1 - Math.exp(-dt * rapidez);

interface Parte {
  nodo: THREE.Object3D;
  base: THREE.Euler;
}

export class Cinnabot {
  /** En el mundo: el juego le pone posición (los pies) y el giro hacia donde mira. */
  readonly raiz = new THREE.Group();
  /** Estirar/aplastar y volteretas. */
  readonly pivote = new THREE.Group();
  readonly cara = new Cara();
  private modelo = new THREE.Group();
  private partes: Record<string, Parte> = {};
  private piernaL = new THREE.Group();
  private piernaR = new THREE.Group();
  private materiales: THREE.MeshToonMaterial[] = [];
  private foco: THREE.MeshBasicMaterial | null = null;
  private t = 0;
  private fasePaso = 0;
  private estira = 1; // resorte de estirar/aplastar
  private vEstira = 0;
  private antena = { x: 0, z: 0, vx: 0, vz: 0 };
  private velPrev = new THREE.Vector3();
  private posPrev = new THREE.Vector3();
  private giroAcum = 0;
  private flipAcum = 0;
  private destello = 0;
  private expresionFija: { e: Expresion; t: number } | null = null;

  static async cargar(alProgreso?: (p: number) => void): Promise<Cinnabot> {
    const gltf = await new GLTFLoader().loadAsync(urlModelo, (e) => e.total && alProgreso?.(e.loaded / e.total));
    const c = new Cinnabot();
    c.armar(gltf.scene);
    return c;
  }

  private armar(escena: THREE.Object3D) {
    this.raiz.add(this.pivote);
    this.pivote.position.y = CENTRO;
    this.pivote.add(this.modelo);
    this.modelo.scale.setScalar(ESCALA);
    this.modelo.position.y = -CENTRO;
    escena.position.y = SUBIR;
    this.modelo.add(escena);

    const g = gradiente();
    const conBorde = new Set(["Cabeza", "Oreja_L", "Oreja_R", "Cuerpo", "Brazo_L", "Brazo_R"]);
    let colorCuerpo = new THREE.Color(0xeaf0ff);
    // (primero se juntan las mallas: si no, el recorrido entraría a los contornos recién agregados)
    const mallas: THREE.Mesh[] = [];
    escena.traverse((o) => (o as THREE.Mesh).isMesh && mallas.push(o as THREE.Mesh));
    mallas.forEach((m) => {
      const viejo = m.material as THREE.MeshStandardMaterial;
      const nombre = viejo.name;
      m.castShadow = true;
      m.receiveShadow = false;
      if (nombre === "Pantalla") {
        m.material = new THREE.MeshBasicMaterial({ map: this.cara.textura, toneMapped: false });
      } else if (nombre === "Foco") {
        this.foco = new THREE.MeshBasicMaterial({ color: 0x9fe6ff, toneMapped: false });
        m.material = this.foco;
      } else if (nombre === "Visor") {
        const mt = new THREE.MeshToonMaterial({ color: 0x0b1430, gradientMap: g, emissive: new THREE.Color(0) });
        this.materiales.push(mt);
        m.material = mt;
      } else {
        const mt = new THREE.MeshToonMaterial({ color: viejo.color.clone(), gradientMap: g, emissive: new THREE.Color(0) });
        if (nombre === "Cuerpo") colorCuerpo = viejo.color.clone();
        this.materiales.push(mt);
        m.material = mt;
      }
      viejo.dispose();
      // contorno solo en las piezas «gorditas» (como en clase3d): en las láminas finas (visor, pantalla,
      // panza) la malla inflada taparía la cara
      if (conBorde.has(m.name)) {
        const borde = new THREE.Mesh(m.geometry, materialContorno(0x4a68c8, 0.03));
        borde.userData.contorno = true;
        m.add(borde);
      }
    });
    for (const n of ["Cuerpo", "Cabeza", "Brazo_L", "Brazo_R", "Oreja_L", "Oreja_R", "Antena"]) {
      const nodo = escena.getObjectByName(n);
      if (nodo) this.partes[n] = { nodo, base: nodo.rotation.clone() };
    }

    // ---- patas nuevas (en unidades del modelo): cadera dentro de la panza, pie redondo ----
    const matPata = new THREE.MeshToonMaterial({ color: colorCuerpo, gradientMap: g, emissive: new THREE.Color(0) });
    const matPie = new THREE.MeshToonMaterial({ color: 0x9cc0ff, gradientMap: g, emissive: new THREE.Color(0) });
    this.materiales.push(matPata, matPie);
    const geoPata = new THREE.CapsuleGeometry(0.1, 0.32, 4, 10);
    geoPata.translate(0, -0.27, 0);
    const geoPie = new THREE.SphereGeometry(1, 16, 10);
    geoPie.scale(0.16, 0.09, 0.22);
    geoPie.translate(0, -0.56, 0.06);
    for (const [pierna, x] of [
      [this.piernaL, -0.22],
      [this.piernaR, 0.22],
    ] as const) {
      pierna.position.set(x, 0.38 + SUBIR, 0);
      const pata = new THREE.Mesh(geoPata, matPata);
      const pie = new THREE.Mesh(geoPie, matPie);
      for (const m of [pata, pie]) {
        m.castShadow = true;
        const borde = new THREE.Mesh(m.geometry, materialContorno(0x4a68c8, 0.03));
        borde.userData.contorno = true;
        m.add(borde);
        pierna.add(m);
      }
      this.modelo.add(pierna);
    }
  }

  /** Muestra una expresión por un rato (al recibir un golpe, al tomar un cristal…). */
  expresar(e: Expresion, segundos = 1.2) {
    this.expresionFija = { e, t: segundos };
  }
  /** Destello blanco (golpe recibido) o celeste (carga). */
  destellar(s = 0.25) {
    this.destello = s;
  }

  private rot(n: string, x = 0, y = 0, z = 0) {
    const p = this.partes[n];
    if (!p) return;
    p.nodo.rotation.set(p.base.x + x, p.base.y + y, p.base.z + z);
  }

  /** Avanza la animación. `pos` y `dir` son los del jugador en el mundo. */
  animar(dt: number, pose: Pose, pos: THREE.Vector3, dir: number) {
    this.t += dt;
    const t = this.t;
    const { estado } = pose;
    this.raiz.position.copy(pos);
    this.raiz.rotation.y = dir;

    // ---- velocidad y aceleración (para la antena con resorte) ----
    const vel = new THREE.Vector3().subVectors(pos, this.posPrev).divideScalar(Math.max(dt, 1e-4));
    if (vel.lengthSq() > 900) vel.set(0, 0, 0); // teletransporte
    const acel = new THREE.Vector3().subVectors(vel, this.velPrev).divideScalar(Math.max(dt, 1e-4));
    this.velPrev.copy(vel);
    this.posPrev.copy(pos);
    // aceleración en el espacio de Cinnabot (adelante = +z local)
    const s = Math.sin(dir),
      c = Math.cos(dir);
    const aAdel = acel.x * s + acel.z * c;
    const aLado = acel.x * c - acel.z * s;
    const ant = this.antena;
    ant.vx += (-ant.x * 160 - ant.vx * 9 - aAdel * 0.02 - acel.y * 0.004) * dt;
    ant.vz += (-ant.z * 160 - ant.vz * 9 + aLado * 0.02) * dt;
    ant.x = THREE.MathUtils.clamp(ant.x + ant.vx * dt, -0.9, 0.9);
    ant.z = THREE.MathUtils.clamp(ant.z + ant.vz * dt, -0.9, 0.9);

    // ---- estirar / aplastar ----
    let metaEstira = 1;
    if (!pose.enSuelo && estado !== "planeo" && estado !== "giro") metaEstira = THREE.MathUtils.clamp(1 + pose.vy * 0.012, 0.88, 1.16);
    if (estado === "agachado") metaEstira = 0.72;
    if (estado === "aterriza") metaEstira = 0.8;
    if (estado === "carga") metaEstira = 0.9 + Math.sin(t * 40) * 0.02;
    this.vEstira += ((metaEstira - this.estira) * 260 - this.vEstira * 16) * dt;
    this.estira += this.vEstira * dt;
    const e = THREE.MathUtils.clamp(this.estira, 0.55, 1.45);
    this.pivote.scale.set(1 / Math.sqrt(e), e, 1 / Math.sqrt(e));

    // ---- rotaciones del pivote: volteretas, giro, salto largo ----
    let rx = 0;
    let ry = 0;
    if (estado === "giro") {
      this.giroAcum += dt * 26;
      ry = this.giroAcum;
    } else {
      this.giroAcum = 0;
    }
    if (estado === "mortal" || estado === "voltereta" || estado === "bomba") {
      const dur = estado === "bomba" ? 0.24 : estado === "voltereta" ? 0.62 : 0.55;
      const sentido = estado === "voltereta" ? -1 : 1;
      this.flipAcum = sentido * Math.min(1, pose.t / dur) * Math.PI * 2;
      rx = this.flipAcum;
    } else if (estado === "largo") {
      rx = lerp(0, 1.15, Math.min(1, pose.t / 0.12));
    } else if (estado === "corre") {
      rx = Math.min(0.22, pose.rapidez * 0.026);
    }
    this.pivote.rotation.x = lerp(this.pivote.rotation.x, rx, estado === "mortal" || estado === "voltereta" || estado === "bomba" || estado === "largo" ? 1 : suave(dt, 14));
    this.pivote.rotation.y = ry;
    this.pivote.rotation.z = lerp(this.pivote.rotation.z, estado === "corre" ? -aLado * 0.004 : 0, suave(dt, 8));

    // ---- extremidades ----
    let brazoL = { x: 0, z: 0 },
      brazoR = { x: 0, z: 0 };
    let piernaL = 0,
      piernaR = 0;
    let orejaL = 0,
      orejaR = 0,
      orejaX = 0;
    let cabeza = { x: 0, y: 0, z: 0 };
    let bob = 0;
    const rapidez = pose.rapidez;

    switch (estado) {
      case "quieto": {
        bob = Math.sin(t * 2.4) * 0.025;
        brazoL.z = Math.sin(t * 2.4) * 0.06;
        brazoR.z = -Math.sin(t * 2.4) * 0.06;
        orejaL = Math.sin(t * 1.6) * 0.06;
        orejaR = -Math.sin(t * 1.6 + 0.6) * 0.06;
        cabeza.z = Math.sin(t * 0.9) * 0.05;
        break;
      }
      case "corre": {
        this.fasePaso += dt * (5 + rapidez * 1.45);
        const f = this.fasePaso;
        const amp = Math.min(1, 0.35 + rapidez * 0.1);
        piernaL = Math.sin(f) * amp;
        piernaR = -Math.sin(f) * amp;
        brazoL.x = -Math.sin(f) * amp * 0.9;
        brazoR.x = Math.sin(f) * amp * 0.9;
        brazoL.z = -0.15;
        brazoR.z = 0.15;
        bob = Math.abs(Math.sin(f)) * 0.06;
        orejaX = -0.25 - rapidez * 0.04; // las orejas se van para atrás con el viento
        orejaL = 0.1 + Math.sin(f * 2) * 0.08;
        orejaR = -0.1 - Math.sin(f * 2) * 0.08;
        break;
      }
      case "aire":
      case "mortal":
      case "voltereta": {
        const sube = pose.vy > 0;
        piernaL = sube ? -0.7 : -0.25;
        piernaR = sube ? 0.35 : 0.2;
        brazoL.z = sube ? -1.9 : -1.3;
        brazoR.z = sube ? 1.9 : 1.3;
        orejaL = sube ? 0.35 : -0.25;
        orejaR = sube ? -0.35 : 0.25;
        break;
      }
      case "planeo": {
        // ¡las orejas giran como hélice!
        const aleteo = Math.sin(t * 34);
        orejaL = -0.55 - aleteo * 0.55;
        orejaR = 0.55 + aleteo * 0.55;
        piernaL = Math.sin(t * 9) * 0.45;
        piernaR = -Math.sin(t * 9) * 0.45;
        brazoL.z = -0.6;
        brazoR.z = 0.6;
        bob = Math.sin(t * 17) * 0.02;
        break;
      }
      case "golpe": {
        const k = Math.sin(Math.min(1, pose.t / 0.22) * Math.PI);
        brazoR.x = -1.55 * k;
        brazoR.z = 0.4 * (1 - k);
        brazoL.x = 0.6 * k;
        cabeza.y = -0.2 * k;
        piernaL = -0.4 * k;
        piernaR = 0.3 * k;
        this.pivote.rotation.y = -0.35 * k;
        break;
      }
      case "carga": {
        brazoL.z = -0.4;
        brazoR.z = 0.4;
        brazoL.x = -0.5;
        brazoR.x = -0.5;
        orejaL = 0.2 + Math.sin(t * 50) * 0.05;
        orejaR = -0.2 - Math.sin(t * 50) * 0.05;
        piernaL = -0.25;
        piernaR = 0.25;
        break;
      }
      case "giro": {
        brazoL.z = -1.45;
        brazoR.z = 1.45;
        orejaL = -0.75;
        orejaR = 0.75;
        piernaL = -0.15;
        piernaR = 0.15;
        break;
      }
      case "bomba": {
        piernaL = piernaR = -1.2;
        brazoL.z = -1;
        brazoR.z = 1;
        break;
      }
      case "bombaCae": {
        piernaL = piernaR = 0;
        brazoL.z = -2.6;
        brazoR.z = 2.6;
        orejaL = 0.6;
        orejaR = -0.6;
        break;
      }
      case "aterriza": {
        piernaL = -0.3;
        piernaR = 0.3;
        brazoL.z = -0.9;
        brazoR.z = 0.9;
        orejaL = -0.35;
        orejaR = 0.35;
        break;
      }
      case "largo": {
        brazoL.x = brazoR.x = -2.6;
        brazoL.z = -0.2;
        brazoR.z = 0.2;
        piernaL = 0.5;
        piernaR = 0.35;
        orejaX = -0.6;
        break;
      }
      case "agachado": {
        piernaL = -0.5;
        piernaR = -0.5;
        orejaL = -0.3;
        orejaR = 0.3;
        brazoL.z = -0.3;
        brazoR.z = 0.3;
        break;
      }
      case "herido": {
        brazoL.z = -2.2 + Math.sin(t * 30) * 0.3;
        brazoR.z = 2.2 - Math.sin(t * 30) * 0.3;
        piernaL = 0.5;
        piernaR = -0.5;
        cabeza.x = -0.25;
        break;
      }
      case "celebra": {
        brazoL.z = -2.5 + Math.sin(t * 14) * 0.25;
        brazoR.z = 2.5 - Math.sin(t * 14) * 0.25;
        orejaL = -0.5 - Math.sin(t * 20) * 0.3;
        orejaR = 0.5 + Math.sin(t * 20) * 0.3;
        bob = Math.abs(Math.sin(t * 7)) * 0.15;
        this.pivote.rotation.y = t * 6;
        break;
      }
    }

    // ---- aplicar (con suavizado para que nada salte de golpe) ----
    const k = suave(dt, estado === "golpe" || estado === "giro" ? 40 : 16);
    const act = (n: string, x: number, y: number, z: number) => {
      const p = this.partes[n];
      if (!p) return;
      const r = p.nodo.rotation;
      r.set(lerp(r.x, p.base.x + x, k), lerp(r.y, p.base.y + y, k), lerp(r.z, p.base.z + z, k));
    };
    act("Brazo_L", brazoL.x, 0, brazoL.z); // z negativo = hacia afuera en el brazo izquierdo; positivo en el derecho
    act("Brazo_R", brazoR.x, 0, brazoR.z);
    act("Oreja_L", orejaX, 0, orejaL);
    act("Oreja_R", orejaX, 0, orejaR);
    act("Cabeza", cabeza.x, cabeza.y, cabeza.z);
    const kp = suave(dt, estado === "planeo" ? 30 : 18);
    this.piernaL.rotation.x = lerp(this.piernaL.rotation.x, piernaL, kp);
    this.piernaR.rotation.x = lerp(this.piernaR.rotation.x, piernaR, kp);
    this.rot("Antena", this.antena.x, 0, this.antena.z);
    const cuerpo = this.partes.Cuerpo;
    if (cuerpo) cuerpo.nodo.position.y = 0.74 + bob * 2;

    // ---- cara ----
    if (this.expresionFija) {
      this.expresionFija.t -= dt;
      this.cara.expresion = this.expresionFija.e;
      if (this.expresionFija.t <= 0) this.expresionFija = null;
    } else {
      this.cara.expresion =
        estado === "planeo" || estado === "mortal" || estado === "giro"
          ? "feliz"
          : estado === "carga" || estado === "bomba" || estado === "bombaCae"
            ? "sorprendido"
            : estado === "herido"
              ? "preocupado"
              : estado === "corre" && rapidez > 6
                ? "explica"
                : "neutral";
    }
    this.cara.mirarX = THREE.MathUtils.clamp(aLado * -0.01, -0.6, 0.6);
    this.cara.boca = estado === "golpe" || estado === "giro" ? 0.6 : 0;
    this.cara.actualizar(dt);

    // ---- destellos ----
    this.destello = Math.max(0, this.destello - dt);
    const brillo = estado === "carga" ? 0.25 + Math.sin(t * 30) * 0.15 + pose.carga * 0.2 : this.destello > 0 ? this.destello * 3 : 0;
    const colorBrillo = estado === "carga" ? 0x7fd8ff : 0xffffff;
    for (const m of this.materiales) {
      m.emissive.setHex(colorBrillo);
      m.emissiveIntensity = brillo;
    }
    if (this.foco) this.foco.color.setHSL(0.54, 1, 0.75 + Math.sin(t * 5) * 0.1);
    // parpadeo mientras es invulnerable
    this.raiz.visible = !pose.invulnerable || Math.floor(t * 18) % 2 === 0;
  }
}
