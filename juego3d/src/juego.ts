/**
 * Motor de «Cinnabot y el Reino Nublar»: arma el capítulo, corre la física, los enemigos, los objetos,
 * la cámara (fija en ángulo, alejada, desde arriba e inclinada; solo sigue a Cinnabot) y avisa a la
 * interfaz (main.ts) de todo lo que pasa.
 */
import * as THREE from "three";
import { Sonido } from "./audio";
import { CENTRO, Cinnabot } from "./cinnabot";
import { Particulas, Ondas, Textos } from "./efectos";
import { CapitanTrueno, Chispin, Enemigo, Granicero, Nubarron, type Mundo } from "./enemigos";
import type { Mandos } from "./entrada";
import { arbol, casa, geoCorazon, texturaMarcaX, plastico, azar } from "./geometrias";
import { Jugador, RADIO, ALTURA, type EventoJugador } from "./jugador";
import { COLOR_NIEBLA, crearCielo, crearLuces, Fortaleza, MarDeNubes, nubesSueltas, type Luces } from "./mundo";
import { Post, type Calidad } from "./post";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Pradera, type IslaVerde } from "./pradera";
import { Argolla, Bandera, Boton, Caja, Canon, Corriente, crearArcoiris, crearLetrero, Cristal, Jaula, Pelota, PlatViva, Potenciador } from "./objetos";
import { PunoResorte } from "./guantes";
import type { Ataque, LetreroDef, NivelDef, P3, Suelo } from "./tipos";

export interface Hud {
  vidas: number;
  vidasMax: number;
  monedas: number;
  cristales: boolean[];
  nubotines: boolean[];
  tiempo: number;
}
export interface Resumen {
  monedas: number;
  cristales: number;
  totalCristales: number;
  nubotines: number;
  totalNubotines: number;
  tiempo: number;
  amigo: string;
}
export interface AvisosUI {
  hud(h: Hud): void;
  letrero(l: LetreroDef | null): void;
  aviso(titulo: string, texto?: string, tipo?: "cristal" | "nubotin" | "bandera" | "info" | "amigo"): void;
  jefe(nombre: string, vida: number, max: number): void;
  jefeFin(): void;
  fundido(): void;
  fin(r: Resumen): void;
  dialogo(quien: string, texto: string): void;
  /** Poder activo (o null) para el iconito junto a los corazones. */
  poder(nombre: "guantes" | null): void;
  /** Cuenta regresiva (monedas azules) o null para esconderla. */
  cuenta(segundos: number | null, juntadas?: number, total?: number): void;
}

interface Moneda {
  x: number;
  y: number;
  z: number;
  tomada: boolean;
}
interface MonedaSuelta {
  malla: THREE.Mesh;
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  quieta: boolean;
}
interface Corazon {
  malla: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  tomado: boolean;
}
interface Obstaculo {
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
  activo: () => boolean;
}
interface Arbol {
  grupo: THREE.Group;
  x: number;
  y: number;
  z: number;
  bamboleo: number;
  dioMoneda: boolean;
}
interface Marca {
  malla: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  cristal: number;
  usada: boolean;
}

const PASO = 1 / 120;
const OFFSET = new THREE.Vector3(0, 16.5, 15.5);
const OFFSET_ANGOSTO = new THREE.Vector3(0, 22, 21);

export class Juego implements Mundo {
  readonly renderer: THREE.WebGLRenderer;
  readonly escena = new THREE.Scene();
  readonly camara: THREE.PerspectiveCamera;
  readonly sonido = new Sonido();
  readonly jugador = new Jugador();
  readonly particulas: Particulas;
  readonly ondas = new Ondas();
  readonly textos = new Textos();
  t = 0;

  private lienzo: HTMLCanvasElement;
  private ui: AvisosUI;
  private liviano: boolean;
  readonly calidad: Calidad;
  private post: Post;

