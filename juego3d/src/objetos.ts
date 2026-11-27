/**
 * Las cosas del nivel que no son enemigos: plataformas vivas (que se mueven, se caen o rebotan), cajas,
 * jaulas de Nubotines, Cristales Arcoíris, corazones, banderas y letreros.
 */
import * as THREE from "three";
import { conContorno, geoEstrella, geoIsla, texturaArcoiris, texturaCaritaBot, texturaLetrero, toon } from "./geometrias";
import type { PlataformaDef, Suelo, TipoSuelo } from "./tipos";

const COLOR_TAPA: Record<TipoSuelo, number> = {
  pasto: 0xb6ebc2,
  nube: 0xf7f8ff,
  puente: 0xf3d0aa,
  rebote: 0xffb4d8,
  cae: 0xfff0b3,
  movil: 0xcfe4ff,
};
const COLOR_NUBE: Partial<Record<TipoSuelo, number>> = { rebote: 0xffd2e8, cae: 0xfff6d6 };

/* ============================ plataformas ============================ */
export class PlatViva implements Suelo {
  readonly grupo = new THREE.Group();
  readonly tipo: TipoSuelo;
  readonly forma: "elipse" | "caja";
  readonly w: number;
  readonly d: number;
  readonly alto: number;
  x: number;
  y: number;
  z: number;
  dx = 0;
  dy = 0;
  dz = 0;
  activa = true;
  private base: { x: number; y: number; z: number };
  private mueve?: PlataformaDef["mueve"];
  private pisadaT = -1;
  private aplasta = 0;
  private visual = new THREE.Group();

  constructor(def: PlataformaDef, semilla: number) {
    this.tipo = def.tipo ?? "nube";
    this.forma = def.forma ?? (this.tipo === "puente" || this.tipo === "movil" ? "caja" : "elipse");
    this.w = def.w;
    this.d = def.d;
    this.alto = def.alto ?? (this.forma === "caja" ? 0.8 : 1.6);
    this.x = def.x;
    this.y = def.y;
    this.z = def.z;
    this.base = { x: def.x, y: def.y, z: def.z };
    this.mueve = def.mueve;
    const { tapa, nube } = geoIsla(def.w, def.d, this.forma, semilla, this.alto);
    const mTapa = new THREE.Mesh(tapa, toon(COLOR_TAPA[this.tipo]));
    mTapa.receiveShadow = true;
    mTapa.castShadow = true;
    const mNube = new THREE.Mesh(nube, toon(COLOR_NUBE[this.tipo] ?? 0xffffff));
    mNube.receiveShadow = true;
    if (this.tipo === "puente") {
      // tablitas del puente
      const n = Math.max(2, Math.round(def.d / 1.1));
      for (let i = 0; i < n; i++) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(def.w * 1.04, 0.07, 0.08), toon(0xd9a97e));
        t.position.set(0, 0.005, -def.d / 2 + ((i + 0.5) / n) * def.d);
        t.receiveShadow = true;
        this.visual.add(t);
      }
    }
    if (this.tipo === "movil") conContorno(mTapa, 0x7d9ad8, 0.05);
    this.visual.add(mTapa, mNube);
    this.grupo.add(this.visual);
    this.grupo.position.set(this.x, this.y, this.z);
  }

  get top() {
    return this.y;
  }
  get bottom() {
    return this.y - this.alto - 0.4;
  }

  contiene(x: number, z: number, margen = 0): boolean {
    const dx = x - this.x,
      dz = z - this.z;
    if (this.forma === "caja") return Math.abs(dx) <= this.w / 2 + margen && Math.abs(dz) <= this.d / 2 + margen;
    const a = this.w / 2 + margen,
      b = this.d / 2 + margen;
    if (a <= 0 || b <= 0) return false;
    return (dx * dx) / (a * a) + (dz * dz) / (b * b) <= 1;
  }

  empujar(p: { x: number; z: number }, r: number): boolean {
    const dx = p.x - this.x,
      dz = p.z - this.z;
    if (this.forma === "caja") {
      const ox = this.w / 2 + r - Math.abs(dx),
        oz = this.d / 2 + r - Math.abs(dz);
      if (ox <= 0 || oz <= 0) return false;
      if (ox < oz) p.x += Math.sign(dx || 1) * ox;
      else p.z += Math.sign(dz || 1) * oz;
      return true;
    }
    const a = this.w / 2 + r,
      b = this.d / 2 + r;
    const q = (dx * dx) / (a * a) + (dz * dz) / (b * b);
    if (q >= 1 || q < 1e-8) return false;
    const k = 1 / Math.sqrt(q);
    p.x = this.x + dx * k;
    p.z = this.z + dz * k;
    return true;
  }

  pisar() {
    if (this.tipo === "cae" && this.pisadaT < 0) this.pisadaT = 0;
    if (this.tipo === "rebote") this.aplasta = 1;
  }

  actualizar(dt: number, t: number) {
    const x0 = this.x,
      y0 = this.y,
      z0 = this.z;
    if (this.mueve) {
      const f = (1 - Math.cos((t * this.mueve.vel + (this.mueve.fase ?? 0)) * Math.PI * 2)) / 2;
      this.x = this.base.x + (this.mueve.dx ?? 0) * f;
      this.y = this.base.y + (this.mueve.dy ?? 0) * f;
      this.z = this.base.z + (this.mueve.dz ?? 0) * f;
    }
    if (this.tipo === "cae" && this.pisadaT >= 0) {
      this.pisadaT += dt;
      const p = this.pisadaT;
      if (p < 0.65) {
        // tiembla avisando
        this.visual.position.set((Math.random() - 0.5) * 0.12 * (p / 0.65), 0, (Math.random() - 0.5) * 0.12 * (p / 0.65));
      } else if (p < 3.6) {
        this.visual.position.set(0, 0, 0);
        this.y = this.base.y - (p - 0.65) * (p - 0.65) * 9;
        if (p > 0.85) this.activa = false;
        this.visual.visible = p < 2.2;
      } else {
        // vuelve a aparecer
        this.y = this.base.y;
        this.activa = true;
        this.visual.visible = true;
        const k = Math.min(1, (p - 3.6) / 0.4);
        this.visual.scale.setScalar(Math.max(0.01, k));
        if (k >= 1) this.pisadaT = -1;
      }
    }
    if (this.aplasta > 0) {
      this.aplasta = Math.max(0, this.aplasta - dt * 3);
      const s = Math.sin(this.aplasta * Math.PI * 3) * this.aplasta * 0.35;
      this.visual.scale.set(1 + s, 1 - s, 1 + s);
    }
    this.dx = this.x - x0;
    this.dy = this.y - y0;
    this.dz = this.z - z0;
    this.grupo.position.set(this.x, this.y, this.z);
  }
}

