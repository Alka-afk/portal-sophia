/**
 * La introducción como cinemática (en el mismo motor, sin video): seis tomas con cámara que se mueve,
 * personajes animados, la tormenta y subtítulos cortos.
 *
 *  1. 0–7 s    Grúa sobre Cinnaria, la ciudad de Cinnabot entre las nubes: Cinnabot y sus ocho amigos bailan
 *              bajo los Cristales Arcoíris.
 *  2. 7–13 s   Vuelta alrededor de la ronda; se hace de noche y Cinnabot se queda dormido.
 *  3. 13–20 s  Cámara baja mirando al norte: llega el Barón Granizo con su Tormenta Gris (relámpagos,
 *              granizo y lluvia). Cinnabot sigue durmiendo.
 *  4. 20–27 s  Caen jaulas sobre los amigos, los cristales suben en espiral y todo se va con el Barón (que se
 *              lleva a toda la gente de la ciudad por el poder oculto de Cinnaria).
 *  5. 27–31 s  Amanece: Cinnabot, solo, despierta y mira a los lados.
 *  6. 31–38 s  Enciende el propulsor, salta feliz y mira hacia la Fortaleza Tormenta.
 *
 * Al terminar (o al saltarla) deja el mundo como estaba y avisa para empezar el capítulo.
 */
import * as THREE from "three";
import type { Sonido } from "./audio";
import type { Cinnabot, Pose } from "./cinnabot";
import type { Particulas, Textos } from "./efectos";
import { geoBolaNube, plastico, texturaArcoiris, texturaCaritaBot, texturaOjosEnojados } from "./geometrias";
import type { Luces } from "./mundo";
import type { NubesSuaves } from "./nubes";
import { caritaFeliz, crearBot } from "./objetos";
import type { P3 } from "./tipos";

export interface EscenarioCine {
  escena: THREE.Scene;
  camara: THREE.PerspectiveCamera;
  cinnabot: Cinnabot;
  particulas: Particulas;
  textos: Textos;
  sonido: Sonido;
  luces: Luces;
  cielo: THREE.Mesh;
  nubes: NubesSuaves;
  /** Donde está Cinnabot (el inicio del capítulo). */
  centro: P3;
  /** Cuánto sol se ve (el resplandor del postprocesado). */
  sol(k: number): void;
  /** Lo que se esconde mientras dura (letreros, monedas…). */
  ocultar: THREE.Object3D[];
  sacudir(f: number): void;
}
export interface UICine {
  subtitulo(texto: string | null): void;
  destello(): void;
}

const DURACION = 38;
const SUBTITULOS: [number, number, string][] = [
  [0.8, 6.6, "Entre las nubes flota Cinnaria, la ciudad de Cinnabot…"],
  [7.2, 12.6, "…donde vivía feliz con sus amigos y toda su gente."],
  [14, 19.6, "Pero una noche llegó el Barón Granizo con su Tormenta Gris."],
  [20.4, 26.6, "Quería el poder oculto de Cinnaria: se llevó a sus amigos y a toda la ciudad."],
  [27.6, 30.8, "A la mañana siguiente, Cinnabot despertó solo…"],
  [31.4, 37.4, "…pero con su propulsor nuevo, ¡va a traerlos de vuelta!"],
];
const AMIGOS = [
  { nombre: "Copito", color: 0xffffff },
  { nombre: "Brisa", color: 0xb8f0d8 },
  { nombre: "Gotita", color: 0x9fd3ff },
  { nombre: "Pompón", color: 0xffb8d9 },
  { nombre: "Lucero", color: 0xfff09a },
  { nombre: "Ascua", color: 0xffb08a },
  { nombre: "Nébula", color: 0xc8b8ff },
  { nombre: "Kumo", color: 0xffc8dc },
];

