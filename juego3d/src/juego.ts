/**
 * Motor de «Cinnabot y el Reino Nublar»: arma el capítulo, corre la física, los enemigos, los objetos,
 * la cámara (fija en ángulo, alejada, desde arriba e inclinada; solo sigue a Cinnabot) y avisa a la
 * interfaz (main.ts) de todo lo que pasa.
 */
import { Champi, Erizo, Escudero, Pajarin } from "./bichos";
import { Geiser, Ventarron } from "./mecanicas";
import { ComandanteGranizo, PIELES_GRANIZO, PIELES_VENTISCA, SargentoVentisca, type Jefe } from "./jefes";
import * as THREE from "three";
import { Sonido } from "./audio";
import { CENTRO, Cinnabot } from "./cinnabot";
import { Particulas, Ondas, Textos } from "./efectos";
import { CapitanTrueno, Chispin, Enemigo, Granicero, Nubarron, type Mundo } from "./enemigos";
import type { Mandos } from "./entrada";
import { arbol, casa, geoCorazon, texturaMarcaX, plastico, azar } from "./geometrias";
import { Jugador, RADIO, ALTURA, type EventoJugador } from "./jugador";
import { crearCielo, crearLuces, Fortaleza, type Luces } from "./mundo";
import { TEMAS, tema, usarTema, type NombreTema } from "./tema";
import { crearDecorado, type Decorado } from "./reinos";
import { CapaNeblina, HaloNeblina, NubesSuaves } from "./nubes";
import { Post, type Calidad } from "./post";
import { Cinematica, type UICine } from "./cinematica";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Pradera, type IslaVerde } from "./pradera";
import { Tierra } from "./terreno";
import { VisitaCinnaria } from "./visitaCinnaria";
import { LUGARES_CINNARIA, guardarNubotin, lugar } from "./nivelCinnaria";
import { MaquinaPlaza } from "./maquina";
import { PantallaGarra } from "./pantallaGarra";
import { CamaraLibre } from "./camaraLibre";
import { PanelMaquina } from "./panelMaquina";
import { Billetera, CRISTALES_POR_FICHA, guardarCristal, premioDe } from "./canje";
import { crearArboleda, crearTierra, type MallaTierra } from "./tierraMalla";
import { Escombros, RocaOro, Rodadero } from "./destruibles";
import { Meta } from "./objetos";
import { Arco, Argolla, Baldosas, Bandera, Boton, Caja, Canon, Cascada, Corriente, crearArcoiris, crearEnredadera, crearLetrero, Cristal, Jaula, Pelota, PlatViva, Potenciador } from "./objetos";
import { PunoResorte } from "./guantes";
import { puntoDeBandera, type Ataque, type LetreroDef, type NivelDef, type P3, type Suelo } from "./tipos";

export interface Hud {
  vidas: number;
  vidasMax: number;
  monedas: number;
  cristales: boolean[];
  nubotines: boolean[];
  tiempo: number;
}
/** Una misión del nivel (como en Kirby y la tierra olvidada): algunas se ven recién al cumplirlas. */
export interface MisionResumen {
  texto: string;
  hecha: boolean;
  /** Se cumplió por primera vez ahora. */
  nueva: boolean;
  /** Secreta: se ve «???» hasta cumplirla alguna vez. */
  secreta: boolean;
}
export interface Resumen {
  misiones?: MisionResumen[];
  monedas: number;
  cristales: number;
  totalCristales: number;
  nubotines: number;
  totalNubotines: number;
  tiempo: number;
  /** El amigo rescatado (solo en los niveles con jefe). */
  amigo?: string;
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
interface Casa {
  grupo: THREE.Group;
  x: number;
  y: number;
  z: number;
  bamboleo: number;
  fase: number;
  humo: number;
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
// la cámara mira desde ~39° (antes ~47°): más baja, se ve más horizonte y más profundidad
const OFFSET = new THREE.Vector3(0, 14.2, 17.6);
const OFFSET_ANGOSTO = new THREE.Vector3(0, 18.8, 23.9);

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
  private nubesSuaves!: NubesSuaves;
  private neblinas: CapaNeblina[] = [];
  private halos: HaloNeblina[] = [];
  private cascadas: Cascada[] = [];
  private cielo!: THREE.Mesh;
  private fortaleza!: Fortaleza;
  private decorado: Decorado | null = null;
  private pradera!: Pradera;
  private plats: PlatViva[] = [];
  /** Rocas de oro, bolas de granizo y escombros (destruibles.ts). */
  private rocas: RocaOro[] = [];
  private rodaderos: Rodadero[] = [];
  private escombros!: Escombros;
  private cajasRotas = 0;
  private rocasRotas = 0;
  /** ¿Lo han herido en este nivel? (para la misión «sin daño») */
  private herido = false;
  private misiones: { id: string; texto: string; secreta: boolean; hecha: () => boolean; avisada: boolean }[] = [];
  private tMisiones = 0;
  /** La tierra firme de los niveles de camino (si tiene). */
  private tierra: Tierra | null = null;
  /** La visita a Cinnaria (si este «nivel» es la ciudad de Cinnabot). */
  private visita: VisitaCinnaria | null = null;
  private camRecorte = 1;
  /** En Cinnaria la cámara se gira, se inclina y se acerca libremente (camaraLibre.ts). */
  private camLibre: CamaraLibre | null = null;
  /**
   * La Máquina de la Suerte de Cinnaria: el aparato de la plaza (maquina.ts), la pantalla de la garra que
   * se abre al usarla (pantallaGarra.ts), su interfaz (panelMaquina.ts) y la billetera de cristales (canje.ts).
   */
  private maquina: MaquinaPlaza | null = null;
  private pantalla: PantallaGarra | null = null;
  private panelMaq: PanelMaquina | null = null;
  private billetera: Billetera | null = null;
  private enMaquina = false;
  private cartelMaq: LetreroDef | null = null;
  private golpeAntes = false;
  /** Teclas de la pantalla de la garra (para saber cuándo se recién aprietan). */
  private maqAntes = { boton: false, agacha: false, pausa: false };
  private mallaTierra: MallaTierra | null = null;
  private cajas: Caja[] = [];
  private suelos: Suelo[] = [];
  private enemigos: Enemigo[] = [];
  private jefe: Jefe | null = null;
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
  private amigo: Jaula | null = null;
  /** Meta de los niveles sin jefe (la Puerta Estrella). */
  private meta: Meta | null = null;
  private banderas: Bandera[] = [];
  private potenciadores: { obj: Potenciador; hasta: number }[] = [];
  private argollas: Argolla[] = [];
  private corrientes: Corriente[] = [];
  private ventarrones: Ventarron[] = [];
  private geiseres: Geiser[] = [];
  private botones: { obj: Boton; tiempo: number; cristal: number; monedas: { malla: THREE.Mesh; x: number; y: number; z: number; tomada: boolean }[]; activo: boolean; resta: number; logrado: boolean }[] = [];
  private pelotas: Pelota[] = [];
  private canones: { obj: Canon; hacia: P3; alto: number; dur: number }[] = [];
  private arcos: { obj: Arco; cristal: number }[] = [];
  /** Baldosas musicales: secuencia a repetir, ronda y en qué parte del juego van. */
  private baldosas: { obj: Baldosas; cristal: number; fase: "espera" | "muestra" | "turno" | "hecho"; seq: number[]; ronda: number; i: number; t: number; pisada: number }[] = [];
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
  private casas: Casa[] = [];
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
  private fovExtra = 0;
  /** La cinemática de la introducción (mientras corre, manda ella). */
  private cine: Cinematica | null = null;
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.liviano;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camara = new THREE.PerspectiveCamera(40, 1, 0.5, 1400);
    this.particulas = new Particulas(this.renderer.getPixelRatio());
    // la ambientación del capítulo (colores, luz, adornos) se elige antes de armar el mundo
    // ?reino=nieve (para probar): cambia el reino sin cambiar el capítulo
    const reinoPrueba = typeof location !== "undefined" ? new URLSearchParams(location.search).get("reino") : null;
    usarTema((reinoPrueba && reinoPrueba in TEMAS ? reinoPrueba : nivel.tema) as NombreTema | undefined);
    NubesSuaves.deTema();
    this.escena.fog = new THREE.Fog(tema.niebla, 70, 190);
    this.escena.background = new THREE.Color(tema.niebla);
    // reflejos: un «estudio» suave como mapa de entorno (el plástico y las monedas brillan con él)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.escena.environmentIntensity = 0.22;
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
    this.cielo = crearCielo();
    e.add(this.cielo);
    this.luces = crearLuces(e, !this.liviano, this.calidad === "alta" ? 4096 : 2048);
    // mar de nubes y bancos de nubes a los costados, más dos velos de neblina entre las islas
    // lo largo del nivel (los de tierra firme llegan a 400 m): las nubes y el decorado lo acompañan
    const fondoZ = Math.min(-150, n.arena?.z ?? n.puerta?.z ?? -150);
    const largo = Math.max(300, -fondoZ + 80);
    const mas = largo / 300;
    this.nubesSuaves = new NubesSuaves({ zDesde: 60, zHasta: -largo, mar: Math.round((this.liviano ? 90 : 160) * mas), costados: Math.round((this.liviano ? 24 : 56) * mas) });
    // (Cinnaria tiene sus propias nubes: el mar de nubes, los cúmulos y las islitas de alrededor)
    if (!n.cinnaria) e.add(this.nubesSuaves.malla);
    this.neblinas = n.cinnaria ? [] : [new CapaNeblina(-6.5, 0.22, 0.03), new CapaNeblina(-12, 0.3, 0.022)];
    for (const c of this.neblinas) e.add(c.malla);
    this.fortaleza = new Fortaleza(0, -16, Math.min(-270, fondoZ - 120));
    // la Fortaleza Tormenta se ve desde el Reino de las Nubes; los otros reinos tienen su propio decorado
    if (tema.fondo === "nubes" && !n.cinnaria) e.add(this.fortaleza.grupo);
    this.decorado = n.cinnaria ? null : crearDecorado(tema.fondo, n.arena?.z ?? n.puerta?.z ?? -150);
    if (this.decorado) e.add(this.decorado.grupo);
    // Cinnaria por dentro: la ciudad agrandada, su suelo, lo que choca, los amigos y los Nubotines
    if (n.cinnaria) {
      this.visita = new VisitaCinnaria(n.cinnaria, this.liviano);
      e.add(this.visita.grupo);
      this.armarMaquina(n.cinnaria.cristales);
      // la ciudad es grande: la niebla empieza más lejos; y es muy blanca: un poco menos de exposición
      this.escena.fog = new THREE.Fog(tema.niebla, 160, 720);
      this.renderer.toneMappingExposure = 0.86;
      // y los rayos de sol la lavaban: más suaves, y los colores más vivos
      this.post.rayos(0.35);
      this.post.saturacion(1.32);
      if (typeof document !== "undefined") this.camLibre = new CamaraLibre(this.lienzo);
    }
    e.add(this.particulas.puntos, this.ondas.grupo);