/* ============================ cajas ============================ */
export class Caja implements Suelo {
  readonly tipo: TipoSuelo = "puente";
  readonly grupo = new THREE.Group();
  readonly grande: boolean;
  readonly monedas: number;
  readonly corazon: boolean;
  activa = true;
  dx = 0;
  dy = 0;
  dz = 0;
  private lado: number;
  private sacude = 0;
  private malla: THREE.Mesh;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
    o: { grande?: boolean; monedas?: number; corazon?: boolean },
  ) {
    this.grande = !!o.grande;
    this.monedas = o.monedas ?? 0;
    this.corazon = !!o.corazon;
    this.lado = this.grande ? 1.7 : 1.1;
    const l = this.lado;
    this.malla = new THREE.Mesh(new THREE.BoxGeometry(l, l, l), toon(this.grande ? 0xc5b5ff : 0xbfe2ff));
    this.malla.position.y = l / 2;
    this.malla.castShadow = true;
    this.malla.receiveShadow = true;
    conContorno(this.malla, this.grande ? 0x6c5bb5 : 0x5d8fd0, 0.05);
    const estrella = new THREE.Mesh(geoEstrella(l * 0.28, 0.06), toon(this.grande ? 0xffffff : 0xffe066, { emisivo: 0xffd23f, brillo: 0.2 }));
    estrella.position.set(0, 0, l / 2 + 0.02);
    this.malla.add(estrella);
    const arriba = estrella.clone();
    arriba.rotation.x = -Math.PI / 2;
    arriba.position.set(0, l / 2 + 0.02, 0);
    this.malla.add(arriba);
    if (this.grande) {
      for (const yy of [-l * 0.32, l * 0.32]) {
        const banda = new THREE.Mesh(new THREE.BoxGeometry(l * 1.04, l * 0.12, l * 1.04), toon(0x8f7fd6));
        banda.position.y = yy;
        this.malla.add(banda);
      }
    }
    this.grupo.add(this.malla);
    this.grupo.position.set(x, y, z);
  }
  get top() {
    return this.y + this.lado;
  }
  get bottom() {
    return this.y;
  }
  contiene(x: number, z: number, m = 0) {
    return Math.abs(x - this.x) <= this.lado / 2 + m && Math.abs(z - this.z) <= this.lado / 2 + m;
  }
  empujar(p: { x: number; z: number }, r: number) {
    const dx = p.x - this.x,
      dz = p.z - this.z;
    const ox = this.lado / 2 + r - Math.abs(dx),
      oz = this.lado / 2 + r - Math.abs(dz);
    if (ox <= 0 || oz <= 0) return false;
    if (ox < oz) p.x += Math.sign(dx || 1) * ox;
    else p.z += Math.sign(dz || 1) * oz;
    return true;
  }
  pisar() {}
  /** Golpe que no alcanza a romperla (la grande solo se rompe con la Bomba de nube). */
  temblar() {
    this.sacude = 0.3;
  }
  romper() {
    this.activa = false;
    this.grupo.visible = false;
  }
  actualizar(dt: number) {
    if (this.sacude > 0) {
      this.sacude -= dt;
      this.malla.rotation.z = Math.sin(this.sacude * 60) * 0.08;
    } else this.malla.rotation.z = 0;
  }
}