const suave = (x: number) => x * x * (3 - 2 * x);
const tramo = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** Colores del cielo, la niebla y las luces: de día y en la tormenta. */
const DIA = { arriba: 0x3a86f5, medio: 0x8cc4ff, horizonte: 0xdcecff, abajo: 0x7fb0f2 };
const TORMENTA = { arriba: 0x1f1c46, medio: 0x3a3670, horizonte: 0x6e5f93, abajo: 0x2e2b58, niebla: 0x5c5786 };

function jaulita(): THREE.Group {
  const g = new THREE.Group();
  const morado = plastico(0x7d6bc0);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.16, 20), morado);
  base.position.y = 0.08;
  const tapa = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), morado);
  tapa.position.y = 1.25;
  g.add(base, tapa);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 6), plastico(0xd9d2ff, { metal: 0.6, rugosidad: 0.3 }));
    b.position.set(Math.cos(a) * 0.58, 0.7, Math.sin(a) * 0.58);
    g.add(b);
  }
  const candado = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.1), plastico(0xffd54a, { metal: 0.8, rugosidad: 0.25 }));
  candado.position.set(0, 0.5, 0.62);
  g.add(candado);
  g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  return g;
}

/** El Barón Granizo: un nubarrón gigante con corona de hielo, ojos enojados y una sonrisa malvada. */
function crearBaron(): { grupo: THREE.Group; manos: THREE.Mesh[]; ojos: THREE.MeshBasicMaterial; abiertos: THREE.Texture; cerrados: THREE.Texture } {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x5a5290, roughness: 0.85, emissive: 0x241f4f, emissiveIntensity: 0.4 });
  const bolas: [number, number, number, number][] = [
    [0, 0, 0, 2.4],
    [-1.9, -0.3, 0.2, 1.7],
    [1.9, -0.3, 0.2, 1.7],
    [-1, 1.2, -0.2, 1.6],
    [1.1, 1.1, -0.1, 1.5],
    [0, -1, 0.6, 1.6],
    [-3, -0.8, -0.3, 1.1],
    [3, -0.8, -0.3, 1.1],
  ];
  bolas.forEach(([x, y, z, r], i) => {
    // la cara va sobre bolas lisas (la del centro y la de abajo); el resto, con bultos de nube
    const b = new THREE.Mesh(i === 0 || i === 5 ? new THREE.IcosahedronGeometry(r, 5) : geoBolaNube(r, i + 70), mat);
    b.position.set(x, y, z);
    b.castShadow = true;
    g.add(b);
  });
  const abiertos = texturaOjosEnojados("#1c1640");
  const cerrados = texturaOjosEnojados("#1c1640", true);
  const ojos = new THREE.MeshBasicMaterial({ map: abiertos, transparent: true, depthWrite: false });
  const caraOjos = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), ojos);
  caraOjos.position.set(0, 0.55, 2.56);
  // sonrisa malvada con dientes
  const lb = document.createElement("canvas");
  lb.width = 256;
  lb.height = 96;
  const c = lb.getContext("2d")!;
  c.fillStyle = "#1c1640";
  c.beginPath();
  c.moveTo(20, 20);
  c.quadraticCurveTo(128, 120, 236, 20);
  c.quadraticCurveTo(128, 70, 20, 20);
  c.fill();
  c.fillStyle = "#ffffff";
  for (const x of [92, 150]) {
    c.beginPath();
    c.moveTo(x - 12, 46);
    c.lineTo(x + 12, 46);
    c.lineTo(x, 64);
    c.fill();
  }
  const texBoca = new THREE.CanvasTexture(lb);
  texBoca.colorSpace = THREE.SRGBColorSpace;
  const boca = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.98), new THREE.MeshBasicMaterial({ map: texBoca, transparent: true, depthWrite: false }));
  boca.position.set(0, -0.72, 2.48);
  // corona de hielo
  const hielo = new THREE.MeshPhysicalMaterial({ color: 0xcdeeff, roughness: 0.1, transmission: 0.2, emissive: 0x6fc4ff, emissiveIntensity: 0.9, clearcoat: 1 });
  const aro = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.22, 10, 28), hielo);
  aro.rotation.x = Math.PI / 2;
  aro.position.y = 2.55;
  g.add(caraOjos, boca, aro);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pico = new THREE.Mesh(new THREE.ConeGeometry(0.26, i % 2 ? 0.9 : 1.4, 6), hielo);
    pico.position.set(Math.cos(a) * 1.15, 3.1 + (i % 2 ? -0.2 : 0.05), Math.sin(a) * 1.15);
    g.add(pico);
  }
  // manitos de nube
  const manos = [-1, 1].map((s) => {
    const m = new THREE.Mesh(geoBolaNube(0.8, 90 + s), mat);
    m.position.set(s * 3.6, -0.4, 1);
    g.add(m);
    return m;
  });
  return { grupo: g, manos, ojos, abiertos, cerrados };
}