    // plataformas
    n.plataformas.forEach((p, i) => {
      const v = new PlatViva(p, i * 7.3 + 1);
      this.plats.push(v);
      // cascadas en las islas de pasto grandes (por debajo del pasto, hacia los lados que mira la cámara)
      if ((p.tipo ?? "nube") === "pasto" && Math.min(p.w, p.d) >= 12 && !p.mueve && tema.cascada !== "ninguna" && tema.isla !== "ladrillo") {
        const ang = Math.PI * (this.cascadas.length % 2 ? 0.72 : 0.28);
        const nx = Math.cos(ang) / (p.w / 2),
          nz = Math.sin(ang) / (p.d / 2);
        const l = Math.hypot(nx, nz);
        const afuera = new THREE.Vector3(nx / l, 0, nz / l);
        const c = new Cascada(p.x + Math.cos(ang) * (p.w / 2 - 0.15), p.y - 0.42, p.z + Math.sin(ang) * (p.d / 2 - 0.15), afuera);
        this.cascadas.push(c);
        e.add(c.grupo);
      }
      // neblina que abraza la panza de las islas grandes
      if (Math.min(p.w, p.d) >= 4 && !this.liviano) {
        const h = new HaloNeblina(p.x, p.y - v.alto * 0.7 - 0.7, p.z, p.w, p.d, i);
        this.halos.push(h);
        e.add(h.malla);
      }
      e.add(v.grupo);
    });
    // cajas (también se pueden pisar)
    for (const c of n.cajas) {
      const k = new Caja(c.x, c.y, c.z, c);
      this.cajas.push(k);
      e.add(k.grupo);
    }
    this.suelos = [...this.plats, ...this.cajas];
    if (this.visita) {
      this.suelos.push(this.visita.suelo);
      this.obstaculos.push(...this.visita.obstaculos);
    }
    if (this.maquina) {
      const p = this.maquina.grupo.position;
      this.obstaculos.push({ x: p.x, z: p.z, r: 1.35, y0: p.y - 0.5, y1: p.y + 3.6, activo: () => true });
    }
    // rocas de oro (chocan como un tronco grueso) y cuestas con bolas de granizo
    this.escombros = new Escombros(e, (x, z, y) => this.alturaSuelo(x, z, y));
    (n.rocas ?? []).forEach((r, i) => {
      const k = new RocaOro(r, i * 3.1 + (n.reino ?? 0) * 7 + (n.etapa ?? 0));
      this.rocas.push(k);
      e.add(k.grupo);
      this.obstaculos.push({ x: r.x, z: r.z, r: k.radio * 0.8, y0: r.y - 0.5, y1: r.y + k.radio * 1.8, activo: () => !k.rota });
    });
    for (const d of n.rodaderos ?? []) {
      const k = new Rodadero(d, (x, z) => this.alturaSuelo(x, z, 1e4) ?? 0);
      this.rodaderos.push(k);
      e.add(k.grupo);
    }
    // la tierra firme: un continente flotante con relieve, ríos y cascadas
    if (n.tierra?.length) {
      this.tierra = new Tierra(n.tierra);
      this.mallaTierra = crearTierra(this.tierra, this.liviano);
      e.add(this.mallaTierra.grupo);
      this.cascadas.push(...this.mallaTierra.cascadas);
      this.suelos.push(this.tierra);
    }
    // los bosques (árboles de adorno, instanciados): chocan con el tronco
    if (n.arboleda?.length) {
      e.add(crearArboleda(n.arboleda, this.liviano));
      for (const a of n.arboleda) this.obstaculos.push({ x: a.x, z: a.z, r: 0.45, y0: a.y - 0.5, y1: a.y + 3.4, activo: () => true });
    }

    // pasto, flores, arbustos, piedras, hongos y mariposas sobre las islas de pasto
    const libres = [
      ...n.casas.map((c) => ({ x: c.x, z: c.z, r: 1.9 })),
      ...n.arboles.map((a) => ({ x: a.x, z: a.z, r: 0.5 })),
      ...n.letreros.map((l) => ({ x: l.x, z: l.z, r: 0.45 })),
      ...n.cajas.map((c) => ({ x: c.x, z: c.z, r: c.grande ? 1.1 : 0.75 })),
      ...(n.rocas ?? []).map((r) => ({ x: r.x, z: r.z, r: r.grande ? 1.9 : 1.3 })),
      ...n.nubotines.map((c) => ({ x: c.x, z: c.z, r: 0.8 })),
      ...n.banderas.map((c) => ({ x: c.x, z: c.z, r: 0.5 })),
      ...n.marcas.map((c) => ({ x: c.x, z: c.z, r: 0.9 })),
      ...(n.amigo ? [{ x: n.amigo.x, z: n.amigo.z, r: 1.4 }] : []),
      ...(n.puerta ? [{ x: n.puerta.x, z: n.puerta.z, r: 2.2 }] : []),
    ];
    if (this.visita) libres.push(...this.visita.libres);
    const islas: IslaVerde[] = [];
    // Cinnaria: pasto y flores en lo plano, menos en calles, plaza y escaleras (cerca de la plaza)
    if (this.visita) {
      const v = this.visita;
      const L = 24;
      for (let x = -96; x < 96; x += L)
        for (let z = -120; z < 96; z += L) if (Math.hypot(x + L / 2, z + L / 2) < 110) islas.push({ x: x + L / 2, y: 0, z: z + L / 2, w: L, d: L, forma: "caja", densidad: 1, manchas: false, altura: (px, pz) => v.alturaPasto(px, pz), pasto: 0.26, decor: 0.35 });
    }
    n.plataformas.forEach((p) => {
      const tipo = p.tipo ?? "nube";
      const densidad = p.flores ?? (tipo === "pasto" ? 1 : 0);
      if (!densidad || p.mueve) return;
      islas.push({ x: p.x, y: p.y, z: p.z, w: p.w, d: p.d, forma: p.forma ?? "elipse", densidad, manchas: tipo === "pasto" });
    });
    // la tierra firme, en pedazos de 24 × 24: pasto y flores donde el suelo es de pasto
    if (this.tierra) {
      const t = this.tierra;
      const L = 24;
      const pasto = (x: number, z: number) => {
        const s = t.sondear(x, z);
        return s && s.suelo === "pasto" && !s.hielo ? s.y : null;
      };
      for (let x = t.caja.x0; x < t.caja.x1; x += L)
        for (let z = t.caja.z0; z < t.caja.z1; z += L) {
          // solo los pedazos que tienen algo de tierra
          let hay = false;
          for (let i = 0; i < 5 && !hay; i++) for (let k = 0; k < 5 && !hay; k++) hay = t.alturaEn(x + (i + 0.5) * (L / 5), z + (k + 0.5) * (L / 5)) != null;
          if (hay) islas.push({ x: x + L / 2, y: 0, z: z + L / 2, w: L, d: L, forma: "caja", densidad: 1, manchas: false, altura: pasto, pasto: 0.32, decor: 0.5 });
        }
    }
    this.pradera = new Pradera(islas, libres, this.liviano);
    e.add(this.pradera.grupo);