/* ============================ Nubotín en su jaula ============================ */
let caraTriste: THREE.CanvasTexture | null = null;
let caraFeliz: THREE.CanvasTexture | null = null;
export function crearBot(color = 0xffffff, tam = 1): { grupo: THREE.Group; visor: THREE.MeshBasicMaterial; orejas: THREE.Mesh[] } {
  caraTriste ??= texturaCaritaBot(false);
  caraFeliz ??= texturaCaritaBot(true);
  const g = new THREE.Group();
  const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), toon(color));
  cuerpo.scale.y = 0.9;
  cuerpo.position.y = 0.3;
  const cabeza = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.46, 2, 2, 2), toon(color));
  cabeza.position.y = 0.78;
  const visor = new THREE.MeshBasicMaterial({ map: caraTriste });
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.28), visor);
  pantalla.position.set(0, 0.78, 0.235);
  const orejas: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.32, 4, 8), toon(color));
    o.position.set(s * 0.38, 0.72, 0);
    o.rotation.z = s * 1.2;
    orejas.push(o);
    g.add(o);
  }
  for (const m of [cuerpo, cabeza]) {
    m.castShadow = true;
    conContorno(m, 0x6a86d6, 0.03);
  }
  g.add(cuerpo, cabeza, pantalla);
  g.scale.setScalar(tam);
  return { grupo: g, visor, orejas };
}
export function caritaFeliz() {
  return (caraFeliz ??= texturaCaritaBot(true));
}

