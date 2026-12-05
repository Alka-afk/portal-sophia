/**
 * Cinnabot, el protagonista: el mismo modelo 3D de la app de clases (clase3d/public/cinnabot.glb), con
 * su cara animada en la pantalla… redondeado para el juego (cabeza más redondita, panza más gordita) y
 * SIN patas: flota sobre un cojín de luz celeste que sale de un propulsor bajo la panza, con un núcleo
 * que late en el pecho. El propulsor se apaga, se enciende o va a todo según lo que haga.
 *
 * Todas las animaciones son procedurales (senos y resortes en cada cuadro): no hace falta animar el modelo
 * en Blender. Se mueven el cuerpo, la cabeza, los brazos, las orejas (¡la hélice del planeo!) y la antena
 * (con resorte). Si se queda quieto: mira a los lados, se estira, saluda a la cámara y al rato se duerme.
 * En la orilla de una isla se tambalea; al frenar en seco derrapa; en caídas largas agita los brazos.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import urlModelo from "../../clase3d/public/cinnabot.glb?url";
import { Cara, type Expresion } from "./cara";

export type EstadoAnim =
  | "quieto"
  | "corre"
  | "derrape"
  | "aire"
  | "planeo"
  | "golpe"
  | "remate"
  | "picada"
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
  | "celebra"
  | "rueda"
  | "enganche"
  | "vuela"
  | "trepa"
  | "pared"
  | "cornisa"
  | "subeCornisa"
  | "panza"
  | "saltoRueda"
  | "tobogan"
  | "empuja";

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
  /** Parado justo en la orilla, mirando al vacío. */
  alBorde?: boolean;
  /** Qué brazo pega (los golpes se alternan). */
  lado?: number;
  /** Hacia dónde mirar con la cabeza (ángulo respecto del cuerpo): lo interesante que tiene cerca. */
  mirar?: number | null;
  /** Qué salto del triple salto fue el último (1, 2 o 3): cada uno tiene su pose. */
  salto?: number;
  /** Le queda un corazón: respira cansado. */
  cansado?: boolean;
}

/** Tamaño del modelo en el juego: Cinnabot queda de ~1,4 de alto. */
const ESCALA = 0.56;
/** Cuánto se sube el modelo (en unidades del modelo): Cinnabot flota un poquito sobre el suelo. */
const SUBIR = 0.15;
/** Centro de giro para volteretas (en unidades del juego, desde el suelo): el centro de la panza. */
export const CENTRO = 0.5;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (dt: number, rapidez: number) => 1 - Math.exp(-dt * rapidez);
const campana = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));

interface Parte {
  nodo: THREE.Object3D;
  base: THREE.Euler;
}

