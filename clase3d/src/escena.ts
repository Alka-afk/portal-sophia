/**
 * La escena 3D: un salón de clases pastel, Cinnabot (modelo de Blender) y una pizarra.
 * La pizarra muestra HTML de verdad (esquemas animados, imágenes) con CSS3D: el canvas WebGL deja un "hueco"
 * transparente justo donde está la pizarra, y debajo se ve el HTML. Así el texto queda nítido.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CSS3DObject, CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { Cara, type Expresion } from "./cara";

export type Gesto = "nada" | "saludar" | "senalar" | "celebrar" | "pensar" | "encoger" | "abrir" | "explicar" | "preguntar" | "aplaudir" | "estirar" | "saltar" | "girar";

const PIZARRA = { x: -1.55, y: 2.35, z: -2.92, w: 5.0, h: 2.95 };
const PX = 1500; // ancho en píxeles del HTML de la pizarra
const lerp = THREE.MathUtils.lerp;
// en "?prueba" (grabar videos en un PC sin tarjeta gráfica) la animación no se frena aunque vaya a pocos cuadros
const DT_MAX = typeof location !== "undefined" && new URLSearchParams(location.search).has("prueba") ? 0.3 : 0.05;
const amort = (k: number, dt: number) => 1 - Math.exp(-k * dt);

export class Escena {
  readonly renderer: THREE.WebGLRenderer;
  readonly css: CSS3DRenderer;
  readonly scene = new THREE.Scene();
  readonly camara: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  /** Modo flotante (compañero de escritorio y lector): sin salón, fondo transparente, se ubica por píxeles. */
  readonly flotante: boolean;
  private k: number; // píxeles por unidad (modo flotante)
  private objetivo: THREE.Vector3 | null = null; // lo que señala (modo flotante)
  readonly cara = new Cara();
  readonly pizarraEl: HTMLDivElement;
  private reloj = new THREE.Clock();
  private cb: Record<string, THREE.Object3D> = {};
  private contornos: { de: THREE.Mesh; c: THREE.Mesh }[] = [];
  private listo = false;
  // estado de Cinnabot
  private pos = new THREE.Vector3(0, 0, 0.5);
  private destino = new THREE.Vector3(0, 0, 0.5);
  private yaw = 0;
  private miraA: "camara" | "pizarra" = "camara";
  hablando = false;
  pensando = false;
  escuchando = false;
  private gesto: Gesto = "nada";
  private gestoT = 0;
  // energía: acercarse a la cámara, saltos con estirón/aplastón, giros y cosas que hace solo cuando está libre
  private cercaT = 0;
  private salto = { y: 0, v: 0, aplasta: 0 };
  private giro = 0;
  private giroAcum = 0;
  private ociosoT = 4;
  private mirarAlrededor = 0;
  private exprT = 0;
  private exprAntes: Expresion | null = null;
  private orejas = { L: { a: 0, v: 0 }, R: { a: 0, v: 0 } };
  private cabezaPrev = new THREE.Vector3();
  private camObj = new THREE.Vector3(0, 2.05, 7.8);
  private camMira = new THREE.Vector3(0, 1.5, -0.6);
  private raton = new THREE.Vector2();
  private foco?: THREE.MeshStandardMaterial;
  private sombra?: THREE.Mesh;
  private chispas: THREE.Points;
  pizarraActiva = false;
  onClicCinnabot?: () => void;

  constructor(private cont: HTMLElement, op: { flotante?: boolean; pxPorUnidad?: number } = {}) {
    this.flotante = !!op.flotante;
    this.k = op.pxPorUnidad || 90;
    this.camara = this.flotante ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100) : new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    // HTML de la pizarra (CSS3D) debajo; WebGL encima con transparencia
    this.css = new CSS3DRenderer();
    this.css.domElement.className = "capa-css";
    cont.appendChild(this.css.domElement);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !this.flotante;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = "capa-3d";
    cont.appendChild(this.renderer.domElement);

    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

    if (this.flotante) this.lucesFlotante();
    else this.salon();
    this.pizarraEl = document.createElement("div");
    this.pizarraEl.className = "pizarra";
    this.pizarraEl.style.width = `${PX}px`;
    this.pizarraEl.style.height = `${Math.round((PX * PIZARRA.h) / PIZARRA.w)}px`;
    const obj = new CSS3DObject(this.pizarraEl);
    obj.position.set(PIZARRA.x, PIZARRA.y, PIZARRA.z + 0.02);
    obj.scale.setScalar(PIZARRA.w / PX);
    if (!this.flotante) this.scene.add(obj);

    // chispitas que flotan (cuando celebra)
    const g = new THREE.BufferGeometry();
    const n = 60;
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    this.chispas = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.09, color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false }));
    this.scene.add(this.chispas);

    // la cámara parte ya en su lugar (si no, sale desde el centro del salón, por dentro de Cinnabot)
    if (this.flotante) {
      this.camara.position.set(0, 0, 30);
      this.camara.lookAt(0, 0, 0);
      this.pos.set(0, 0, 0);
      this.destino.set(0, 0, 0);
    } else {
      this.camara.position.copy(this.camObj);
      this.camara.userData.mira = this.camMira.clone();
      this.camara.lookAt(this.camMira);
    }
    this.cargarCinnabot();
    window.addEventListener("resize", () => this.tam());
    window.addEventListener("pointermove", (e) => this.raton.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
    this.renderer.domElement.style.pointerEvents = "none";
    cont.addEventListener("click", (e) => this.clic(e));
    this.tam();
    this.renderer.setAnimationLoop(() => this.cuadro());
  }

  private lucesFlotante() {
    this.scene.add(new THREE.HemisphereLight(0xf6f2ff, 0xc9b8ff, 1.3));
    const sol = new THREE.DirectionalLight(0xfff4ea, 2.2);
    sol.position.set(3, 6, 8);
    this.scene.add(sol);
    const rosa = new THREE.DirectionalLight(0xffb3dd, 0.8);
    rosa.position.set(-6, 2, 4);
    this.scene.add(rosa);
  }

  /* ---------------- modo flotante: ubicar y señalar por píxeles ---------------- */
  private aMundo(px: number, py: number) {
    const w = this.cont.clientWidth;
    const h = this.cont.clientHeight;
    return new THREE.Vector3((px - w / 2) / this.k, (h / 2 - py) / this.k, 0);
  }
  /** Lleva a Cinnabot (su centro) a ese punto de la ventana, en píxeles (al tiro con `inmediato`). */
  /** Cambia el tamaño de Cinnabot en pantalla (px por unidad de la cámara flotante). */
  escala(k: number) {
    this.k = k;
    this.tam();
  }
  ponerEnPx(px: number, py: number, inmediato = false) {
    const m = this.aMundo(px, py);
    this.destino.set(m.x, m.y - 1.35 * this.escalaFlot, 0);
    if (inmediato) this.pos.copy(this.destino);
  }
  /** ¿Ese punto de la ventana (clientX/Y) toca a Cinnabot? */
  tocaCinnabot(x: number, y: number) {
    if (!this.listo) return false;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camara);
    return ray.intersectObject(this.cb["Cinnabot"], true).length > 0;
  }
  /** Señala ese punto de la ventana (un párrafo, una imagen…). */
  apuntarPx(px: number, py: number, seg = 2.6) {
    this.objetivo = this.aMundo(px, py);
    this.hacer("senalar", seg);
  }
  dejarDeApuntar() {
    this.objetivo = null;
  }
  /** Tamaño de Cinnabot en modo flotante (1 = normal). */
  escalaFlot = 1;
  /** Dónde está Cinnabot en la ventana (centro y medio ancho/alto en píxeles, incluidas orejas y saltos). */
  get enPantalla() {
    const r = this.cb["Cinnabot"];
    const w = this.cont.clientWidth;
    const h = this.cont.clientHeight;
    const pos = r ? r.position : this.pos;
    const s = (r?.scale.y || 1) * this.k;
    return { x: w / 2 + pos.x * this.k, y: h / 2 - (pos.y + 1.35 * (r?.scale.y || 1)) * this.k, ancho: 1.75 * s, alto: 1.55 * s };
  }

  /* ------------------------------- salón ------------------------------- */
  private salon() {
    const s = this.scene;
    const mat = (c: number, r = 0.85, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const caja = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, sombra = true) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z);
      o.castShadow = sombra;
      o.receiveShadow = true;
      s.add(o);
      return o;
    };
    // piso, paredes
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), mat(0xe9defc, 0.9));
    piso.rotation.x = -Math.PI / 2;
    piso.receiveShadow = true;
    s.add(piso);
    const alfombra = new THREE.Mesh(new THREE.CircleGeometry(2.1, 64), mat(0xffd6ea, 1));
    alfombra.rotation.x = -Math.PI / 2;
    alfombra.position.set(0, 0.005, 0.6);
    alfombra.receiveShadow = true;
    s.add(alfombra);
    const fondo = caja(30, 9, 0.2, mat(0xdde8ff, 0.95), 0, 4.5, -3.1, false);
    fondo.castShadow = false;
    caja(0.2, 9, 20, mat(0xe8e0ff, 0.95), -7.2, 4.5, 2, false);
    caja(0.2, 9, 20, mat(0xe8e0ff, 0.95), 7.2, 4.5, 2, false);
    // zócalo
    caja(30, 0.35, 0.06, mat(0xc7b8f5, 0.6), 0, 0.17, -2.98, false);

    // pizarra: marco + hueco transparente (ahí se ve el HTML)
    const P = PIZARRA;
    const marco = mat(0xffffff, 0.35, { metalness: 0.1 });
    caja(P.w + 0.26, P.h + 0.26, 0.08, marco, P.x, P.y, P.z - 0.03);
    caja(P.w * 0.6, 0.08, 0.22, mat(0xc4b5fd, 0.5), P.x, P.y - P.h / 2 - 0.16, P.z + 0.06); // bandeja
    for (const [dx, c] of [[-0.5, 0xff8fc3], [-0.2, 0x7cc8ff], [0.15, 0x7ee0b5]] as const) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 12), mat(c, 0.4));
      pl.rotation.z = Math.PI / 2;
      pl.position.set(P.x + dx, P.y - P.h / 2 - 0.09, P.z + 0.08);
      pl.castShadow = true;
      s.add(pl);
    }
    const hueco = new THREE.Mesh(new THREE.PlaneGeometry(P.w, P.h), new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: false, blending: THREE.NoBlending }));
    hueco.position.set(P.x, P.y, P.z + 0.02);
    s.add(hueco);

    // ventana con cielo
    const vx = 4.3;
    const cielo = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.4),
      new THREE.ShaderMaterial({
        uniforms: {},
        vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: "varying vec2 v; void main(){ vec3 a=vec3(1.,.82,.9), b=vec3(.55,.78,1.); vec3 c=mix(a,b,smoothstep(.0,.9,v.y)); float n=smoothstep(.18,.0,length((v-vec2(.3,.72))*vec2(1.,1.6))-.05); gl_FragColor=vec4(c+n*.35,1.); }",
      }),
    );
    cielo.position.set(vx, 2.65, -2.98);
    s.add(cielo);
    const mv = mat(0xffffff, 0.4);
    caja(2.4, 0.12, 0.14, mv, vx, 3.9, -2.95);
    caja(2.4, 0.12, 0.14, mv, vx, 1.4, -2.95);
    caja(0.12, 2.6, 0.14, mv, vx - 1.15, 2.65, -2.95);
    caja(0.12, 2.6, 0.14, mv, vx + 1.15, 2.65, -2.95);
    caja(0.07, 2.4, 0.1, mv, vx, 2.65, -2.95);
    caja(2.2, 0.07, 0.1, mv, vx, 2.65, -2.95);
    caja(2.7, 0.1, 0.5, mat(0xf4efff, 0.5), vx, 1.33, -2.75); // repisa

    // planta en maceta
    const maceta = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 32), mat(0xffb3d1, 0.6));
    maceta.position.set(5.6, 0.28, -1.9);
    maceta.castShadow = true;
    s.add(maceta);
    const hoja = mat(0x7fd6a6, 0.6);
    for (let i = 0; i < 9; i++) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), hoja);
      const a = (i / 9) * Math.PI * 2;
      h.scale.set(0.55, 1.5, 0.3);
      h.position.set(5.6 + Math.cos(a) * 0.2, 0.95 + (i % 3) * 0.18, -1.9 + Math.sin(a) * 0.2);
      h.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
      h.castShadow = true;
      s.add(h);
    }
    // repisa con libros (pared izquierda del fondo)
    const rx = -5.6;
    caja(2.0, 0.08, 0.45, mat(0xffffff, 0.4), rx, 3.3, -2.8);
    caja(2.0, 0.08, 0.45, mat(0xffffff, 0.4), rx, 2.2, -2.8);
    const colLibros = [0x7cc8ff, 0xff8fc3, 0xb69cff, 0x7ee0b5, 0xffd27a, 0x8fd3ff, 0xffb3d9];
    let lx = rx - 0.85;
    for (let i = 0; i < 9; i++) {
      const hgt = 0.42 + ((i * 37) % 17) / 60;
      const lb = caja(0.13 + (i % 2) * 0.04, hgt, 0.34, mat(colLibros[i % colLibros.length], 0.7), lx, 3.34 + hgt / 2, -2.8);
      if (i === 7) lb.rotation.z = -0.35;
      lx += 0.19;
    }
    for (let i = 0; i < 3; i++) {
      const fr = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), mat(colLibros[i + 2], 0.3, { metalness: 0.1 }));
      fr.position.set(rx - 0.5 + i * 0.45, 2.37, -2.75);
      fr.castShadow = true;
      s.add(fr);
    }
    // reloj
    const reloj = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 48), mat(0xffffff, 0.3));
    reloj.rotation.x = Math.PI / 2;
    reloj.position.set(1.65, 4.35, -2.95);
    s.add(reloj);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 12, 48), mat(0xb69cff, 0.4));
    aro.position.set(1.65, 4.35, -2.9);
    s.add(aro);
    // escritorio a la derecha
    caja(2.0, 0.1, 0.9, mat(0xfff4fb, 0.45), 4.6, 1.05, -0.9);
    for (const [dx, dz] of [[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]]) caja(0.08, 1.0, 0.08, mat(0xd6c9ff, 0.5), 4.6 + dx, 0.5, -0.9 + dz);
    const taza = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 24), mat(0x7cc8ff, 0.4));
    taza.position.set(4.1, 1.21, -0.8);
    taza.castShadow = true;
    s.add(taza);
    caja(0.6, 0.08, 0.45, mat(0xff8fc3, 0.6), 4.85, 1.14, -0.95);
    caja(0.55, 0.06, 0.42, mat(0x8fd3ff, 0.6), 4.88, 1.21, -0.93);

    // luces
    s.add(new THREE.HemisphereLight(0xf3efff, 0xd9c8ff, 0.9));
    const sol = new THREE.DirectionalLight(0xfff1e6, 2.1);
    sol.position.set(4.5, 7.5, 5);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.camera.left = -8;
    sol.shadow.camera.right = 8;
    sol.shadow.camera.top = 8;
    sol.shadow.camera.bottom = -4;
    sol.shadow.bias = -0.0004;
    sol.shadow.radius = 6;
    s.add(sol);
    const rosa = new THREE.PointLight(0xff9fd0, 6, 12, 2);
    rosa.position.set(-4, 3.5, 2.5);
    s.add(rosa);
  }

  /* ------------------------------- Cinnabot ------------------------------- */
  private async cargarCinnabot() {
    const gltf = await new GLTFLoader().loadAsync("cinnabot.glb");
    const raiz = gltf.scene;
    raiz.traverse((o) => {
      this.cb[o.name] = o;
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
    });
    // la pantalla: la cara dibujada (sin luz, brilla sola)
    const pant = this.cb["Pantalla"] as THREE.Mesh;
    pant.material = new THREE.MeshBasicMaterial({ map: this.cara.textura, toneMapped: false });
    pant.castShadow = false;
    const foco = this.cb["Foco"] as THREE.Mesh;
    this.foco = foco.material as THREE.MeshStandardMaterial;
    this.foco.toneMapped = false;
    // contorno azul suave como el logo (malla inflada por dentro)
    const contorno = new THREE.MeshBasicMaterial({ color: 0x7aa6f5, side: THREE.BackSide });
    contorno.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed += normalize(normal) * 0.022;");
    };
    for (const n of ["Cabeza", "Oreja_L", "Oreja_R", "Cuerpo", "Brazo_L", "Brazo_R"]) {
      const de = this.cb[n] as THREE.Mesh;
      if (!de?.isMesh) continue;
      const c = new THREE.Mesh(de.geometry, contorno);
      c.morphTargetInfluences = de.morphTargetInfluences ? [...de.morphTargetInfluences] : undefined;
      c.morphTargetDictionary = de.morphTargetDictionary;
      de.add(c);
      this.contornos.push({ de, c });
    }
    this.scene.add(raiz);
    // sombra suave en el piso (está flotando)
    const sg = new THREE.CanvasTexture(sombraCanvas());
    this.sombra = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: sg, transparent: true, depthWrite: false, opacity: 0.55 }));
    this.sombra.rotation.x = -Math.PI / 2;
    this.sombra.position.y = 0.012;
    if (!this.flotante) this.scene.add(this.sombra);
    this.listo = true;
  }

  /** Lleva a Cinnabot al centro o al lado de la pizarra. */
  colocar(lado: "centro" | "pizarra") {
    this.pizarraActiva = lado === "pizarra";
    if (lado === "pizarra") {
      // la cámara se acerca a la pizarra y Cinnabot queda al lado, un poco más atrás
      this.destino.set(2.75, 0, -1.9);
      this.camObj.set(-0.1, 2.3, 4.7);
      this.camMira.set(-0.1, 2.05, -2);
    } else {
      this.destino.set(0, 0, 0.5);
      this.camObj.set(0, 2.05, 7.8);
      this.camMira.set(0, 1.5, -0.6);
    }
  }
  mirar(a: "camara" | "pizarra") {
    this.miraA = a;
  }
  hacer(g: Gesto, seg = 2.2) {
    if (g === "saltar") return this.saltar();
    if (g === "girar") return this.girar();
    this.gesto = g;
    this.gestoT = seg;
    this.ociosoT = Math.max(this.ociosoT, 3);
  }
  /** Se acerca flotando a la cámara (a hablarte de cerca) por unos segundos. */
  acercarse(seg = 3) {
    this.cercaT = Math.max(this.cercaT, seg);
  }
  saltar(fuerza = 3.4) {
    if (this.salto.y < 0.05) this.salto.v = fuerza;
  }
  girar() {
    if (this.giro <= 0) this.giro = Math.PI * 2;
  }
  /** Una cara por un ratito (para lo que hace solo) y vuelve a la que tenía. */
  private caraBreve(e: Expresion, seg: number) {
    if (this.exprT <= 0) this.exprAntes = this.cara.expresion;
    this.cara.expresion = e;
    this.exprT = seg;
  }
  expresar(e: Expresion) {
    this.exprT = 0;
    this.exprAntes = null;
    this.cara.expresion = e;
    if (e === "celebra") this.hacer("celebrar", 2.2), this.saltar(4), this.girar();
    if (e === "feliz") this.saltar(2.4);
    if (e === "sorprendido") this.orejas.L.v += 4, (this.orejas.R.v += 4);
    if (e === "confundido") this.hacer("encoger", 1.8);
  }

  private clic(e: MouseEvent) {
    if (!this.listo) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camara);
    if (ray.intersectObject(this.cb["Cinnabot"], true).length) this.onClicCinnabot?.();
  }

  private tam() {
    const w = this.cont.clientWidth;
    const h = this.cont.clientHeight;
    if (this.camara instanceof THREE.OrthographicCamera) {
      const c = this.camara;
      [c.left, c.right, c.top, c.bottom] = [-w / 2 / this.k, w / 2 / this.k, h / 2 / this.k, -h / 2 / this.k];
      c.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.css.setSize(w, h);
      return;
    }
    this.camara.aspect = w / h;
    // en ventanas angostas se aleja un poco para que quepa todo
    this.camara.fov = w / h < 1.4 ? 48 : 40;
    this.camara.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.css.setSize(w, h);
  }

  /* ------------------------------- cada cuadro ------------------------------- */
  private cuadro() {
    const dt = Math.min(DT_MAX, this.reloj.getDelta());
    const t = this.reloj.elapsedTime;
    // cámara: suave, con un poquito de paralaje del mouse
    const cam = this.camara;
    if (!this.flotante) {
      const obj = this.camObj.clone().add(new THREE.Vector3(this.raton.x * 0.25, -this.raton.y * 0.12, 0));
      cam.position.lerp(obj, amort(2.2, dt));
      const mira = (cam.userData.mira as THREE.Vector3) || (cam.userData.mira = this.camMira.clone());
      mira.lerp(this.camMira, amort(2.2, dt));
      cam.lookAt(mira);
    }

    if (this.listo) this.animarCinnabot(dt, t);
    this.cara.actualizar(dt);
    this.renderer.render(this.scene, cam);
    this.css.render(this.scene, cam);
  }

  private animarCinnabot(dt: number, t: number) {
    const cb = this.cb;
    const raiz = cb["Cinnabot"];
    const cuerpo = cb["Cuerpo"];
    const cabeza = cb["Cabeza"];
    const voz = this.cara.boca;

    // cosas que hace solo cuando está libre (escuchando o esperando)
    this.cercaT -= dt;
    this.exprT -= dt;
    if (this.exprT <= 0 && this.exprAntes) (this.cara.expresion = this.exprAntes), (this.exprAntes = null);
    this.mirarAlrededor = Math.max(0, this.mirarAlrededor - dt);
    if (!this.hablando && !this.pensando) {
      this.ociosoT -= dt;
      if (this.ociosoT <= 0) {
        this.ociosoT = 5 + Math.random() * 5;
        const q = Math.random();
        if (q < 0.18) this.hacer("saludar", 1.8), this.caraBreve("feliz", 2);
        else if (q < 0.32) this.saltar(3), this.caraBreve("feliz", 1.4);
        else if (q < 0.44) this.girar(), this.caraBreve("celebra", 1.4);
        else if (q < 0.6) this.mirarAlrededor = 3;
        else if (q < 0.72) this.hacer("estirar", 2.2), this.caraBreve("feliz", 2.2);
        else if (q < 0.86) this.acercarse(2.6), this.caraBreve("sorprendido", 1.2);
        else this.saltar(2.2), this.hacer("aplaudir", 1.4);
      }
    }

    // desplazarse flotando hacia el destino (se inclina hacia donde va). Al hablar se acerca a la cámara.
    const meta = this.destino.clone();
    if (this.flotante) {
      // flotante: "acercarse" = crecer un poco; se mueve por la pantalla (x, y)
    } else if (this.cercaT > 0) meta.set(this.pizarraActiva ? 2.3 : 0, 0, this.pizarraActiva ? -0.6 : 2.3);
    else if (this.hablando && !this.pizarraActiva) meta.z = 1.5;
    else if (this.escuchando && !this.pizarraActiva) meta.z = 1.1;
    const antes = this.pos.clone();
    this.pos.lerp(meta, amort(2.6, dt));
    const vel = this.pos.clone().sub(antes).divideScalar(Math.max(dt, 1e-3));
    // salto con gravedad, y estirón/aplastón (squash & stretch)
    const sa = this.salto;
    if (sa.y > 0 || sa.v > 0) {
      sa.v -= 11 * dt;
      sa.y += sa.v * dt;
      if (sa.y <= 0) {
        sa.y = 0;
        sa.aplasta = Math.min(1, -sa.v * 0.12);
        sa.v = 0;
      }
    }
    sa.aplasta = Math.max(0, sa.aplasta - dt * 4);
    const energia = this.hablando ? 1 : 0.6;
    const flota = 0.3 + Math.sin(t * (1.6 + energia)) * 0.08 * energia + voz * 0.06 + sa.y;
    raiz.position.set(this.pos.x, this.pos.y + flota, this.pos.z);
    const sMeta = this.flotante ? this.escalaFlot * (this.cercaT > 0 ? 1.14 : 1) : this.pizarraActiva && this.cercaT <= 0 ? 0.82 : 1;
    const s0 = lerp(raiz.userData.s ?? 1, sMeta, amort(2.4, dt));
    raiz.userData.s = s0;
    const estira = THREE.MathUtils.clamp(sa.v * 0.035, -0.12, 0.16) - sa.aplasta * 0.18 + voz * 0.03;
    raiz.scale.set(s0 * (1 - estira * 0.5), s0 * (1 + estira), s0 * (1 - estira * 0.5));
    if (this.sombra) {
      this.sombra.position.x = this.pos.x;
      this.sombra.position.z = this.pos.z;
      const k = THREE.MathUtils.clamp(1 - (flota - 0.23) * 0.9, 0.35, 1.1);
      this.sombra.scale.setScalar(k);
      (this.sombra.material as THREE.MeshBasicMaterial).opacity = 0.45 * k;
    }
    // giro en el lugar
    if (this.giro > 0) {
      const d = Math.min(this.giro, dt * 10);
      this.giro -= d;
      this.giroAcum += d;
      if (this.giro <= 0) this.giroAcum = 0;
    }
    // hacia dónde mira el cuerpo: a la cámara, o girado hacia la pizarra
    const haciaPizarra = this.miraA === "pizarra" && this.pizarraActiva;
    const dxObj = this.objetivo ? this.objetivo.x - this.pos.x : 0;
    const yawObj = this.objetivo ? THREE.MathUtils.clamp(dxObj * 0.12, -0.55, 0.55) : haciaPizarra ? -0.75 : this.pizarraActiva ? -0.22 : 0;
    this.yaw = lerp(this.yaw, yawObj + THREE.MathUtils.clamp(vel.x * 0.15, -0.4, 0.4), amort(3, dt));
    raiz.rotation.y = this.yaw + this.giroAcum;
    raiz.rotation.z = lerp(raiz.rotation.z, THREE.MathUtils.clamp(-vel.x * 0.12, -0.25, 0.25), amort(4, dt));

    // cuerpo y cabeza: respiración, balanceo al hablar, inclinación al pensar/escuchar
    const inclina = this.gesto === "preguntar" ? 0.16 : this.cercaT > 0 ? 0.1 : this.hablando ? 0.05 : 0;
    cuerpo.rotation.x = lerp(cuerpo.rotation.x, Math.sin(t * 1.6 + 0.5) * 0.03 + inclina, amort(5, dt));
    const habla = this.hablando ? 1 : 0;
    // al hablar: asiente con cada sílaba, ladea la cabeza y se mueve con ganas
    let cx = Math.sin(t * 2.3) * 0.05 * habla - voz * 0.16;
    let cy = Math.sin(t * 0.7) * 0.08 + Math.sin(t * 1.9) * 0.1 * habla;
    let cz = Math.sin(t * 1.3) * 0.09 * habla;
    if (this.gesto === "saludar") cz += 0.18 + Math.sin(t * 6) * 0.05;
    if (this.gesto === "preguntar") (cz += 0.22), (cx += 0.1);
    if (this.mirarAlrededor > 0) cy += Math.sin(this.mirarAlrededor * 2.1) * 0.6;
    if (this.pensando) {
      cx += -0.12;
      cz += 0.16;
      cy += Math.sin(t * 0.8) * 0.15;
    }
    if (this.escuchando) cz += 0.12;
    if (this.cara.expresion === "confundido") cz += -0.2;
    if (haciaPizarra) cy -= 0.15;
    // mira al mouse un poquito cuando no está hablando
    if (!this.hablando && !this.pensando) {
      cy += this.raton.x * 0.25;
      cx += this.raton.y * 0.12;
    }
    cabeza.rotation.x = lerp(cabeza.rotation.x, cx, amort(6, dt));
    cabeza.rotation.y = lerp(cabeza.rotation.y, cy, amort(5, dt));
    cabeza.rotation.z = lerp(cabeza.rotation.z, cz * 0.7, amort(5, dt));
    this.cara.mirarX = this.objetivo ? THREE.MathUtils.clamp(dxObj * 0.35, -1, 1) : haciaPizarra ? -0.9 : this.mirarAlrededor > 0 ? Math.sin(this.mirarAlrededor * 2.1) : !this.hablando && !this.pensando ? this.raton.x * 0.6 : Math.sin(t * 0.9) * 0.25;
    this.cara.mirarY = haciaPizarra ? -0.1 : !this.hablando && !this.pensando ? this.raton.y * 0.4 : 0;

    // orejas con resorte: se mueven con la cabeza, rebotan, y se alzan al estar feliz/sorprendido
    const pc = new THREE.Vector3();
    cabeza.getWorldPosition(pc);
    const mov = pc.clone().sub(this.cabezaPrev).divideScalar(Math.max(dt, 1e-3));
    this.cabezaPrev.copy(pc);
    const animo = ["feliz", "celebra", "sorprendido"].includes(this.cara.expresion) ? 1 : this.cara.expresion === "preocupado" ? -0.6 : 0;
    for (const [lado, s] of [["L", -1], ["R", 1]] as const) {
      const o = this.orejas[lado];
      // las dos orejas se mueven juntas (como alas); solo se separan por la inercia al moverse de lado
      const fuerza = -mov.y * 0.8 + s * mov.x * 0.25 + Math.sin(t * 2) * 0.15 + voz * 0.6 * Math.sin(t * 9);
      o.v += (-o.a * 40 + fuerza * 6) * dt;
      o.v *= Math.exp(-5 * dt);
      o.a += o.v * dt;
      const oreja = cb[`Oreja_${lado}`] as THREE.Mesh;
      // cuelgan con "gravedad": compensan casi toda la inclinación de la cabeza (si no, una punta queda muy arriba)
      oreja.rotation.z = THREE.MathUtils.clamp(o.a, -0.5, 0.5) * s + animo * 0.1 * s - cabeza.rotation.z * 0.8 - raiz.rotation.z * 0.6;
      if (oreja.morphTargetInfluences) {
        const i = oreja.morphTargetDictionary?.["Arriba"] ?? 0;
        oreja.morphTargetInfluences[i] = lerp(oreja.morphTargetInfluences[i], Math.max(0, animo) * 0.8, amort(5, dt));
      }
    }
    for (const { de, c } of this.contornos) if (de.morphTargetInfluences && c.morphTargetInfluences) c.morphTargetInfluences[0] = de.morphTargetInfluences[0];

    // brazos: gestos
    this.gestoT -= dt;
    if (this.gestoT <= 0 && this.gesto !== "nada") {
      if (this.gesto === "senalar") this.objetivo = null;
      this.gesto = "nada";
    }
    const bl = cb["Brazo_L"];
    const br = cb["Brazo_R"];
    const base = { l: { z: -0.38, x: 0 }, r: { z: 0.38, x: 0 } };
    let l = { z: base.l.z + Math.sin(t * 1.6) * 0.06, x: Math.sin(t * 1.3) * 0.08 };
    let r = { z: base.r.z - Math.sin(t * 1.6) * 0.06, x: Math.sin(t * 1.3 + 1) * 0.08 };
    if (this.hablando) {
      // mueve los brazos al hablar, con más ganas cuando sube la voz
      l.x += Math.sin(t * 3.1) * 0.45 * (0.4 + voz);
      r.x += Math.sin(t * 2.7 + 1.2) * 0.45 * (0.4 + voz);
      l.z -= Math.max(0, Math.sin(t * 2.2)) * 0.35 * (0.3 + voz);
      r.z += Math.max(0, Math.sin(t * 2.2 + 2)) * 0.35 * (0.3 + voz);
    }
    switch (this.gesto) {
      case "saludar":
        // saluda con la mano bien en alto, moviéndola de lado a lado
        r = { z: 2.35 + Math.sin(t * 13) * 0.55, x: -0.25 };
        l = { z: -0.55, x: 0.1 };
        break;
      case "abrir":
        l = { z: -1.55, x: -0.35 };
        r = { z: 1.55, x: -0.35 };
        break;
      case "explicar":
        r = { z: 1.05 + Math.sin(t * 5) * 0.3, x: -1.0 + Math.sin(t * 5) * 0.2 };
        break;
      case "preguntar":
        l = { z: -1.2, x: -0.75 };
        r = { z: 1.2, x: -0.75 };
        break;
      case "aplaudir":
        l = { z: -0.35 + Math.abs(Math.sin(t * 16)) * 0.35, x: -1.45 };
        r = { z: 0.35 - Math.abs(Math.sin(t * 16)) * 0.35, x: -1.45 };
        break;
      case "estirar":
        l = { z: -2.9, x: 0 };
        r = { z: 2.9, x: 0 };
        break;
      case "senalar": {
        if (this.objetivo) {
          // apunta al objetivo con el brazo de ese lado: el ángulo va del hombro al punto
          const s = raiz.scale.y;
          const izq = this.objetivo.x < this.pos.x;
          const hombro = new THREE.Vector3(this.pos.x + (izq ? -0.47 : 0.47) * s, raiz.position.y + 0.98 * s, 0);
          const d = this.objetivo.clone().sub(hombro);
          const ang = Math.atan2(d.x, -d.y);
          if (izq) l = { z: THREE.MathUtils.clamp(ang, -2.9, -0.4), x: -0.2 };
          else r = { z: THREE.MathUtils.clamp(ang, 0.4, 2.9), x: -0.2 };
        } else l = { z: -1.75, x: -0.35 }; // apunta hacia la pizarra (a su derecha en pantalla = su brazo izquierdo)
        break;
      }
      case "celebrar":
        l = { z: -2.6 + Math.sin(t * 14) * 0.2, x: 0 };
        r = { z: 2.6 - Math.sin(t * 14) * 0.2, x: 0 };
        break;
      case "pensar":
        r = { z: 1.2, x: -1.3 };
        break;
      case "encoger":
        l = { z: -1.1, x: 0.3 };
        r = { z: 1.1, x: 0.3 };
        break;
    }
    if (this.pensando && this.gesto === "nada") r = { z: 1.2, x: -1.3 };
    const vb = this.gesto === "nada" ? 7 : 11; // los gestos, más rápidos y enérgicos
    bl.rotation.z = lerp(bl.rotation.z, l.z, amort(vb, dt));
    bl.rotation.x = lerp(bl.rotation.x, l.x, amort(vb, dt));
    br.rotation.z = lerp(br.rotation.z, r.z, amort(vb, dt));
    br.rotation.x = lerp(br.rotation.x, r.x, amort(vb, dt));

    // antena: se balancea; el foco brilla al pensar y late con la voz
    const ant = cb["Antena"];
    ant.rotation.z = lerp(ant.rotation.z, -cabeza.rotation.z * 0.8 + Math.sin(t * 3) * 0.05, amort(6, dt));
    if (this.foco) {
      const pulso = this.pensando ? 2.5 + Math.sin(t * 8) * 1.8 : this.escuchando ? 2.2 + Math.sin(t * 3) * 0.6 : 1.6 + voz * 2.5;
      this.foco.emissiveIntensity = lerp(this.foco.emissiveIntensity, pulso, amort(8, dt));
      this.foco.emissive.set(this.pensando ? 0xd2a8ff : this.escuchando ? 0xff9fd0 : 0x8fd0ff);
    }

    // chispitas al celebrar
    const pm = this.chispas.material as THREE.PointsMaterial;
    const celebra = this.gesto === "celebrar" || this.cara.expresion === "celebra" || this.giro > 0;
    pm.opacity = lerp(pm.opacity, celebra ? 1 : 0, amort(4, dt));
    if (pm.opacity > 0.01) {
      const a = this.chispas.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        const f = (t * 0.35 + i / a.count) % 1;
        const ang = i * 2.39996 + t * 0.6;
        const rad = 0.9 + (i % 5) * 0.15;
        a.setXYZ(i, this.pos.x + Math.cos(ang) * rad, 0.4 + f * 2.8, this.pos.z + Math.sin(ang) * rad * 0.6);
      }
      a.needsUpdate = true;
    }
  }
}

function sombraCanvas() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, "rgba(80,60,140,.55)");
  g.addColorStop(1, "rgba(80,60,140,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return c;
}