export class Jaula {
  readonly grupo = new THREE.Group();
  readonly bot: ReturnType<typeof crearBot>;
  vida: number;
  rota = false;
  rescatado = false;
  /** La jaula de un amigo está cerrada con candado hasta vencer al jefe. */
  cerrada: boolean;
  private barras = new THREE.Group();
  private sacude = 0;
  private tRescate = 0;
  readonly radio: number;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly nombre: string,
    o: { grande?: boolean; colorBot?: number } = {},
  ) {
    const s = o.grande ? 1.9 : 1;
    this.radio = 0.62 * s;
    this.vida = o.grande ? 4 : 3;
    this.cerrada = !!o.grande;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7 * s, 0.78 * s, 0.22 * s, 20), toon(0x8b7cc2));
    base.position.y = 0.11 * s;
    base.castShadow = base.receiveShadow = true;
    const tapa = new THREE.Mesh(new THREE.SphereGeometry(0.7 * s, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x8b7cc2));
    tapa.position.y = 1.55 * s;
    tapa.scale.y = 0.4;
    tapa.castShadow = true;
    conContorno(base, 0x4b3f87, 0.04);
    conContorno(tapa, 0x4b3f87, 0.04);
    const n = o.grande ? 12 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 1.35 * s, 6), toon(0xb3a6e6));
      b.position.set(Math.cos(a) * 0.62 * s, 0.88 * s, Math.sin(a) * 0.62 * s);
      b.castShadow = true;
      this.barras.add(b);
    }
    this.barras.add(tapa);
    // candado (del Barón Granizo)
    const candado = new THREE.Mesh(new THREE.BoxGeometry(0.34 * s, 0.3 * s, 0.14 * s), toon(o.grande ? 0x5e5a8f : 0xffcf4a, { emisivo: 0xffb800, brillo: o.grande ? 0 : 0.2 }));
    candado.position.set(0, 0.7 * s, 0.66 * s);
    candado.userData.candado = true;
    this.barras.add(candado);
    this.bot = crearBot(o.colorBot ?? 0xffffff, o.grande ? 1.35 : 0.85);
    this.bot.grupo.position.y = 0.22 * s;
    this.grupo.add(base, this.barras, this.bot.grupo);
    this.grupo.position.set(x, y, z);
  }

  quitarCandado() {
    this.cerrada = false;
    const c = this.barras.children.find((h) => h.userData.candado) as THREE.Mesh | undefined;
    if (c) c.material = toon(0xffcf4a, { emisivo: 0xffb800, brillo: 0.35 });
  }

  /** Devuelve true si este golpe la rompió. */
  golpear(): boolean {
    if (this.rota || this.cerrada) {
      this.sacude = 0.25;
      return false;
    }
    this.vida--;
    this.sacude = 0.3;
    if (this.vida <= 0) {
      this.rota = true;
      this.barras.visible = false;
      this.bot.visor.map = caritaFeliz();
      this.bot.visor.needsUpdate = true;
      return true;
    }
    return false;
  }

  actualizar(dt: number, t: number) {
    if (this.sacude > 0) {
      this.sacude -= dt;
      this.barras.rotation.z = Math.sin(this.sacude * 70) * 0.06;
    } else this.barras.rotation.z = 0;
    const b = this.bot.grupo;
    if (!this.rota) {
      // adentro: se asoma y pide ayuda moviendo las orejas
      b.position.y = 0.22 * (this.radio / 0.62) + Math.abs(Math.sin(t * 4 + this.x)) * 0.06;
      b.rotation.y = Math.sin(t * 1.3 + this.z) * 0.5;
      this.bot.orejas[0].rotation.z = -1.2 + Math.sin(t * 9) * 0.4;
      this.bot.orejas[1].rotation.z = 1.2 - Math.sin(t * 9) * 0.4;
    } else if (!this.rescatado) {
      this.tRescate += dt;
      const k = this.tRescate;
      // salta feliz, mira a la cámara y se va volando con sus orejas
      b.rotation.y = 0;
      this.bot.orejas[0].rotation.z = -0.6 - Math.sin(t * 30) * 0.6;
      this.bot.orejas[1].rotation.z = 0.6 + Math.sin(t * 30) * 0.6;
      b.position.y = k < 1.2 ? Math.abs(Math.sin(k * 7)) * 0.7 : (k - 1.2) * (k - 1.2) * 6;
      if (k > 3) {
        this.rescatado = true;
        b.visible = false;
      }
    }
  }
}

