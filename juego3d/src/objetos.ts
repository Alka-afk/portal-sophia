/**
 * Las cosas del nivel que no son enemigos: plataformas vivas (que se mueven, se caen o rebotan), cajas,
 * jaulas de Nubotines, Cristales Arcoíris, corazones, banderas y letreros.
 */
import * as THREE from "three";
import { geoEstrella, geoIsla, geoIslaRoca, nubeMat, plastico, texturaArcoiris, texturaCaritaBot, texturaLetrero } from "./geometrias";
import { texAgua } from "./texturas";
import { tema } from "./tema";
import { extrasIsla, losaLadrillo, materialHielo, torreLadrillo } from "./estilosIsla";
import { ALTURA_BOCA, type P3, type PlataformaDef, type Suelo, type TipoSuelo } from "./tipos";

const COLOR_TAPA: Record<TipoSuelo, number> = {
  pasto: 0xa6e8b3,
  nube: 0xeef0fd,
  puente: 0xd9a06a,
  rebote: 0xffb4d8,
  cae: 0xfff0b3,
  movil: 0xcfe4ff,
};
const COLOR_NUBE: Partial<Record<TipoSuelo, number>> = { rebote: 0xffd2e8, cae: 0xfff6d6 };

/** Materiales de las islas de roca (compartidos). */
let matPasto: THREE.MeshStandardMaterial | null = null;
let matRoca: THREE.MeshStandardMaterial | null = null;
let matPiedra: THREE.MeshStandardMaterial | null = null;
function materialesRoca() {
  matPasto ??= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, vertexColors: true });
  matRoca ??= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, vertexColors: true });
  return { matPasto, matRoca };
}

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
  /** Hielo: resbala (casi no frena). */
  resbala = false;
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
    this.resbala = def.hielo ?? false;
    let mTapa: THREE.Mesh, mNube: THREE.Object3D;
    const ladrillo = tema.isla === "ladrillo";
    if (this.tipo === "pasto" && this.forma === "elipse") {
      // isla de pasto sobre roca flotante (o sobre una torre de ladrillos, en el reino del castillo)
      const { tapa, roca, prof } = geoIslaRoca(def.w, def.d, semilla, this.alto);
      const m = materialesRoca();
      mTapa = new THREE.Mesh(tapa, this.resbala ? materialHielo() : m.matPasto);
      if (ladrillo) mNube = torreLadrillo(def.w, def.d, this.alto, semilla);
      else {
        mNube = new THREE.Mesh(roca, m.matRoca);
        mNube.castShadow = true;
        for (const x of extrasIsla(def.w, def.d, prof, semilla)) this.visual.add(x);
      }
    } else if (ladrillo && (this.tipo === "nube" || this.tipo === "movil" || this.tipo === "cae")) {
      // losas de ladrillo en vez de nubes
      const l = losaLadrillo(def.w, def.d, this.alto, this.forma);
      mTapa = l.children[1] as THREE.Mesh;
      mNube = l;
      if (this.tipo === "cae") mTapa.material = plastico(0xffe08a, { rugosidad: 0.55 });
    } else if (this.tipo === "nube" || this.tipo === "movil" || this.tipo === "cae") {
      // nubes del color del reino (las que se caen, un poco amarillas)
      const { tapa, nube } = geoIsla(def.w, def.d, this.forma, semilla, this.alto);
      const t = new THREE.Color(tema.plataforma.tapa);
      if (this.tipo === "cae") t.lerp(new THREE.Color(0xffe07a), 0.4);
      mTapa = new THREE.Mesh(tapa, plastico(t.getHex()));
      mNube = new THREE.Mesh(nube, nubeMat(this.tipo === "cae" ? new THREE.Color(tema.plataforma.nube).lerp(new THREE.Color(0xfff2c8), 0.4).getHex() : tema.plataforma.nube));
    } else {
      const { tapa, nube } = geoIsla(def.w, def.d, this.forma, semilla, this.alto);
      mTapa = new THREE.Mesh(tapa, plastico(COLOR_TAPA[this.tipo]));
      mNube = new THREE.Mesh(nube, nubeMat(COLOR_NUBE[this.tipo] ?? 0xffffff));
    }
    mTapa.receiveShadow = true;
    mTapa.castShadow = true;
    mNube.receiveShadow = true;
    if (mTapa.parent) mTapa.removeFromParent();
    if (this.tipo === "puente") {
      // bordillos de piedra a los lados del puente
      matPiedra ??= plastico(0xf0dccd, { rugosidad: 0.5 });
      const largo = this.forma === "caja" ? def.d : def.d;
      const n = Math.max(2, Math.round(largo / 0.85));
      const rnd = (k: number) => {
        const v = Math.sin(k * 91.7 + semilla * 13.1) * 4375.85;
        return v - Math.floor(v);
      };
      for (const lado of [-1, 1])
        for (let i = 0; i < n; i++) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34 + rnd(i + lado) * 0.12, largo / n - 0.04), matPiedra);
          b.position.set(lado * (def.w / 2 - 0.12), -0.06, -largo / 2 + ((i + 0.5) / n) * largo);
          b.rotation.set((rnd(i * 3) - 0.5) * 0.08, (rnd(i * 5) - 0.5) * 0.12, 0);
          b.castShadow = b.receiveShadow = true;
          this.visual.add(b);
        }
    }
    if (this.tipo === "puente") {
      // tablitas del puente
      const n = Math.max(2, Math.round(def.d / 1.1));
      for (let i = 0; i < n; i++) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(def.w * 0.9, 0.07, 0.1), plastico(0xa8703f));
        t.position.set(0, 0.005, -def.d / 2 + ((i + 0.5) / n) * def.d);
        t.receiveShadow = true;
        this.visual.add(t);
      }
    }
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
/** Las caras de la caja TNT: «TNT» o el número de la cuenta. */
const texTNT = new Map<string, THREE.CanvasTexture>();
function texturaTNT(texto: string): THREE.CanvasTexture {
  let t = texTNT.get(texto);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#e8433f";
  g.fillRect(0, 0, 128, 128);
  // borde de madera más oscuro y esquinas con remaches
  g.strokeStyle = "#9c2420";
  g.lineWidth = 12;
  g.strokeRect(6, 6, 116, 116);
  g.fillStyle = "#ffd76a";
  for (const [x, y] of [
    [14, 14],
    [114, 14],
    [14, 114],
    [114, 114],
  ]) {
    g.beginPath();
    g.arc(x, y, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = texto === "TNT" ? "#fff3c2" : "#ffffff";
  g.font = `900 ${texto === "TNT" ? 46 : 84}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(texto, 64, 68);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texTNT.set(texto, t);
  return t;
}

export class Caja implements Suelo {
  readonly tipo: TipoSuelo = "puente";
  readonly grupo = new THREE.Group();
  readonly grande: boolean;
  readonly monedas: number;
  readonly corazon: boolean;
  /** Caja TNT (de Crash Bandicoot): al pisarla cuenta 3, 2, 1… y explota; golpeada explota al tiro. */
  readonly tnt: boolean;
  /** Segundos que le quedan a la cuenta (−1: apagada). */
  cuenta = -1;
  private matTNT: THREE.MeshStandardMaterial | null = null;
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
    o: { grande?: boolean; monedas?: number; corazon?: boolean; tnt?: boolean },
  ) {
    this.tnt = !!o.tnt;
    this.grande = !!o.grande && !this.tnt;
    this.monedas = this.tnt ? 0 : (o.monedas ?? 0);
    this.corazon = !!o.corazon && !this.tnt;
    this.lado = this.grande ? 1.7 : 1.1;
    const l = this.lado;
    if (this.tnt) {
      this.matTNT = new THREE.MeshStandardMaterial({ map: texturaTNT("TNT"), roughness: 0.6, emissive: new THREE.Color(0xff2a00), emissiveIntensity: 0 });
      this.malla = new THREE.Mesh(new THREE.BoxGeometry(l, l, l), this.matTNT);
      this.malla.position.y = l / 2;
      this.malla.castShadow = true;
      this.malla.receiveShadow = true;
      // la mecha arriba
      const mecha = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 6), plastico(0x5a3a2a));
      mecha.position.y = l / 2 + 0.14;
      mecha.rotation.z = 0.3;
      this.malla.add(mecha);
      this.grupo.add(this.malla);
      this.grupo.position.set(x, y, z);
      return;
    }
    this.malla = new THREE.Mesh(new THREE.BoxGeometry(l, l, l), plastico(this.grande ? 0xc5b5ff : 0xbfe2ff));
    this.malla.position.y = l / 2;
    this.malla.castShadow = true;
    this.malla.receiveShadow = true;
    const estrella = new THREE.Mesh(geoEstrella(l * 0.28, 0.06), plastico(this.grande ? 0xffffff : 0xffe066, { emisivo: 0xffd23f, brillo: 0.2 }));
    estrella.position.set(0, 0, l / 2 + 0.02);
    this.malla.add(estrella);
    const arriba = estrella.clone();
    arriba.rotation.x = -Math.PI / 2;
    arriba.position.set(0, l / 2 + 0.02, 0);
    this.malla.add(arriba);
    if (this.grande) {
      for (const yy of [-l * 0.32, l * 0.32]) {
        const banda = new THREE.Mesh(new THREE.BoxGeometry(l * 1.04, l * 0.12, l * 1.04), plastico(0x8f7fd6));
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
    this.cuenta = -1;
  }
  /** Pisada: la TNT empieza a contar (si no contaba ya). Devuelve true si recién se encendió. */
  encender(): boolean {
    if (!this.tnt || !this.activa || this.cuenta >= 0) return false;
    this.cuenta = 3;
    if (this.matTNT) this.matTNT.map = texturaTNT("3");
    return true;
  }
  /** El número que muestra (3, 2, 1), o 0 si no cuenta. */
  get numero() {
    return this.cuenta > 0 ? Math.ceil(this.cuenta) : 0;
  }
  actualizar(dt: number) {
    if (this.tnt && this.cuenta > 0 && this.matTNT) {
      const antes = this.numero;
      this.cuenta = Math.max(0, this.cuenta - dt);
      const n = this.numero;
      if (n !== antes && n > 0) this.matTNT.map = texturaTNT(String(n));
      // late y se pone roja brillante
      const f = this.cuenta - Math.floor(this.cuenta);
      this.malla.scale.setScalar(1 + Math.max(0, f - 0.75) * 0.5);
      this.matTNT.emissiveIntensity = Math.max(0, f - 0.6) * 1.6;
    }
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
  const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), plastico(color));
  cuerpo.scale.y = 0.9;
  cuerpo.position.y = 0.3;
  const cabeza = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.46, 2, 2, 2), plastico(color));
  cabeza.position.y = 0.78;
  const visor = new THREE.MeshBasicMaterial({ map: caraTriste });
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.28), visor);
  pantalla.position.set(0, 0.78, 0.235);
  const orejas: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.32, 4, 8), plastico(color));
    o.position.set(s * 0.38, 0.72, 0);
    o.rotation.z = s * 1.2;
    orejas.push(o);
    g.add(o);
  }
  for (const m of [cuerpo, cabeza]) {
    m.castShadow = true;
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
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7 * s, 0.78 * s, 0.22 * s, 20), plastico(0x8b7cc2));
    base.position.y = 0.11 * s;
    base.castShadow = base.receiveShadow = true;
    const tapa = new THREE.Mesh(new THREE.SphereGeometry(0.7 * s, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastico(0x8b7cc2));
    tapa.position.y = 1.55 * s;
    tapa.scale.y = 0.4;
    tapa.castShadow = true;
    const n = o.grande ? 12 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 1.35 * s, 6), plastico(0xb3a6e6));
      b.position.set(Math.cos(a) * 0.62 * s, 0.88 * s, Math.sin(a) * 0.62 * s);
      b.castShadow = true;
      this.barras.add(b);
    }
    this.barras.add(tapa);
    // candado (del Barón Granizo)
    const candado = new THREE.Mesh(new THREE.BoxGeometry(0.34 * s, 0.3 * s, 0.14 * s), plastico(o.grande ? 0x5e5a8f : 0xffcf4a, { emisivo: 0xffb800, brillo: o.grande ? 0 : 0.2 }));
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
    if (c) c.material = plastico(0xffcf4a, { emisivo: 0xffb800, brillo: 0.35 });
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
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.6, 8), plastico(0xe9e4ff));
    palo.position.y = 1.3;
    palo.castShadow = true;
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), plastico(0xffe066, { emisivo: 0xffd23f, brillo: 0.4 }));
    bola.position.y = 2.65;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.2, 16), plastico(0xcfc6f5));
    base.position.y = 0.1;
    const geo = new THREE.PlaneGeometry(1, 0.62, 8, 1);
    geo.translate(0.5, 0, 0);
    this.tela = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xaab3cf, side: THREE.DoubleSide }));
    this.tela.position.y = 0.8;
    this.tela.castShadow = true;
    this.grupo.add(palo, bola, base, this.tela);
    this.grupo.position.set(x, y, z);
  }
  activar() {
    this.activa = true;
    const m = this.tela.material as THREE.MeshStandardMaterial;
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
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.1, 8), plastico(0xd9b48f));
  palo.position.y = 0.55;
  const tabla = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.8, 0.12), [plastico(0xf6dcbc), plastico(0xf6dcbc), plastico(0xf6dcbc), plastico(0xf6dcbc), new THREE.MeshStandardMaterial({ map: texLetrero }), plastico(0xf6dcbc)]);
  tabla.position.y = 1.3;
  for (const m of [palo, tabla]) m.castShadow = true;
  g.add(palo, tabla);
  return g;
}

/* ============================ potenciador: Guantes Resorte ============================ */
/** Cápsula que flota y brilla; al tocarla Cinnabot recibe el poder (como las cajas de poder de Astro Bot). */
export class Potenciador {
  readonly grupo = new THREE.Group();
  tomado = false;
  private guante: THREE.Group;
  private anillo: THREE.Mesh;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
  ) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.25, 28), plastico(0xffffff, { rugosidad: 0.3 }));
    base.position.y = 0.12;
    base.castShadow = base.receiveShadow = true;
    const borde = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.06, 10, 40), plastico(0xff6fa8, { emisivo: 0xff3d8b, brillo: 0.8 }));
    borde.rotation.x = Math.PI / 2;
    borde.position.y = 0.25;
    this.anillo = borde;
    // el guante que gira encima
    this.guante = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.32, 24, 16);
    geo.scale(1, 0.95, 1.2);
    const mano = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xff6fa8, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1, emissive: new THREE.Color(0xff2f7d), emissiveIntensity: 0.25 }));
    mano.castShadow = true;
    const pulgar = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), mano.material);
    pulgar.position.set(0.26, 0.05, 0.12);
    const puno = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.22, 20), plastico(0xffffff, { rugosidad: 0.35 }));
    puno.rotation.x = Math.PI / 2;
    puno.position.z = -0.36;
    const resorte = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16), plastico(0xffd54a, { metal: 0.8, rugosidad: 0.3 }));
    resorte.position.z = -0.55;
    this.guante.add(mano, pulgar, puno, resorte);
    this.guante.position.y = 1.3;
    const luz = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.75, 2.2, 28, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffa6cf, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    );
    luz.position.y = 1.2;
    this.grupo.add(base, borde, this.guante, luz);
    this.grupo.position.set(x, y, z);
  }
  actualizar(dt: number, t: number) {
    if (this.tomado) return;
    this.guante.rotation.y += dt * 1.8;
    this.guante.position.y = 1.3 + Math.sin(t * 2.5) * 0.12;
    this.anillo.scale.setScalar(1 + Math.sin(t * 4) * 0.04);
  }
  tomar() {
    this.tomado = true;
    this.guante.visible = false;
  }
  devolver() {
    this.tomado = false;
    this.guante.visible = true;
  }
}

/* ============================ argolla para engancharse ============================ */
export class Argolla {
  readonly grupo = new THREE.Group();
  readonly punto: THREE.Vector3;
  private aro: THREE.Mesh;
  private estrella: THREE.Mesh;
  private brillo = 0;
  constructor(x: number, y: number, z: number) {
    this.punto = new THREE.Vector3(x, y, z);
    this.aro = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.1, 14, 40), plastico(0xffd54a, { metal: 0.85, rugosidad: 0.22, emisivo: 0xffa000, brillo: 0.35 }));
    this.aro.castShadow = true;
    this.estrella = new THREE.Mesh(geoEstrella(0.2, 0.06), plastico(0xffffff, { emisivo: 0xfff0a0, brillo: 0.9 }));
    // soporte de nube arriba
    const nube = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 2), nubeMat());
    nube.scale.set(1.6, 0.8, 1.2);
    nube.position.y = 0.75;
    const cuerda = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), plastico(0xffd54a, { metal: 0.6 }));
    cuerda.position.y = 0.55;
    this.grupo.add(this.aro, this.estrella, nube, cuerda);
    this.grupo.position.copy(this.punto);
  }
  /** Destello al engancharse. */
  tirar() {
    this.brillo = 1;
  }
  actualizar(dt: number, t: number, cerca: boolean) {
    this.aro.rotation.y = Math.sin(t * 1.5) * 0.4;
    this.estrella.rotation.z += dt * 2;
    this.brillo = Math.max(0, this.brillo - dt * 2);
    const s = 1 + (cerca ? 0.1 + Math.sin(t * 8) * 0.06 : 0) + this.brillo * 0.3;
    this.aro.scale.setScalar(s);
    this.grupo.position.y = this.punto.y + Math.sin(t * 2 + this.punto.x) * 0.06;
  }
}

/* ============================ corriente de aire ============================ */
/** Columna de viento: si Cinnabot planea dentro, sube muy alto. Se ve con rayas que suben y hojitas. */
export class Corriente {
  readonly grupo = new THREE.Group();
  private tex: THREE.CanvasTexture;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly radio: number,
    readonly alto: number,
  ) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const k = c.getContext("2d")!;
    for (let i = 0; i < 26; i++) {
      const xx = Math.random() * 128,
        yy = Math.random() * 128,
        l = 18 + Math.random() * 40;
      const g = k.createLinearGradient(0, yy, 0, yy + l);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,.9)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      k.fillStyle = g;
      k.fillRect(xx, yy, 2 + Math.random() * 2, l);
    }
    this.tex = new THREE.CanvasTexture(c);
    this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping;
    this.tex.repeat.set(3, alto / 4);
    for (const [r, o] of [
      [radio, 0.55],
      [radio * 0.6, 0.4],
    ] as const) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.85, alto, 32, 1, true),
        new THREE.MeshBasicMaterial({ map: this.tex, color: 0x9fe4ff, transparent: true, opacity: o + 0.3, depthWrite: false, side: THREE.DoubleSide }),
      );
      m.position.y = alto / 2;
      this.grupo.add(m);
    }
    const base = new THREE.Mesh(new THREE.RingGeometry(radio * 0.55, radio * 1.1, 32), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.75, depthWrite: false }));
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.03;
    this.grupo.add(base);
    this.grupo.position.set(x, y, z);
  }
  /** 0 fuera; hasta 1 dentro (más fuerte abajo). */
  fuerza(p: THREE.Vector3): number {
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    if (d > this.radio || p.y < this.y - 0.5 || p.y > this.y + this.alto + 0.5) return 0;
    return 0.75 + 0.25 * (1 - (p.y - this.y) / this.alto);
  }
  actualizar(dt: number, foco?: THREE.Vector3) {
    this.tex.offset.y -= dt * 1.6;
    // de lejos se desvanece (si no, parece una cascada flotando en el cielo)
    const d = foco ? Math.hypot(foco.x - this.x, foco.z - this.z) : 0;
    const k = Math.max(0, Math.min(1, (40 - d) / 15));
    this.grupo.visible = k > 0.01;
    this.grupo.children.forEach((c, i) => {
      const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.opacity = (i === 0 ? 0.85 : i === 1 ? 0.7 : 0.75) * k;
    });
    this.grupo.children[0].rotation.y += dt * 0.6;
    this.grupo.children[1].rotation.y -= dt * 0.9;
  }
}

/* ============================ botón de monedas azules ============================ */
export class Boton implements Suelo {
  readonly tipo: TipoSuelo = "puente";
  readonly grupo = new THREE.Group();
  activa = true;
  dx = 0;
  dy = 0;
  dz = 0;
  hundido = 0;
  private tapa: THREE.Mesh;
  alPisar: () => void = () => {};
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
  ) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.18, 32), plastico(0xe8ecff, { rugosidad: 0.35 }));
    base.position.y = 0.09;
    base.receiveShadow = base.castShadow = true;
    this.tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.22, 32), plastico(0x4f8dff, { rugosidad: 0.2, emisivo: 0x2f6bff, brillo: 0.35 }));
    this.tapa.position.y = 0.29;
    this.tapa.castShadow = true;
    const estrella = new THREE.Mesh(geoEstrella(0.3, 0.04), plastico(0xffffff, { emisivo: 0xbfe0ff, brillo: 0.5 }));
    estrella.rotation.x = -Math.PI / 2;
    estrella.position.y = 0.13;
    this.tapa.add(estrella);
    this.grupo.add(base, this.tapa);
    this.grupo.position.set(x, y, z);
  }
  get top() {
    return this.y + 0.4 - this.hundido * 0.2;
  }
  get bottom() {
    return this.y;
  }
  contiene(x: number, z: number, m = 0) {
    return Math.hypot(x - this.x, z - this.z) <= 0.66 + m;
  }
  empujar(p: { x: number; z: number }, r: number) {
    const dx = p.x - this.x,
      dz = p.z - this.z;
    const d = Math.hypot(dx, dz);
    const min = 0.85 + r;
    if (d >= min || d < 1e-5) return false;
    p.x = this.x + (dx / d) * min;
    p.z = this.z + (dz / d) * min;
    return true;
  }
  pisar() {
    if (this.hundido === 0) {
      this.hundido = 1;
      this.alPisar();
    }
  }
  soltar() {
    this.hundido = 0;
  }
  actualizar() {
    this.tapa.position.y = 0.29 - this.hundido * 0.18;
  }
}

/* ============================ pelota ============================ */
let texPelota: THREE.CanvasTexture | null = null;
export class Pelota {
  readonly malla: THREE.Mesh;
  readonly p: THREE.Vector3;
  readonly v = new THREE.Vector3();
  readonly radio = 0.45;
  private casa: THREE.Vector3;
  fuera = 0;
  constructor(x: number, y: number, z: number, tinte: number) {
    texPelota ??= (() => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 128;
      const k = c.getContext("2d")!;
      const col = ["#ff8fb8", "#ffffff", "#7cc8ff", "#ffffff", "#ffd84a", "#ffffff"];
      col.forEach((cc, i) => {
        k.fillStyle = cc;
        k.fillRect((i * 256) / col.length, 0, 256 / col.length + 1, 128);
      });
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    this.malla = new THREE.Mesh(new THREE.SphereGeometry(this.radio, 28, 18), new THREE.MeshPhysicalMaterial({ map: texPelota, color: tinte, roughness: 0.3, clearcoat: 0.6 }));
    this.malla.castShadow = true;
    this.malla.receiveShadow = true;
    this.p = new THREE.Vector3(x, y + this.radio, z);
    this.casa = this.p.clone();
  }
  /** Física simple: gravedad, rebote en el suelo, roce y giro según cómo rueda. */
  actualizar(dt: number, suelo: (x: number, z: number, y: number) => number | null) {
    if (this.fuera > 0) {
      this.fuera -= dt;
      if (this.fuera <= 0) {
        this.p.copy(this.casa);
        this.v.set(0, 0, 0);
        this.malla.visible = true;
      }
      return;
    }
    this.v.y -= 30 * dt;
    this.p.addScaledVector(this.v, dt);
    const s = suelo(this.p.x, this.p.z, this.p.y - this.radio + 0.3);
    if (s != null && this.p.y - this.radio < s) {
      this.p.y = s + this.radio;
      if (this.v.y < -2.5) this.v.y *= -0.55;
      else this.v.y = 0;
      const roce = Math.exp(-dt * 1.4);
      this.v.x *= roce;
      this.v.z *= roce;
    }
    this.malla.position.copy(this.p);
    // rodar: girar alrededor del eje perpendicular al movimiento
    const vel = Math.hypot(this.v.x, this.v.z);
    if (vel > 0.01) {
      const eje = new THREE.Vector3(this.v.z, 0, -this.v.x).normalize();
      this.malla.rotateOnWorldAxis(eje, (vel * dt) / this.radio);
    }
    if (this.p.y < this.casa.y - 20) {
      this.fuera = 1.2;
      this.malla.visible = false;
    }
  }
  empujar(fx: number, fy: number, fz: number) {
    this.v.x += fx;
    this.v.y = Math.max(this.v.y, fy);
    this.v.z += fz;
  }
}

/* ============================ cañón de nube ============================ */
/**
 * Cañón de nube: Cinnabot se mete por la boca y sale disparado en arco hasta otra isla.
 * El tubo apunta hacia el destino y se inclina según lo empinado del vuelo.
 */
export class Canon {
  readonly grupo = new THREE.Group();
  /** Desde dónde sale el vuelo. */
  readonly boca: P3;
  /** Segundos que faltan para poder volver a usarlo. */
  enfria = 0;
  private tubo = new THREE.Group();
  private anillo: THREE.Mesh;
  private flecha: THREE.Mesh;
  private tCarga = -1;
  private tDisparo = -1;
  private yaw: number;
  private incl: number;

  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
    hacia: P3,
    alto: number,
  ) {
    this.boca = { x, y: y + ALTURA_BOCA, z };
    // hacia dónde apunta: la dirección inicial del arco (ver puntoArco)
    const dx = hacia.x - x,
      dz = hacia.z - z;
    const horiz = Math.hypot(dx, dz) || 1;
    const vy = hacia.y - this.boca.y + 4 * alto;
    this.yaw = Math.atan2(dx, dz);
    this.incl = Math.PI / 2 - Math.atan2(vy, horiz);

    // base: un pedestal blanco sobre un cojín de nube
    const cojin = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.32, 14, 32), nubeMat());
    cojin.rotation.x = Math.PI / 2;
    cojin.position.y = 0.22;
    cojin.receiveShadow = true;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.5, 32), plastico(0xffffff, { rugosidad: 0.3 }));
    pedestal.position.y = 0.3;
    pedestal.castShadow = pedestal.receiveShadow = true;
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.06, 10, 36), plastico(0xffd54a, { metal: 0.85, rugosidad: 0.25, emisivo: 0xffa000, brillo: 0.3 }));
    aro.rotation.x = Math.PI / 2;
    aro.position.y = 0.55;

    // el tubo (gira desde la base hacia el destino)
    const largo = ALTURA_BOCA - 0.45;
    const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, largo, 36, 1, true), plastico(0xff9fcf, { rugosidad: 0.25 }));
    cuerpo.position.y = largo / 2;
    cuerpo.castShadow = true;
    const fondo = new THREE.Mesh(new THREE.SphereGeometry(0.58, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), plastico(0xff9fcf, { rugosidad: 0.25 }));
    fondo.castShadow = true;
    const interior = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, largo * 0.9, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x5a3d8f, roughness: 0.9, side: THREE.BackSide }));
    interior.position.y = largo / 2 + 0.02;
    const labio = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.09, 14, 40), plastico(0xffffff, { rugosidad: 0.2, emisivo: 0xffe6f4, brillo: 0.25 }));
    labio.rotation.x = Math.PI / 2;
    labio.position.y = largo;
    const franjas = [0.3, 0.62].map((h) => {
      const f = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.045, 8, 36), plastico(0xffffff, { rugosidad: 0.3 }));
      f.rotation.x = Math.PI / 2;
      f.position.y = largo * h;
      return f;
    });
    const estrella = new THREE.Mesh(geoEstrella(0.2, 0.05), plastico(0xfff3a8, { emisivo: 0xffd54a, brillo: 0.6 }));
    estrella.position.set(0, largo * 0.46, 0.56);
    this.tubo.add(cuerpo, fondo, interior, labio, ...franjas, estrella);
    this.tubo.position.y = 0.45;
    // un anillo que late en el suelo: «¡métete aquí!»
    this.anillo = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 40), new THREE.MeshBasicMaterial({ color: 0xffb3dc, transparent: true, opacity: 0.6, depthWrite: false }));
    this.anillo.rotation.x = -Math.PI / 2;
    this.anillo.position.y = 0.04;
    this.anillo.userData.sinAO = true;
    // una flechita que flota sobre la boca y apunta hacia abajo
    const geoFlecha = new THREE.ConeGeometry(0.2, 0.34, 4);
    geoFlecha.rotateX(Math.PI);
    this.flecha = new THREE.Mesh(geoFlecha, plastico(0xffffff, { emisivo: 0xbfe8ff, brillo: 0.7 }));
    this.grupo.add(cojin, pedestal, aro, this.tubo, this.anillo, this.flecha);
    this.grupo.position.set(x, y, z);
    this.tubo.rotation.set(0, 0, 0);
    this.tubo.rotation.order = "YXZ";
    this.tubo.rotation.y = this.yaw;
    this.tubo.rotation.x = this.incl;
  }

  /** Cinnabot se metió: el cañón se aprieta y tiembla. */
  cargar() {
    this.tCarga = 0;
  }
  /** ¡Pum! */
  disparar() {
    this.tCarga = -1;
    this.tDisparo = 0;
    this.enfria = 1.5;
  }

  actualizar(dt: number, t: number) {
    this.enfria = Math.max(0, this.enfria - dt);
    let sx = 1,
      sy = 1;
    if (this.tCarga >= 0) {
      this.tCarga += dt;
      const k = Math.min(1, this.tCarga / 0.4);
      sy = 1 - 0.22 * k;
      sx = 1 + 0.16 * k + Math.sin(t * 60) * 0.03 * k;
    } else if (this.tDisparo >= 0) {
      this.tDisparo += dt;
      const k = this.tDisparo;
      sy = 1 + 0.35 * Math.exp(-k * 7) * Math.cos(k * 22);
      sx = 1 - 0.18 * Math.exp(-k * 7) * Math.cos(k * 22);
      if (k > 1) this.tDisparo = -1;
    } else {
      sy = 1 + Math.sin(t * 3) * 0.02;
    }
    this.tubo.scale.set(sx, sy, sx);
    // el tubo apunta y además se mece un poquito
    this.tubo.rotation.x = this.incl + Math.sin(t * 1.4) * 0.04;
    const listo = this.enfria <= 0 && this.tCarga < 0;
    this.anillo.visible = listo;
    this.flecha.visible = listo;
    const p = 1 + Math.sin(t * 4) * 0.08;
    this.anillo.scale.set(p, p, p);
    (this.anillo.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 4) * 0.2;
    this.flecha.position.y = ALTURA_BOCA + 0.9 + Math.sin(t * 4) * 0.15;
    this.flecha.rotation.y = t * 2;
  }
}

/* ============================ arcoíris ============================ */
/** Un arcoíris de caramelo: siete bandas en medio aro, con una nube en cada pie. */
export function crearArcoiris(radio: number): THREE.Group {
  const g = new THREE.Group();
  const colores = [0xff8fa8, 0xffb36b, 0xffe27a, 0x9fe8a6, 0x8fd3ff, 0xa9a2ff, 0xd6a6ff];
  const grosor = radio * 0.055;
  colores.forEach((c, i) => {
    const r = radio - i * grosor * 1.9;
    const banda = new THREE.Mesh(
      new THREE.TorusGeometry(r, grosor, 10, 64, Math.PI),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.92 }),
    );
    banda.userData.sinAO = true;
    g.add(banda);
  });
  for (const lado of [-1, 1]) {
    const pie = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(radio * (0.16 + (k % 2) * 0.05), 2), nubeMat());
      b.position.set((k - 1.5) * radio * 0.12, (k % 2) * radio * 0.05, ((k * 7) % 3) * radio * 0.04 - radio * 0.04);
      pie.add(b);
    }
    pie.position.x = lado * (radio - grosor * 6);
    g.add(pie);
  }
  return g;
}

/* ============================ cascadas ============================ */
/**
 * Cascada que sale por debajo del pasto de una isla y cae al vacío: una cinta curva con rayas de agua que
 * bajan (textura animada), que se desvanece hacia abajo, con espuma arriba y bruma donde se pierde.
 */
export class Cascada {
  readonly grupo = new THREE.Group();
  private alfa: THREE.CanvasTexture;
  private t = Math.random() * 10;
  /** Puntos (en el mundo) de la espuma de arriba y de la bruma de abajo. */
  readonly arriba = new THREE.Vector3();
  readonly abajo = new THREE.Vector3();
  constructor(x: number, y: number, z: number, afuera: THREE.Vector3, ancho = 1.6, largo = 15) {
    const geo = new THREE.PlaneGeometry(ancho, largo, 1, 24);
    const p = geo.getAttribute("position");
    const col = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const v = (largo / 2 - p.getY(i)) / largo; // 0 arriba … 1 abajo
      // la cinta sale hacia afuera y después cae (parábola) y se abre un poco
      p.setXYZ(i, p.getX(i) * (1 + v * 0.6), -v * largo, Math.sqrt(v) * 1.6 + v * 0.8);
      const borde = 1 - Math.pow(Math.abs(p.getX(i)) / (ancho * (1 + v * 0.6) * 0.5), 6) * 0.5;
      col.set([0.88 + 0.12 * (1 - v), 0.96, 1, borde * (1 - Math.pow(v, 1.6))], i * 4);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
    geo.computeVertexNormals();
    const base = texAgua();
    this.alfa = base.clone();
    this.alfa.needsUpdate = true;
    this.alfa.repeat.set(1, largo / 6);
    // en el reino del volcán, la cascada es de lava (brilla)
    const lava = tema.cascada === "lava";
    const malla = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: lava ? new THREE.Color(0xffb04a).multiplyScalar(2) : 0xffffff, alphaMap: this.alfa, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: !lava }));
    malla.userData.sinAO = true;
    // una capa de fondo más azul y suave, para que el agua tenga cuerpo
    const fondo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: lava ? new THREE.Color(0xff5a1a).multiplyScalar(1.6) : 0x8fd0ff, vertexColors: true, transparent: true, opacity: lava ? 0.8 : 0.45, depthWrite: false, side: THREE.DoubleSide, toneMapped: !lava }));
    fondo.position.z = -0.05;
    fondo.userData.sinAO = true;
    this.grupo.add(fondo, malla);
    this.grupo.position.set(x, y, z);
    this.grupo.lookAt(x + afuera.x, y, z + afuera.z);
    this.arriba.set(x + afuera.x * 0.5, y - 0.2, z + afuera.z * 0.5);
    this.abajo.set(x + afuera.x * 2.4, y - largo * 0.7, z + afuera.z * 2.4);
  }
  actualizar(dt: number) {
    this.t += dt;
    this.alfa.offset.y = this.t * 0.9;
  }
}

/* ============================ enredadera para trepar ============================ */
/** Pilar de roca con una enredadera de hojas y florcitas: se trepa empujando hacia el muro. */
export function crearEnredadera(alto: number, ancho = 1.6): THREE.Group {
  const g = new THREE.Group();
  // el pilar (queda medio metido en la isla de arriba)
  const pilar = new THREE.Mesh(new THREE.CylinderGeometry(ancho * 0.62, ancho * 0.72, alto + 0.6, 20), plastico(0xf3d9c6, { rugosidad: 0.6 }));
  pilar.position.set(0, alto / 2 - 0.4, -ancho * 0.55);
  pilar.castShadow = pilar.receiveShadow = true;
  g.add(pilar);
  const verde = plastico(0x5fbf5a, { rugosidad: 0.5 });
  const hoja = plastico(0x8edc6c, { rugosidad: 0.45 });
  const geoHoja = new THREE.SphereGeometry(0.17, 10, 6);
  geoHoja.scale(1.3, 0.5, 1);
  // tallos que suben serpenteando
  for (let k = 0; k < 3; k++) {
    const x0 = (k - 1) * ancho * 0.3;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const y = (i / 12) * alto;
      pts.push(new THREE.Vector3(x0 + Math.sin(y * 1.6 + k * 2) * 0.16, y, 0.08 + Math.cos(y * 1.3 + k) * 0.04));
    }
    const curva = new THREE.CatmullRomCurve3(pts);
    const tallo = new THREE.Mesh(new THREE.TubeGeometry(curva, 40, 0.05, 6, false), verde);
    g.add(tallo);
    for (let i = 0; i < Math.round(alto * 3.2); i++) {
      const p = curva.getPoint((i + 0.5) / Math.round(alto * 3.2));
      const h = new THREE.Mesh(geoHoja, hoja);
      h.position.set(p.x + (i % 2 ? 0.14 : -0.14), p.y, p.z + 0.05);
      h.rotation.set(Math.PI / 2 - 0.4, 0, (i % 2 ? -1 : 1) * 0.6);
      g.add(h);
      if (i % 5 === 2) {
        const flor = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), plastico([0xff9fc7, 0xfff07a, 0xffffff][i % 3], { emisivo: 0xffffff, brillo: 0.1 }));
        flor.position.set(p.x, p.y + 0.08, p.z + 0.16);
        g.add(flor);
      }
    }
  }
  return g;
}

/* ============================ arco de fútbol ============================ */
/** Arco con red: la boca mira hacia +z local. */
export class Arco {
  readonly grupo = new THREE.Group();
  readonly ancho = 3;
  readonly fondo = 1.3;
  readonly alto = 1.9;
  hecho = false;
  private red: THREE.Mesh;
  private t = 0;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly giro: number,
  ) {
    const blanco = plastico(0xffffff, { rugosidad: 0.3 });
    const rosado = plastico(0xff8fbe, { rugosidad: 0.3 });
    const palo = (a: number, largo: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, largo, 12), mat);
      m.castShadow = true;
      return m;
    };
    for (const s of [-1, 1]) {
      const p = palo(0, this.alto, s > 0 ? rosado : blanco);
      p.position.set((s * this.ancho) / 2, this.alto / 2, 0);
      this.grupo.add(p);
      const atras = palo(0, this.alto, blanco);
      atras.position.set((s * this.ancho) / 2, this.alto / 2, -this.fondo);
      atras.scale.y = 0.6;
      atras.position.y = this.alto * 0.3;
      this.grupo.add(atras);
    }
    const travesano = palo(0, this.ancho, rosado);
    travesano.rotation.z = Math.PI / 2;
    travesano.position.y = this.alto;
    this.grupo.add(travesano);
    // la red: cuadriculado dibujado
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const k = c.getContext("2d")!;
    k.strokeStyle = "rgba(255,255,255,0.9)";
    k.lineWidth = 3;
    for (let i = 0; i <= 128; i += 16) {
      k.beginPath();
      k.moveTo(i, 0);
      k.lineTo(i, 128);
      k.moveTo(0, i);
      k.lineTo(128, i);
      k.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    const geoRed = new THREE.PlaneGeometry(this.ancho, this.alto * 1.05, 8, 6);
    this.red = new THREE.Mesh(geoRed, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.red.position.set(0, this.alto / 2, -this.fondo * 0.7);
    this.red.rotation.x = -0.35;
    this.red.userData.sinAO = true;
    this.grupo.add(this.red);
    this.grupo.position.set(x, y, z);
    this.grupo.rotation.y = giro;
  }
  /** ¿La pelota entró? (posición en el mundo). */
  adentro(p: THREE.Vector3): boolean {
    const dx = p.x - this.x,
      dz = p.z - this.z;
    const c = Math.cos(this.giro),
      s = Math.sin(this.giro);
    const lx = dx * c - dz * s,
      lz = dx * s + dz * c;
    return Math.abs(lx) < this.ancho / 2 - 0.15 && lz < -0.1 && lz > -this.fondo - 0.2 && p.y < this.y + this.alto;
  }
  festejar() {
    this.hecho = true;
    this.t = 1;
  }
  actualizar(dt: number) {
    this.t = Math.max(0, this.t - dt);
    // la red se infla al recibir el gol
    this.red.scale.set(1, 1, 1);
    this.red.position.z = -this.fondo * 0.7 - Math.sin(this.t * 20) * this.t * 0.4;
  }
}

/* ============================ baldosas musicales ============================ */
const COLORES_BALDOSA = [0xff7fae, 0xffd24a, 0x6fc3ff, 0x7fdc7a];
/** Cuatro baldosas de colores (2×2) que se encienden y suenan: el juego de «Simón dice». */
export class Baldosas {
  readonly grupo = new THREE.Group();
  readonly centros: THREE.Vector3[] = [];
  readonly radio = 1.05;
  private mats: THREE.MeshStandardMaterial[] = [];
  private luz = [0, 0, 0, 0];
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
  ) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.4, 0.12, 40), plastico(0xffffff, { rugosidad: 0.3 }));
    base.position.y = 0.05;
    base.receiveShadow = true;
    this.grupo.add(base);
    COLORES_BALDOSA.forEach((col, i) => {
      const dx = i % 2 ? 1.35 : -1.35,
        dz = i < 2 ? -1.35 : 1.35;
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, emissive: new THREE.Color(col), emissiveIntensity: 0.05 });
      this.mats.push(mat);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(this.radio, this.radio + 0.05, 0.16, 32), mat);
      b.position.set(dx, 0.13, dz);
      b.receiveShadow = true;
      this.grupo.add(b);
      this.centros.push(new THREE.Vector3(x + dx, y, z + dz));
    });
    const estrella = new THREE.Mesh(geoEstrella(0.35, 0.08), plastico(0xffffff, { emisivo: 0xfff2b0, brillo: 0.5 }));
    estrella.rotation.x = -Math.PI / 2;
    estrella.position.y = 0.2;
    this.grupo.add(estrella);
    this.grupo.position.set(x, y, z);
  }
  /** ¿Sobre qué baldosa está (x, z)? (-1 = ninguna). */
  cual(x: number, z: number): number {
    return this.centros.findIndex((c) => Math.hypot(c.x - x, c.z - z) < this.radio);
  }
  encender(i: number) {
    this.luz[i] = 1;
  }
  actualizar(dt: number) {
    this.luz.forEach((l, i) => {
      this.luz[i] = Math.max(0, l - dt * 2.2);
      this.mats[i].emissiveIntensity = 0.05 + this.luz[i] * 1.4;
    });
  }
}

/* ============================ la meta ============================ */
/**
 * La Puerta Estrella: la meta de los niveles sin jefe. Un arco de arcoíris con una estrella gigante que
 * gira y brilla en el medio; al cruzarla, la estrella explota en chispas.
 */
export class Meta {
  readonly grupo = new THREE.Group();
  private estrella: THREE.Mesh;
  private anillo: THREE.Group;
  private cruzada = 0;
  constructor(x: number, y: number, z: number) {
    const colores = [0xff8fa8, 0xffb36b, 0xffe27a, 0x9fe8a6, 0x8fd3ff, 0xa9a2ff];
    this.anillo = new THREE.Group();
    colores.forEach((c, i) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(2.1 - i * 0.13, 0.075, 8, 48, Math.PI), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.3 }));
      t.castShadow = true;
      this.anillo.add(t);
    });
    for (const lado of [-1, 1]) {
      const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.4, 16), plastico(0xffffff, { rugosidad: 0.4 }));
      pie.position.set(lado * 1.75, 0.2, 0);
      pie.castShadow = true;
      this.grupo.add(pie);
    }
    this.anillo.position.y = 0.2;
    const forma = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.42 : 0.95;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) forma.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else forma.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = new THREE.ExtrudeGeometry(forma, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
    g.center();
    this.estrella = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xfff27a, emissive: 0xffd04a, emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.2 }));
    this.estrella.position.y = 1.4;
    this.estrella.castShadow = true;
    const halo = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    halo.position.y = 1.4;
    halo.userData.sinAO = true;
    this.grupo.add(this.anillo, this.estrella, halo);
    this.grupo.position.set(x, y, z);
  }
  cruzar() {
    this.cruzada = 0.001;
  }
  actualizar(dt: number, t: number) {
    this.estrella.rotation.y = t * 2;
    this.estrella.position.y = 1.4 + Math.sin(t * 2.5) * 0.15;
    if (this.cruzada > 0) {
      this.cruzada += dt;
      const k = Math.min(1, this.cruzada / 0.6);
      this.estrella.scale.setScalar(Math.max(0.01, 1 + k * 0.6 - k * k * 1.6));
      this.estrella.rotation.y = t * 12;
    }
  }
}