  private nivel: NivelDef;
  private cinnabot!: Cinnabot;
  private luces!: Luces;
  private mar!: MarDeNubes;
  private nubes!: THREE.Group;
  private fortaleza!: Fortaleza;
  private pradera!: Pradera;
  private plats: PlatViva[] = [];
  private cajas: Caja[] = [];
  private suelos: Suelo[] = [];
  private enemigos: Enemigo[] = [];
  private jefe!: CapitanTrueno;
  private monedas: Moneda[] = [];
  private mMonedas!: THREE.InstancedMesh;
  private sueltas: MonedaSuelta[] = [];
  /** Moneda con borde levantado (torneada). */
  private geoMoneda = (() => {
    const perfil = [
      [0, -0.045],
      [0.27, -0.045],
      [0.32, -0.03],
      [0.32, 0.03],
      [0.27, 0.045],
      [0.23, 0.028],
      [0, 0.028],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(perfil, 28);
    g.computeVertexNormals();
    return g;
  })();
  private corazones: Corazon[] = [];
  private cristales: Cristal[] = [];
  private jaulas: Jaula[] = [];
  private amigo!: Jaula;
  private banderas: Bandera[] = [];
  private potenciadores: { obj: Potenciador; hasta: number }[] = [];
  private argollas: Argolla[] = [];
  private corrientes: Corriente[] = [];
  private botones: { obj: Boton; tiempo: number; cristal: number; monedas: { malla: THREE.Mesh; x: number; y: number; z: number; tomada: boolean }[]; activo: boolean; resta: number; logrado: boolean }[] = [];
  private pelotas: Pelota[] = [];
  private canones: { obj: Canon; hacia: P3; alto: number; dur: number }[] = [];
  /** Cañón con Cinnabot adentro (cargando el disparo). */
  private enCanon: { c: Juego["canones"][number]; t: number } | null = null;
  /** Enemigos pisados sin tocar el suelo (combo). */
  private combo = 0;
  /** Monedas seguidas: cada una suena un semitono más aguda. */
  private racha = 0;
  private tRacha = 0;
  /** Cámara lenta del golpe final al jefe (segundos que quedan) y su acercamiento. */
  private lento = 0;
  private zoomLento = 0;
  private focoLento = new THREE.Vector3();
  private puno = new PunoResorte();
  private idPuno = 1_000_000;
  /** Índice de la bandera donde se acaba el poder actual (-1 = sin poder). */
  private poderHasta = -1;
  private letreros: { def: LetreroDef; grupo: THREE.Group }[] = [];
  private arboles: Arbol[] = [];
  private marcas: Marca[] = [];
  private obstaculos: Obstaculo[] = [];
  private sombra!: THREE.Mesh;

  private raf = 0;
  private ultimoCuadro = 0;
  private acumulado = 0;
  private congelado = 0;
  private celebrando = 0;
  private sacudida = 0;
  pausado = true;
  private empezado = false;
  private terminado = false;
  private modoTitulo = true;
  private tiempo = 0;
  private monedasN = 0;
  private cristalesTomados: boolean[] = [];
  private rescatados: boolean[] = [];
  private checkpoint = new THREE.Vector3();
  private letreroActual: LetreroDef | null = null;
  private camFoco = new THREE.Vector3();
  private camY = 0;
  private mirarAdelante = new THREE.Vector3();
  /** Giro de la cámara (radianes): mínimo, según hacia dónde mira Cinnabot. */
  private yaw = 0;
  private inclina = 0;
  private entrada: () => Mandos;
  private mandosVacios: Mandos = { x: 0, z: 0, salto: false, golpe: false, agacha: false, pausa: false };
  private hudPrevio = "";
  private escenaFinal = -1;
  private pendienteFin = false;

  constructor(lienzo: HTMLCanvasElement, nivel: NivelDef, ui: AvisosUI, entrada: () => Mandos, opciones: { calidad?: Calidad } = {}) {
    this.lienzo = lienzo;
    this.nivel = nivel;
    this.ui = ui;
    this.entrada = entrada;
    this.calidad = opciones.calidad ?? "alta";
    this.liviano = this.calidad === "baja";
    this.renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: this.liviano, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.liviano ? 1 : this.calidad === "media" ? 1.5 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // colores pastel fieles y brillos suaves (el tono final lo aplica el postprocesado)
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = !this.liviano;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camara = new THREE.PerspectiveCamera(40, 1, 0.5, 1400);
    this.particulas = new Particulas(this.renderer.getPixelRatio());
    this.escena.fog = new THREE.Fog(COLOR_NIEBLA, 70, 190);
    this.escena.background = new THREE.Color(COLOR_NIEBLA);
    // reflejos: un «estudio» suave como mapa de entorno (el plástico y las monedas brillan con él)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.escena.environmentIntensity = 0.32;
    pmrem.dispose();
    this.post = new Post(this.renderer, this.escena, this.camara, this.calidad);
    this.post.modoTitulo(true);
  }

  /* ============================ armar el capítulo ============================ */
  async cargar(alProgreso: (p: number) => void) {
    alProgreso(0.05);
    this.cinnabot = await Cinnabot.cargar((p) => alProgreso(0.05 + p * 0.6));
    alProgreso(0.7);
    await new Promise((r) => setTimeout(r, 0));
    this.armar();
    alProgreso(0.95);
    this.redimensionar();
    // compilar los shaders antes de empezar (evita tirones la primera vez que algo aparece)
    this.renderer.compile(this.escena, this.camara);
    alProgreso(1);
    this.ultimoCuadro = performance.now();
    const bucle = () => {
      this.raf = requestAnimationFrame(bucle);
      this.cuadro();
    };
    bucle();
  }

  private armar() {
    const n = this.nivel;
    const e = this.escena;
    e.add(crearCielo());
    this.luces = crearLuces(e, !this.liviano, this.calidad === "alta" ? 4096 : 2048);
    this.mar = new MarDeNubes(40, -260, this.liviano ? 90 : 170);
    e.add(this.mar.malla);
    this.nubes = nubesSueltas(30, -200, this.liviano ? 14 : 28);
    e.add(this.nubes);
    this.fortaleza = new Fortaleza(0, -16, -270);
    e.add(this.fortaleza.grupo);
    e.add(this.particulas.puntos, this.ondas.grupo);


    // plataformas
    n.plataformas.forEach((p, i) => {
      const v = new PlatViva(p, i * 7.3 + 1);
      this.plats.push(v);
      e.add(v.grupo);
    });
    // cajas (también se pueden pisar)
    for (const c of n.cajas) {
      const k = new Caja(c.x, c.y, c.z, c);
      this.cajas.push(k);
      e.add(k.grupo);
    }
    this.suelos = [...this.plats, ...this.cajas];

    // pasto, flores, arbustos, piedras, hongos y mariposas sobre las islas de pasto
    const libres = [
      ...n.casas.map((c) => ({ x: c.x, z: c.z, r: 1.9 })),
      ...n.arboles.map((a) => ({ x: a.x, z: a.z, r: 0.5 })),
      ...n.letreros.map((l) => ({ x: l.x, z: l.z, r: 0.45 })),
      ...n.cajas.map((c) => ({ x: c.x, z: c.z, r: c.grande ? 1.1 : 0.75 })),
      ...n.nubotines.map((c) => ({ x: c.x, z: c.z, r: 0.8 })),
      ...n.banderas.map((c) => ({ x: c.x, z: c.z, r: 0.5 })),
      ...n.marcas.map((c) => ({ x: c.x, z: c.z, r: 0.9 })),
      { x: n.amigo.x, z: n.amigo.z, r: 1.4 },
    ];
    const islas: IslaVerde[] = [];
    n.plataformas.forEach((p) => {
      const tipo = p.tipo ?? "nube";
      const densidad = p.flores ?? (tipo === "pasto" ? 1 : 0);
      if (!densidad || p.mueve) return;
      islas.push({ x: p.x, y: p.y, z: p.z, w: p.w, d: p.d, forma: p.forma ?? "elipse", densidad, manchas: tipo === "pasto" });
    });
    this.pradera = new Pradera(islas, libres, this.liviano);
    e.add(this.pradera.grupo);

    // decoración con choque
    n.casas.forEach((c) => {
      const g = casa(c.techo);
      g.position.set(c.x, c.y, c.z);
      g.rotation.y = c.giro ?? 0;
      e.add(g);
      this.obstaculos.push({ x: c.x, z: c.z, r: 1.65, y0: c.y - 0.5, y1: c.y + 3.6, activo: () => true });
    });
    n.arboles.forEach((a, i) => {
      const g = arbol(i * 3.1 + 2);
      g.position.set(a.x, a.y, a.z);
      e.add(g);
      this.arboles.push({ grupo: g, x: a.x, y: a.y, z: a.z, bamboleo: 0, dioMoneda: false });
      this.obstaculos.push({ x: a.x, z: a.z, r: 0.42, y0: a.y - 0.5, y1: a.y + 3, activo: () => true });
    });
    n.letreros.forEach((l) => {
      const g = crearLetrero();
      g.position.set(l.x, l.y, l.z);
      e.add(g);
      this.letreros.push({ def: l, grupo: g });
      this.obstaculos.push({ x: l.x, z: l.z, r: 0.25, y0: l.y - 0.5, y1: l.y + 1.7, activo: () => true });
    });

    // monedas
    this.mMonedas = new THREE.InstancedMesh(this.geoMoneda, plastico(0xffd54a, { emisivo: 0xffa800, brillo: 0.45, metal: 0.75, rugosidad: 0.28 }), n.monedas.length);
    this.mMonedas.castShadow = true;
    this.mMonedas.frustumCulled = false;
    this.monedas = n.monedas.map((m) => ({ ...m, tomada: false }));
    e.add(this.mMonedas);

    // corazones
    for (const c of n.corazones) this.agregarCorazon(c.x, c.y, c.z);

    // cristales
    this.cristales = n.cristales.map((c) => {
      const k = new Cristal(c.x, c.y, c.z, c.nombre, !!c.oculto);
      e.add(k.grupo);
      return k;
    });
    this.cristalesTomados = n.cristales.map(() => false);
    // marcas X
    const texX = texturaMarcaX();
    for (const m of n.marcas) {
      const malla = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: texX, transparent: true, depthWrite: false }));
      malla.rotation.x = -Math.PI / 2;
      malla.position.set(m.x, m.y + 0.02, m.z);
      e.add(malla);
      this.marcas.push({ malla, x: m.x, y: m.y, z: m.z, cristal: m.cristal, usada: false });
    }
    // Nubotines
    this.jaulas = n.nubotines.map((b) => {
      const j = new Jaula(b.x, b.y, b.z, b.nombre);
      e.add(j.grupo);
      this.obstaculos.push({ x: b.x, z: b.z, r: j.radio + 0.05, y0: b.y - 0.5, y1: b.y + 1.7, activo: () => !j.rota });
      return j;
    });
    this.rescatados = n.nubotines.map(() => false);
    // el amigo (jaula grande con candado)
    this.amigo = new Jaula(n.amigo.x, n.amigo.y, n.amigo.z, n.amigo.nombre, { grande: true, colorBot: 0xfff4fb });
    e.add(this.amigo.grupo);
    const am = this.amigo;
    this.obstaculos.push({ x: n.amigo.x, z: n.amigo.z, r: am.radio + 0.05, y0: n.amigo.y - 0.5, y1: n.amigo.y + 3, activo: () => !am.rota });
    // poderes, argollas, corrientes, botones y pelotas
    for (const d of n.potenciadores ?? []) {
      const o = new Potenciador(d.x, d.y, d.z);
      e.add(o.grupo);
      this.potenciadores.push({ obj: o, hasta: d.hasta });
    }
    for (const d of n.argollas ?? []) {
      const a = new Argolla(d.x, d.y, d.z);
      e.add(a.grupo);
      this.argollas.push(a);
    }
    for (const d of n.corrientes ?? []) {
      const c = new Corriente(d.x, d.y, d.z, d.radio, d.alto);
      e.add(c.grupo);
      this.corrientes.push(c);
    }
    const matAzul = plastico(0x5aa0ff, { metal: 0.7, rugosidad: 0.25, emisivo: 0x2f6bff, brillo: 0.6 });
    for (const d of n.botones ?? []) {
      const b = new Boton(d.x, d.y, d.z);
      e.add(b.grupo);
      const monedas = d.monedas.map((m) => {
        const malla = new THREE.Mesh(this.geoMoneda, matAzul);
        malla.position.set(m.x, m.y, m.z);
        malla.visible = false;
        malla.castShadow = true;
        e.add(malla);
        return { malla, ...m, tomada: false };
      });
      const reg = { obj: b, tiempo: d.tiempo, cristal: d.cristal, monedas, activo: false, resta: 0, logrado: false };
      b.alPisar = () => this.empezarDesafio(reg);
      this.botones.push(reg);
      this.suelos.push(b);
    }
    for (const d of n.canones ?? []) {
      const c = new Canon(d.x, d.y, d.z, d.hacia, d.alto);
      e.add(c.grupo);
      this.canones.push({ obj: c, hacia: d.hacia, alto: d.alto, dur: d.dur ?? 1.7 });
    }
    e.add(this.textos.grupo);
    for (const d of n.arcoiris ?? []) {
      const a = crearArcoiris(d.radio);
      a.position.set(d.x, d.y, d.z);
      a.rotation.y = d.giro ?? 0;
      e.add(a);
    }
    (n.pelotas ?? []).forEach((d, i) => {
      const p = new Pelota(d.x, d.y, d.z, d.color ?? [0xffffff, 0xfff4fa, 0xf2f8ff][i % 3]);
      e.add(p.malla);
      this.pelotas.push(p);
    });
    e.add(this.puno.grupo);

    // banderas
    this.banderas = n.banderas.map((b) => {
      const k = new Bandera(b.x, b.y, b.z);
      e.add(k.grupo);
      return k;
    });

    // enemigos
    n.enemigos.forEach((d, i) => {
      let en: Enemigo;
      if (d.tipo === "nubarron") en = new Nubarron(d.x, d.y, d.z, d.radio, i + 1);
      else if (d.tipo === "chispin") en = new Chispin(d.x, d.y, d.z, d.hasta);
      else en = new Granicero(d.x, d.y, d.z, i + 3);
      this.enemigos.push(en);
      e.add(en.grupo, en.sombra);
    });
    this.jefe = new CapitanTrueno(n.arena.x, n.arena.y, n.arena.z, n.arena.radio, n.arena.jefe);
    this.jefe.dir = 0;
    this.enemigos.push(this.jefe);
    e.add(this.jefe.grupo, this.jefe.sombra);

    // Cinnabot y su sombrita
    e.add(this.cinnabot.raiz);
    this.sombra = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: 0x3b3f7a, transparent: true, opacity: 0.3, depthWrite: false }));
    this.sombra.rotation.x = -Math.PI / 2;
    e.add(this.sombra);
    this.jugador.alEvento = (ev) => this.alEventoJugador(ev);
    this.cinnabot.alMomento = (m) => {
      const p = this.jugador.pos;
      if (m === "duerme") this.particulas.emitir(p.x + 0.3, p.y + 1.4, p.z, { n: 1, color: 0xbfefff, vel: 0.2, arriba: 0.6, tam: 0.35, vida: 1.6, gravedad: -0.2 });
      if (m === "derrape") {
        this.polvo(0.9, 10);
        this.sonido.tocar("derrape");
      }
      if (m === "bosteza") this.sonido.tocar("bostezo");
    };
    this.checkpoint.set(n.inicio.x, n.inicio.y, n.inicio.z);
    this.jugador.colocar(n.inicio.x, n.inicio.y, n.inicio.z, 0);
    this.jugador.enSuelo = true;
    this.jugador.estado = "quieto";
    this.camFoco.set(n.inicio.x, n.inicio.y, n.inicio.z);
    this.camY = n.inicio.y;
    this.emitirHud(true);
  }

  private agregarCorazon(x: number, y: number, z: number) {
    const malla = new THREE.Mesh(geoCorazon(0.38), plastico(0xff7eb6, { emisivo: 0xff4f9a, brillo: 0.25 }));
    malla.castShadow = true;
    malla.position.set(x, y + 0.9, z);
    this.escena.add(malla);
    this.corazones.push({ malla, x, y, z, tomado: false });
  }

  /* ============================ control desde la interfaz ============================ */
  /** Empieza a jugar (después del título y la historia). */
  comenzar() {
    this.modoTitulo = false;
    this.post.modoTitulo(false);
    this.empezado = true;
    this.pausado = false;
    this.sonido.activar();
  }
  pausar(p: boolean) {
    if (!this.empezado || this.terminado) return;
    this.pausado = p;
    this.sonido.pausar(p);
  }
  get jugando() {
    return this.empezado && !this.pausado && !this.terminado;
  }

  redimensionar() {
    const w = this.lienzo.clientWidth || window.innerWidth,
      h = this.lienzo.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
    this.post.redimensionar(w, h);
  }

  destruir() {
    cancelAnimationFrame(this.raf);
    this.sonido.destruir();
    this.post.destruir();
    this.renderer.dispose();
  }

  /* ============================ Mundo (para los enemigos) ============================ */
  alturaSuelo(x: number, z: number, y: number): number | null {
    let mejor: number | null = null;
    for (const s of this.suelos) {
      if (!s.activa) continue;
      if (s.top <= y + 0.01 && s.contiene(x, z, 0) && (mejor == null || s.top > mejor)) mejor = s.top;
    }
    return mejor;
  }
  soltarMonedas(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n; i++) {
      const malla = new THREE.Mesh(this.geoMoneda, this.mMonedas.material as THREE.Material);
      malla.castShadow = true;
      const a = Math.random() * Math.PI * 2;
      const p = new THREE.Vector3(x, y, z);
      const v = new THREE.Vector3(Math.cos(a) * 2.6, 8 + Math.random() * 3, Math.sin(a) * 2.6);
      malla.position.copy(p);
      this.escena.add(malla);
      this.sueltas.push({ malla, p, v, t: 0, quieta: false });
    }
  }
  sacudir(f: number) {
    this.sacudida = Math.max(this.sacudida, f);
  }
  pausaGolpe(s: number) {
    this.congelado = Math.max(this.congelado, s);
  }
  jefeVida(nombre: string, vida: number, max: number) {
    this.ui.jefe(nombre, vida, max);
  }
  jefeDerrotado(x: number, y: number, z: number) {
    // el golpe final en cámara lenta, de cerca
    this.lento = 1.1;
    this.focoLento.set(x, y, z);
    this.sacudir(1.2);
    this.textos.mostrar("¡KO!", x, y + 4.8, z, "#7f6bff", 1.4);
    this.ui.jefeFin();
    this.sonido.cancion("pradera");
    this.ui.aviso("¡Capitán Trueno derrotado!", "El candado de la jaula de Copito se soltó.", "info");
    this.amigo.quitarCandado();
    const c = this.cristales.findIndex((k, i) => this.nivel.cristales[i].oculto === "jefe" && !k.visible);
    if (c >= 0) {
      this.cristales[c].x = x;
      this.cristales[c].y = y;
      this.cristales[c].z = z;
      this.cristales[c].aparecer();
      this.sonido.tocar("cristal");
    }
    this.soltarMonedas(x, y + 1, z, 10);
  }

  /* ============================ eventos del jugador ============================ */
  private alEventoJugador(ev: EventoJugador) {
    const j = this.jugador;
    const p = j.pos;
    switch (ev.tipo) {
      case "salto":
        this.sonido.tocar(ev.n === 1 ? "salto" : ev.n === 2 ? "salto2" : "salto3");
        this.polvo(0.6, 6);
        break;
      case "voltereta":
      case "saltoBomba":
        this.sonido.tocar("salto3");
        this.polvo(0.8, 10);
        break;
      case "largo":
        this.sonido.tocar("salto2");
        this.polvo(0.9, 10);
        break;
      case "aterriza":
        if (ev.fuerza > 9) this.polvo(Math.min(1.4, ev.fuerza / 14), Math.round(ev.fuerza / 2));
        if (ev.fuerza > 6) this.sonido.tocar("aterriza");
        break;
      case "paso":
        // sin patas no hay pisadas: el cojín de luz deja chispitas celestes
        this.particulas.emitir(ev.x, ev.y + 0.12, ev.z, { n: 3, color: [0x9fe8ff, 0xffffff, 0xc8b6ff], vel: 0.7, arriba: 0.4, tam: 0.18, vida: 0.45, gravedad: -0.4, radio: 0.2 });
        break;
      case "bomba": {
        this.sonido.tocar("bomba");
        this.sacudir(0.45);
        this.ondas.lanzar(ev.x, ev.y, ev.z, 2.4, 0xffffff, 0.4);
        this.particulas.emitir(ev.x, ev.y + 0.1, ev.z, { n: 26, color: [0xffffff, 0xeef0ff], vel: 6, arriba: 1, tam: 0.55, vida: 0.55, plano: true });
        // la onda de la bomba pega alrededor
        this.aplicarAtaque({ tipo: "bomba", x: ev.x, y: ev.y + 0.2, z: ev.z, radio: 1.6, id: -Math.floor(Math.random() * 1e9) });
        // ¿cayó sobre una caja o sobre una marca X?
        const s = j.suelo;
        const caja = this.cajas.find((c) => c === s);
        if (caja) this.romperCaja(caja);
        for (const m of this.marcas) {
          if (!m.usada && Math.hypot(m.x - ev.x, m.z - ev.z) < 1.3 && Math.abs(m.y - ev.y) < 0.6) {
            m.usada = true;
            m.malla.visible = false;
            const c = this.cristales[m.cristal];
            c.x = m.x;
            c.y = m.y;
            c.z = m.z;
            c.aparecer();
            this.sonido.tocar("cristal");
            this.particulas.emitir(m.x, m.y + 0.3, m.z, { n: 40, color: [0xff9fd0, 0xfff07a, 0x9ef0ff, 0xb9a2ff], vel: 7, arriba: 6, tam: 0.4, vida: 0.9 });
          }
        }
        break;
      }
      case "rebote":
        this.sonido.tocar("rebote");
        this.particulas.emitir(p.x, p.y, p.z, { n: 14, color: [0xffb4d8, 0xffffff], vel: 4, arriba: 2, tam: 0.35, vida: 0.5 });
        break;
      case "golpe":
        if (j.conGuantes && this.puno.libre) this.lanzarPuno();
        else this.sonido.tocar("planeo");
        break;
      case "rueda":
        this.sonido.tocar("derrape");
        this.polvo(0.8, 8);
        break;
      case "llega":
        this.particulas.emitir(p.x, p.y + 0.5, p.z, { n: 18, color: [0xff9fd0, 0xffe27a, 0x9ef0ff, 0xffffff], vel: 4, arriba: 3, tam: 0.3, vida: 0.6, gravedad: 6 });
        break;
      case "suelta":
        this.sonido.tocar("salto2");
        this.particulas.emitir(p.x, p.y + 0.6, p.z, { n: 12, color: [0xffd54a, 0xffffff], vel: 4, arriba: 2, tam: 0.3, vida: 0.45 });
        break;
      case "giro":
        this.sonido.tocar("giro");
        this.ondas.lanzar(p.x, p.y, p.z, 1.9, 0x9ef0ff, 0.35);
        break;
      case "planeo":
        this.sonido.tocar("planeo");
        break;
      case "herido":
        this.sonido.tocar("herido");
        this.cinnabot.expresar("preocupado", 1.4);
        this.cinnabot.destellar(0.3);
        this.sacudir(0.35);
        this.particulas.emitir(p.x, p.y + 0.8, p.z, { n: 10, color: [0xffe066, 0xffffff], vel: 4, arriba: 2, tam: 0.3, vida: 0.4 });
        this.emitirHud();
        if (j.vidas <= 0) setTimeout(() => this.perder(), 700);
        break;
    }
  }

  private polvo(tam: number, n: number) {
    const p = this.jugador.pos;
    this.particulas.emitir(p.x, p.y + 0.08, p.z, { n, color: 0xffffff, vel: 3.2 * tam, arriba: 0.6, tam: 0.45 * tam + 0.15, vida: 0.45, gravedad: 0, plano: true, radio: 0.3 });
  }

  /* ============================ el cuadro ============================ */
  private cuadro() {
    const ahora = performance.now();
    let dt = Math.min(0.05, (ahora - this.ultimoCuadro) / 1000);
    this.ultimoCuadro = ahora;
    if (this.lento > 0) {
      // cámara lenta del golpe final: el mundo va a un cuarto de velocidad
      this.lento -= dt;
      dt *= 0.28;
    }
    this.t += dt;
    if (this.modoTitulo) {
      this.actualizarAmbiente(dt);
      this.camaraTitulo(dt);
      this.cinnabot.animar(dt, { estado: "quieto", t: this.t, rapidez: 0, vy: 0, enSuelo: true, carga: 0, invulnerable: false }, this.jugador.pos, Math.sin(this.t * 0.4) * 0.6);
      this.post.render();
      return;
    }
    if (this.pausado) {
      this.post.render();
      return;
    }
    if (this.congelado > 0) {
      // «pausa de golpe»: un instante congelado para que el impacto se sienta
      this.congelado -= dt;
      this.actualizarCamara(dt);
      this.post.render();
      return;
    }
    const m0 = this.entrada();
    // la cámara gira unos pocos grados: los controles giran con ella (arriba en la pantalla = adelante)
    const cy = Math.cos(this.yaw),
      sy = Math.sin(this.yaw);
    const m: Mandos = { ...m0, x: m0.x * cy + m0.z * sy, z: -m0.x * sy + m0.z * cy };
    const j = this.jugador;
    if (!this.terminado) this.tiempo += dt;

    if (this.celebrando > 0) {
      // celebración al tomar un cristal: todo se detiene menos Cinnabot
      this.celebrando -= dt;
      j.quieto = true;
      this.cinnabot.animar(dt, { estado: "celebra", t: this.t, rapidez: 0, vy: 0, enSuelo: true, carga: 0, invulnerable: false }, j.pos, 0);
      if (this.celebrando <= 0) j.quieto = this.terminado;
      this.particulas.actualizar(dt);
      this.ondas.actualizar(dt);
      this.cristales.forEach((c) => c.actualizar(dt, this.t));
      this.actualizarCamara(dt);
      this.post.render();
      return;
    }

    // plataformas (y llevar a Cinnabot si está encima de una que se mueve)
    for (const p of this.plats) p.actualizar(dt, this.t);
    for (const c of this.cajas) c.actualizar(dt);
    if (j.enSuelo && j.suelo) {
      j.pos.x += j.suelo.dx;
      j.pos.y += j.suelo.dy;
      j.pos.z += j.suelo.dz;
    }

    // corrientes de aire
    j.viento = 0;
    for (const c of this.corrientes) {
      // hojitas y brillos que suben por la columna
      if (Math.random() < dt * 14) {
        const a = Math.random() * Math.PI * 2,
          r = Math.random() * c.radio * 0.9;
        this.particulas.emitir(c.x + Math.cos(a) * r, c.y + Math.random() * 2, c.z + Math.sin(a) * r, { n: 1, color: [0xbff3ff, 0xffffff, 0xa6e8b8], vel: 0.4, arriba: 6, tam: 0.22, vida: 1.6, gravedad: 0 });
      }
      j.viento = Math.max(j.viento, c.fuerza(j.pos));
    }
    if (j.viento > 0 && j.estado === "planeo" && Math.random() < 0.5) this.particulas.emitir(j.pos.x, j.pos.y, j.pos.z, { n: 1, color: 0xd8f6ff, vel: 1.5, arriba: 5, tam: 0.25, vida: 0.5, gravedad: 0, radio: 0.5 });

    // física en pasos fijos
    j.entrada(this.terminado ? this.mandosVacios : m);
    this.acumulado += dt;
    let pasos = 0;
    while (this.acumulado >= PASO && pasos < 12) {
      j.paso(PASO, this.terminado ? this.mandosVacios : m, this.suelos);
      this.empujarObstaculos();
      for (const a of j.ataques) this.aplicarAtaque(a);
      this.acumulado -= PASO;
      pasos++;
    }
    if (pasos >= 12) this.acumulado = 0;

    this.actualizarCanones(dt);
    if (j.enSuelo) this.combo = 0;
    // pétalos: rodar o girar sobre el pasto levanta florcitas
    if (j.enSuelo && j.suelo?.tipo === "pasto" && (j.estado === "rueda" || j.estado === "giro") && Math.random() < 0.7)
      this.particulas.emitir(j.pos.x, j.pos.y + 0.15, j.pos.z, { n: 2, color: [0xffb3d6, 0xffffff, 0xfff07a, 0xc9b8ff], vel: 3, arriba: 3.2, tam: 0.2, vida: 0.9, gravedad: 5, radio: 0.5 });

    // ¿se cayó al vacío?
    if (j.pos.y < j.ultimoSueloY - 14 && !this.terminado && !j.volando) this.caida();

    this.cinnabot.animar(dt, j.pose(), j.pos, j.dir);
    if (j.estado === "vuela")
      this.particulas.emitir(j.pos.x, j.pos.y + 0.5, j.pos.z, { n: 3, color: [0xff9fd0, 0xffe27a, 0x9ef0ff, 0xb9ffb0, 0xc9b8ff], vel: 0.6, arriba: 0, tam: 0.42, vida: 0.7, gravedad: 0, radio: 0.25 });
    else if (!j.enSuelo && j.estado !== "planeo" && j.estado !== "bombaCae" && Math.random() < 0.35)
      this.particulas.emitir(j.pos.x, j.pos.y + 0.1, j.pos.z, { n: 1, color: [0x9fe8ff, 0xffffff], vel: 0.3, arriba: -1, tam: 0.18, vida: 0.35, gravedad: 0 });
    if (j.estado === "planeo" && Math.random() < 0.8)
      this.particulas.emitir(j.pos.x, j.pos.y + 0.1, j.pos.z, { n: 2, color: [0x9ef0ff, 0xff9fd0, 0xfff07a], vel: 1.2, arriba: -2.5, tam: 0.22, vida: 0.45, gravedad: 3, radio: 0.4 });
    if (j.estado === "carga" && Math.random() < 0.5) this.particulas.emitir(j.pos.x, j.pos.y + 0.7, j.pos.z, { n: 1, color: 0x9ef0ff, vel: 2, arriba: 1, tam: 0.2, vida: 0.3, gravedad: 0, radio: 0.6 });
    if (j.estado === "largo" && Math.random() < 0.6) this.particulas.emitir(j.pos.x, j.pos.y + 0.6, j.pos.z, { n: 1, color: 0xffffff, vel: 0.3, arriba: 0, tam: 0.35, vida: 0.3, gravedad: 0 });

    this.actualizarPoderes(dt);
    this.actualizarEnemigos(dt);
    this.actualizarObjetos(dt);
    this.actualizarAmbiente(dt);
    this.actualizarCamara(dt);
    this.actualizarFinal(dt);
    this.emitirHud();
    this.post.render();
  }

  private empujarObstaculos() {
    const j = this.jugador;
    for (const o of this.obstaculos) {
      if (!o.activo()) continue;
      if (j.pos.y > o.y1 || j.pos.y + ALTURA < o.y0) continue;
      const dx = j.pos.x - o.x,
        dz = j.pos.z - o.z;
      const d = Math.hypot(dx, dz);
      const min = o.r + RADIO;
      if (d < min && d > 1e-5) {
        j.pos.x = o.x + (dx / d) * min;
        j.pos.z = o.z + (dz / d) * min;
      }
    }
  }

  /** Un ataque de Cinnabot alcanza enemigos, cajas, jaulas y árboles. */
  private aplicarAtaque(a: Ataque) {
    for (const e of this.enemigos) if (e.activo && e.alcanza(a)) e.recibir(a, this);
    if (a.tipo === "planeo") return;
    for (const p of this.pelotas) {
      if (!p.malla.visible || Math.hypot(a.x - p.p.x, a.y - p.p.y, a.z - p.p.z) > a.radio + p.radio + 0.25) continue;
      const clave = `pelota-${a.id}`;
      if ((p as unknown as Record<string, boolean>)[clave]) continue;
      (p as unknown as Record<string, boolean>)[clave] = true;
      const j = this.jugador;
      let dx = p.p.x - j.pos.x,
        dz = p.p.z - j.pos.z;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      const f = a.tipo === "bomba" ? 6 : 13;
      p.empujar(dx * f, a.tipo === "bomba" ? 11 : 7, dz * f);
      this.sonido.tocar("pisoton");
    }
    const alcance = (x: number, y: number, z: number, r: number) => Math.hypot(a.x - x, a.z - z) < a.radio + r && a.y > y - 0.5 && a.y < y + 2.2;
    for (const c of this.cajas) {
      if (!c.activa) continue;
      const r = c.grande ? 0.85 : 0.55;
      if (!alcance(c.x, c.y, c.z, r)) continue;
      const clave = `caja-${a.id}`;
      if ((c as unknown as Record<string, boolean>)[clave]) continue;
      (c as unknown as Record<string, boolean>)[clave] = true;
      if (c.grande && a.tipo !== "bomba") {
        c.temblar();
        this.sonido.tocar("pisoton");
      } else this.romperCaja(c);
    }
    for (const jl of [...this.jaulas, this.amigo]) {
      if (jl.rota || !alcance(jl.x, jl.y, jl.z, jl.radio)) continue;
      const clave = `jaula-${a.id}`;
      if ((jl as unknown as Record<string, boolean>)[clave]) continue;
      (jl as unknown as Record<string, boolean>)[clave] = true;
      this.golpearJaula(jl);
    }
    for (const ar of this.arboles) {
      if (!alcance(ar.x, ar.y, ar.z, 0.5) || ar.bamboleo > 0.3) continue;
      ar.bamboleo = 1;
      this.particulas.emitir(ar.x, ar.y + 2.2, ar.z, { n: 8, color: [0xffc4e1, 0xc9f2d8, 0xffffff], vel: 2, arriba: 1, tam: 0.3, vida: 0.8, gravedad: 2, radio: 0.8 });
      if (!ar.dioMoneda) {
        ar.dioMoneda = true;
        this.soltarMonedas(ar.x, ar.y + 2.4, ar.z, 1);
      }
    }
  }

  private romperCaja(c: Caja) {
    if (!c.activa) return;
    c.romper();
    this.sonido.tocar("caja");
    this.particulas.emitir(c.x, c.y + 0.6, c.z, { n: 22, color: c.grande ? [0xc5b5ff, 0xffffff] : [0xbfe2ff, 0xffffff, 0xffe066], vel: 6, arriba: 4, tam: 0.35, vida: 0.6, gravedad: 14 });
    if (c.monedas) this.soltarMonedas(c.x, c.y + 0.8, c.z, c.monedas);
    if (c.corazon) this.agregarCorazon(c.x, c.y, c.z);
  }

  private golpearJaula(jl: Jaula) {
    if (jl.cerrada) {
      jl.golpear();
      this.sonido.tocar("pisoton");
      this.ui.aviso("Está cerrada", "El candado del Capitán Trueno no se rompe… ¡derrótalo primero!", "info");
      return;
    }
    const rota = jl.golpear();
    this.sonido.tocar("jaula");
    this.particulas.emitir(jl.x, jl.y + 0.9, jl.z, { n: 6, color: 0xb3a6e6, vel: 3, arriba: 2, tam: 0.25, vida: 0.4 });
    if (!rota) return;
    this.sonido.tocar("rescate");
    this.particulas.emitir(jl.x, jl.y + 1, jl.z, { n: 30, color: [0xb3a6e6, 0xffffff, 0xff9fd0], vel: 6, arriba: 5, tam: 0.35, vida: 0.7, gravedad: 12 });
    if (jl === this.amigo) {
      this.rescatarAmigo();
      return;
    }
    const i = this.jaulas.indexOf(jl);
    this.rescatados[i] = true;
    const n = this.rescatados.filter(Boolean).length;
    this.ui.aviso(`¡${jl.nombre} rescatado!`, `Nubotines: ${n} de ${this.jaulas.length}`, "nubotin");
    this.emitirHud(true);
  }

  private rescatarAmigo() {
    this.terminado = true;
    this.sonido.cancion("victoria");
    this.escenaFinal = 0;
    this.jugador.quieto = true;
    this.ui.jefeFin();
  }

  /** La escena final: Copito sale de la jaula, celebra con Cinnabot y cuenta lo que pasó. */
  private actualizarFinal(dt: number) {
    if (this.escenaFinal < 0) return;
    const antes = this.escenaFinal;
    this.escenaFinal += dt;
    const t = this.escenaFinal;
    const j = this.jugador;
    const a = this.amigo;
    // Cinnabot mira a Copito
    j.dir = Math.atan2(a.x - j.pos.x, a.z - j.pos.z);
    if (antes < 0.3 && t >= 0.3) this.ui.dialogo(this.nivel.amigo.nombre, "¡Cinnabot! ¡Sabía que vendrías a buscarme!");
    if (antes < 3.2 && t >= 3.2) {
      this.cinnabot.expresar("celebra", 2.5);
      this.sonido.tocar("cristal");
      this.ui.dialogo(this.nivel.amigo.nombre, "El Barón Granizo se llevó a Brisa, Gotita, Pompón y Lucero a su Fortaleza Tormenta…");
    }
    if (antes < 7 && t >= 7) {
      this.cinnabot.expresar("feliz", 3);
      this.ui.dialogo(this.nivel.amigo.nombre, "¡Vamos juntos! Yo te sigo. ¡Al Bosque de Algodón!");
    }
    if (antes < 10.2 && t >= 10.2 && !this.pendienteFin) {
      this.pendienteFin = true;
      this.ui.fin(this.resumen());
    }
  }

  resumen(): Resumen {
    return {
      monedas: this.monedasN,
      cristales: this.cristalesTomados.filter(Boolean).length,
      totalCristales: this.cristales.length,
      nubotines: this.rescatados.filter(Boolean).length,
      totalNubotines: this.jaulas.length,
      tiempo: this.tiempo,
      amigo: this.nivel.amigo.nombre,
    };
  }

  /* ============================ enemigos ============================ */
  private actualizarEnemigos(dt: number) {
    const j = this.jugador;
    // despertar al jefe al entrar a la arena
    const ar = this.nivel.arena;
    if (!this.jefe.despierto && Math.hypot(j.pos.x - ar.x, j.pos.z - ar.z) < ar.radio - 1.5 && Math.abs(j.pos.y - ar.y) < 2 && j.enSuelo) {
      this.jefe.despertar(this);
      this.sonido.cancion("jefe");
      this.ui.aviso(ar.jefe, "¡El guardián de Copito despertó!", "info");
    }
    for (const e of this.enemigos) {
      if (!e.vivo) continue;
      e.actualizar(dt, this);
      if (!e.activo) continue;
      // pisotón o choque
      const dx = j.pos.x - e.x,
        dz = j.pos.z - e.z;
      const d = Math.hypot(dx, dz);
      if (d > e.radio + RADIO || j.volando) continue;
      const tope = e.y + e.altura;
      if (j.vel.y < 0 && j.pos.y > tope - 0.6 && j.pos.y < tope + 0.6) {
        if (e.pinchudo) {
          j.herir({ x: e.x, z: e.z });
          j.rebotar(10);
        } else {
          e.pisado(this);
          this.alPisar(e);
        }
      } else if (j.pos.y < tope - 0.15 && j.pos.y + ALTURA > e.y && e.peligroso) {
        j.herir({ x: e.x, z: e.z });
      }
    }
  }

  /* ============================ objetos ============================ */
  private actualizarObjetos(dt: number) {
    const j = this.jugador;
    const centro = new THREE.Vector3(j.pos.x, j.pos.y + CENTRO, j.pos.z);
    // monedas del nivel
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eje = new THREE.Vector3(0, 1, 0);
    this.monedas.forEach((mo, i) => {
      if (!mo.tomada && Math.hypot(mo.x - centro.x, mo.y - centro.y, mo.z - centro.z) < 1.05) {
        mo.tomada = true;
        this.tomarMoneda(mo.x, mo.y, mo.z);
      }
      if (mo.tomada) m4.makeScale(0, 0, 0);
      else {
        q.setFromAxisAngle(eje, this.t * 3 + i * 0.4);
        const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
        m4.compose(new THREE.Vector3(mo.x, mo.y + Math.sin(this.t * 3 + i) * 0.08, mo.z), q.multiply(rot), new THREE.Vector3(1, 1, 1));
      }
      this.mMonedas.setMatrixAt(i, m4);
    });
    this.mMonedas.instanceMatrix.needsUpdate = true;
    // monedas sueltas
    for (let i = this.sueltas.length - 1; i >= 0; i--) {
      const s = this.sueltas[i];
      s.t += dt;
      if (!s.quieta) {
        s.v.y -= 30 * dt;
        s.p.addScaledVector(s.v, dt);
        const suelo = this.alturaSuelo(s.p.x, s.p.z, s.p.y + 0.5);
        if (suelo != null && s.p.y < suelo + 0.4 && s.v.y < 0) {
          s.p.y = suelo + 0.4;
          if (s.v.y < -4) s.v.y *= -0.4;
          else s.quieta = true;
          s.v.x *= 0.5;
          s.v.z *= 0.5;
        }
      }
      s.malla.position.copy(s.p);
      s.malla.rotation.set(Math.PI / 2, 0, this.t * 6);
      s.malla.visible = s.t < 7 || Math.floor(s.t * 10) % 2 === 0;
      const toma = s.t > 0.35 && Math.hypot(s.p.x - centro.x, s.p.y - centro.y, s.p.z - centro.z) < 1.15;
      if (toma || s.t > 9 || s.p.y < j.ultimoSueloY - 20) {
        if (toma) this.tomarMoneda(s.p.x, s.p.y, s.p.z);
        this.escena.remove(s.malla);
        this.sueltas.splice(i, 1);
      }
    }
    // corazones
    for (const c of this.corazones) {
      if (c.tomado) continue;
      c.malla.rotation.y = this.t * 2.5;
      c.malla.position.y = c.y + 0.9 + Math.sin(this.t * 3) * 0.12;
      if (Math.hypot(c.x - centro.x, c.malla.position.y - centro.y, c.z - centro.z) < 1.1) {
        c.tomado = true;
        c.malla.visible = false;
        j.vidas = Math.min(j.vidasMax, j.vidas + 1);
        this.sonido.tocar("corazon");
        this.particulas.emitir(c.x, c.malla.position.y, c.z, { n: 16, color: [0xff7eb6, 0xffffff], vel: 3, arriba: 3, tam: 0.3, vida: 0.6 });
        this.emitirHud(true);
      }
    }
    // cristales
    this.cristales.forEach((c, i) => {
      c.actualizar(dt, this.t);
      if (!c.recogible) return;
      const py = c.grupo.position.y;
      if (Math.hypot(c.x - centro.x, py - centro.y, c.z - centro.z) < 1.35) {
        c.tomado = true;
        c.grupo.visible = false;
        this.cristalesTomados[i] = true;
        this.celebrando = 1.7;
        this.cinnabot.expresar("celebra", 2.2);
        this.sonido.tocar("cristal");
        this.particulas.emitir(c.x, py, c.z, { n: 50, color: [0xff9fd0, 0xfff07a, 0x9ef0ff, 0xb9a2ff, 0xffffff], vel: 8, arriba: 5, tam: 0.45, vida: 1.1 });
        this.ondas.lanzar(j.pos.x, j.pos.y, j.pos.z, 3.5, 0xffe7ff, 0.7);
        const n = this.cristalesTomados.filter(Boolean).length;
        this.ui.aviso("¡Cristal Arcoíris!", `${c.nombre} · ${n} de ${this.cristales.length}`, "cristal");
        this.emitirHud(true);
      }
    });
    // jaulas
    for (const jl of this.jaulas) jl.actualizar(dt, this.t);
    this.amigo.actualizar(dt, this.t);
    if (this.amigo.rota && this.escenaFinal >= 0) {
      // Copito sale y salta alrededor de Cinnabot
      const b = this.amigo.bot.grupo;
      const k = this.escenaFinal;
      b.visible = true;
      b.position.set(Math.sin(k * 1.6) * 0.4, Math.abs(Math.sin(k * 5)) * 0.9, 0.6 + Math.min(1.5, k));
      b.rotation.y = 0;
      this.amigo.rescatado = false;
    }
    // banderas
    for (const b of this.banderas) {
      b.actualizar(dt, this.t);
      if (!b.activa && Math.hypot(b.x - j.pos.x, b.z - j.pos.z) < 1.5 && Math.abs(b.y - j.pos.y) < 1.5) {
        b.activar();
        const ib = this.banderas.indexOf(b);
        if (this.poderHasta >= 0 && ib >= this.poderHasta) this.quitarPoder();
        this.checkpoint.set(b.x + 0.9, b.y, b.z + 0.9);
        this.sonido.tocar("bandera");
        this.particulas.emitir(b.x, b.y + 2.4, b.z, { n: 30, color: [0xff8fab, 0xffc46b, 0xfff07a, 0x8ee6a8, 0x7cc8ff, 0xb9a2ff], vel: 5, arriba: 4, tam: 0.35, vida: 0.9 });
        this.ui.aviso("¡Bandera arcoíris!", "Si te caes, vuelves aquí.", "bandera");
      }
    }
    // letreros
    let cerca: LetreroDef | null = null;
    let dMin = 2.4;
    for (const l of this.letreros) {
      const d = Math.hypot(l.def.x - j.pos.x, l.def.z - j.pos.z);
      if (d < dMin && Math.abs(l.def.y - j.pos.y) < 2) {
        dMin = d;
        cerca = l.def;
      }
      l.grupo.children[1].rotation.z = Math.sin(this.t * 2 + l.def.x) * 0.03;
    }
    if (cerca !== this.letreroActual) {
      this.letreroActual = cerca;
      this.ui.letrero(cerca);
    }
    // árboles que se bambolean
    for (const a of this.arboles) {
      if (a.bamboleo > 0) {
        a.bamboleo = Math.max(0, a.bamboleo - dt * 1.6);
        a.grupo.rotation.z = Math.sin(a.bamboleo * 20) * a.bamboleo * 0.12;
        a.grupo.rotation.x = Math.cos(a.bamboleo * 17) * a.bamboleo * 0.08;
      }
    }
    // sombrita bajo Cinnabot (ayuda mucho a calcular los saltos)
    const s = this.alturaSuelo(j.pos.x, j.pos.z, j.pos.y + 0.05);
    if (s != null) {
      this.sombra.visible = true;
      this.sombra.position.set(j.pos.x, s + 0.03, j.pos.z);
      const h = j.pos.y - s;
      this.sombra.scale.setScalar(Math.max(0.35, 1 - h * 0.07));
      (this.sombra.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 0.32 - h * 0.02);
    } else this.sombra.visible = false;
  }

  /* ============================ poderes y juguetes ============================ */
  private actualizarPoderes(dt: number) {
    const j = this.jugador;
    const centro = new THREE.Vector3(j.pos.x, j.pos.y + CENTRO, j.pos.z);
    // cápsulas de poder
    for (const pt of this.potenciadores) {
      pt.obj.actualizar(dt, this.t);
      if (!pt.obj.tomado && !j.conGuantes && Math.hypot(pt.obj.x - j.pos.x, pt.obj.z - j.pos.z) < 1.2 && Math.abs(pt.obj.y - j.pos.y) < 2) {
        pt.obj.tomar();
        j.conGuantes = true;
        this.poderHasta = pt.hasta;
        this.cinnabot.ponerGuantes(true);
        this.cinnabot.expresar("celebra", 1.4);
        this.sonido.tocar("cristal");
        this.particulas.emitir(j.pos.x, j.pos.y + 1, j.pos.z, { n: 40, color: [0xff6fa8, 0xffffff, 0xffd54a], vel: 6, arriba: 4, tam: 0.35, vida: 0.8 });
        this.ui.aviso("¡Guantes Resorte!", "E dispara el puño: apunta solo y se engancha de las argollas.", "cristal");
        this.ui.poder("guantes");
      }
    }
    // el puño en vuelo
    if (!this.puno.libre) {
      const mano = this.cinnabot.manoDerecha();
      const iba = this.puno.estado === "ida";
      const r = this.puno.actualizar(dt, mano);
      // (también el cuadro en que llega al blanco: a veces llega y empieza a volver en el mismo cuadro)
      if (iba) this.aplicarAtaque({ tipo: "golpe", x: this.puno.pos.x, y: this.puno.pos.y - 0.4, z: this.puno.pos.z, radio: 0.65, id: this.puno.id });
      if (r === "llego" && this.puno.agarre instanceof Argolla) {
        this.puno.agarre.tirar();
        j.engancharA(this.puno.agarre.punto);
        this.sonido.tocar("bandera");
      }
      if (this.puno.estado === "agarrado" && !j.enganchado) this.puno.volver();
      this.cinnabot.guanteDerechoVisible(this.puno.libre);
    }
    // argollas: brillan más cuando están a tiro
    const f = { x: Math.sin(j.dir), z: Math.cos(j.dir) };
    for (const a of this.argollas) {
      const v = new THREE.Vector3().subVectors(a.punto, centro);
      const enTiro = j.conGuantes && v.length() < 10.5 && Math.acos(Math.min(1, (v.x * f.x + v.z * f.z) / (Math.hypot(v.x, v.z) || 1))) < 1;
      a.actualizar(dt, this.t, enTiro);
    }
    // botones de monedas azules
    for (const b of this.botones) {
      b.obj.actualizar();
      if (!b.activo) continue;
      b.resta -= dt;
      let juntadas = 0;
      for (const m of b.monedas) {
        if (!m.tomada && Math.hypot(m.x - centro.x, m.y - centro.y, m.z - centro.z) < 1.1) {
          m.tomada = true;
          m.malla.visible = false;
          this.racha = this.t - this.tRacha < 1.5 ? Math.min(12, this.racha + 1) : 0;
          this.tRacha = this.t;
          this.sonido.tocar("moneda", 2 ** (this.racha / 12));
          this.particulas.emitir(m.x, m.y, m.z, { n: 10, color: [0x7fb6ff, 0xffffff], vel: 3, arriba: 2, tam: 0.3, vida: 0.5 });
        }
        if (m.tomada) juntadas++;
        else {
          m.malla.rotation.set(Math.PI / 2, 0, this.t * 4);
          m.malla.position.y = m.y + Math.sin(this.t * 4 + m.x) * 0.1;
        }
      }
      this.ui.cuenta(Math.ceil(b.resta), juntadas, b.monedas.length);
      if (juntadas === b.monedas.length) {
        b.activo = false;
        b.logrado = true;
        this.ui.cuenta(null);
        const c = this.cristales[b.cristal];
        c.x = b.obj.x;
        c.y = b.obj.y + 0.4;
        c.z = b.obj.z;
        c.aparecer();
        this.sonido.tocar("cristal");
        this.ui.aviso("¡Todas las monedas azules!", "Apareció un Cristal Arcoíris en el botón.", "cristal");
      } else if (b.resta <= 0) {
        b.activo = false;
        b.obj.soltar();
        for (const m of b.monedas) {
          m.tomada = false;
          m.malla.visible = false;
        }
        this.ui.cuenta(null);
        this.sonido.tocar("caida");
        this.ui.aviso("¡Casi!", "Pisa el botón otra vez para reintentarlo.", "info");
      }
    }
    // pelotas
    for (const p of this.pelotas) {
      p.actualizar(dt, (x, z, y) => this.alturaSuelo(x, z, y));
      if (!p.malla.visible) continue;
      const dx = p.p.x - j.pos.x,
        dz = p.p.z - j.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < p.radio + RADIO && p.p.y > j.pos.y - 0.3 && p.p.y < j.pos.y + ALTURA) {
        // Cinnabot la empuja al pasar (más fuerte si corre o rueda)
        const fuerza = 2 + j.rapidez * (j.estado === "rueda" ? 1.6 : 1.05);
        p.empujar((dx / (d || 1)) * fuerza, 1.5 + j.rapidez * 0.25, (dz / (d || 1)) * fuerza);
        p.p.x = j.pos.x + (dx / (d || 1)) * (p.radio + RADIO);
        p.p.z = j.pos.z + (dz / (d || 1)) * (p.radio + RADIO);
      }
      // una pelota rápida derriba enemigos
      const v = Math.hypot(p.v.x, p.v.z);
      if (v > 6)
        for (const e of this.enemigos)
          if (e.activo && !(e instanceof CapitanTrueno) && Math.hypot(e.x - p.p.x, e.z - p.p.z) < e.radio + p.radio && Math.abs(e.y + e.altura * 0.5 - p.p.y) < e.altura) e.derrotar(this, p.p.x, p.p.z);
    }
  }

  /** Dispara el Guante Resorte hacia el mejor blanco que haya adelante. */
  private lanzarPuno() {
    const j = this.jugador;
    const mano = this.cinnabot.manoDerecha();
    const f = new THREE.Vector2(Math.sin(j.dir), Math.cos(j.dir));
    type Cand = { p: THREE.Vector3; argolla?: Argolla };
    const cands: Cand[] = [];
    for (const e of this.enemigos) if (e.activo) cands.push({ p: new THREE.Vector3(e.x, e.y + e.altura * 0.5, e.z) });
    for (const c of this.cajas) if (c.activa) cands.push({ p: new THREE.Vector3(c.x, c.y + (c.grande ? 0.85 : 0.55), c.z) });
    for (const jl of [...this.jaulas, this.amigo]) if (!jl.rota) cands.push({ p: new THREE.Vector3(jl.x, jl.y + 0.8, jl.z) });
    for (const p of this.pelotas) if (p.malla.visible) cands.push({ p: p.p.clone() });
    for (const a of this.argollas) cands.push({ p: a.punto.clone(), argolla: a });
    let mejor: Cand | null = null;
    let puntaje = Infinity;
    for (const c of cands) {
      const v = new THREE.Vector3().subVectors(c.p, mano);
      const dist = v.length();
      const hz = Math.hypot(v.x, v.z) || 1;
      const ang = Math.acos(Math.max(-1, Math.min(1, (v.x * f.x + v.z * f.y) / hz)));
      if (dist > (c.argolla ? 10.5 : 9) || ang > (c.argolla ? 1 : 0.75) || dist < 0.4) continue;
      const sc = dist + ang * 5 - (c.argolla ? 2 : 0);
      if (sc < puntaje) {
        puntaje = sc;
        mejor = c;
      }
    }
    const destino = mejor ? mejor.p : mano.clone().add(new THREE.Vector3(f.x * 7, 0, f.y * 7));
    if (mejor) j.dir = Math.atan2(destino.x - j.pos.x, destino.z - j.pos.z);
    this.puno.lanzar(mano, destino, this.idPuno++, !!mejor?.argolla, mejor?.argolla ?? null);
    this.sonido.tocar("resorte");
  }

  private quitarPoder() {
    const j = this.jugador;
    if (!j.conGuantes) return;
    j.conGuantes = false;
    this.poderHasta = -1;
    this.cinnabot.ponerGuantes(false);
    this.ui.poder(null);
    this.ui.aviso("Los guantes volvieron a su cápsula", "¡Gracias por la ayuda, Guantes Resorte!", "info");
    for (const p of this.potenciadores) p.obj.devolver();
  }

  private empezarDesafio(b: Juego["botones"][number]) {
    if (b.activo || b.logrado) return;
    b.activo = true;
    b.resta = b.tiempo;
    for (const m of b.monedas) {
      m.tomada = false;
      m.malla.visible = true;
    }
    this.sonido.tocar("bandera");
    this.ui.aviso("¡Monedas azules!", `Júntalas todas en ${b.tiempo} segundos.`, "info");
  }

  private tomarMoneda(x: number, y: number, z: number) {
    this.monedasN++;
    // en racha, cada moneda suena un semitono más aguda (hasta una octava)
    this.racha = this.t - this.tRacha < 0.55 ? Math.min(12, this.racha + 1) : 0;
    this.tRacha = this.t;
    this.sonido.tocar("moneda", 2 ** (this.racha / 12));
    this.particulas.emitir(x, y, z, { n: 7, color: [0xffe066, 0xffffff], vel: 2.5, arriba: 2, tam: 0.25, vida: 0.4 });
    // cada 50 monedas: un corazón de regalo
    if (this.monedasN % 50 === 0 && this.jugador.vidas < this.jugador.vidasMax) {
      this.jugador.vidas++;
      this.sonido.tocar("corazon");
    }
  }

  /* ============================ combos y cañones ============================ */
  /** Pisar enemigos seguidos sin tocar el suelo: ¡x2!, ¡x3!… y cada vez más monedas. */
  private alPisar(e: Enemigo) {
    this.combo++;
    if (this.combo < 2) return;
    const nombres = ["", "", "¡x2!", "¡x3!", "¡Súper!", "¡Increíble!"];
    const colores = ["", "", "#ff6fae", "#ff9a3d", "#7f6bff", "#2fb8ff"];
    const n = Math.min(5, this.combo);
    this.textos.mostrar(nombres[n], e.x, e.y + e.altura + 1.6, e.z, colores[n], 0.9 + n * 0.12);
    this.sonido.tocar("combo", 1 + (n - 2) * 0.12);
    this.soltarMonedas(e.x, e.y + e.altura + 0.5, e.z, this.combo - 1);
  }

  /** Cañones de nube: meterse, cargar y ¡pum! a volar. */
  private actualizarCanones(dt: number) {
    const j = this.jugador;
    if (this.enCanon) {
      const { c } = this.enCanon;
      this.enCanon.t += dt;
      j.pos.set(c.obj.x, c.obj.y + 0.3, c.obj.z);
      j.vel.set(0, 0, 0);
      if (this.enCanon.t >= 0.5) {
        this.enCanon = null;
        c.obj.disparar();
        j.quieto = false;
        this.cinnabot.raiz.visible = true;
        j.lanzar({ ...c.obj.boca }, { x: c.hacia.x, y: c.hacia.y + 0.5, z: c.hacia.z }, c.alto, c.dur);
        this.sonido.tocar("canon");
        this.sacudir(0.5);
        const b = c.obj.boca;
        this.particulas.emitir(b.x, b.y, b.z, { n: 26, color: [0xffffff, 0xffe3f3, 0xe8f4ff], vel: 5, arriba: 3, tam: 0.7, vida: 0.7, gravedad: -1, radio: 0.4 });
        this.particulas.emitir(b.x, b.y, b.z, { n: 20, color: [0xff9fd0, 0xffe27a, 0x9ef0ff, 0xb9ffb0], vel: 7, arriba: 6, tam: 0.25, vida: 0.9, gravedad: 10 });
      }
      return;
    }
    if (j.volando || j.quieto || this.terminado) return;
    for (const c of this.canones) {
      const o = c.obj;
      if (o.enfria > 0) continue;
      if (Math.hypot(j.pos.x - o.x, j.pos.z - o.z) > 0.85 || j.pos.y < o.y - 0.3 || j.pos.y > o.y + 2 || j.vel.y > 1) continue;
      this.enCanon = { c, t: 0 };
      o.cargar();
      j.quieto = true;
      this.cinnabot.raiz.visible = false;
      this.sonido.tocar("canonCarga");
      this.particulas.emitir(o.boca.x, o.boca.y, o.boca.z, { n: 10, color: [0xffffff, 0xffc4e1], vel: 2, arriba: 2, tam: 0.35, vida: 0.4, gravedad: 0 });
      break;
    }
  }

  /* ============================ caídas y derrota ============================ */
  private caida() {
    const j = this.jugador;
    this.sonido.tocar("caida");
    this.ui.fundido();
    j.vidas = Math.max(0, j.vidas - 1);
    if (j.vidas <= 0) {
      this.perder();
      return;
    }
    this.reaparecer();
  }
  private perder() {
    const j = this.jugador;
    if (j.vidas > 0) return;
    const perdidas = Math.min(10, this.monedasN);
    this.monedasN -= perdidas;
    j.vidas = j.vidasMax;
    this.ui.fundido();
    this.ui.aviso("¡Ups!", perdidas ? `Se te cayeron ${perdidas} monedas. ¡Vuelve a intentarlo!` : "¡Vuelve a intentarlo!", "info");
    this.reaparecer();
  }
  private reaparecer() {
    const j = this.jugador;
    const c = this.checkpoint;
    j.colocar(c.x, c.y + 0.5, c.z, Math.PI);
    j.invulnerable = 1.2;
    // si estaba peleando con el jefe, el jefe vuelve a dormirse con toda su vida (como en Odyssey)
    if (this.jefe.despierto && this.jefe.vivo && this.jefe.vida > 0) {
      this.jefe.reiniciar(this);
      this.ui.jefeFin();
      this.sonido.cancion("pradera");
    }
    this.camY = c.y;
    this.camFoco.set(c.x, c.y, c.z);
    this.emitirHud(true);
  }

  /* ============================ ambiente y cámara ============================ */
  private actualizarAmbiente(dt: number) {
    this.mar.actualizar(dt);
    for (const n of this.nubes.children) n.position.y = n.userData.y0 + Math.sin(this.t * 0.6 + n.userData.fase) * 0.6;
    if (this.fortaleza.actualizar(dt) && !this.modoTitulo && this.jugador.pos.z < -120) this.sonido.tocar("trueno");
    this.pradera.actualizar(this.t, this.jugador.pos);
    for (const c of this.corrientes) c.actualizar(dt, this.modoTitulo ? this.jugador.pos : this.camFoco);
    this.post.tiempo(this.t);
    // polen y brillitos que flotan en el aire (cerca de la cámara)
    if (!this.liviano && Math.random() < 0.35) {
      const f = this.camFoco;
      this.particulas.emitir(f.x + (Math.random() - 0.5) * 26, f.y + Math.random() * 3, f.z + (Math.random() - 0.5) * 18, { n: 1, color: [0xfffbe0, 0xffffff, 0xffe3f3][Math.floor(Math.random() * 3)], vel: 0.25, arriba: 0.15, tam: 0.12, vida: 4, gravedad: -0.03 });
    }
    this.particulas.actualizar(dt);
    this.ondas.actualizar(dt);
    this.textos.actualizar(dt);
    for (const c of this.canones) c.obj.actualizar(dt, this.t);
  }

  /** Solo para pruebas: deja la cámara quieta en un punto. */
  camaraManual: { p: THREE.Vector3; m: THREE.Vector3 } | null = null;

  private camaraTitulo(dt: number) {
    if (this.camaraManual) {
      this.camara.position.copy(this.camaraManual.p);
      this.camara.lookAt(this.camaraManual.m);
      return;
    }
    // vista de presentación: el pueblo de cerca y, al fondo, la Fortaleza Tormenta
    const a = this.t * 0.08;
    const p = this.jugador.pos;
    // Cinnabot en primer plano a la derecha, el pueblo y la Fortaleza Tormenta al fondo
    this.camara.position.set(p.x + 0.9 + Math.sin(a) * 0.4, p.y + 1.3, p.z + 4.6);
    const ancho = this.camara.aspect > 1.1;
    this.camara.lookAt(p.x - (ancho ? 5.2 : 0.6), p.y + 2.4, p.z - 22);
    this.luces.sol.position.set(p.x - 9, p.y + 22, p.z + 12);
    this.luces.sol.target.position.copy(p);
    void dt;
  }

  private actualizarCamara(dt: number) {
    if (this.camaraManual) return this.camaraTitulo(dt);
    const j = this.jugador;
    // la altura de la cámara sigue al suelo, no a cada salto (así se leen mejor los saltos)
    let metaY = j.ultimoSueloY;
    if (j.pos.y < j.ultimoSueloY - 1.2) metaY = j.pos.y + 1.2;
    if (j.pos.y > j.ultimoSueloY + 4) metaY = j.pos.y - 4;
    this.camY += (metaY - this.camY) * (1 - Math.exp(-dt * 3.2));
    // mira un poco hacia donde va
    this.mirarAdelante.lerp(new THREE.Vector3(j.vel.x * 0.3, 0, j.vel.z * 0.22), 1 - Math.exp(-dt * 2.5));
    const meta = new THREE.Vector3(j.pos.x + this.mirarAdelante.x, this.camY, j.pos.z + this.mirarAdelante.z - 1);
    this.camFoco.lerp(meta, 1 - Math.exp(-dt * 6));
    const angosto = this.camara.aspect < 0.8;
    const off = (angosto ? OFFSET_ANGOSTO : OFFSET).clone();
    // giros casi mínimos: si Cinnabot mira a la derecha, la cámara se asoma un poquito hacia allá (±5°)
    const metaYaw = j.enSuelo || j.estado === "planeo" ? -Math.sin(j.dir) * 0.085 : this.yaw;
    this.yaw += (metaYaw - this.yaw) * (1 - Math.exp(-dt * 1.3));
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    // y una leve inclinación: mirando al fondo, la cámara baja un pelo para ver más adelante
    this.inclina += (Math.max(0, -Math.cos(j.dir)) * 0.9 - this.inclina) * (1 - Math.exp(-dt * 1.3));
    off.y -= this.inclina;
    if (this.jefe.despierto && this.jefe.vivo) off.multiplyScalar(1.15);
    // acercamiento en la cámara lenta del golpe final
    this.zoomLento += ((this.lento > 0 ? 1 : 0) - this.zoomLento) * (1 - Math.exp(-dt * (this.lento > 0 ? 10 : 2)));
    off.multiplyScalar(1 - this.zoomLento * 0.45);
    const foco = this.camFoco.clone().lerp(this.focoLento, this.zoomLento * 0.5);
    this.camara.position.copy(foco).add(off);
    if (this.sacudida > 0) {
      const s = this.sacudida * 0.35;
      this.camara.position.x += (Math.random() - 0.5) * s;
      this.camara.position.y += (Math.random() - 0.5) * s;
      this.sacudida = Math.max(0, this.sacudida - dt * 2.2);
    }
    this.camara.lookAt(foco.x, foco.y + 0.8, foco.z);
    // el sol (y su sombra) siguen a Cinnabot
    this.luces.sol.position.set(this.camFoco.x - 9, this.camFoco.y + 22, this.camFoco.z + 12);
    this.luces.sol.target.position.copy(this.camFoco);
    this.luces.borde.position.set(this.camFoco.x + 6, this.camFoco.y + 10, this.camFoco.z - 16);
    this.luces.borde.target.position.copy(this.camFoco);
  }

  /* ============================ HUD ============================ */
  private emitirHud(forzar = false) {
    const j = this.jugador;
    const h: Hud = { vidas: j.vidas, vidasMax: j.vidasMax, monedas: this.monedasN, cristales: [...this.cristalesTomados], nubotines: [...this.rescatados], tiempo: this.tiempo };
    const clave = `${h.vidas}|${h.monedas}|${h.cristales}|${h.nubotines}`;
    if (!forzar && clave === this.hudPrevio) return;
    this.hudPrevio = clave;
    this.ui.hud(h);
  }

  /* ============================ ayudas para pruebas (solo en desarrollo) ============================ */
  depurar() {
    return {
      jugador: this.jugador,
      teletransportar: (x: number, y: number, z: number) => {
        this.jugador.colocar(x, y, z);
        this.camFoco.set(x, y, z);
        this.camY = y;
      },
      suelos: () => this.plats.map((p) => ({ x: p.x, y: p.y, z: p.z, tipo: p.tipo, activa: p.activa })),
      jefe: this.jefe,
      resumen: () => this.resumen(),
      enemigosVivos: () => this.enemigos.filter((e) => e.vivo).length,
      enemigos: () => this.enemigos.map((e) => ({ x: e.x, y: e.y, z: e.z, vivo: e.vivo })),
      cristales: () => this.cristales.map((c) => ({ visible: c.visible, tomado: c.tomado, x: c.x, y: c.y, z: c.z })),
      cajas: () => this.cajas.map((c) => c.activa),
      jaulas: () => this.jaulas.map((j) => j.rota),
      pelotas: () => this.pelotas.map((p) => ({ x: p.p.x, y: p.p.y, z: p.p.z })),
      puno: () => this.puno.estado,
      botones: () => this.botones.map((b) => ({ activo: b.activo, logrado: b.logrado, resta: b.resta })),
      romperAmigo: () => {
        this.amigo.quitarCandado();
        for (let i = 0; i < 5; i++) this.golpearJaula(this.amigo);
      },
    };
  }
}