/* ============================ Cristal Arcoíris ============================ */
export class Cristal {
  readonly grupo = new THREE.Group();
  visible: boolean;
  tomado = false;
  private mat: THREE.ShaderMaterial;
  private halo: THREE.Sprite;
  private tAparece = 0;
  constructor(
    public x: number,
    public y: number,
    public z: number,
    readonly nombre: string,
    oculto: boolean,
  ) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying float vY;
        void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); vY = position.y; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform float uT; varying vec3 vN; varying vec3 vV; varying float vY;
        vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h*6.0+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); return v*mix(vec3(1.),k,s); }
        void main(){
          float h = fract(vY * 0.55 + dot(vN, vec3(0.35, 0.2, 0.5)) * 0.6 + uT * 0.25);
          vec3 c = hsv(h, 0.45, 1.0);
          float borde = pow(1.0 - max(0.0, dot(vN, vV)), 2.0);
          c = mix(c, vec3(1.0), borde * 0.7);
          float facetas = step(0.5, fract(dot(vN, vec3(3.1, 2.3, 1.7))));
          c *= 0.9 + facetas * 0.15;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const g = new THREE.OctahedronGeometry(0.55, 0);
    g.scale(0.75, 1.25, 0.75);
    const gema = new THREE.Mesh(g, this.mat);
    gema.castShadow = true;
    conContorno(gema, 0xffffff, 0.04);
    this.grupo.add(gema);
    const tex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const x = c.getContext("2d")!;
      const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,.9)");
      gr.addColorStop(0.4, "rgba(255,220,255,.35)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
    this.halo.scale.setScalar(2.6);
    this.grupo.add(this.halo);
    this.visible = !oculto;
    this.grupo.visible = this.visible;
    this.grupo.position.set(x, y, z);
  }
  /** Recién aparecido no se puede tomar todavía (primero salta y brilla). */
  get recogible() {
    return this.visible && !this.tomado && this.tAparece === 0;
  }
  aparecer() {
    this.visible = true;
    this.grupo.visible = true;
    this.tAparece = 0.001;
  }
  actualizar(dt: number, t: number) {
    this.mat.uniforms.uT.value = t;
    if (!this.visible || this.tomado) return;
    let extra = 0;
    if (this.tAparece > 0) {
      this.tAparece += dt;
      const k = Math.min(1, this.tAparece / 0.8);
      extra = Math.sin(k * Math.PI) * 2.2;
      this.grupo.scale.setScalar(Math.max(0.01, k));
      if (k >= 1) this.tAparece = 0;
    }
    this.grupo.position.set(this.x, this.y + 0.9 + Math.sin(t * 2.2) * 0.18 + extra, this.z);
    this.grupo.children[0].rotation.y = t * 1.6;
    this.halo.material.opacity = 0.7 + Math.sin(t * 4) * 0.2;
  }
}

/* ============================ banderas y letreros ============================ */
export class Bandera {
  readonly grupo = new THREE.Group();
  activa = false;
  private tela: THREE.Mesh;
  private tArriba = 0;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
  ) {
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.6, 8), toon(0xe9e4ff));
    palo.position.y = 1.3;
    palo.castShadow = true;
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), toon(0xffe066, { emisivo: 0xffd23f, brillo: 0.4 }));
    bola.position.y = 2.65;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.2, 16), toon(0xcfc6f5));
    base.position.y = 0.1;
    const geo = new THREE.PlaneGeometry(1, 0.62, 8, 1);
    geo.translate(0.5, 0, 0);
    this.tela = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: 0xaab3cf, side: THREE.DoubleSide }));
    this.tela.position.y = 0.8;
    this.tela.castShadow = true;
    this.grupo.add(palo, bola, base, this.tela);
    this.grupo.position.set(x, y, z);
  }
  activar() {
    this.activa = true;
    const m = this.tela.material as THREE.MeshToonMaterial;
    m.color.setHex(0xffffff);
    m.map = texturaArcoiris();
    m.needsUpdate = true;
  }
  actualizar(dt: number, t: number) {
    if (this.activa) this.tArriba = Math.min(1, this.tArriba + dt * 2);
    this.tela.position.y = 0.8 + this.tArriba * 1.55;
    // la tela ondea
    const pos = this.tela.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin(t * 6 - x * 4) * 0.12 * x);
    }
    pos.needsUpdate = true;
  }
}

let texLetrero: THREE.CanvasTexture | null = null;
export function crearLetrero(): THREE.Group {
  texLetrero ??= texturaLetrero();
  const g = new THREE.Group();
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.1, 8), toon(0xd9b48f));
  palo.position.y = 0.55;
  const tabla = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.8, 0.12), [toon(0xf6dcbc), toon(0xf6dcbc), toon(0xf6dcbc), toon(0xf6dcbc), new THREE.MeshToonMaterial({ map: texLetrero }), toon(0xf6dcbc)]);
  tabla.position.y = 1.3;
  for (const m of [palo, tabla]) m.castShadow = true;
  conContorno(tabla, 0xb08660, 0.04);
  g.add(palo, tabla);
  return g;
}