    // decoración con choque
    n.casas.forEach((c) => {
      const g = casa(c.techo);
      g.position.set(c.x, c.y, c.z);
      g.rotation.y = c.giro ?? 0;
      e.add(g);
      this.casas.push({ grupo: g, x: c.x, y: c.y, z: c.z, bamboleo: 0, fase: c.x * 1.7, humo: Math.random() * 2 });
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
    if (n.amigo) {
      const am = new Jaula(n.amigo.x, n.amigo.y, n.amigo.z, n.amigo.nombre, { grande: true, colorBot: 0xfff4fb });
      this.amigo = am;
      e.add(am.grupo);
      this.obstaculos.push({ x: n.amigo.x, z: n.amigo.z, r: am.radio + 0.05, y0: n.amigo.y - 0.5, y1: n.amigo.y + 3, activo: () => !am.rota });
    }
    // la meta de los niveles sin jefe
    if (n.puerta) {
      this.meta = new Meta(n.puerta.x, n.puerta.y, n.puerta.z);
      e.add(this.meta.grupo);
    }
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
    for (const d of n.ventarrones ?? []) {
      const v = new Ventarron(d);
      e.add(v.grupo);
      this.ventarrones.push(v);
    }
    for (const d of n.geiseres ?? []) {
      const g = new Geiser(d);
      e.add(g.grupo);
      this.geiseres.push(g);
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
    // enredaderas (se trepan empujando hacia el muro)
    for (const d of n.enredaderas ?? []) {
      const ancho = d.ancho ?? 1.6;
      const g = crearEnredadera(d.alto, ancho);
      g.position.set(d.x, d.y, d.z);
      g.rotation.y = d.giro;
      e.add(g);
      this.jugador.trepables.push({ x: d.x, z: d.z, y0: d.y, y1: d.y + d.alto, nx: Math.sin(d.giro), nz: Math.cos(d.giro), ancho });
    }
    for (const d of n.arcos ?? []) {
      const a = new Arco(d.x, d.y, d.z, d.giro);
      e.add(a.grupo);
      this.arcos.push({ obj: a, cristal: d.cristal });
    }
    for (const d of n.baldosas ?? []) {
      const b = new Baldosas(d.x, d.y, d.z);
      e.add(b.grupo);
      this.baldosas.push({ obj: b, cristal: d.cristal, fase: "espera", seq: [], ronda: 0, i: 0, t: 0, pisada: -1 });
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
      else if (d.tipo === "pajarin") en = new Pajarin(d.x, d.y, d.z, d.color);
      else if (d.tipo === "champi") en = new Champi(d.x, d.y, d.z, d.color);
      else if (d.tipo === "erizo") en = new Erizo(d.x, d.y, d.z);
      else if (d.tipo === "escudero") en = new Escudero(d.x, d.y, d.z);
      else en = new Granicero(d.x, d.y, d.z, i + 3);
      this.enemigos.push(en);
      e.add(en.grupo, en.sombra);
    });
    const ar = n.arena;
    if (ar) {
    const jefe =
      ar.tipo === "ventisca"
        ? new SargentoVentisca(ar.x, ar.y, ar.z, ar.radio, ar.jefe, (ar.piel ?? "sargento") as keyof typeof PIELES_VENTISCA)
        : ar.tipo === "granizo"
          ? new ComandanteGranizo(ar.x, ar.y, ar.z, ar.radio, ar.jefe, (ar.piel ?? "hielo") as keyof typeof PIELES_GRANIZO)
          : new CapitanTrueno(ar.x, ar.y, ar.z, ar.radio, ar.jefe, ar.estilo ?? 1);
    jefe.dir = 0;
    this.jefe = jefe;
    this.enemigos.push(jefe);
    e.add(jefe.grupo, jefe.sombra);
    }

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
      if (m === "apura") this.sonido.tocar("nota", 1.5);
      if (m === "pared") this.particulas.emitir(p.x, p.y + 0.9, p.z, { n: 3, color: 0xffffff, vel: 0.6, arriba: 0.3, tam: 0.25, vida: 0.4, gravedad: 0 });
    };
    this.armarMisiones();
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
  /** Corre la cinemática de la introducción y, al terminar (o al saltarla), llama a `alTerminar`. */
  cinematica(ui: UICine, alTerminar: () => void) {
    const n = this.nivel;
    this.cine = new Cinematica(
      {
        escena: this.escena,
        camara: this.camara,
        cinnabot: this.cinnabot,
        particulas: this.particulas,
        textos: this.textos,
        sonido: this.sonido,
        luces: this.luces,
        cielo: this.cielo,
        nubes: this.nubesSuaves,
        centro: n.inicio,
        // (la fortaleza del fondo también: al final se ve la guarida del Barón, en el mapa)
        ocultar: [...this.letreros.map((l) => l.grupo), this.mMonedas, this.fortaleza.grupo],
        sacudir: (f) => this.sacudir(f),
        sol: (k) => this.post.rayos(k),
      },
      ui,
      () => {
        this.cine = null;
        alTerminar();
      },
    );
  }
  saltarCinematica() {
    this.cine?.saltar();
  }

  /** Empieza a jugar (después del título y la historia). */
  comenzar() {
    this.modoTitulo = false;
    this.post.modoTitulo(false);
    this.empezado = true;
    this.pausado = false;
    this.sonido.activar();
    // en Cinnaria suena su vals (el del título)
    this.sonido.cancion(this.visita ? "cinnaria" : "aventura");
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
    this.pantalla?.ajustar(w / h);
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
      if (s.alturaEn) {
        const h = s.alturaEn(x, z);
        if (h != null && h <= y + 0.01 && (mejor == null || h > mejor)) mejor = h;
      } else if (s.top <= y + 0.01 && s.contiene(x, z, 0) && (mejor == null || s.top > mejor)) mejor = s.top;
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
  texto3D(texto: string, x: number, y: number, z: number, color = "#ff6fae", tam = 1) {
    this.textos.mostrar(texto, x, y, z, color, tam);
  }
  private rayosVivos: { m: THREE.Mesh; vida: number }[] = [];
  rayo(x: number, y: number, z: number) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(x + (i > 0 && i < 8 ? (Math.random() - 0.5) * 1.2 : 0), y + 14 - (i / 8) * 14, z + (i > 0 && i < 8 ? (Math.random() - 0.5) * 1.2 : 0)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0), 32, 0.13, 5, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 1.6), transparent: true, toneMapped: false }));
    this.escena.add(m);
    this.rayosVivos.push({ m, vida: 0.3 });
    this.ondas.lanzar(x, y, z, 1.6, 0xfff27a, 0.3);
    this.particulas.emitir(x, y + 0.2, z, { n: 16, color: [0xffffff, 0xfff27a, 0x9ef0ff], vel: 6, arriba: 4, tam: 0.3, vida: 0.45, gravedad: 10 });
  }
  jefeDerrotado(x: number, y: number, z: number) {
    // el golpe final en cámara lenta, de cerca
    this.lento = 1.1;
    this.focoLento.set(x, y, z);
    this.sacudir(1.2);
    this.textos.mostrar("¡KO!", x, y + 4.8, z, "#7f6bff", 1.4);
    this.ui.jefeFin();
    this.sonido.cancion("aventura");
    this.ui.aviso(`¡${this.nivel.arena?.jefe} derrotado!`, this.nivel.amigo ? `El candado de la jaula de ${this.nivel.amigo.nombre} se soltó.` : "", "info");
    this.amigo?.quitarCandado();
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

  /**
   * Lo más interesante que Cinnabot tiene cerca (cristal, Nubotín, enemigo, moneda), como ángulo
   * respecto de hacia dónde mira: la cabeza se gira a mirarlo. null si no hay nada.
   */
  private loInteresante(): number | null {
    const j = this.jugador;
    let mejor: number | null = null;
    let puntaje = 0;
    const ver = (x: number, z: number, peso: number, alcance: number) => {
      const dx = x - j.pos.x,
        dz = z - j.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > alcance || d < 0.6) return;
      let a = Math.atan2(dx, dz) - j.dir;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) > 1.9) return; // lo de atrás no lo ve
      const p = peso * (1 - d / alcance);
      if (p > puntaje) (puntaje = p), (mejor = a);
    };
    this.cristales.forEach((c) => c.recogible && ver(c.x, c.z, 3, 9));
    this.jaulas.forEach((jl) => !jl.rota && ver(jl.x, jl.z, 2.5, 8));
    for (const e of this.enemigos) if (e.activo) ver(e.x, e.z, 2, 7);
    for (const mo of this.monedas) if (!mo.tomada && Math.abs(mo.z - j.pos.z) < 4.5) ver(mo.x, mo.z, 1, 4.5);
    return mejor;
  }

  /* ============================ eventos del jugador ============================ */
  private alEventoJugador(ev: EventoJugador) {
    const j = this.jugador;
    const p = j.pos;
    switch (ev.tipo) {
      case "salto":
        this.sonido.tocar(ev.n === 1 ? "salto" : ev.n === 2 ? "salto2" : "salto3");
        this.polvo(0.6, 6);
        this.chorro(ev.n);
        break;
      case "voltereta":
      case "saltoBomba":
        this.sonido.tocar("salto3");
        this.polvo(0.8, 10);
        this.chorro(3);
        break;
      case "largo":
        this.sonido.tocar("salto2");
        this.polvo(0.9, 10);
        this.chorro(2);
        break;
      case "aterriza":
        if (ev.suelo instanceof Caja && ev.suelo.tnt && ev.suelo.encender()) {
          this.sonido.tocar("mecha");
          this.cinnabot.expresar("sorprendido", 1.2);
          this.textos.mostrar("¡TNT!", ev.suelo.x, ev.suelo.y + 2.4, ev.suelo.z, "#ff5a3c", 0.9);
        }
        if (ev.fuerza > 9) this.polvo(Math.min(1.4, ev.fuerza / 14), Math.round(ev.fuerza / 2));
        if (ev.fuerza > 6) this.sonido.tocar("aterriza");
        if (ev.fuerza > 12) this.ondas.lanzar(p.x, p.y, p.z, Math.min(2.2, ev.fuerza / 10), 0xe8f4ff, 0.35);
        break;
      case "pared":
        this.sonido.tocar("pared");
        break;
      case "saltoPared": {
        // patada contra la pared: polvo en la pared y un anillo
        this.sonido.tocar("salto2");
        this.particulas.emitir(p.x, p.y + 0.7, p.z, { n: 10, color: [0xffffff, 0xe8f4ff], vel: 3, arriba: 1, tam: 0.4, vida: 0.4, gravedad: 0, radio: 0.3 });
        this.chorro(2);
        break;
      }
      case "panza":
        // planchazo: polvo y un golpe sordo
        this.sonido.tocar("aterriza");
        this.sonido.tocar("derrape");
        this.polvo(1, 12);
        break;
      case "saltoPanza":
        this.sonido.tocar("salto2");
        this.polvo(0.7, 8);
        this.chorro(1);
        break;
      case "saltoRueda":
        this.sonido.tocar("salto3");
        this.polvo(0.9, 10);
        this.chorro(2);
        this.particulas.emitir(p.x, p.y + 0.5, p.z, { n: 12, color: [0xffffff, 0x9fe8ff, 0xffc4e1], vel: 3, arriba: 1, tam: 0.3, vida: 0.4, gravedad: 0, radio: 0.4 });
        break;
      case "tobogan":
        this.sonido.tocar("derrape");
        this.cinnabot.expresar("celebra", 1);
        break;
      case "cornisa":
        this.sonido.tocar("cornisa");
        this.particulas.emitir(p.x, p.y + 1.2, p.z, { n: 6, color: [0xffffff, 0xd9d2cf], vel: 1.5, arriba: 0.5, tam: 0.28, vida: 0.4, gravedad: 4 });
        break;
      case "subeCornisa":
        this.sonido.tocar("salto");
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
      case "golpe": {
        if (j.conGuantes && this.puno.libre) this.lanzarPuno();
        else this.sonido.tocar("planeo");
        // estela del puñetazo: un arco de chispitas delante de Cinnabot
        const fx = Math.sin(j.dir),
          fz = Math.cos(j.dir);
        const lado = j.golpes % 2 ? 1 : -1;
        this.cinnabot.rebotar(-3.5);
        for (let i = 0; i < 6; i++) {
          const k = (i / 5 - 0.5) * 1.6 * lado;
          const x = p.x + fx * 0.75 + Math.cos(j.dir) * k * 0.45,
            z = p.z + fz * 0.75 - Math.sin(j.dir) * k * 0.45;
          this.particulas.emitir(x, p.y + 0.75 + i * 0.03, z, { n: 1, color: [0xffffff, 0xbff3ff], vel: 0.3, arriba: 0, tam: 0.26 - i * 0.02, vida: 0.18 + i * 0.02, gravedad: 0 });
        }
        if (ev.n === 3) {
          // remate: anillo de chispas alrededor y un tono más agudo
          this.sonido.tocar("salto3");
          this.ondas.lanzar(p.x, p.y + 0.2, p.z, 1.6, 0xfff3c4, 0.3);
          this.particulas.emitir(p.x, p.y + 0.7, p.z, { n: 18, color: [0xfff07a, 0xffffff, 0x9ef0ff], vel: 5, arriba: 1.5, tam: 0.3, vida: 0.35, gravedad: 0, plano: true, radio: 0.6 });
        }
        break;
      }
      case "picada":
        this.sonido.tocar("giro");
        this.particulas.emitir(p.x, p.y + 0.5, p.z, { n: 12, color: [0xffffff, 0x9ef0ff], vel: 2, arriba: 0.5, tam: 0.35, vida: 0.35, gravedad: 0 });
        break;
      case "rueda":
        this.sonido.tocar("derrape");
        this.polvo(0.8, 8);
        break;
      case "agarra":
        this.sonido.tocar("salto");
        this.particulas.emitir(p.x, p.y + 0.8, p.z, { n: 6, color: [0x8edc6c, 0xffffff], vel: 1.5, arriba: 1, tam: 0.22, vida: 0.4 });
        break;
      case "cima":
        this.sonido.tocar("salto2");
        this.polvo(0.5, 6);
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
        this.herido = true;
        this.cinnabot.marear(1.5);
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

  /** Golpe que conecta: estrellitas, un anillo y un pequeño temblor. */
  private impacto(x: number, y: number, z: number, fuerte = false) {
    this.particulas.emitir(x, y, z, { n: fuerte ? 16 : 10, color: [0xfff07a, 0xffffff, 0xffc4e1], vel: fuerte ? 7 : 5, arriba: 1.5, tam: 0.3, vida: 0.32, gravedad: 0 });
    this.particulas.emitir(x, y, z, { n: 1, color: 0xffffff, vel: 0, arriba: 0, tam: fuerte ? 2.4 : 1.6, vida: 0.12, gravedad: 0 });
    this.ondas.lanzar(x, y - 0.3, z, fuerte ? 1.8 : 1.2, 0xfff3c4, 0.25);
    this.sacudir(fuerte ? 0.3 : 0.15);
  }

  /** El propulsor empuja fuerte al saltar: chorro de luz hacia abajo y un anillo. */
  private chorro(n: number) {
    const p = this.jugador.pos;
    this.particulas.emitir(p.x, p.y + 0.15, p.z, { n: 6 + n * 4, color: [0x9ef0ff, 0xffffff, 0xc8b6ff], vel: 1.2, arriba: -5 - n, tam: 0.26, vida: 0.35, gravedad: 0, radio: 0.18 });
    this.ondas.lanzar(p.x, p.y, p.z, 0.8 + n * 0.35, 0x9ef0ff, 0.3);
  }

  private polvo(tam: number, n: number) {
    const p = this.jugador.pos;
    this.particulas.emitir(p.x, p.y + 0.08, p.z, { n, color: 0xffffff, vel: 3.2 * tam, arriba: 0.6, tam: 0.45 * tam + 0.15, vida: 0.45, gravedad: 0, plano: true, radio: 0.3 });
  }

  /* ============================ el cuadro ============================ */
  /** Mientras se ve el mapa, el juego no se dibuja (ahorra batería; el mapa tiene su propio lienzo). */
  dormido = false;

  private cuadro() {
    if (this.dormido) {
      this.ultimoCuadro = performance.now();
      return;
    }
    const ahora = performance.now();
    let dt = Math.min(0.05, (ahora - this.ultimoCuadro) / 1000);
    this.ultimoCuadro = ahora;
    if (this.lento > 0) {
      // cámara lenta del golpe final: el mundo va a un cuarto de velocidad
      this.lento -= dt;
      dt *= 0.28;
    }
    this.t += dt;
    if (this.cine) {
      this.actualizarAmbiente(dt);
      this.cine.actualizar(dt);
      if (this.sacudida > 0) {
        const s = this.sacudida * 0.25;
        this.camara.position.x += (Math.random() - 0.5) * s;
        this.camara.position.y += (Math.random() - 0.5) * s;
        this.sacudida = Math.max(0, this.sacudida - dt * 2.2);
      }
      this.post.render();
      return;
    }
    if (this.modoTitulo) {
      this.actualizarAmbiente(dt);
      this.camaraTitulo(dt);
      this.cinnabot.animar(dt, { estado: "quieto", t: this.t, rapidez: 0, vy: 0, enSuelo: true, carga: 0, invulnerable: false }, this.jugador.pos, Math.sin(this.t * 0.4) * 0.6);
      this.post.render();
      return;
    }
    if (this.pausado) {
      if (this.enMaquina && this.pantalla) this.renderer.render(this.pantalla.escena, this.pantalla.camara);
      else this.post.render();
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
    // la Máquina de la Suerte: mientras se juega, el resto espera
    if (this.enMaquina) {
      this.actualizarMaquina(dt, m0);
      return;
    }
    if (this.maquina) {
      this.maquina.actualizar(dt);
      // E (o el botón de golpe) frente a la máquina: a jugar
      if (m0.golpe && !this.golpeAntes && this.cercaDeMaquina() && this.jugador.enSuelo && !this.terminado) this.entrarMaquina();
      this.golpeAntes = m0.golpe;
    }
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
    for (const c of this.cajas) {
      const antes = c.numero;
      c.actualizar(dt);
      if (c.tnt && c.activa) {
        if (c.numero !== antes && c.numero > 0) this.sonido.tocar("mecha", 1 + (3 - c.numero) * 0.2);
        if (c.cuenta === 0) this.explotar(c);
      }
    }
    for (const r of this.rocas) r.actualizar(dt);
    this.escombros.actualizar(dt);
    this.actualizarRodaderos(dt);
    this.revisarMisiones(dt);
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

    // ventarrones (empujan de lado) y géiseres (lanzan hacia arriba)
    for (const v of this.ventarrones) v.actualizar(dt, j, this.particulas);
    for (const g of this.geiseres)
      g.actualizar(dt, j, this.particulas, () => {
        this.sonido.tocar("resorte");
        this.particulas.emitir(j.pos.x, j.pos.y, j.pos.z, { n: 14, color: [0xffffff, 0xc8f4ff], vel: 4, arriba: 4, tam: 0.35, vida: 0.6 });
      });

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
    // el empuje de este cuadro ya se usó; los ventarrones y el jefe lo vuelven a poner
    j.empuje.set(0, 0);

    this.actualizarCanones(dt);
    this.actualizarMinijuegos(dt);
    if (j.enSuelo) this.combo = 0;
    // pétalos: rodar o girar sobre el pasto levanta florcitas
    if (j.enSuelo && j.suelo?.tipo === "pasto" && (j.estado === "rueda" || j.estado === "giro") && Math.random() < 0.7)
      this.particulas.emitir(j.pos.x, j.pos.y + 0.15, j.pos.z, { n: 2, color: [0xffb3d6, 0xffffff, 0xfff07a, 0xc9b8ff], vel: 3, arriba: 3.2, tam: 0.2, vida: 0.9, gravedad: 5, radio: 0.5 });

    // ¿se cayó al vacío? ¿o al río?
    if (j.pos.y < j.ultimoSueloY - 14 && !this.terminado && !j.volando) this.caida();
    else if (this.tierra && !this.terminado && !j.volando) {
      const agua = this.tierra.aguaEn(j.pos.x, j.pos.z);
      if (agua != null && j.pos.y < agua - 0.2) {
        const lava = tema.cascada === "lava";
        this.particulas.emitir(j.pos.x, agua, j.pos.z, { n: 30, color: lava ? [0xffc04a, 0xff7a2a] : [0xffffff, 0xbfeaff, 0x8fd6ff], vel: 5, arriba: 6, tam: 0.4, vida: 0.7, gravedad: 12 });
        this.ondas.lanzar(j.pos.x, agua + 0.05, j.pos.z, 2.2, 0xffffff, 0.4);
        this.caida();
      }
    }

    this.cinnabot.animar(dt, { ...j.pose(), mirar: this.loInteresante() }, j.pos, j.dir);
    // estrellitas dando vueltas sobre la cabeza mientras está mareado
    if (this.cinnabot.mareado && Math.random() < 0.5) {
      const a = this.t * 7;
      this.particulas.emitir(j.pos.x + Math.cos(a) * 0.5, j.pos.y + 1.75, j.pos.z + Math.sin(a) * 0.5, { n: 1, color: [0xffe066, 0xffffff], vel: 0.1, arriba: 0, tam: 0.22, vida: 0.25, gravedad: 0 });
    }
    // deslizándose (de panza o en tobogán): estela de polvo
    if ((j.estado === "panza" || j.estado === "tobogan") && j.enSuelo && j.rapidez > 2 && Math.random() < 0.7)
      this.particulas.emitir(j.pos.x, j.pos.y + 0.1, j.pos.z, { n: 2, color: [0xffffff, 0xeef0ff], vel: 1.2, arriba: 0.8, tam: 0.35, vida: 0.4, gravedad: 0, radio: 0.3 });
    // a toda carrera, polvito al correr
    if (j.estado === "corre" && j.rapidez > 7.2 && j.tEstado > 1.4 && Math.random() < 0.35) this.particulas.emitir(j.pos.x, j.pos.y + 0.08, j.pos.z, { n: 1, color: 0xffffff, vel: 0.6, arriba: 0.6, tam: 0.35, vida: 0.35, gravedad: 0, radio: 0.2 });
    // empujando una pared: resoplidos
    if (j.estado === "empuja" && Math.random() < 0.06) this.particulas.emitir(j.pos.x, j.pos.y + 1.3, j.pos.z, { n: 2, color: 0xffffff, vel: 0.6, arriba: 0.8, tam: 0.3, vida: 0.5, gravedad: -0.5 });
    // al resbalar por la pared, polvito
    if (j.estado === "pared" && Math.random() < 0.4) this.particulas.emitir(j.pos.x, j.pos.y + 0.5, j.pos.z, { n: 1, color: [0xffffff, 0xe8e0dc], vel: 0.4, arriba: 0.6, tam: 0.3, vida: 0.4, gravedad: -1 });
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
    for (const e of this.enemigos)
      if (e.activo && e.alcanza(a)) {
        e.recibir(a, this);
        if (a.tipo !== "planeo") this.impacto(e.x, e.y + e.altura * 0.55, e.z, true);
      }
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
    for (const r of this.rocas) {
      if (r.rota || !alcance(r.x, r.y, r.z, r.radio)) continue;
      const clave = `roca-${a.id}`;
      if ((r as unknown as Record<string, boolean>)[clave]) continue;
      (r as unknown as Record<string, boolean>)[clave] = true;
      this.golpearRoca(r, a.tipo === "bomba" ? 3 : a.fuerte || a.tipo === "giro" ? 2 : 1);
    }
    for (const jl of [...this.jaulas, ...(this.amigo ? [this.amigo] : [])]) {
      if (jl.rota || !alcance(jl.x, jl.y, jl.z, jl.radio)) continue;
      const clave = `jaula-${a.id}`;
      if ((jl as unknown as Record<string, boolean>)[clave]) continue;
      (jl as unknown as Record<string, boolean>)[clave] = true;
      this.golpearJaula(jl);
    }
    for (const c of this.casas) {
      if (c.bamboleo > 0.3 || Math.hypot(a.x - c.x, a.z - c.z) > a.radio + 1.75 || a.y < c.y - 0.5 || a.y > c.y + 3.5) continue;
      c.bamboleo = 1;
      this.sonido.tocar("rebote");
      this.particulas.emitir(c.x, c.y + 3.8, c.z, { n: 10, color: [0xffe08a, 0xffffff], vel: 2.5, arriba: 3, tam: 0.3, vida: 0.6, gravedad: 6 });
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
    if (c.tnt) {
      // la TNT golpeada (o alcanzada por otra explosión) revienta enseguida
      c.cuenta = c.cuenta > 0 ? Math.min(c.cuenta, 0.14) : 0.14;
      return;
    }
    c.romper();
    this.cajaRota(c);
    this.impacto(c.x, c.y + 0.6, c.z, c.grande);
    this.sonido.tocar("caja");
    this.particulas.emitir(c.x, c.y + 0.6, c.z, { n: 22, color: c.grande ? [0xc5b5ff, 0xffffff] : [0xbfe2ff, 0xffffff, 0xffe066], vel: 6, arriba: 4, tam: 0.35, vida: 0.6, gravedad: 14 });
    if (c.monedas) this.soltarMonedas(c.x, c.y + 0.8, c.z, c.monedas);
    if (c.corazon) this.agregarCorazon(c.x, c.y, c.z);
  }

  /** Otra caja rota: si eran todas, premio (como la gema de Crash). */
  private cajaRota(c: Caja) {
    this.cajasRotas++;
    if (this.cajasRotas === this.cajas.length && this.cajas.length >= 3) {
      this.textos.mostrar("¡Todas las cajas!", c.x, c.y + 3, c.z, "#ffb13a", 1.1);
      this.sonido.tocar("mision");
      this.soltarMonedas(c.x, c.y + 1.5, c.z, 10);
      this.particulas.emitir(c.x, c.y + 1.5, c.z, { n: 40, color: [0xffd54a, 0xffffff, 0xff9fd0], vel: 7, arriba: 6, tam: 0.4, vida: 0.9, gravedad: 10 });
    }
  }

  /** ¡Pum! La caja TNT revienta: daña todo alrededor (también a Cinnabot) y hace explotar a las vecinas. */
  private explotar(c: Caja) {
    if (!c.activa) return;
    c.romper();
    this.cajaRota(c);
    const x = c.x,
      y = c.y + 0.55,
      z = c.z;
    this.sonido.tocar("explosion");
    this.sacudir(0.9);
    this.pausaGolpe(0.06);
    this.particulas.emitir(x, y, z, { n: 1, color: 0xfff3c4, vel: 0, arriba: 0, tam: 5, vida: 0.15, gravedad: 0 });
    this.particulas.emitir(x, y, z, { n: 40, color: [0xffd54a, 0xff7a2a, 0xff4a2a, 0xffffff], vel: 9, arriba: 5, tam: 0.55, vida: 0.6, gravedad: 6 });
    this.particulas.emitir(x, y + 0.5, z, { n: 18, color: [0x8a8090, 0xb7aeb9, 0x6f6676], vel: 3, arriba: 3, tam: 1, vida: 1.2, gravedad: -1.5 });
    this.ondas.lanzar(x, y - 0.4, z, 3.6, 0xffb13a, 0.45);
    const j = this.jugador;
    if (Math.hypot(j.pos.x - x, j.pos.y + 0.6 - y, j.pos.z - z) < 2.9 && j.herir({ x, z })) j.vel.y = 12.5;
    this.aplicarAtaque({ tipo: "bomba", x, y: y - 0.3, z, radio: 3, id: -Math.floor(Math.random() * 1e9) });
  }

  /** Un golpe a una roca de oro: salta un pedazo y una moneda; al final revienta en oro. */
  private golpearRoca(r: RocaOro, dano: number) {
    const { pedazos, rota } = r.golpear(dano);
    const j = this.jugador;
    const cy = r.y + r.radio * 0.9;
    this.sonido.tocar(rota ? "rocaRota" : "roca", 1 + r.dano * 0.7);
    this.impacto(r.x, cy, r.z, true);
    this.pausaGolpe(rota ? 0.09 : 0.045);
    for (const pz of pedazos) {
      let dx = pz.getWorldPosition(new THREE.Vector3()).x - j.pos.x,
        dz = pz.getWorldPosition(new THREE.Vector3()).z - j.pos.z;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      const f = rota ? 4 + Math.random() * 3 : 3 + Math.random() * 2;
      this.escombros.lanzar(pz, new THREE.Vector3(dx * f + (Math.random() - 0.5) * 3, 5 + Math.random() * 5, dz * f + (Math.random() - 0.5) * 3), 1.4 + Math.random() * 0.8);
    }
    this.particulas.emitir(r.x, cy, r.z, { n: rota ? 26 : 8, color: [0xb7aeb9, 0x9d8fa6, 0xe8e0dc], vel: rota ? 6 : 3, arriba: 3, tam: rota ? 0.7 : 0.45, vida: 0.7, gravedad: 4 });
    this.particulas.emitir(r.x, cy, r.z, { n: rota ? 30 : 6, color: [0xffd54a, 0xffe680, 0xffffff], vel: rota ? 7 : 4, arriba: 4, tam: 0.3, vida: 0.7, gravedad: 9 });
    if (!rota) {
      this.soltarMonedas(r.x, r.y + r.radio * 1.6, r.z, 1);
      return;
    }
    this.rocasRotas++;
    this.sacudir(0.5);
    this.soltarMonedas(r.x, r.y + 1, r.z, r.def.grande ? 8 : 4);
    this.textos.mostrar("¡Oro!", r.x, r.y + r.radio * 2 + 1, r.z, "#ffc21a", 1);
    if (r.def.guarda === "corazon") this.agregarCorazon(r.x, r.y, r.z);
    if (r.def.guarda === "cristal") {
      const i = this.cristales.findIndex((k, n) => this.nivel.cristales[n].oculto === "roca" && !k.visible && Math.hypot(k.x - r.x, k.z - r.z) < 2.5);
      if (i >= 0) {
        this.cristales[i].aparecer();
        this.sonido.tocar("cristal");
      }
    }
  }

  /** Las cuestas con bolas de granizo: avisan, bajan rodando y hieren a Cinnabot si lo pillan. */
  private actualizarRodaderos(dt: number) {
    const j = this.jugador;
    for (const r of this.rodaderos) {
      r.actualizar(
        dt,
        (p) => {
          // la cima retumba antes de soltar la bola
          const d = Math.hypot(j.pos.x - p.x, j.pos.z - p.z);
          if (d < 45) {
            this.sonido.tocar("retumbo");
            this.sacudir(Math.max(0.08, 0.3 - d / 200));
          }
          this.particulas.emitir(p.x, p.y + 0.5, p.z, { n: 14, color: [0xffffff, 0xd8ecff], vel: 3, arriba: 2, tam: 0.6, vida: 0.8, gravedad: 2, radio: 1.2 });
        },
        (p) => {
          this.particulas.emitir(p.x, p.y, p.z, { n: 30, color: [0xffffff, 0xd8ecff, 0xa8d4ff], vel: 7, arriba: 5, tam: 0.5, vida: 0.8, gravedad: 14 });
          if (Math.hypot(j.pos.x - p.x, j.pos.z - p.z) < 30) this.sonido.tocar("caja");
        },
      );
      for (const b of r.bolas) {
        const q = b.g.position;
        if (Math.hypot(q.x - j.pos.x, q.y - (j.pos.y + 0.65), q.z - j.pos.z) < r.radio + 0.45 && j.herir({ x: q.x, z: q.z })) j.vel.y = 9;
        // aplasta enemigos y rompe cajas a su paso
        for (const e of this.enemigos) if (e.activo && Math.hypot(e.x - q.x, e.z - q.z) < r.radio + 0.5) e.recibir({ tipo: "bomba", x: q.x, y: q.y, z: q.z, radio: r.radio, id: -1 }, this);
        for (const c of this.cajas) if (c.activa && Math.hypot(c.x - q.x, c.z - q.z) < r.radio + 0.5) this.romperCaja(c);
      }
    }
  }

  /* ============================ misiones (como en Kirby) ============================ */
  private armarMisiones() {
    const n = this.nivel;
    const m = this.misiones;
    // la visita a Cinnaria no tiene misiones
    if (n.cinnaria) return;
    m.push({ id: "meta", texto: n.amigo ? `Rescata a ${n.amigo.nombre}` : "Llega a la Puerta Estrella", secreta: false, hecha: () => this.terminado, avisada: true });
    if (this.cristales.length) m.push({ id: "cristales", texto: `Junta los ${this.cristales.length} cristales`, secreta: false, hecha: () => this.cristalesTomados.every(Boolean), avisada: false });
    if (this.jaulas.length) m.push({ id: "nubotines", texto: `Rescata a los ${this.jaulas.length} Nubotines`, secreta: false, hecha: () => this.rescatados.every(Boolean), avisada: false });
    if (this.cajas.length >= 3) m.push({ id: "cajas", texto: `Rompe las ${this.cajas.length} cajas`, secreta: true, hecha: () => this.cajasRotas >= this.cajas.length, avisada: false });
    if (this.rocas.length >= 2) m.push({ id: "rocas", texto: `Rompe las ${this.rocas.length} rocas de oro`, secreta: true, hecha: () => this.rocasRotas >= this.rocas.length, avisada: false });
    const meta = Math.floor((n.monedas.length * 0.75) / 10) * 10;
    if (meta >= 40) m.push({ id: "monedas", texto: `Junta ${meta} monedas`, secreta: false, hecha: () => this.monedasN >= meta, avisada: false });
    m.push({ id: "sindano", texto: "Llega al final sin que te hieran", secreta: true, hecha: () => this.terminado && !this.herido, avisada: true });
  }
  private revisarMisiones(dt: number) {
    this.tMisiones -= dt;
    if (this.tMisiones > 0 || this.terminado) return;
    this.tMisiones = 0.4;
    for (const mi of this.misiones) {
      if (mi.avisada || !mi.hecha()) continue;
      mi.avisada = true;
      this.sonido.tocar("mision");
      this.ui.aviso("¡Misión cumplida!", mi.texto, "info");
    }
  }
  /** Las misiones al terminar, y las que ya se habían cumplido antes (se guardan en el navegador). */
  private misionesFinales(): MisionResumen[] {
    const clave = `reino:misiones:${this.nivel.nombre}`;
    let antes: string[] = [];
    try {
      antes = JSON.parse(localStorage.getItem(clave) ?? "[]");
    } catch {
      antes = [];
    }
    const hechas = this.misiones.filter((m) => m.hecha()).map((m) => m.id);
    try {
      localStorage.setItem(clave, JSON.stringify([...new Set([...antes, ...hechas])]));
    } catch {
      /* sin almacenamiento */
    }
    return this.misiones.map((m) => ({ texto: m.texto, hecha: m.hecha() || antes.includes(m.id), nueva: m.hecha() && !antes.includes(m.id), secreta: m.secreta && !m.hecha() && !antes.includes(m.id) }));
  }

  private golpearJaula(jl: Jaula) {
    this.impacto(jl.x, jl.y + 0.8, jl.z);
    if (jl.cerrada) {
      jl.golpear();
      this.sonido.tocar("pisoton");
      this.ui.aviso("Está cerrada", `El candado de ${this.nivel.arena?.jefe ?? "el Barón"} no se rompe… ¡derrótalo primero!`, "info");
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
    // queda guardado: en Cinnaria se ve pasear
    guardarNubotin(this.nivel.nombre, jl.nombre);
    const n = this.rescatados.filter(Boolean).length;
    this.ui.aviso(`¡${jl.nombre} rescatado!`, `Nubotines: ${n} de ${this.jaulas.length}`, "nubotin");
    this.emitirHud(true);
  }

  /** Llegó a la Puerta Estrella: termina el nivel (sin amigo que rescatar). */
  private llegarMeta() {
    if (this.terminado) return;
    this.terminado = true;
    // en Cinnaria, la Puerta Estrella devuelve a la aventura (sin resumen)
    if (this.visita) {
      this.jugador.quieto = true;
      this.meta?.cruzar();
      this.sonido.tocar("rescate");
      this.ui.fundido();
      this.pendienteFin = true;
      setTimeout(() => this.ui.fin(this.resumen()), 600);
      return;
    }
    this.sonido.cancion("victoria");
    this.sonido.tocar("rescate");
    this.escenaFinal = 0;
    this.jugador.quieto = true;
    this.meta?.cruzar();
    const m = this.nivel.puerta!;
    this.particulas.emitir(m.x, m.y + 2, m.z, { n: 60, color: [0xffffff, 0xfff27a, 0xff9fd0, 0x9ef0ff], vel: 8, arriba: 5, tam: 0.45, vida: 1 });
    this.textos.mostrar("¡META!", m.x, m.y + 4.5, m.z, "#ff7fb0", 1.4);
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
    if (!a) {
      // nivel con meta: Cinnabot celebra y aparece el resumen
      if (antes < 0.2 && t >= 0.2) this.cinnabot.expresar("celebra", 3);
      if (antes < 3.4 && t >= 3.4 && !this.pendienteFin) {
        this.pendienteFin = true;
        this.ui.fin(this.resumen());
      }
      return;
    }
    // Cinnabot mira a Copito
    j.dir = Math.atan2(a.x - j.pos.x, a.z - j.pos.z);
    const lineas = this.nivel.final ?? ["¡Cinnabot! ¡Sabía que vendrías a buscarme!", "El Barón Granizo se llevó a los demás a su Fortaleza Tormenta…", "¡Vamos juntos! Yo te sigo."];
    const nombre = this.nivel.amigo?.nombre ?? "";
    if (antes < 0.3 && t >= 0.3) this.ui.dialogo(nombre, lineas[0]);
    if (antes < 3.2 && t >= 3.2) {
      this.cinnabot.expresar("celebra", 2.5);
      this.sonido.tocar("cristal");
      this.ui.dialogo(nombre, lineas[1]);
    }
    if (antes < 7 && t >= 7) {
      this.cinnabot.expresar("feliz", 3);
      this.ui.dialogo(nombre, lineas[2]);
    }
    if (antes < 10.2 && t >= 10.2 && !this.pendienteFin) {
      this.pendienteFin = true;
      this.ui.fin(this.resumen());
    }
  }

  resumen(): Resumen {
    return {
      misiones: this.terminado ? this.misionesFinales() : undefined,
      monedas: this.monedasN,
      cristales: this.cristalesTomados.filter(Boolean).length,
      totalCristales: this.cristales.length,
      nubotines: this.rescatados.filter(Boolean).length,
      totalNubotines: this.jaulas.length,
      tiempo: this.tiempo,
      amigo: this.nivel.amigo?.nombre,
    };
  }

  /* ============================ enemigos ============================ */
  private actualizarEnemigos(dt: number) {
    const j = this.jugador;
    // despertar al jefe al entrar a la arena
    const ar = this.nivel.arena;
    if (ar && this.jefe && !this.jefe.despierto && Math.hypot(j.pos.x - ar.x, j.pos.z - ar.z) < ar.radio - 1.5 && Math.abs(j.pos.y - ar.y) < 2 && j.enSuelo) {
      this.jefe.despertar(this);
      this.sonido.cancion("jefe");
      this.ui.aviso(ar.jefe, this.nivel.amigo ? `¡El guardián de ${this.nivel.amigo.nombre} despertó!` : "¡El guardián despertó!", "info");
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
        // queda guardado: cada cristal nuevo cuenta para la Máquina de la Suerte de Cinnaria
        const paraLaMaquina = guardarCristal(this.nivel.nombre, i);
        this.celebrando = 1.7;
        this.cinnabot.expresar("celebra", 2.2);
        this.sonido.tocar("cristal");
        this.particulas.emitir(c.x, py, c.z, { n: 50, color: [0xff9fd0, 0xfff07a, 0x9ef0ff, 0xb9a2ff, 0xffffff], vel: 8, arriba: 5, tam: 0.45, vida: 1.1 });
        this.ondas.lanzar(j.pos.x, j.pos.y, j.pos.z, 3.5, 0xffe7ff, 0.7);
        const n = this.cristalesTomados.filter(Boolean).length;
        this.ui.aviso("¡Cristal Arcoíris!", `${c.nombre} · ${n} de ${this.cristales.length}${paraLaMaquina ? " · +1 💎 para la Máquina de la Suerte" : ""}`, "cristal");
        this.emitirHud(true);
      }
    });
    // jaulas
    for (const jl of this.jaulas) jl.actualizar(dt, this.t);
    this.amigo?.actualizar(dt, this.t);
    // la meta
    if (this.meta) {
      this.meta.actualizar(dt, this.t);
      const m = this.nivel.puerta!;
      if (!this.terminado && Math.hypot(m.x - j.pos.x, m.z - j.pos.z) < 1.6 && j.pos.y > m.y - 0.5 && j.pos.y < m.y + 3.5) this.llegarMeta();
    }
    if (this.amigo && this.amigo.rota && this.escenaFinal >= 0) {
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
        const r = puntoDeBandera(b, this.nivel.plataformas);
        this.checkpoint.set(r.x, r.y, r.z);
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
      // el letrero que estás leyendo da un saltito de resorte
      const meta = l.def === this.letreroActual ? 1.12 : 1;
      const v = (l.grupo.userData.v ?? 0) + ((meta - l.grupo.scale.y) * 180 - (l.grupo.userData.v ?? 0) * 12) * dt;
      l.grupo.userData.v = v;
      l.grupo.scale.y += v * dt;
      l.grupo.scale.x = l.grupo.scale.z = 1 + (1 - l.grupo.scale.y) * 0.5 + (meta - 1) * 0.5;
    }
    // en Cinnaria, los amigos (y los «?») también cuentan algo al acercarse, y la máquina dice cómo jugar
    const amigo = this.visita?.cercano(j.pos.x, j.pos.y, j.pos.z, Math.min(dMin, 2.2));
    if (amigo) cerca = amigo.def;
    if (this.maquina && !this.enMaquina && this.cercaDeMaquina()) cerca = this.cartelMaquina();
    if (cerca !== this.letreroActual) {
      if (cerca) {
        const l = this.letreros.find((k) => k.def === cerca);
        if (l) l.grupo.userData.v = 4;
      }
      this.letreroActual = cerca;
      this.ui.letrero(cerca);
    }
    // árboles que se bambolean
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
    for (const jl of [...this.jaulas, ...(this.amigo ? [this.amigo] : [])]) if (!jl.rota) cands.push({ p: new THREE.Vector3(jl.x, jl.y + 0.8, jl.z) });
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

  /** Un cristal escondido aparece en (x, y, z) con festejo. */
  private revelarCristal(i: number, x: number, y: number, z: number, titulo: string) {
    const c = this.cristales[i];
    if (!c || c.visible) return;
    c.x = x;
    c.y = y;
    c.z = z;
    c.aparecer();
    this.sonido.tocar("cristal");
    this.particulas.emitir(x, y + 1, z, { n: 40, color: [0xff8fab, 0xffc46b, 0xfff07a, 0x8ee6a8, 0x7cc8ff, 0xb9a2ff], vel: 6, arriba: 5, tam: 0.35, vida: 1 });
    this.ui.aviso(titulo, "¡Apareció un Cristal Arcoíris!", "cristal");
  }

  /** Minijuegos: el arco de fútbol y las baldosas musicales. */
  private actualizarMinijuegos(dt: number) {
    const j = this.jugador;
    for (const a of this.arcos) {
      a.obj.actualizar(dt);
      if (a.obj.hecho) continue;
      for (const p of this.pelotas)
        if (a.obj.adentro(p.p)) {
          a.obj.festejar();
          this.textos.mostrar("¡GOOOL!", a.obj.x, a.obj.y + 3, a.obj.z, "#ff6fae", 1.3);
          this.sacudir(0.3);
          this.revelarCristal(a.cristal, a.obj.x - Math.sin(a.obj.giro) * -2.5, a.obj.y + 0.4, a.obj.z - Math.cos(a.obj.giro) * -2.5, "¡Gol!");
          break;
        }
    }
    for (const b of this.baldosas) {
      b.obj.actualizar(dt);
      b.t += dt;
      const aca = j.enSuelo && Math.abs(j.pos.y - b.obj.y) < 0.6 ? b.obj.cual(j.pos.x, j.pos.z) : -1;
      const nueva = aca >= 0 && aca !== b.pisada;
      b.pisada = aca;
      if (b.fase === "espera") {
        if (nueva && b.t > 1) {
          // empieza: ronda 1 (3 notas), luego 4 y 5
          b.ronda = 0;
          b.seq = Array.from({ length: 5 }, () => Math.floor(Math.random() * 4));
          b.fase = "muestra";
          b.t = -0.6;
          b.i = 0;
          this.textos.mostrar("¡Mira!", b.obj.x, b.obj.y + 2.6, b.obj.z, "#6f8cff", 0.9);
        }
      } else if (b.fase === "muestra") {
        const largo = 3 + b.ronda;
        const k = Math.floor(b.t / 0.6);
        if (b.t >= 0 && k >= b.i && b.i < largo) {
          b.obj.encender(b.seq[b.i]);
          this.sonido.tocar("nota", [1, 1.26, 1.5, 2][b.seq[b.i]]);
          b.i++;
        }
        if (b.t > largo * 0.6 + 0.3) {
          b.fase = "turno";
          b.i = 0;
          this.textos.mostrar("¡Tu turno!", b.obj.x, b.obj.y + 2.6, b.obj.z, "#ff6fae", 0.9);
        }
      } else if (b.fase === "turno" && nueva) {
        b.obj.encender(aca);
        if (aca === b.seq[b.i]) {
          this.sonido.tocar("nota", [1, 1.26, 1.5, 2][aca]);
          b.i++;
          if (b.i >= 3 + b.ronda) {
            b.ronda++;
            if (b.ronda >= 3) {
              b.fase = "hecho";
              this.textos.mostrar("¡Perfecto!", b.obj.x, b.obj.y + 2.6, b.obj.z, "#ffb21a", 1.1);
              for (let i = 0; i < 4; i++) b.obj.encender(i);
              this.revelarCristal(b.cristal, b.obj.x, b.obj.y + 0.4, b.obj.z, "¡Baldosas musicales!");
            } else {
              b.fase = "muestra";
              b.t = -0.9;
              b.i = 0;
              this.textos.mostrar(`¡Bien! Ronda ${b.ronda + 1}`, b.obj.x, b.obj.y + 2.6, b.obj.z, "#7fdc7a", 0.8);
            }
          }
        } else {
          this.sonido.tocar("error");
          this.textos.mostrar("¡Uy! Otra vez", b.obj.x, b.obj.y + 2.6, b.obj.z, "#ff6f6f", 0.8);
          b.fase = "espera";
          b.t = 0;
        }
      }
    }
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
      // (en Cinnaria el cañón del palacio está en una escalera: se llega desde más abajo)
      if (Math.hypot(j.pos.x - o.x, j.pos.z - o.z) > 0.85 || j.pos.y < o.y - (this.visita ? 1.3 : 0.3) || j.pos.y > o.y + 2 || j.vel.y > 1) continue;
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
    // en Cinnaria no se pierden vidas: vuelve a la plaza
    if (this.visita) {
      this.reaparecer();
      return;
    }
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
    if (this.jefe && this.jefe.despierto && this.jefe.vivo && this.jefe.vida > 0) {
      this.jefe.reiniciar(this);
      this.ui.jefeFin();
      this.sonido.cancion("aventura");
    }
    this.camY = c.y;
    this.camFoco.set(c.x, c.y, c.z);
    this.emitirHud(true);
  }

  /* ============================ ambiente y cámara ============================ */
  /* ============================ Máquina de la Suerte (Cinnaria) ============================ */
  private armarMaquina(juntados: number) {
    this.billetera = new Billetera(juntados);
    const b = this.billetera;
    const m = new MaquinaPlaza();
    const p = lugar(LUGARES_CINNARIA.maquina);
    m.grupo.position.set(p.x, p.y, p.z);
    this.escena.add(m.grupo);
    this.maquina = m;
    // la pantalla de la garra (su propia escena, con la vista dentro de la máquina)
    this.pantalla = new PantallaGarra(
      {
        sonido: (n, k) => this.sonido.tocar(n, k),
        aviso: (t) => this.panelMaq?.mensaje(t),
        premio: (rareza) => {
          const pr = premioDe(rareza, b, Math.random(), Math.random());
          const r = b.ganar(pr.id);
          this.panelMaq?.premio(pr, r);
        },
        fallo: (casi) => {
          b.fallar();
          this.panelMaq?.mensaje(casi ? "¡Uy, casi!" : "¡Se escapó!", b.fallos >= 2 ? "La máquina te tiene cariño: el próximo tiro agarra seguro" : "¡Inténtalo otra vez!");
        },
      },
      { esferas: this.liviano ? 110 : 150, sombras: !this.liviano },
    );
    if (typeof document !== "undefined") {
      const raiz = document.getElementById("juego") ?? document.body;
      this.panelMaq = new PanelMaquina(raiz, b, {
        canjear: () => {
          if (!b.canjear()) return;
          this.sonido.tocar("cristal");
          this.panelMaq?.mensaje("¡Una ficha!", `${CRISTALES_POR_FICHA} 💎 → 1 🪙`);
        },
        jugar: () => this.tirarMaquina(),
        salir: () => this.salirMaquina(),
        cerrarPremio: () => this.pantalla?.cerrarPremio(),
      });
    }
  }
  private tirarMaquina() {
    const m = this.pantalla,
      b = this.billetera;
    if (!m || !b || m.ocupada) return;
    if (!b.usarFicha()) {
      this.sonido.tocar("error");
      this.panelMaq?.mensaje("Sin fichas", b.cristales >= CRISTALES_POR_FICHA ? `Canjea ${CRISTALES_POR_FICHA} cristales por una` : `Junta ${b.faltan} cristales más en los niveles`);
      return;
    }
    m.fallos = b.fallos;
    m.empezar();
  }
  private cercaDeMaquina() {
    if (!this.maquina) return false;
    const f = this.maquina.frente();
    const j = this.jugador.pos;
    return Math.hypot(f.x - j.x, f.z - j.z) < 1.5 && Math.abs(f.y - j.y) < 1;
  }
  /** El letrero de la máquina (se rehace si cambian los cristales o las fichas). */
  private cartelMaquina(): LetreroDef {
    const b = this.billetera!;
    const f = this.maquina!.frente();
    const texto = `Tienes ${b.cristales} 💎 y ${b.fichas} 🪙. Cada ${CRISTALES_POR_FICHA} cristales, una ficha; cada ficha, un tiro de la garra.`;
    if (!this.cartelMaq || this.cartelMaq.texto !== texto) this.cartelMaq = { x: f.x, y: f.y, z: f.z, titulo: "Máquina de la Suerte", texto, teclas: ["E = jugar"] };
    return this.cartelMaq;
  }
  /** Se abre la pantalla de la garra. */
  private entrarMaquina() {
    if (!this.maquina || !this.pantalla || this.enMaquina) return;
    this.enMaquina = true;
    this.maquina.activa = true;
    const j = this.jugador;
    const f = this.maquina.frente();
    j.colocar(f.x, f.y, f.z, Math.PI);
    j.quieto = true;
    this.letreroActual = null;
    this.ui.letrero(null);
    this.ui.fundido();
    document.getElementById("juego")?.classList.add("en-garra");
    const w = this.lienzo.clientWidth || window.innerWidth,
      h = this.lienzo.clientHeight || window.innerHeight;
    this.pantalla.ajustar(w / h);
    this.panelMaq?.mostrar();
    this.maqAntes = { boton: true, agacha: true, pausa: true };
    this.sonido.tocar("moneda", 1.4);
  }
  /** Atrás (Esc): si la pantalla de la garra está abierta, cierra lo de encima o sale. true si la usó. */
  atrasMaquina(): boolean {
    if (!this.enMaquina) return false;
    if (this.panelMaq?.conColeccion) this.panelMaq.cerrarColeccion();
    else if (this.panelMaq?.conPremio) this.panelMaq.cerrarPremio();
    else this.salirMaquina();
    return true;
  }
  private salirMaquina() {
    if (!this.maquina || !this.pantalla || this.pantalla.ocupada) return;
    this.enMaquina = false;
    this.maquina.activa = false;
    this.jugador.quieto = false;
    this.panelMaq?.ocultar();
    this.ui.fundido();
    document.getElementById("juego")?.classList.remove("en-garra");
  }
  private actualizarMaquina(dt: number, m0: Mandos) {
    const pant = this.pantalla!;
    const panel = this.panelMaq;
    const tapado = panel?.tapado ?? false;
    const boton = m0.salto || m0.golpe;
    const recien = boton && !this.maqAntes.boton;
    if (panel?.conPremio && recien) panel.cerrarPremio();
    else if (panel?.conColeccion && ((m0.agacha && !this.maqAntes.agacha) || recien)) panel.cerrarColeccion();
    else if (!tapado && pant.fase === "libre") {
      if (recien) this.tirarMaquina();
      else if (m0.agacha && !this.maqAntes.agacha) this.salirMaquina();
    }
    this.maqAntes = { boton, agacha: m0.agacha, pausa: m0.pausa };
    // la palanca de la pantalla y el teclado se suman
    const x = THREE.MathUtils.clamp(m0.x + (panel?.palanca.x ?? 0), -1, 1),
      z = THREE.MathUtils.clamp(m0.z + (panel?.palanca.z ?? 0), -1, 1);
    const aprieta = (panel?.consumirBoton() ?? false) || (pant.fase === "mueve" && recien);
    pant.actualizar(dt, tapado ? 0 : x, tapado ? 0 : z, !tapado && aprieta);
    panel?.actualizar(pant.fase, pant.resta, this.entradaTactil());
    if (!this.enMaquina) return;
    this.maquina?.actualizar(dt);
    this.renderer.setRenderTarget(null);
    this.renderer.render(pant.escena, pant.camara);
  }
  /** ¿Se está jugando con el dedo? (para las ayudas de la pantalla de la garra) */
  private entradaTactil() {
    return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  }

  private actualizarAmbiente(dt: number) {
    this.nubesSuaves.actualizar(dt, this.camara, this.escena);
    for (const c of this.neblinas) c.actualizar(this.t, this.modoTitulo ? this.jugador.pos : this.camFoco, this.escena);
    HaloNeblina.actualizarTodos(this.t, this.escena);
    for (const h of this.halos) h.actualizar(dt);
    this.mallaTierra?.actualizar(dt);
    for (const c of this.cascadas) {
      c.actualizar(dt);
      if (this.liviano || Math.hypot(c.arriba.x - this.camFoco.x, c.arriba.z - this.camFoco.z) > 40) continue;
      // espuma arriba y bruma abajo
      if (Math.random() < 0.6) this.particulas.emitir(c.arriba.x, c.arriba.y, c.arriba.z, { n: 1, color: tema.cascada === "lava" ? [0xffc04a, 0xff7a2a] : [0xffffff, 0xe8f6ff], vel: 0.8, arriba: 0.4, tam: 0.3, vida: 0.5, gravedad: 3, radio: 0.5 });
      if (Math.random() < 0.25) this.particulas.emitir(c.abajo.x, c.abajo.y, c.abajo.z, { n: 1, color: [0xffffff, 0xeaf6ff], vel: 0.6, arriba: 0.3, tam: 1.2, vida: 1.6, gravedad: -0.1, radio: 1 });
    }
    // lo que flota en el aire según el tema: pétalos, hojas de otoño o luciérnagas
    if (!this.liviano) {
      const f = this.modoTitulo ? this.jugador.pos : this.camFoco;
      if (tema.ambiente === "petalos" && Math.random() < 0.12)
        this.particulas.emitir(f.x - 14 + Math.random() * 6, f.y + 2 + Math.random() * 5, f.z + (Math.random() - 0.5) * 20, { n: 1, color: [0xff9cc8, 0xffb8d8, 0xffd2e6], vel: 0.3, arriba: -0.2, tam: 0.2, vida: 7, gravedad: 0.05, viento: 2.2 });
      else if (tema.ambiente === "hojas" && Math.random() < 0.3)
        this.particulas.emitir(f.x - 14 + Math.random() * 8, f.y + 3 + Math.random() * 6, f.z + (Math.random() - 0.5) * 22, { n: 1, color: [0xff9a52, 0xffc94a, 0xe8604c, 0xd9a84a], vel: 0.3, arriba: -0.6, tam: 0.3, vida: 7, gravedad: 0.12, viento: 2.8 });
      else if (tema.ambiente === "nieve" && Math.random() < 0.9)
        this.particulas.emitir(f.x + (Math.random() - 0.5) * 34, f.y + 6 + Math.random() * 6, f.z + (Math.random() - 0.5) * 26, { n: 1, color: [0xffffff, 0xf2f8ff, 0xe6f2ff], vel: 0.25, arriba: -1.1, tam: 0.14 + Math.random() * 0.12, vida: 6, gravedad: 0.02, viento: 0.9 });
      else if (tema.ambiente === "brasas" && Math.random() < 0.6)
        this.particulas.emitir(f.x + (Math.random() - 0.5) * 30, f.y - 3 + Math.random() * 3, f.z + (Math.random() - 0.5) * 22, { n: 1, color: [0xff8a3a, 0xffc04a, 0xff5a2a], vel: 0.4, arriba: 1.6, tam: 0.12 + Math.random() * 0.1, vida: 4, gravedad: -0.1, viento: 0.6 });
      else if (tema.ambiente === "estrellas" && Math.random() < 0.6)
        this.particulas.emitir(f.x + (Math.random() - 0.5) * 30, f.y + Math.random() * 6, f.z + (Math.random() - 0.5) * 24, { n: 1, color: [0xfff6c0, 0x9ae8ff, 0xffb8f0, 0xffffff], vel: 0.15, arriba: 0.15, tam: 0.18, vida: 2.5, gravedad: -0.02 });
      else if (tema.ambiente === "chispas" && Math.random() < 0.45)
        this.particulas.emitir(f.x + (Math.random() - 0.5) * 30, f.y + Math.random() * 5, f.z + (Math.random() - 0.5) * 22, { n: 1, color: [0xff9ab8, 0xffd07a, 0x9ae8a6, 0x8fd3ff, 0xc8a8ff], vel: 0.2, arriba: 0.3, tam: 0.16, vida: 3, gravedad: -0.02 });
      else if (tema.ambiente === "luciernagas" && Math.random() < 0.5)
        this.particulas.emitir(f.x + (Math.random() - 0.5) * 26, f.y + 0.4 + Math.random() * 2.5, f.z + (Math.random() - 0.5) * 20, { n: 1, color: [0xfff27a, 0xd8ff8a, 0xffe0a0], vel: 0.3, arriba: 0.1, tam: 0.16, vida: 4, gravedad: -0.02, viento: 0.3 });
    }
    if (tema.fondo === "nubes" && this.fortaleza.actualizar(dt) && !this.modoTitulo && this.jugador.pos.z < -120) this.sonido.tocar("trueno");
    this.decorado?.actualizar(dt, this.t);
    this.visita?.actualizar(
      dt,
      this.t,
      this.jugador.pos,
      (a) => {
        this.textos.mostrar(`¡Hola, Cinnabot!`, a.x, a.y + 2.4, a.z, "#ff7fb0", 0.75);
        this.sonido.tocar("nota", 1.2);
      },
      (x, y, z) => this.particulas.emitir(x, y, z, { n: 5, color: [0xff9fd0, 0xffffff, 0xfff07a], vel: 1.5, arriba: 2.5, tam: 0.22, vida: 0.6, gravedad: 3 }),
    );
    (this.cielo.material as THREE.ShaderMaterial).uniforms.tiempo.value = this.t;
    this.pradera.actualizar(this.t, this.jugador.pos);
    for (const c of this.corrientes) c.actualizar(dt, this.modoTitulo ? this.jugador.pos : this.camFoco);
    this.post.tiempo(this.t);
    // polen y brillitos que flotan en el aire (cerca de la cámara)
    if (!this.liviano && Math.random() < 0.9) {
      const f = this.modoTitulo ? this.jugador.pos : this.camFoco;
      const brillito = Math.random() < 0.3;
      this.particulas.emitir(f.x + (Math.random() - 0.5) * 30, f.y + Math.random() * 4, f.z + (Math.random() - 0.5) * 22, {
        n: 1,
        color: brillito ? [0xfff3a8, 0xbff3ff, 0xffffff] : [0xfffbe0, 0xffffff, 0xffe3f3],
        vel: 0.3,
        arriba: brillito ? 0.4 : 0.15,
        tam: brillito ? 0.2 : 0.12,
        vida: brillito ? 2.5 : 4,
        gravedad: -0.03,
      });
    }
    this.animarDecoracion(dt);
    for (let i = this.rayosVivos.length - 1; i >= 0; i--) {
      const r = this.rayosVivos[i];
      r.vida -= dt;
      (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.vida / 0.3) * (0.6 + 0.4 * Math.abs(Math.sin(this.t * 50)));
      if (r.vida <= 0) {
        this.escena.remove(r.m);
        r.m.geometry.dispose();
        (r.m.material as THREE.Material).dispose();
        this.rayosVivos.splice(i, 1);
      }
    }
    this.particulas.actualizar(dt);
    this.ondas.actualizar(dt);
    this.textos.actualizar(dt);
    for (const c of this.canones) c.obj.actualizar(dt, this.t);
  }

  /** Árboles y casitas siempre vivos (también en el título y la cinemática). */
  private animarDecoracion(dt: number) {
    const j = this.jugador;
    for (const a of this.arboles) {
      // al pasar corriendo cerca, el árbol se sacude un poquito
      if (a.bamboleo < 0.15 && j.rapidez > 5 && Math.hypot(a.x - j.pos.x, a.z - j.pos.z) < 1.3 && Math.abs(a.y - j.pos.y) < 1.5) a.bamboleo = 0.35;
      a.bamboleo = Math.max(0, a.bamboleo - dt * 1.6);
      // siempre se mece con el viento; el golpe se suma encima
      const viento = Math.sin(this.t * 1.3 + a.x * 0.4) * 0.035 + Math.sin(this.t * 0.47 + a.z) * 0.02;
      a.grupo.rotation.z = viento + Math.sin(a.bamboleo * 20) * a.bamboleo * 0.12;
      a.grupo.rotation.x = viento * 0.5 + Math.cos(a.bamboleo * 17) * a.bamboleo * 0.08;
      const copa = a.grupo.userData.copa as THREE.Mesh | undefined;
      if (copa) {
        const r = 1 + Math.sin(this.t * 2.1 + a.x) * 0.025 + a.bamboleo * Math.sin(a.bamboleo * 30) * 0.08;
        copa.scale.set(r, 2 - r, r);
      }
      // de vez en cuando se le cae una hojita o un pétalo
      if (!this.liviano && Math.random() < dt * 0.25 && Math.hypot(a.x - this.camFoco.x, a.z - this.camFoco.z) < 22)
        this.particulas.emitir(a.x + (Math.random() - 0.5) * 1.4, a.y + 2.2, a.z + (Math.random() - 0.5) * 1.4, { n: 1, color: [0xffc4e1, 0xc9f2d8, 0xfff0b8], vel: 0.4, arriba: 0.2, tam: 0.22, vida: 3.5, gravedad: 0.35 });
    }
    // casitas: respiran, el copete rebota, sale humito y se sacuden con los golpes
    for (const c of this.casas) {
      c.bamboleo = Math.max(0, c.bamboleo - dt * 1.8);
      const golpe = Math.sin(c.bamboleo * 22) * c.bamboleo;
      const resp = Math.sin(this.t * 1.6 + c.fase) * 0.012;
      c.grupo.scale.set(1 - resp * 0.5 - golpe * 0.06, 1 + resp + golpe * 0.1, 1 - resp * 0.5 - golpe * 0.06);
      const copete = c.grupo.children[2];
      if (copete) copete.position.y = 3.6 + Math.abs(Math.sin(this.t * 2.2 + c.fase)) * 0.12 + golpe * 0.3;
      c.humo -= dt;
      if (c.humo <= 0 && !this.liviano) {
        c.humo = 0.5 + Math.random() * 0.7;
        if (Math.hypot(c.x - this.camFoco.x, c.z - this.camFoco.z) < 26)
          this.particulas.emitir(c.x, c.y + 4, c.z, { n: 1, color: [0xffffff, 0xf3ecff], vel: 0.2, arriba: 0.9, tam: 0.55, vida: 2.4, gravedad: -0.12 });
      }
    }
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
    this.luces.sol.position.set(p.x - 15, p.y + 24, p.z - 3);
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
    const meta = new THREE.Vector3(j.pos.x + this.mirarAdelante.x, this.camY, j.pos.z + this.mirarAdelante.z - (this.camLibre ? 0 : 1));
    // en la pelea, la cámara encuadra a los dos (un poco corrida hacia el jefe)
    if (this.jefe && this.jefe.despierto && this.jefe.vivo) {
      meta.x += (this.jefe.x - meta.x) * 0.3;
      meta.z += (this.jefe.z - meta.z) * 0.3;
    }
    this.camFoco.lerp(meta, 1 - Math.exp(-dt * 6));
    const angosto = this.camara.aspect < 0.8;
    const off = (angosto ? OFFSET_ANGOSTO : OFFSET).clone();
    // Cinnaria: cámara libre (girar, inclinar, acercar); si no se toca un rato, se acomoda detrás de Cinnabot
    const libre = this.camLibre;
    if (libre) {
      libre.actualizar(dt);
      if (libre.quieta > 2.2 && j.enSuelo && j.rapidez > 2.5) {
        let d = j.dir + Math.PI - libre.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        libre.yaw += d * Math.min(1, dt * 0.6);
      }
      this.yaw = libre.yaw;
      const fovL = angosto ? 62 : 52;
      if (Math.abs(this.camara.fov - fovL) > 0.01) {
        this.camara.fov = fovL;
        this.camara.updateProjectionMatrix();
      }
      off.set(0, Math.sin(libre.pitch) * libre.dist, Math.cos(libre.pitch) * libre.dist).applyAxisAngle(new THREE.Vector3(0, 1, 0), libre.yaw);
    }
    // giros suaves: la cámara se asoma hacia donde mira Cinnabot (hasta ±12°) y un poco más si corre
    const corre = Math.min(1, j.rapidez / 7);
    const metaYaw = j.enSuelo || j.estado === "planeo" || j.estado === "vuela" ? -Math.sin(j.dir) * (0.14 + 0.07 * corre) : this.yaw;
    if (!libre) this.yaw += (metaYaw - this.yaw) * (1 - Math.exp(-dt * 1.6));
    // un leve balanceo (como cámara en mano) y apertura del lente con la velocidad
    const vel = j.estado === "largo" || j.estado === "vuela" || j.estado === "rueda" ? 1 : j.estado === "corre" ? corre * 0.35 : 0;
    this.fovExtra += (vel * 7 - this.fovExtra) * (1 - Math.exp(-dt * 3));
    const fov = 40 + this.fovExtra;
    if (!libre && Math.abs(this.camara.fov - fov) > 0.01) {
      this.camara.fov = fov;
      this.camara.updateProjectionMatrix();
    }
    if (!libre) {
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      // y una leve inclinación: mirando al fondo, la cámara baja un pelo para ver más adelante
      this.inclina += (Math.max(0, -Math.cos(j.dir)) * 0.9 - this.inclina) * (1 - Math.exp(-dt * 1.3));
      off.y -= this.inclina;
    }
    if (this.jefe && this.jefe.despierto && this.jefe.vivo) off.multiplyScalar(1.15);
    // acercamiento en la cámara lenta del golpe final
    this.zoomLento += ((this.lento > 0 ? 1 : 0) - this.zoomLento) * (1 - Math.exp(-dt * (this.lento > 0 ? 10 : 2)));
    off.multiplyScalar(1 - this.zoomLento * 0.45);
    const foco = this.camFoco.clone().lerp(this.focoLento, this.zoomLento * 0.5);
    // en Cinnaria la cámara se acerca si una casa o un árbol la taparía (rápido al entrar, lento al salir)
    if (this.visita) {
      const libre = this.visita.libreHastaCamara(new THREE.Vector3(foco.x, foco.y + 0.8, foco.z), foco.clone().add(off));
      this.camRecorte += (libre - this.camRecorte) * (1 - Math.exp(-dt * (libre < this.camRecorte ? 9 : 1.8)));
      off.multiplyScalar(this.camRecorte);
    }
    this.camara.position.copy(foco).add(off);
    if (this.sacudida > 0) {
      const s = this.sacudida * 0.35;
      this.camara.position.x += (Math.random() - 0.5) * s;
      this.camara.position.y += (Math.random() - 0.5) * s;
      this.sacudida = Math.max(0, this.sacudida - dt * 2.2);
    }
    this.camara.lookAt(foco.x, foco.y + (libre ? 1.1 : 0.8), foco.z);
    this.camara.rotateZ(Math.sin(this.t * 0.5) * 0.006 + (libre ? 0 : this.yaw * 0.04));
    // el sol (y su sombra) siguen a Cinnabot
    // el sol viene de arriba a la izquierda y un poco desde atrás (como en la ilustración): sombras largas
    // hacia la derecha y los bordes de las cosas encendidos
    this.luces.sol.position.set(this.camFoco.x - 15, this.camFoco.y + 24, this.camFoco.z - 3);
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
        const a = this.amigo;
        if (!a) return this.llegarMeta();
        a.quitarCandado();
        for (let i = 0; i < 5; i++) this.golpearJaula(a);
      },
    };
  }
}