export class Cinematica {
  private t = 0;
  private hecho = new Set<string>();
  private terminado = false;
  private actores = new THREE.Group();
  private amigos: { bot: ReturnType<typeof crearBot>; base: THREE.Vector3; jaula: THREE.Group; fase: number; tCae: number }[] = [];
  private cristales: { m: THREE.Mesh; a: number }[] = [];
  private baron: ReturnType<typeof crearBaron>;
  private rayos: { m: THREE.Mesh; vida: number }[] = [];
  private caraTriste = texturaCaritaBot(false);
  private c: THREE.Vector3;
  private cieloU: Record<string, THREE.IUniform>;
  private original: { niebla: THREE.Color; sol: number; amb: number; borde: number; fondo: THREE.Color | null };
  private ultimoSub = "";
  private camP = new THREE.Vector3();
  private camM = new THREE.Vector3();

  constructor(
    private e: EscenarioCine,
    private ui: UICine,
    private alTerminar: () => void,
  ) {
    this.c = new THREE.Vector3(e.centro.x, e.centro.y, e.centro.z);
    this.cieloU = (e.cielo.material as THREE.ShaderMaterial).uniforms;
    const f = e.escena.fog as THREE.Fog;
    this.original = { niebla: f.color.clone(), sol: e.luces.sol.intensity, amb: e.luces.ambiente.intensity, borde: e.luces.borde.intensity, fondo: (e.escena.background as THREE.Color | null)?.clone() ?? null };
    for (const o of e.ocultar) o.visible = false;
    // los siete amigos en ronda alrededor de Cinnabot
    AMIGOS.forEach((a, i) => {
      const ang = -Math.PI / 2 + (i / AMIGOS.length) * Math.PI * 2;
      const bot = crearBot(a.color, 1.35);
      bot.visor.map = caritaFeliz();
      const base = new THREE.Vector3(this.c.x + Math.cos(ang) * 2.7, this.c.y, this.c.z + Math.sin(ang) * 2.7);
      bot.grupo.position.copy(base);
      const jaula = jaulita();
      jaula.visible = false;
      this.actores.add(bot.grupo, jaula);
      this.amigos.push({ bot, base, jaula, fase: i * 1.3, tCae: 20.6 + i * 0.45 });
    });
    // los cinco Cristales Arcoíris girando sobre la ronda
    const tex = texturaArcoiris();
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.3, roughness: 0.2 }));
      m.scale.y = 1.5;
      this.actores.add(m);
      this.cristales.push({ m, a: (i / 5) * Math.PI * 2 });
    }
    this.baron = crearBaron();
    this.baron.grupo.visible = false;
    this.baron.grupo.scale.setScalar(1.6);
    this.actores.add(this.baron.grupo);
    e.escena.add(this.actores);
    this.e.sonido.cancion("pradera");
    this.e.camara.fov = 38;
    this.e.camara.updateProjectionMatrix();
  }

  /** Corta la cinemática (botón «Saltar»). */
  saltar() {
    this.terminar();
  }

  private una(clave: string, cuando: number, f: () => void) {
    if (this.t >= cuando && !this.hecho.has(clave)) {
      this.hecho.add(clave);
      if (this.t - cuando < 0.6) f(); // si se saltó tiempo, no se disparan todos juntos
    }
  }

  private camara(p: THREE.Vector3, m: THREE.Vector3) {
    // la cámara llega suave a cada encuadre (sin saltos bruscos entre tomas, salvo los cortes)
    this.camP.copy(p);
    this.camM.copy(m);
    this.e.camara.position.copy(this.camP);
    this.e.camara.lookAt(this.camM);
  }

  private tormenta(k: number) {
    const u = this.cieloU;
    const mezcla = (a: number, b: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
    u.arriba.value.copy(mezcla(DIA.arriba, TORMENTA.arriba));
    u.medio.value.copy(mezcla(DIA.medio, TORMENTA.medio));
    u.horizonte.value.copy(mezcla(DIA.horizonte, TORMENTA.horizonte));
    u.abajo.value.copy(mezcla(DIA.abajo, TORMENTA.abajo));
    const f = this.e.escena.fog as THREE.Fog;
    f.color.copy(this.original.niebla).lerp(new THREE.Color(TORMENTA.niebla), k);
    if (this.e.escena.background instanceof THREE.Color) this.e.escena.background.copy(f.color);
    this.e.luces.sol.intensity = this.original.sol * (1 - k * 0.72);
    this.e.luces.ambiente.intensity = this.original.amb * (1 - k * 0.45);
    this.e.luces.borde.intensity = this.original.borde * (1 + k * 0.6);
    this.e.nubes.oscurecer(k);
    this.e.sol(1 - k);
  }

  private rayo(desde: THREE.Vector3, hasta: THREE.Vector3) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const p = desde.clone().lerp(hasta, i / 8);
      if (i > 0 && i < 8) p.add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6));
      pts.push(p);
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0), 40, 0.12, 5, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 4), transparent: true, toneMapped: false }));
    this.actores.add(m);
    this.rayos.push({ m, vida: 0.35 });
    this.ui.destello();
    this.e.sonido.tocar("trueno");
    this.e.sacudir(0.6);
    this.e.particulas.emitir(hasta.x, hasta.y + 0.2, hasta.z, { n: 18, color: [0xffffff, 0xd9ccff, 0xfff3a8], vel: 6, arriba: 4, tam: 0.3, vida: 0.5, gravedad: 10 });
  }

  actualizar(dt: number) {
    if (this.terminado) return;
    this.t += dt;
    const t = this.t;
    const c = this.c;
    const e = this.e;

    // ---- subtítulos ----
    const sub = SUBTITULOS.find(([a, b]) => t >= a && t < b)?.[2] ?? "";
    if (sub !== this.ultimoSub) {
      this.ultimoSub = sub;
      this.ui.subtitulo(sub || null);
    }

    // ---- cielo: de día → tormenta (13–16 s) → amanecer (26–30 s) ----
    const k = suave(tramo(t, 12.4, 16)) * (1 - suave(tramo(t, 25.5, 30)));
    this.tormenta(k);

    // ---- Cinnabot ----
    let pose: Pose = { estado: "celebra", t, rapidez: 0, vy: 0, enSuelo: true, carga: 0, invulnerable: false };
    const pos = c.clone();
    let dir = 0;
    if (t >= 11 && t < 29) pose = { ...pose, estado: "quieto", t: 13 + (t - 11) }; // dormido (con «z»)
    else if (t >= 29 && t < 32.2) pose = { ...pose, estado: "quieto", t: 1.6 + (t - 29) * 1.1 }; // despierta y mira a los lados
    else if (t >= 32.2 && t < 33.4) {
      // ¡propulsor a todo!: sube y baja
      const s = tramo(t, 32.2, 33.4);
      pos.y += Math.sin(s * Math.PI) * 2.2;
      pose = { ...pose, estado: s < 0.5 ? "aire" : "mortal", t: t - 32.2, vy: s < 0.5 ? 6 : -4, enSuelo: false };
      if (s < 0.15) e.particulas.emitir(pos.x, pos.y, pos.z, { n: 3, color: [0x9ef0ff, 0xffffff], vel: 1.5, arriba: -3, tam: 0.3, vida: 0.4, gravedad: 0 });
    } else if (t >= 33.4) {
      // se da vuelta y mira hacia la fortaleza
      dir = Math.PI * suave(tramo(t, 34.6, 35.6));
      pose = { ...pose, estado: t < 34.6 ? "celebra" : "quieto", t: t < 34.6 ? t : 0.5 };
    }
    e.cinnabot.animar(dt, pose, pos, dir);
    this.una("salta", 32.2, () => {
      e.sonido.tocar("salto3");
      e.particulas.emitir(c.x, c.y + 0.1, c.z, { n: 22, color: 0xffffff, vel: 4, arriba: 0.5, tam: 0.5, vida: 0.5, gravedad: 0, plano: true, radio: 0.4 });
    });
    this.una("yay", 33.5, () => e.textos.mostrar("¡Vamos!", c.x, c.y + 2.3, c.z, "#ff6fae", 0.32));

    // ---- amigos: bailan, se asustan, los encierran ----
    for (const [i, a] of this.amigos.entries()) {
      const g = a.bot.grupo;
      if (t < 11) {
        // baile en ronda: saltitos y giros
        const salto = Math.abs(Math.sin(t * 4 + a.fase));
        g.position.set(a.base.x, a.base.y + salto * 0.45, a.base.z);
        g.rotation.y = Math.atan2(c.x - a.base.x, c.z - a.base.z) + Math.sin(t * 2 + a.fase) * 0.5;
        g.scale.set(1.35 * (1 + (1 - salto) * 0.08), 1.35 * (1 - (1 - salto) * 0.1), 1.35 * (1 + (1 - salto) * 0.08));
        for (const [n, o] of a.bot.orejas.entries()) o.rotation.z = (n ? -1 : 1) * (1.2 + Math.sin(t * 9 + a.fase) * 0.35);
      } else if (t < a.tCae) {
        // de noche duermen… hasta que llega la tormenta: se asustan y tiemblan
        g.position.copy(a.base);
        g.scale.setScalar(1.35);
        if (t > 14.5) {
          a.bot.visor.map = this.caraTriste;
          g.position.x += Math.sin(t * 40 + i) * 0.04;
          g.rotation.y = Math.atan2(0 - a.base.x, -30 - a.base.z);
          if (t > 16 + i * 0.3) g.position.y += Math.abs(Math.sin(t * 7 + i)) * 0.25;
        }
      }
      // la jaula cae del cielo, rebota y después sube con el amigo adentro hacia el Barón
      if (t >= a.tCae - 0.5) {
        a.jaula.visible = true;
        const cae = tramo(t, a.tCae - 0.5, a.tCae);
        const rebote = t > a.tCae ? Math.abs(Math.sin((t - a.tCae) * 14)) * Math.exp(-(t - a.tCae) * 6) * 0.35 : 0;
        a.jaula.position.set(a.base.x, a.base.y + (1 - cae * cae) * 8 + rebote, a.base.z);
        a.jaula.rotation.y = t * 0.5 + i;
        this.una(`jaula${i}`, a.tCae, () => {
          e.sonido.tocar("jaula");
          e.sacudir(0.25);
          e.particulas.emitir(a.base.x, a.base.y + 0.1, a.base.z, { n: 14, color: [0xffffff, 0xd9d2ff], vel: 3, arriba: 1, tam: 0.4, vida: 0.4, gravedad: 0, plano: true, radio: 0.6 });
        });
        if (t >= a.tCae) g.position.set(a.jaula.position.x, a.jaula.position.y + 0.15, a.jaula.position.z);
        const sube = tramo(t, 24.4 + i * 0.25, 27.2 + i * 0.25);
        if (sube > 0) {
          const destino = this.baron.grupo.position;
          const s = suave(sube);
          a.jaula.position.lerpVectors(new THREE.Vector3(a.base.x, a.base.y, a.base.z), destino, s);
          a.jaula.position.y += Math.sin(s * Math.PI) * 3;
          a.jaula.scale.setScalar(1 - s * 0.85);
          g.position.copy(a.jaula.position).y += 0.15 * (1 - s);
          g.scale.setScalar(1.35 * (1 - s * 0.85));
          g.visible = a.jaula.visible = sube < 1;
        }
      }
    }

    // ---- cristales: giran sobre la ronda y luego se van en espiral ----
    for (const [i, cr] of this.cristales.entries()) {
      const roba = suave(tramo(t, 23.2 + i * 0.2, 25.6 + i * 0.2));
      const a = cr.a + t * (0.8 + roba * 4);
      const r = 1.6 * (1 - roba * 0.7);
      const base = new THREE.Vector3(c.x + Math.cos(a) * r, c.y + 4 + Math.sin(t * 2 + i) * 0.15, c.z + Math.sin(a) * r);
      cr.m.position.copy(base).lerp(this.baron.grupo.position, roba);
      cr.m.rotation.y = t * 2;
      cr.m.visible = roba < 0.98;
      if (roba > 0 && roba < 0.98 && Math.random() < 0.5) e.particulas.emitir(cr.m.position.x, cr.m.position.y, cr.m.position.z, { n: 1, color: [0xff8fab, 0xfff07a, 0x7cc8ff, 0xb9a2ff], vel: 0.4, arriba: 0, tam: 0.3, vida: 0.6, gravedad: 0 });
    }

    // ---- el Barón Granizo ----
    const b = this.baron;
    const llega = suave(tramo(t, 13.2, 17.2));
    const seVa = suave(tramo(t, 26.4, 29.5));
    b.grupo.visible = t > 13 && seVa < 1;
    if (b.grupo.visible) {
      const ini = new THREE.Vector3(c.x, 34, c.z - 90),
        arriba = new THREE.Vector3(c.x, 7.4, c.z - 11),
        fin = new THREE.Vector3(c.x + 30, 40, c.z - 100);
      b.grupo.position.lerpVectors(ini, arriba, llega).lerp(fin, seVa);
      b.grupo.position.y += Math.sin(t * 1.8) * 0.4;
      // se ríe: sacude el cuerpo y las manos
      const rie = tramo(t, 17, 17.2) * (1 - tramo(t, 19.5, 20));
      b.grupo.rotation.z = Math.sin(t * 18) * 0.04 * rie + Math.sin(t * 0.8) * 0.05;
      b.grupo.scale.setScalar(1.6 * (1 + Math.sin(t * 20) * 0.02 * rie));
      b.manos[0].position.y = -0.4 + Math.sin(t * 6) * 0.3;
      b.manos[1].position.y = -0.4 + Math.sin(t * 6 + 2) * 0.3;
      b.ojos.map = Math.sin(t * 1.3) > 0.97 ? b.cerrados : b.abiertos;
      // granizo y lluvia mientras está encima del pueblo
      if (llega > 0.6 && seVa < 0.3) {
        for (let n = 0; n < 4; n++)
          e.particulas.emitir(c.x + (Math.random() - 0.5) * 26, c.y + 12, c.z + (Math.random() - 0.5) * 20, { n: 1, color: [0xbfd0ff, 0xe8eeff], vel: 0, arriba: -16, tam: 0.12, vida: 0.9, gravedad: 10 });
        if (Math.random() < 0.3) e.particulas.emitir(b.grupo.position.x, b.grupo.position.y - 3, b.grupo.position.z, { n: 1, color: 0xeaf6ff, vel: 3, arriba: -2, tam: 0.22, vida: 1.2, gravedad: 14 });
      }
    }
    this.una("trueno0", 13.3, () => e.sonido.cancion("jefe"));
    this.una("ja", 17.1, () => e.textos.mostrar("¡JA, JA, JA!", b.grupo.position.x, b.grupo.position.y + 6, b.grupo.position.z, "#5b4bd0", 2.2));
    for (const [n, cuando] of [15.6, 18.2, 19.4, 22.2, 24.9].entries())
      this.una(`rayo${n}`, cuando, () => {
        const desde = b.grupo.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, -2, 2));
        const hasta = new THREE.Vector3(c.x + (Math.random() - 0.5) * 12, c.y, c.z - 3 + (Math.random() - 0.5) * 8);
        this.rayo(desde, hasta);
      });
    for (let i = this.rayos.length - 1; i >= 0; i--) {
      const r = this.rayos[i];
      r.vida -= dt;
      (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.vida / 0.35) * (0.6 + 0.4 * Math.abs(Math.sin(t * 50)));
      if (r.vida <= 0) {
        this.actores.remove(r.m);
        r.m.geometry.dispose();
        this.rayos.splice(i, 1);
      }
    }
    this.una("musica-fin", 29.2, () => e.sonido.cancion("pradera"));

    // ---- la cámara: seis tomas ----
    const V = (x: number, y: number, z: number) => new THREE.Vector3(c.x + x, c.y + y, c.z + z);
    if (t < 7) {
      // 1. grúa desde lo alto hasta la ronda
      const s = suave(tramo(t, 0, 7));
      this.camara(V(16, 17, 24).lerp(V(5.5, 3.2, 9), s), V(0, 0.5, -6).lerp(V(0, 1.4, 0), s));
    } else if (t < 13) {
      // 2. vuelta alrededor de la ronda
      const s = tramo(t, 7, 13);
      const a = 0.35 + s * 1.6;
      this.camara(V(Math.sin(a) * 8.5, 3.2 - s * 0.6, Math.cos(a) * 8.5), V(0, 1.1, 0));
    } else if (t < 20) {
      // 3. cámara baja detrás de la ronda, mirando al norte: llega el Barón
      const s = suave(tramo(t, 13, 20));
      this.camara(V(5, 1.4, 10.5).lerp(V(3.6, 1.6, 9), s), V(0, 3, -10).lerp(V(0, 6.2, -10), s));
    } else if (t < 27) {
      // 4. plano general: jaulas y cristales
      const s = suave(tramo(t, 20, 27));
      this.camara(V(9, 6.5, 11).lerp(V(6, 8, 13), s), V(0, 1.2, 0).lerp(V(0, 6, -8), s));
    } else if (t < 32) {
      // 5. de cerca: Cinnabot solo, despertando
      const s = suave(tramo(t, 27, 32));
      this.camara(V(2.4, 1.3, 4).lerp(V(1.6, 1.2, 3), s), V(0, 0.8, 0));
    } else {
      // 6. Cinnabot salta; la cámara se pone detrás de él, sube y mira la Fortaleza Tormenta a lo lejos
      const s = suave(tramo(t, 32, 37.5));
      const a = 0.7 - s * 0.45;
      const r = 4 + s * 1.4;
      this.camara(V(Math.sin(a) * r, 1.4 + s * 0.4, Math.cos(a) * r), V(0, 1.2, 0).lerp(V(0, 3.5, -60), suave(tramo(t, 34.5, 37.5))));
    }

    if (t >= DURACION) this.terminar();
  }

  private terminar() {
    if (this.terminado) return;
    this.terminado = true;
    this.tormenta(0);
    (this.e.escena.fog as THREE.Fog).color.copy(this.original.niebla);
    if (this.original.fondo && this.e.escena.background instanceof THREE.Color) this.e.escena.background.copy(this.original.fondo);
    this.e.luces.sol.intensity = this.original.sol;
    this.e.luces.ambiente.intensity = this.original.amb;
    this.e.luces.borde.intensity = this.original.borde;
    this.e.escena.remove(this.actores);
    this.e.textos.limpiar();
    this.e.sonido.cancion("pradera");
    this.actores.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    for (const o of this.e.ocultar) o.visible = true;
    this.e.camara.fov = 40;
    this.e.camara.updateProjectionMatrix();
    this.ui.subtitulo(null);
    this.alTerminar();
  }
}