/** Redondea una geometría hacia un elipsoide (k = 0 igual, 1 elipsoide puro). */
function redondear(g: THREE.BufferGeometry, k: number) {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const c = b.getCenter(new THREE.Vector3());
  const r = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).sub(c);
    const d = new THREE.Vector3(v.x / r.x, v.y / r.y, v.z / r.z);
    const l = d.length() || 1;
    const e = new THREE.Vector3((d.x / l) * r.x, (d.y / l) * r.y, (d.z / l) * r.z);
    // las caras planas ya están en el elipsoide en su centro; las esquinas se recogen
    v.lerp(e, k); // el centro de cada cara ya está en el elipsoide; las esquinas se recogen
    pos.setXYZ(i, v.x + c.x, v.y + c.y, v.z + c.z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

export class Cinnabot {
  /** En el mundo: el juego le pone posición (los pies) y el giro hacia donde mira. */
  readonly raiz = new THREE.Group();
  /** Estirar/aplastar y volteretas. */
  readonly pivote = new THREE.Group();
  readonly cara = new Cara();
  private mirada = 0;
  /** Mareado después de un golpe (s): la cabeza da vueltas. */
  private mareo = 0;
  /** Cuántas veces se quedó esperando (para variar lo que hace) y qué celebración toca. */
  private esperas = 0;
  private celebracion = 0;
  private pasoSigno = 1;
  private modelo = new THREE.Group();
  private partes: Record<string, Parte> = {};
  private cojin!: THREE.Mesh;
  private chorro!: THREE.Mesh;
  private nucleo: THREE.MeshPhysicalMaterial | null = null;
  private materiales: THREE.MeshPhysicalMaterial[] = [];
  private foco: THREE.MeshBasicMaterial | null = null;
  private t = 0;
  private fasePaso = 0;
  private estira = 1; // resorte de estirar/aplastar
  private vEstira = 0;
  private antena = { x: 0, z: 0, vx: 0, vz: 0 };
  private orejas = { l: 0, r: 0, vl: 0, vr: 0 }; // resorte de las orejas (rebotan al caer)
  private velPrev = new THREE.Vector3();
  private posPrev = new THREE.Vector3();
  private giroAcum = 0;
  private destello = 0;
  private sueloPrev = true;
  private expresionFija: { e: Expresion; t: number } | null = null;
  /** Avisa al juego de momentos de la animación (para partículas: «z» al dormir, polvo al derrapar). */
  alMomento: (m: "duerme" | "derrape" | "bosteza" | "pared" | "apura") => void = () => {};
  private tMomento = 0;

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

    // plástico blanco brillante (como un juguete nuevo), visor de vidrio negro que refleja el cielo
    const plastico = (color: THREE.Color | number, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => {
      const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18, sheen: 0.35, sheenColor: new THREE.Color(0xcfe2ff), emissive: new THREE.Color(0), ...o });
      this.materiales.push(m);
      return m;
    };
    // (primero se juntan las mallas para no recorrer lo que se va agregando)
    const mallas: THREE.Mesh[] = [];
    escena.traverse((o) => (o as THREE.Mesh).isMesh && mallas.push(o as THREE.Mesh));
    mallas.forEach((m) => {
      const viejo = m.material as THREE.MeshStandardMaterial;
      const nombre = viejo.name;
      m.castShadow = true;
      m.receiveShadow = true;
      // más redondito: la cabeza (un cubo redondeado) se acerca a una esfera y la panza engorda
      if (m.name === "Cabeza") {
        m.geometry = m.geometry.clone();
        redondear(m.geometry, 0.32);
      }
      if (m.name === "Cuerpo") {
        m.geometry = m.geometry.clone();
        m.geometry.scale(1.16, 1.06, 1.14);
      }
      if (nombre === "Pantalla") {
        // la pantalla emite un poco más que blanco: los ojos brillan con el bloom
        m.material = new THREE.MeshBasicMaterial({ map: this.cara.textura, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) });
        m.castShadow = false;
      } else if (nombre === "Foco") {
        this.foco = new THREE.MeshBasicMaterial({ color: 0x9fe6ff, toneMapped: false });
        m.material = this.foco;
      } else if (nombre === "Visor") {
        m.material = plastico(0x060a1c, { roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, metalness: 0.3, sheen: 0 });
      } else if (nombre === "Sombra") {
        // la panza: un núcleo de luz celeste que late
        this.nucleo = plastico(0xbfeaff, { roughness: 0.15, clearcoat: 1, emissive: new THREE.Color(0x5fd0ff), emissiveIntensity: 1.1 });
        m.material = this.nucleo;
      } else if (nombre === "Linea") {
        m.material = plastico(viejo.color.clone(), { roughness: 0.25 });
      } else {
        m.material = plastico(viejo.color.clone());
      }
      viejo.dispose();
    });
    for (const n of ["Cuerpo", "Cabeza", "Brazo_L", "Brazo_R", "Oreja_L", "Oreja_R", "Antena"]) {
      const nodo = escena.getObjectByName(n);
      if (nodo) this.partes[n] = { nodo, base: nodo.rotation.clone() };
    }

    // ---- propulsor: Cinnabot no tiene patas, flota sobre un cojín de luz ----
    const tex = texturaBrillo();
    this.cojin = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.7, 1.6, 2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    );
    this.cojin.rotation.x = -Math.PI / 2;
    this.cojin.position.y = 0.2 + SUBIR;
    this.cojin.userData.sinAO = true;
    this.chorro = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.55, 20, 1, true),
      new THREE.MeshBasicMaterial({ map: texturaChorro(), color: new THREE.Color(0.8, 1.6, 2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }),
    );
    this.chorro.rotation.x = Math.PI;
    this.chorro.position.y = 0.0 + SUBIR;
    this.chorro.userData.sinAO = true;
    this.modelo.add(this.cojin, this.chorro);
  }

  private guantes: THREE.Mesh[] = [];
  /** Pone o saca los Guantes Resorte (dos guantes rosados en las manos). */
  ponerGuantes(si: boolean) {
    if (si && !this.guantes.length) {
      const geo = new THREE.SphereGeometry(0.2, 20, 14);
      geo.scale(1.05, 1, 1.15);
      const mat = new THREE.MeshPhysicalMaterial({ color: 0xff6fa8, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
      for (const n of ["Brazo_L", "Brazo_R"]) {
        const b = this.partes[n]?.nodo;
        if (!b) continue;
        const g = new THREE.Mesh(geo, mat);
        g.position.set(0, -0.4, 0.02);
        g.castShadow = true;
        const puno = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 20), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4 }));
        puno.rotation.x = Math.PI / 2;
        puno.position.y = 0.14;
        g.add(puno);
        b.add(g);
        this.guantes.push(g);
      }
    }
    this.guantes.forEach((g) => (g.visible = si));
  }
  /** Dónde está la mano derecha (de donde sale el puño a distancia). */
  manoDerecha(v = new THREE.Vector3()) {
    const b = this.partes.Brazo_R?.nodo;
    if (b) b.localToWorld(v.set(0, -0.4, 0));
    else v.copy(this.raiz.position).y += 0.6;
    return v;
  }
  /** Oculta el guante derecho mientras viaja el puño (se ve el que va volando). */
  guanteDerechoVisible(si: boolean) {
    if (this.guantes[1]) this.guantes[1].visible = si;
  }

  /** Muestra una expresión por un rato (al recibir un golpe, al tomar un cristal…). */
  expresar(e: Expresion, segundos = 1.2) {
    this.expresionFija = { e, t: segundos };
  }
  /** Destello blanco (golpe recibido) o celeste (carga). */
  /** Queda mareado unos segundos (después de un golpe). */
  marear(s = 1.4) {
    this.mareo = s;
  }
  get mareado() {
    return this.mareo > 0;
  }
  destellar(s = 0.25) {
    this.destello = s;
  }
  /** Empujón de «estirar» (positivo) o «aplastar» (negativo): saltos y aterrizajes. */
  rebotar(f: number) {
    this.vEstira += f;
  }

  /** Avanza la animación. `pos` y `dir` son los del jugador en el mundo. */
  animar(dt: number, pose: Pose, pos: THREE.Vector3, dir: number) {
    this.t += dt;
    const t = this.t;
    const { estado } = pose;
    this.raiz.position.copy(pos);
    this.raiz.rotation.y = dir;

    // ---- velocidad y aceleración (para la antena y las orejas con resorte) ----
    const vel = new THREE.Vector3().subVectors(pos, this.posPrev).divideScalar(Math.max(dt, 1e-4));
    if (vel.lengthSq() > 900) vel.set(0, 0, 0); // teletransporte
    const acel = new THREE.Vector3().subVectors(vel, this.velPrev).divideScalar(Math.max(dt, 1e-4));
    if (acel.lengthSq() > 1e5) acel.set(0, 0, 0);
    this.velPrev.copy(vel);
    this.posPrev.copy(pos);
    const s = Math.sin(dir),
      c = Math.cos(dir);
    const aAdel = acel.x * s + acel.z * c;
    const aLado = acel.x * c - acel.z * s;
    const ant = this.antena;
    ant.vx += (-ant.x * 160 - ant.vx * 9 - aAdel * 0.02 - acel.y * 0.004) * dt;
    ant.vz += (-ant.z * 160 - ant.vz * 9 + aLado * 0.02) * dt;
    ant.x = THREE.MathUtils.clamp(ant.x + ant.vx * dt, -0.9, 0.9);
    ant.z = THREE.MathUtils.clamp(ant.z + ant.vz * dt, -0.9, 0.9);
    const or = this.orejas;
    or.vl += (-or.l * 120 - or.vl * 7 + acel.y * 0.006) * dt;
    or.vr += (-or.r * 120 - or.vr * 7 + acel.y * 0.006) * dt;
    or.l = THREE.MathUtils.clamp(or.l + or.vl * dt, -0.7, 0.7);
    or.r = THREE.MathUtils.clamp(or.r + or.vr * dt, -0.7, 0.7);

    // ---- estirar / aplastar (con impulsos al despegar y al caer) ----
    if (this.sueloPrev && !pose.enSuelo && pose.vy > 4) this.vEstira += 9; // se estira fuerte al despegar
    if (!this.sueloPrev && pose.enSuelo) this.vEstira -= 5 + Math.min(9, -this.velPrev.y * 0.08); // y se aplasta al caer
    this.sueloPrev = pose.enSuelo;
    let metaEstira = 1;
    if (!pose.enSuelo && estado !== "planeo" && estado !== "giro") metaEstira = THREE.MathUtils.clamp(1 + pose.vy * 0.012, 0.88, 1.16);
    if (estado === "agachado") metaEstira = 0.74;
    if (estado === "aterriza") metaEstira = 0.8;
    if (estado === "carga") metaEstira = 0.88 + Math.sin(t * 40) * 0.02;
    if (estado === "quieto") metaEstira = 1 + Math.sin(t * 2.4) * 0.015; // respira
    this.vEstira += ((metaEstira - this.estira) * 260 - this.vEstira * 15) * dt;
    this.estira += this.vEstira * dt;
    const e = THREE.MathUtils.clamp(this.estira, 0.55, 1.45);
    this.pivote.scale.set(1 / Math.sqrt(e), e, 1 / Math.sqrt(e));

    // ---- rotaciones del pivote: volteretas, giro, salto largo ----
    let rx = 0;
    let ry = 0;
    let rz = 0;
    let bajar = 0; // agacharse / sentarse
    if (estado === "giro") {
      this.giroAcum += dt * 26;
      ry = this.giroAcum;
    } else this.giroAcum = 0;
    let instante = false;
    if (estado === "enganche") rx = 0.9;
    if (estado === "picada") rx = 1.35;
    if (estado === "vuela") {
      // disparado por el cañón: «de superhéroe», girando como tornillo al salir
      rx = 1.25;
      rz = Math.max(0, 1 - pose.t / 0.7) * Math.PI * 2 * 1.5;
    }
    if (estado === "mortal" || estado === "voltereta" || estado === "bomba") {
      const dur = estado === "bomba" ? 0.24 : estado === "voltereta" ? 0.62 : 0.55;
      const sentido = estado === "voltereta" ? -1 : 1;
      rx = sentido * Math.min(1, pose.t / dur) * Math.PI * 2;
      instante = true;
    } else if (estado === "largo") {
      rx = lerp(0, 1.15, Math.min(1, pose.t / 0.12));
      instante = true;
    } else if (estado === "corre") {
      // a toda carrera se inclina mucho más (como Sonic… o un Nubotín apurado)
      rx = pose.rapidez > 7.2 && pose.t > 1.4 ? 0.52 : Math.min(0.36, pose.rapidez * 0.045);
      rz = THREE.MathUtils.clamp(-aLado * 0.006, -0.3, 0.3); // se inclina en las curvas
    } else if (estado === "empuja") {
      rx = 0.4 + Math.sin(t * 7) * 0.03; // inclinado contra la pared, haciendo fuerza
    } else if (estado === "panza") {
      rx = 1.42; // de panza, como un pingüino
    } else if (estado === "saltoRueda") {
      rx = pose.t * 24;
      instante = true;
    } else if (estado === "tobogan") {
      rx = -0.42; // sentado, echado para atrás
      rz = THREE.MathUtils.clamp(-aLado * 0.01, -0.35, 0.35);
    } else if (estado === "derrape") {
      rx = -0.35;
      rz = 0.15;
    } else if (estado === "herido") {
      ry = pose.t * 14;
      rx = -0.3;
    } else if (estado === "pared") {
      // pegado a la pared: echado un poco para atrás, temblando al resbalar
      rx = -0.28;
      rz = Math.sin(t * 38) * 0.035;
    } else if (estado === "cornisa") {
      rx = 0.12 + Math.sin(t * 3.2) * 0.06; // cuelga y se mece
    } else if (estado === "subeCornisa") {
      rx = Math.sin(Math.min(1, pose.t / 0.32) * Math.PI) * 0.55; // se impulsa hacia adelante
    }

    // ---- extremidades ----
    const brazoL = { x: 0, z: 0 },
      brazoR = { x: 0, z: 0 };
    // empuje del propulsor (0 apagado … 1.6 a todo)
    let empuje = pose.enSuelo ? 0.55 : pose.vy > 0 ? 1.4 : 0.8;
    let orejaL = 0,
      orejaR = 0,
      orejaX = 0;
    const cabeza = { x: 0, y: 0, z: 0 };
    // el torso gira un poco con los brazos (al correr) y se balancea (al caminar)
    const torso = { x: 0, y: 0, z: 0 };
    let bob = 0;
    let expresion: Expresion | null = null;
    const rapidez = pose.rapidez;

    switch (estado) {
      case "quieto": {
        // la rutina de espera: respirar → mirar a los lados → estirarse → saludar → dormirse
        const q = pose.t;
        bob = Math.sin(t * 2.4) * 0.02;
        brazoL.z = Math.sin(t * 2.4) * 0.06;
        brazoR.z = -Math.sin(t * 2.4) * 0.06;
        orejaL = Math.sin(t * 1.6) * 0.06;
        orejaR = -Math.sin(t * 1.6 + 0.6) * 0.06;
        cabeza.z = Math.sin(t * 0.9) * 0.05;
        if (pose.alBorde) {
          // se tambalea en la orilla: brazos como molino
          const m = Math.sin(t * 9);
          brazoL.z = -1.6 - m * 0.9;
          brazoR.z = 1.6 - m * 0.9;
          brazoL.x = -Math.cos(t * 9) * 0.8;
          brazoR.x = Math.cos(t * 9) * 0.8;
          rx = 0.22 + Math.sin(t * 4.5) * 0.12;
          orejaL = -0.3 + m * 0.2;
          orejaR = 0.3 + m * 0.2;
          expresion = "preocupado";
          break;
        }
        // mirar a los lados (2,5–5 s)
        cabeza.y = campana(q, 2.5, 3.6) * 0.55 - campana(q, 3.8, 4.9) * 0.55;
        // estirarse y bostezar (6–8 s)
        const est = campana(q, 6, 8);
        if (est > 0) {
          brazoL.z = -2.7 * est;
          brazoR.z = 2.7 * est;
          cabeza.x = -0.25 * est;
          metaEstira = 1 + est * 0.12;
          this.estira = lerp(this.estira, metaEstira, 0.1);
          if (est > 0.3) expresion = "sorprendido";
          if (q > 6.9 && this.tMomento < 6.9) this.alMomento("bosteza");
        }
        // saluda a la cámara (9–10,6 s)
        const sal = campana(q, 9, 10.6);
        if (sal > 0) {
          ry = -dir * sal; // gira el cuerpo hacia la cámara
          brazoR.z = 2.5 * sal;
          brazoR.x = Math.sin(t * 16) * 0.5 * sal;
          expresion = "guino";
        }
        // se impacienta: da saltitos y apunta hacia adelante, «¡vamos!» (11–12,6 s, como Astro Bot)
        const apura = campana(q, 11, 12.6);
        if (apura > 0) {
          bob = Math.abs(Math.sin(t * 11)) * 0.16 * apura;
          brazoR.x = -1.6 * apura;
          brazoR.z = 0.25 * apura;
          brazoL.z = -0.5 * apura + Math.sin(t * 11) * 0.2 * apura;
          orejaL = -0.3 * apura + Math.sin(t * 22) * 0.2 * apura;
          orejaR = 0.3 * apura - Math.sin(t * 22) * 0.2 * apura;
          if (apura > 0.3) expresion = "feliz";
          if (q > 11.2 && this.tMomento < 11.2) this.alMomento("apura");
        }
        if (q < dt * 1.5) this.esperas++;
        // después: bailar o mirar el cielo (13–16 s), según la vez; jugar con las orejas (16,5–18,5 s)
        const extra = campana(q, 13, 16);
        if (extra > 0 && this.esperas % 2 === 0) {
          // baila: se mece, sube y baja los brazos, mueve la cabeza
          bob = Math.abs(Math.sin(t * 8)) * 0.1 * extra;
          rz = Math.sin(t * 4) * 0.2 * extra;
          brazoL.z = (-1.3 - Math.sin(t * 8) * 0.9) * extra;
          brazoR.z = (1.3 - Math.sin(t * 8) * 0.9) * extra;
          cabeza.z = Math.sin(t * 4) * 0.18 * extra;
          orejaL = Math.sin(t * 8) * 0.4 * extra;
          orejaR = Math.sin(t * 8) * 0.4 * extra;
          if (extra > 0.3) expresion = "celebra";
        } else if (extra > 0) {
          // mira el cielo haciendo visera con la mano
          cabeza.x = -0.45 * extra;
          brazoR.x = -2.3 * extra;
          brazoR.z = 0.95 * extra;
          rx = -0.12 * extra;
          if (extra > 0.3) expresion = "piensa";
        }
        const orejitas = campana(q, 16.5, 18.5);
        if (orejitas > 0) {
          // juega con las orejas: las hace girar como hélice, despacito
          orejaL = Math.sin(t * 14) * 1.1 * orejitas;
          orejaR = -Math.sin(t * 14 + 0.5) * 1.1 * orejitas;
          cabeza.x = -0.15 * orejitas;
          if (orejitas > 0.3) expresion = "feliz";
        }
        // con un solo corazón respira cansado
        if (pose.cansado && q < 13) {
          metaEstira = 1 + Math.sin(t * 4.5) * 0.04;
          cabeza.x += 0.14;
          brazoL.z *= 0.4;
          brazoR.z *= 0.4;
          if (q < 2.5) expresion = "preocupado";
        }
        // a dormir (desde 19 s)
        const sueno = Math.min(1, Math.max(0, (q - 19) / 0.8));
        if (sueno > 0) {
          bajar = 0.12 * sueno;
          cabeza.x = 0.3 * sueno + Math.sin(t * 1.4) * 0.03;
          cabeza.z = 0.15 * sueno;
          brazoL.z = -0.25 * sueno;
          brazoR.z = 0.25 * sueno;
          orejaL = 0.4 * sueno;
          orejaR = -0.4 * sueno;
          bob = Math.sin(t * 1.4) * 0.03 * sueno;
          expresion = "dormido";
          if (Math.floor(q / 1.6) !== Math.floor(this.tMomento / 1.6)) this.alMomento("duerme");
        }
        this.tMomento = q;
        break;
      }
      case "corre": {
        this.fasePaso += dt * (5 + rapidez * 1.7);
        const f = this.fasePaso;
        const sf = Math.sin(f);
        // un saltito de resorte en cada «paso» (aunque no tenga patas, rebota al ritmo)
        if (Math.sign(sf) !== this.pasoSigno) {
          this.pasoSigno = Math.sign(sf) || 1;
          if (rapidez > 3.2) this.vEstira -= 1.2 + rapidez * 0.12;
        }
        if (rapidez < 3.2) {
          // caminar: se bambolea de lado a lado, como pato
          const amp = 0.3 + rapidez * 0.09;
          brazoL.x = -sf * amp;
          brazoR.x = sf * amp;
          brazoL.z = -0.15;
          brazoR.z = 0.15;
          rz += sf * 0.09;
          torso.y = sf * 0.1;
          bob = Math.abs(sf) * 0.045;
          cabeza.z = -sf * 0.07;
          orejaL = 0.1 + Math.sin(f * 2) * 0.1;
          orejaR = -0.1 - Math.sin(f * 2) * 0.1;
        } else if (rapidez < 7.2 || pose.t < 1.4) {
          // correr: brazos que bombean, el torso gira con ellos, las orejas se van para atrás
          const amp = Math.min(1.25, 0.55 + rapidez * 0.1);
          brazoL.x = -sf * amp;
          brazoR.x = sf * amp;
          brazoL.z = -0.22 - Math.abs(sf) * 0.12;
          brazoR.z = 0.22 + Math.abs(sf) * 0.12;
          torso.y = -sf * 0.2;
          bob = Math.abs(sf) * 0.06;
          cabeza.x = Math.sin(f * 2) * 0.04;
          cabeza.y = sf * 0.1; // la cabeza compensa el giro del torso
          orejaX = -0.25 - rapidez * 0.05;
          orejaL = 0.12 + Math.sin(f * 2) * 0.14;
          orejaR = -0.12 - Math.sin(f * 2) * 0.14;
        } else {
          // a toda carrera (después de correr un rato): brazos estirados hacia atrás, orejas pegadas, cara decidida
          brazoL.x = brazoR.x = 1.3 + Math.sin(f * 2) * 0.08;
          brazoL.z = -0.38;
          brazoR.z = 0.38;
          bob = Math.abs(sf) * 0.05;
          orejaX = -0.9;
          orejaL = 0.15 + Math.sin(f * 4) * 0.06;
          orejaR = -0.15 - Math.sin(f * 4) * 0.06;
          cabeza.x = -0.15;
          expresion = "explica";
        }
        break;
      }
      case "derrape": {
        brazoL.z = -1.2;
        brazoR.z = 1.2;
        brazoL.x = brazoR.x = 0.6;
        orejaX = 0.4;
        expresion = "sorprendido";
        if (pose.t < dt * 1.5) this.alMomento("derrape");
        break;
      }
      case "aire":
      case "mortal":
      case "voltereta": {
        const sube = pose.vy > 0;
        if (pose.vy < -14 && estado === "aire") {
          // caída larga: agita los brazos
          brazoL.z = -2.3 + Math.sin(t * 18) * 0.5;
          brazoR.z = 2.3 - Math.sin(t * 18) * 0.5;
          orejaL = -0.6;
          orejaR = 0.6;
          expresion = "sorprendido";
          break;
        }
        if (estado !== "aire") {
          // en la voltereta se hace bolita: brazos adelante, orejas atrás
          brazoL.x = brazoR.x = -1.4;
          brazoL.z = -0.55;
          brazoR.z = 0.55;
          orejaX = -0.5;
          expresion = "feliz";
          break;
        }
        if (Math.abs(pose.vy) < 2.2) {
          // en lo más alto, un instante flotando: brazos abiertos y orejas extendidas
          brazoL.z = -1.75;
          brazoR.z = 1.75;
          brazoL.x = brazoR.x = -0.25;
          orejaL = -0.55;
          orejaR = 0.55;
          cabeza.x = 0.08;
          expresion = "feliz";
          break;
        }
        if (sube) {
          const n = pose.salto ?? 1;
          if (n === 2) {
            // segundo salto: los dos brazos arriba, en V
            brazoL.z = -2.45;
            brazoR.z = 2.45;
            brazoL.x = brazoR.x = -0.2;
            orejaL = 0.5;
            orejaR = -0.5;
            expresion = "feliz";
          } else {
            // primer salto: un brazo arriba («¡yuju!»), el otro abajo
            brazoR.z = 2.6;
            brazoR.x = -0.35;
            brazoL.z = -0.55;
            brazoL.x = 0.45;
            orejaL = 0.4;
            orejaR = -0.3;
            cabeza.x = -0.12;
          }
          break;
        }
        // cayendo: los brazos se van arriba y mira hacia abajo, buscando dónde caer
        brazoL.z = -1.5;
        brazoR.z = 1.5;
        brazoL.x = brazoR.x = -0.45;
        orejaL = -0.45;
        orejaR = 0.45;
        cabeza.x = 0.28;
        break;
      }
      case "planeo": {
        // ¡las orejas giran como hélice!
        const aleteo = Math.sin(t * 34);
        orejaL = -0.55 - aleteo * 0.55;
        orejaR = 0.55 + aleteo * 0.55;
        brazoL.z = -0.6;
        brazoR.z = 0.6;
        bob = Math.sin(t * 17) * 0.02;
        expresion = "feliz";
        break;
      }
      case "remate": {
        // vuelta completa con los dos puños arriba (uppercut giratorio)
        const k = Math.min(1, pose.t / 0.4);
        ry = k * Math.PI * 2;
        brazoL.x = brazoR.x = -2.6 * Math.sin(k * Math.PI);
        brazoL.z = -0.5;
        brazoR.z = 0.5;
        orejaX = -0.6;
        expresion = "feliz";
        break;
      }
      case "picada": {
        // de cabeza hacia adelante, puños por delante
        brazoL.x = brazoR.x = -3;
        brazoL.z = -0.15;
        brazoR.z = 0.15;
        orejaX = -1;
        expresion = "sorprendido";
        break;
      }
      case "golpe": {
        const k = Math.sin(Math.min(1, pose.t / 0.22) * Math.PI);
        const der = (pose.lado ?? 0) % 2 === 0;
        const golpea = der ? brazoR : brazoL;
        const otro = der ? brazoL : brazoR;
        golpea.x = -1.6 * k;
        golpea.z = (der ? 0.35 : -0.35) * (1 - k);
        otro.x = 0.6 * k;
        cabeza.y = (der ? -0.2 : 0.2) * k;
        ry = (der ? -0.4 : 0.4) * k;
        break;
      }
      case "carga": {
        brazoL.z = -0.4;
        brazoR.z = 0.4;
        brazoL.x = -0.5;
        brazoR.x = -0.5;
        orejaL = 0.2 + Math.sin(t * 50) * 0.05;
        orejaR = -0.2 - Math.sin(t * 50) * 0.05;
        expresion = "sorprendido";
        break;
      }
      case "giro": {
        brazoL.z = -1.45;
        brazoR.z = 1.45;
        orejaL = -0.75;
        orejaR = 0.75;
        expresion = "feliz";
        break;
      }
      case "bomba": {
        brazoL.z = -1;
        brazoR.z = 1;
        expresion = "sorprendido";
        break;
      }
      case "bombaCae": {
        brazoL.z = -2.6;
        brazoR.z = 2.6;
        orejaL = 0.6;
        orejaR = -0.6;
        expresion = "sorprendido";
        break;
      }
      case "aterriza": {
        // cae agachado con los brazos que bajan como amortiguando, y se endereza
        const k = Math.min(1, pose.t / 0.16);
        brazoL.z = -1.6 + k * 0.8;
        brazoR.z = 1.6 - k * 0.8;
        brazoL.x = brazoR.x = 0.4 * (1 - k);
        orejaL = -0.5 + k * 0.2;
        orejaR = 0.5 - k * 0.2;
        cabeza.x = 0.2 * (1 - k);
        bajar = 0.09 * (1 - k);
        break;
      }
      case "empuja": {
        // empuja la pared con las dos manos, haciendo fuerza
        brazoL.x = -1.55 + Math.sin(t * 7) * 0.12;
        brazoR.x = -1.55 - Math.sin(t * 7) * 0.12;
        brazoL.z = -0.3;
        brazoR.z = 0.3;
        orejaX = -0.45;
        orejaL = 0.3 + Math.sin(t * 14) * 0.06;
        orejaR = -0.3 - Math.sin(t * 14) * 0.06;
        cabeza.x = 0.18;
        bob = Math.abs(Math.sin(t * 7)) * 0.02;
        expresion = "preocupado";
        break;
      }
      case "panza": {
        // planchazo: de panza, brazos estirados adelante, deslizándose
        bajar = 0.38;
        brazoL.x = brazoR.x = -2.85;
        brazoL.z = -0.3 + Math.sin(t * 20) * 0.05;
        brazoR.z = 0.3 - Math.sin(t * 20) * 0.05;
        orejaX = -0.8;
        cabeza.x = -0.5; // mira hacia adelante
        expresion = "feliz";
        break;
      }
      case "saltoRueda": {
        bajar = 0.08;
        brazoL.x = brazoR.x = -1.3;
        brazoL.z = -0.3;
        brazoR.z = 0.3;
        orejaL = 0.65;
        orejaR = -0.65;
        expresion = "feliz";
        break;
      }
      case "tobogan": {
        // sentado, deslizándose cuesta abajo con los brazos arriba: ¡wiii!
        bajar = 0.2;
        brazoL.z = -2.2 + Math.sin(t * 9) * 0.25;
        brazoR.z = 2.2 + Math.sin(t * 9 + 1) * 0.25;
        brazoL.x = brazoR.x = -0.3;
        orejaX = -0.7;
        orejaL = -0.3 + Math.sin(t * 26) * 0.18;
        orejaR = 0.3 - Math.sin(t * 26) * 0.18;
        expresion = "celebra";
        break;
      }
      case "largo": {
        brazoL.x = brazoR.x = -2.6;
        brazoL.z = -0.2;
        brazoR.z = 0.2;
        orejaX = -0.6;
        expresion = "explica";
        break;
      }
      case "agachado": {
        orejaL = -0.3;
        orejaR = 0.3;
        brazoL.z = -0.35;
        brazoR.z = 0.35;
        bajar = 0.08;
        break;
      }
      case "herido": {
        brazoL.z = -2.2 + Math.sin(t * 30) * 0.3;
        brazoR.z = 2.2 - Math.sin(t * 30) * 0.3;
        cabeza.x = -0.25;
        expresion = "preocupado";
        break;
      }
      case "rueda": {
        // hecho bolita, rodando
        rx = pose.t * 22;
        instante = true;
        bajar = 0.1;
        brazoL.z = -0.3;
        brazoR.z = 0.3;
        brazoL.x = brazoR.x = -1.2;
        orejaL = 0.6;
        orejaR = -0.6;
        expresion = "feliz";
        break;
      }
      case "enganche": {
        // tirado por el guante: brazo estirado hacia adelante
        rx = 0.9;
        instante = false;
        brazoR.x = -2.9;
        brazoR.z = 0.1;
        brazoL.x = -1;
        brazoL.z = -0.6;
        orejaX = -0.7;
        expresion = "explica";
        break;
      }
      case "trepa": {
        // trepando: los brazos se alternan arriba, de espaldas a la cámara
        const f = t * (Math.abs(pose.vy) > 0.1 ? 9 : 2);
        brazoL.z = -2.5 + Math.sin(f) * 0.45;
        brazoR.z = 2.5 + Math.sin(f) * 0.45;
        brazoL.x = brazoR.x = -0.6;
        orejaX = -0.3;
        bob = Math.abs(Math.sin(f)) * 0.04;
        expresion = "explica";
        break;
      }
      case "pared": {
        // una mano apoyada en la pared, la otra afuera; las orejas aletean del susto
        brazoR.x = -1.9;
        brazoR.z = 0.55;
        brazoL.x = -0.2;
        brazoL.z = -1.5 + Math.sin(t * 12) * 0.15;
        orejaL = -0.35 + Math.sin(t * 22) * 0.2;
        orejaR = 0.5 - Math.sin(t * 22) * 0.2;
        cabeza.y = 0.35; // mira de reojo hacia afuera, buscando dónde saltar
        expresion = "explica";
        if (pose.t < dt * 1.5) this.alMomento("pared");
        break;
      }
      case "cornisa": {
        // colgado del borde con las dos manos, las orejas caídas
        brazoL.x = brazoR.x = -2.75;
        brazoL.z = -0.35;
        brazoR.z = 0.35;
        orejaL = 0.45 + Math.sin(t * 3.2) * 0.08;
        orejaR = -0.45 - Math.sin(t * 3.2) * 0.08;
        cabeza.x = -0.25;
        expresion = pose.t < 0.5 ? "sorprendido" : "explica";
        break;
      }
      case "subeCornisa": {
        // empuja con las manos hacia abajo y sube
        const k = Math.min(1, pose.t / 0.32);
        brazoL.x = brazoR.x = lerp(-2.75, 0.5, k);
        brazoL.z = -0.35 - k * 0.4;
        brazoR.z = 0.35 + k * 0.4;
        orejaL = -0.4 * k;
        orejaR = 0.4 * k;
        expresion = "feliz";
        break;
      }
      case "vuela": {
        brazoL.x = brazoR.x = -2.9;
        brazoL.z = -0.25;
        brazoR.z = 0.25;
        orejaX = -0.9;
        orejaL = -0.2 + Math.sin(t * 24) * 0.12;
        orejaR = 0.2 - Math.sin(t * 24) * 0.12;
        expresion = "feliz";
        break;
      }
      case "celebra": {
        if (pose.t < dt * 1.5) this.celebracion++;
        const v = this.celebracion % 3;
        if (v === 0) {
          // salta girando con los brazos arriba
          brazoL.z = -2.5 + Math.sin(t * 14) * 0.25;
          brazoR.z = 2.5 - Math.sin(t * 14) * 0.25;
          orejaL = -0.5 - Math.sin(t * 20) * 0.3;
          orejaR = 0.5 + Math.sin(t * 20) * 0.3;
          bob = Math.abs(Math.sin(t * 7)) * 0.18;
          ry = t * 6;
        } else if (v === 1) {
          // una vuelta rápida con los brazos abiertos y después saluda a la cámara con los dos brazos
          const k = Math.min(1, pose.t / 0.7);
          ry = k * Math.PI * 4 - dir;
          brazoL.z = -1.6 - (k >= 1 ? Math.sin(t * 16) * 0.5 + 0.6 : 0);
          brazoR.z = 1.6 + (k >= 1 ? Math.sin(t * 16 + 1) * 0.5 + 0.6 : 0);
          orejaL = -0.6;
          orejaR = 0.6;
          bob = k < 1 ? Math.sin(k * Math.PI) * 0.3 : Math.abs(Math.sin(t * 6)) * 0.06;
        } else {
          // baile de victoria, de lado a lado, mirando a la cámara
          ry = -dir + Math.sin(t * 5) * 0.35;
          rz = Math.sin(t * 5) * 0.22;
          bob = Math.abs(Math.sin(t * 10)) * 0.14;
          brazoL.z = -2.2 + Math.sin(t * 10) * 0.6;
          brazoR.z = 2.2 + Math.sin(t * 10) * 0.6;
          brazoL.x = brazoR.x = Math.sin(t * 5) * 0.4;
          orejaL = Math.sin(t * 10) * 0.5;
          orejaR = Math.sin(t * 10) * 0.5;
          cabeza.z = Math.sin(t * 5) * 0.2;
        }
        expresion = "celebra";
        break;
      }
    }

    // mareado después de un golpe: la cabeza da vueltitas
    if (this.mareo > 0) {
      this.mareo -= dt;
      if (estado === "quieto" || estado === "corre" || estado === "aterriza") {
        const m = Math.min(1, this.mareo);
        cabeza.z += Math.sin(t * 9) * 0.2 * m;
        cabeza.x += Math.cos(t * 9) * 0.12 * m;
        rz += Math.sin(t * 4.5) * 0.08 * m;
        expresion = "confundido";
      }
    }

    // ---- aplicar (con suavizado para que nada salte de golpe) ----
    this.pivote.rotation.x = instante ? rx : lerp(this.pivote.rotation.x, rx, suave(dt, 14));
    this.pivote.rotation.y = estado === "giro" || estado === "celebra" || estado === "herido" || estado === "remate" ? ry : lerp(this.pivote.rotation.y, ry, suave(dt, estado === "golpe" ? 40 : 10));
    this.pivote.rotation.z = estado === "vuela" ? rz : lerp(this.pivote.rotation.z, rz, suave(dt, 8));
    // flota: sube y baja suave sobre su cojín de luz
    const flota = estado === "rueda" || estado === "agachado" ? 0 : Math.sin(t * 2.6) * 0.035 + (estado === "corre" ? Math.sin(this.fasePaso * 0.5) * 0.03 : 0);
    this.pivote.position.y = lerp(this.pivote.position.y, CENTRO - bajar + flota, suave(dt, 10));

    const k = suave(dt, estado === "golpe" || estado === "giro" || estado === "remate" || estado === "picada" ? 40 : 16);
    const act = (n: string, x: number, y: number, z: number) => {
      const p = this.partes[n];
      if (!p) return;
      const r = p.nodo.rotation;
      r.set(lerp(r.x, p.base.x + x, k), lerp(r.y, p.base.y + y, k), lerp(r.z, p.base.z + z, k));
    };
    act("Brazo_L", brazoL.x, 0, brazoL.z); // z negativo = hacia afuera en el brazo izquierdo; positivo en el derecho
    act("Brazo_R", brazoR.x, 0, brazoR.z);
    act("Oreja_L", orejaX, 0, orejaL + or.l);
    act("Oreja_R", orejaX, 0, orejaR - or.r);
    // mira lo interesante que tiene cerca (una moneda, un cristal, un enemigo), como Astro Bot y Mario
    if (pose.mirar != null && (estado === "quieto" || estado === "corre") && !pose.alBorde && !(estado === "quieto" && pose.t > 12.8)) {
      const objetivo = THREE.MathUtils.clamp(pose.mirar, -1, 1) * (estado === "corre" ? 0.55 : 0.85);
      this.mirada = lerp(this.mirada, objetivo, suave(dt, 6));
    } else this.mirada = lerp(this.mirada, 0, suave(dt, 6));
    cabeza.y += this.mirada;
    act("Cabeza", cabeza.x, cabeza.y, cabeza.z);
    act("Cuerpo", torso.x, torso.y, torso.z);
    // ---- propulsor y núcleo ----
    if (estado === "planeo" || estado === "enganche" || estado === "largo" || estado === "vuela") empuje = 1.6;
    if (estado === "corre") empuje = 0.75 + Math.min(0.5, rapidez * 0.06);
    if (estado === "quieto" && pose.t > 19) empuje = 0.25; // dormido: casi apagado
    if (estado === "panza" || estado === "tobogan") empuje = 0.3;
    if (estado === "rueda" || estado === "bombaCae") empuje = 0;
    const parpadeo = 0.9 + Math.sin(t * 37) * 0.05 + Math.sin(t * 23) * 0.05;
    const e0 = lerp(this.cojin.scale.x, empuje, suave(dt, 10));
    this.cojin.scale.setScalar(Math.max(0.01, e0));
    (this.cojin.material as THREE.MeshBasicMaterial).opacity = Math.min(1, 0.35 + e0 * 0.45) * parpadeo;
    this.chorro.scale.set(Math.max(0.01, e0 * 0.9), Math.max(0.01, e0 * (0.8 + Math.sin(t * 31) * 0.15)), Math.max(0.01, e0 * 0.9));
    (this.chorro.material as THREE.MeshBasicMaterial).opacity = Math.min(1, e0 * 0.7) * parpadeo;
    if (this.nucleo) this.nucleo.emissiveIntensity = (estado === "carga" ? 2.5 : 1.1) + Math.sin(t * 3) * 0.35;
    const p = this.partes.Antena;
    if (p) p.nodo.rotation.set(p.base.x + ant.x, p.base.y, p.base.z + ant.z);
    const cuerpo = this.partes.Cuerpo;
    if (cuerpo) cuerpo.nodo.position.y = 0.74 + bob * 2;

    // ---- cara ----
    if (this.expresionFija) {
      this.expresionFija.t -= dt;
      this.cara.expresion = this.expresionFija.e;
      if (this.expresionFija.t <= 0) this.expresionFija = null;
    } else {
      this.cara.expresion = expresion ?? (estado === "mortal" ? "feliz" : estado === "corre" && rapidez > 6 ? "explica" : "neutral");
    }
    const cab = this.partes.Cabeza;
    const giroCabeza = cab ? cab.nodo.rotation.y - cab.base.y : 0;
    this.cara.mirarX = THREE.MathUtils.clamp(aLado * -0.01 + giroCabeza * 1.2, -0.7, 0.7);
    this.cara.boca = estado === "golpe" || estado === "giro" || estado === "remate" || estado === "picada" ? 0.6 : 0;
    this.cara.actualizar(dt);

    // ---- destellos ----
    this.destello = Math.max(0, this.destello - dt);
    const brillo = estado === "carga" ? 0.25 + Math.sin(t * 30) * 0.15 + pose.carga * 0.25 : this.destello > 0 ? this.destello * 3 : 0;
    const colorBrillo = estado === "carga" ? (pose.carga >= 1 ? 0xffe27a : 0x7fd8ff) : 0xffffff;
    for (const m of this.materiales) {
      m.emissive.setHex(colorBrillo);
      m.emissiveIntensity = brillo;
    }
    if (this.foco) this.foco.color.setHSL(estado === "carga" && pose.carga >= 1 ? 0.13 : 0.54, 1, 0.75 + Math.sin(t * 5) * 0.1);
    // parpadeo mientras es invulnerable
    this.raiz.visible = !pose.invulnerable || Math.floor(t * 18) % 2 === 0;
  }
}

/** Brillo redondo (centro blanco, borde transparente) para el cojín de luz. */
function texturaBrillo(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(200,240,255,.7)");
  g.addColorStop(0.6, "rgba(120,200,255,.18)");
  g.addColorStop(1, "rgba(120,200,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Degradado vertical para el chorro del propulsor. */
function texturaChorro(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.6, "rgba(190,240,255,.5)");
  g.addColorStop(1, "rgba(255,255,255,1)");
  x.fillStyle = g;
  x.fillRect(0, 0, 8, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
