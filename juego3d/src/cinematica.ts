/**
 * La introducción como cinemática (en el mismo motor, sin video). Pasa en Cinnaria, la ciudad de Cinnabot
 * entre las nubes (la misma del mapa), y termina abajo, en el Reino Nublar, donde empieza el capítulo 1.
 * Tiene cortes de cámara, planos generales, primeros planos, cámara en mano en el ataque y su propia música.
 *
 * El jefe final (el Barón Granizo) NO aparece: solo se nombra. Quien ataca es su secuaz, el Capitán Trueno
 * (el guardián del capítulo 1), con su tropa de Nubarrones.
 *
 *   1.  0–7 s     Sobre el mar de nubes, la cámara vuela hacia Cinnaria al amanecer.
 *   2.  7–12,5    Vuelta alrededor del Cristal de Cinnaria, el poder oculto de la ciudad.
 *   3.  12,5–19   En la plaza, Cinnabot y sus ocho amigos bailan en ronda.
 *   4.  19–24     Plano general: una muralla de tormenta avanza por el mar de nubes y se hace de noche.
 *   5.  24–30     Contrapicado: el Capitán Trueno sale de la tormenta con sus Nubarrones y se ríe.
 *   6.  30–35     El ataque, en tres cortes: rayos sobre los techos, jaulas sobre los amigos, y los
 *                 Nubarrones que se llevan a toda la gente de la ciudad.
 *   7.  35–40,5   Le roban el Cristal: sube en espiral hacia el Capitán y la ciudad se queda gris.
 *   8.  40,5–45   Cinnabot salta a detenerlo, pero un trueno lo lanza fuera de la isla.
 *   9.  45–49,5   Cae entre las nubes…
 *   10. 49,5–55   …y despierta abajo, en la pradera del Reino Nublar.
 *   11. 55–61     Enciende el propulsor, salta y mira al horizonte: ¡vamos!
 *   12. vuelo     En el mapa del mundo: la guarida del Barón (solo su guarida) y la cámara que se aleja
 *                 cruzando todos los reinos, que se van cubriendo de nubes, hasta Cinnabot. Después, a jugar.
 *
 * Al terminar (o al saltarla) deja el mundo como estaba y avisa para empezar el capítulo.
 */
import * as THREE from "three";
import type { Sonido } from "./audio";
import type { Cinnabot, Pose } from "./cinnabot";
import type { Particulas, Textos } from "./efectos";
import { CapitanTrueno, Nubarron } from "./enemigos";
import { plastico, texturaCaritaBot } from "./geometrias";
import { CINNARIA, crearCinnaria, type Cinnaria } from "./mapaCinnaria";
import type { Luces } from "./mundo";
import type { NubesSuaves } from "./nubes";
import { nube } from "./nubesBonitas";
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
  /** Tapa la pantalla con un color (0 = nada … 1 = todo tapado), para fundidos. */
  fundido(k: number, color?: string): void;
  /**
   * El final: el vuelo desde la guarida del Barón por todos los reinos hasta Cinnabot, en el mapa del mundo
   * (con su propio dibujo). Llama a `listo` al terminar; con null lo corta.
   */
  vuelo(listo: (() => void) | null): void;
}

/** Acá se pasa al vuelo por la isla (en el mapa), que termina la cinemática. */
const DURACION = 61.2;
const SUBTITULOS: [number, number, string][] = [
  [0.6, 6.6, "Muy por encima del Reino Nublar flota Cinnaria, la ciudad de Cinnabot."],
  [7.2, 12.3, "En lo alto brilla su Cristal: su poder oculto mantiene a toda la ciudad entre las nubes."],
  [13, 18.6, "Ahí vivía Cinnabot, feliz con sus amigos y con toda su gente."],
  [19.4, 23.8, "Hasta que una tarde llegó la Tormenta Gris…"],
  [24.6, 29.6, "…y con ella el Capitán Trueno, secuaz del misterioso Barón Granizo."],
  [30.2, 34.8, "Encerró a sus amigos y se llevó a toda la gente de la ciudad."],
  [35.4, 40.2, "Y robó el Cristal de Cinnaria para llevárselo a su amo, a quien nadie ha visto jamás."],
  [40.8, 44.8, "Cinnabot intentó detenerlo… ¡pero un trueno lo lanzó fuera de la isla!"],
  [50.6, 54.8, "Despertó muy, muy abajo, en el Reino Nublar."],
  [55.4, 60.6, "Con su propulsor nuevo va a recorrerlo entero… ¡y traerlos a todos de vuelta!"],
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
/** Cuánto más grande se ve todo en Cinnaria (la ciudad está hecha a la escala del mapa). */
const ESC = 2.4;
/** Hasta este segundo se está en Cinnaria; después, abajo en la pradera. */
const ABAJO = 49.5;

const suave = (x: number) => x * x * (3 - 2 * x);
const tramo = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** Colores del cielo: amanecer en Cinnaria, la tormenta, y el día en la pradera. */
interface Paleta {
  arriba: number;
  medio: number;
  horizonte: number;
  abajo: number;
  sol: number;
  amb: number;
}
const AMANECER: Paleta = { arriba: 0x4f86e8, medio: 0x9cc2ff, horizonte: 0xffe2cc, abajo: 0xd8d4ff, sol: 1.05, amb: 1 };
const TARDE: Paleta = { arriba: 0x5a5fc8, medio: 0xc59ad8, horizonte: 0xffc8a8, abajo: 0xc8b8e8, sol: 0.85, amb: 0.9 };
const TORMENTA: Paleta = { arriba: 0x2a2660, medio: 0x4b4588, horizonte: 0x8a7cb0, abajo: 0x3b3770, sol: 0.42, amb: 0.65 };
const DIA: Paleta = { arriba: 0x3a86f5, medio: 0x8cc4ff, horizonte: 0xdcecff, abajo: 0x7fb0f2, sol: 1, amb: 1 };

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

export class Cinematica {
  private t = 0;
  private hecho = new Set<string>();
  private terminado = false;
  private actores = new THREE.Group();
  private cinnaria: Cinnaria;
  private animarCinnaria: ((t: number) => void)[] = [];
  private amigos: { bot: ReturnType<typeof crearBot>; base: THREE.Vector3; jaula: THREE.Group; fase: number; tCae: number }[] = [];
  private capitan: CapitanTrueno;
  private soldados: { n: Nubarron; fase: number; r: number; alto: number }[] = [];
  private tormentas: { m: THREE.Mesh; a: number; ancho: number; alto: number; fase: number }[] = [];
  private rayos: { m: THREE.Mesh; vida: number }[] = [];
  private rayoTractor: THREE.Mesh;
  private caraTriste = texturaCaritaBot(false);
  private c: THREE.Vector3;
  private plaza: THREE.Vector3;
  private ronda: THREE.Vector3;
  private cristalBase = new THREE.Vector3();
  private bordeVuelo: THREE.Vector3;
  private haciaCam: number;
  private cieloU: Record<string, THREE.IUniform>;
  private original: { niebla: THREE.Color; cerca: number; lejos: number; sol: number; amb: number; borde: number; fondo: THREE.Color | null; far: number; fov: number };
  private ultimoSub = "";
  private cascadas: THREE.Mesh[] | null = null;
  private volando = false;
  private abajo = false;
  private v = new THREE.Vector3();
  private m = new THREE.Vector3();

  constructor(
    private e: EscenarioCine,
    private ui: UICine,
    private alTerminar: () => void,
  ) {
    this.c = new THREE.Vector3(e.centro.x, e.centro.y, e.centro.z);
    this.cieloU = (e.cielo.material as THREE.ShaderMaterial).uniforms;
    const f = e.escena.fog as THREE.Fog;
    this.original = {
      niebla: f.color.clone(),
      cerca: f.near,
      lejos: f.far,
      sol: e.luces.sol.intensity,
      amb: e.luces.ambiente.intensity,
      borde: e.luces.borde.intensity,
      fondo: (e.escena.background as THREE.Color | null)?.clone() ?? null,
      far: e.camara.far,
      fov: e.camara.fov,
    };
    for (const o of e.ocultar) o.visible = false;

    // Cinnaria: la misma ciudad del mapa, con las nubes ya abiertas
    this.cinnaria = crearCinnaria(this.animarCinnaria);
    this.cinnaria.revelar(1);
    this.actores.add(this.cinnaria.grupo);
    const L = this.cinnaria.lugares;
    this.plaza = L.plaza.clone();
    this.haciaCam = Math.atan2(178, 155);
    // los animalitos que dan vueltas en la plaza se van (ahí bailan los amigos)
    this.cinnaria.bichos.slice(0, 8).forEach((b) => (b.visible = false));
    // la ronda: en la plaza, hacia la calle que da a la cámara
    this.ronda = this.plaza.clone().add(new THREE.Vector3(-1, 0, 7));
    // por donde sale volando Cinnabot (la orilla más cercana a la plaza)
    this.bordeVuelo = L.borde(Math.atan2(this.ronda.z - CINNARIA.z, this.ronda.x - CINNARIA.x));

    // los ocho amigos en ronda
    AMIGOS.forEach((a, i) => {
      const ang = -Math.PI / 2 + (i / AMIGOS.length) * Math.PI * 2;
      const bot = crearBot(a.color, 1.35 * ESC);
      bot.visor.map = caritaFeliz();
      const base = new THREE.Vector3(this.ronda.x + Math.cos(ang) * 2.1 * ESC, this.ronda.y, this.ronda.z + Math.sin(ang) * 2.1 * ESC);
      bot.grupo.position.copy(base);
      const jaula = jaulita();
      jaula.scale.setScalar(ESC);
      jaula.visible = false;
      this.actores.add(bot.grupo, jaula);
      this.amigos.push({ bot, base, jaula, fase: i * 1.3, tCae: 31.8 + i * 0.16 });
    });

    // el Capitán Trueno (el secuaz) y su tropa de Nubarrones
    this.capitan = new CapitanTrueno(0, 0, 0, 10, "Capitán Trueno", 1);
    this.capitan.grupo.scale.setScalar(6);
    this.capitan.grupo.visible = false;
    this.actores.add(this.capitan.grupo);
    for (let k = 0; k < 12; k++) {
      const n = new Nubarron(0, 0, 0, 2.5, k + 3);
      n.grupo.scale.setScalar(3.2);
      n.grupo.visible = false;
      this.actores.add(n.grupo);
      this.soldados.push({ n, fase: (k / 12) * Math.PI * 2, r: 30 + (k % 4) * 12, alto: 18 + (k % 3) * 9 });
    }
    // la muralla de la Tormenta Gris: nubarrones oscuros que avanzan por el mar de nubes
    const aT = this.haciaCam + Math.PI;
    for (let k = 0; k < 11; k++) {
      const ancho = 170 + (k % 3) * 60;
      const alto = ancho * (k % 2 ? 1.1 : 0.8);
      const m = nube(k, ancho, alto, { forma: k % 4 === 1 ? "yunque" : k % 2 ? "alta" : "plana", detalle: "medio", luz: 0x7a70a8, sombra: 0x1e1a3c });
      m.visible = false;
      m.rotation.y = k * 1.7;
      this.actores.add(m);
      this.tormentas.push({ m, a: aT + (k / 10 - 0.5) * 2.4, ancho, alto, fase: k * 0.9 });
    }
    // el remolino que arranca el Cristal
    this.rayoTractor = new THREE.Mesh(
      new THREE.CylinderGeometry(3, 16, 1, 24, 1, true).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 2.2), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending }),
    );
    this.rayoTractor.visible = false;
    this.actores.add(this.rayoTractor);

    e.escena.add(this.actores);
    this.ui.fundido(1, "#0b0a1c");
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

  /** Pone la cámara; `mano` agrega un temblor de cámara en mano. */
  private camara(p: THREE.Vector3, m: THREE.Vector3, fov = 40, mano = 0) {
    const cam = this.e.camara;
    cam.position.copy(p);
    if (mano > 0) {
      const t = this.t;
      cam.position.x += (Math.sin(t * 7.3) + Math.sin(t * 13.1) * 0.5) * mano;
      cam.position.y += (Math.sin(t * 9.7) + Math.sin(t * 17.9) * 0.4) * mano * 0.7;
    }
    cam.lookAt(m);
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }

  /** Arriba (Cinnaria) o abajo (la pradera): niebla, lejanía de la cámara y qué se dibuja. */
  private lugar(abajo: boolean) {
    if (abajo === this.abajo && this.hecho.has("lugar")) return;
    this.hecho.add("lugar");
    this.abajo = abajo;
    const f = this.e.escena.fog as THREE.Fog;
    f.near = abajo ? this.original.cerca : 320;
    f.far = abajo ? this.original.lejos : 1500;
    this.e.camara.far = abajo ? this.original.far : 2600;
    this.e.camara.updateProjectionMatrix();
    this.cinnaria.grupo.visible = !abajo;
    if (abajo) for (const a of this.amigos) a.bot.grupo.visible = a.jaula.visible = false;
    this.e.cinnabot.raiz.scale.setScalar(abajo ? 1 : ESC);
    if (abajo) this.cinnaria.apagar(0);
  }

  private pintarCielo(a: Paleta, b: Paleta, k: number) {
    const u = this.cieloU;
    const mezcla = (x: number, y: number) => new THREE.Color(x).lerp(new THREE.Color(y), k);
    u.arriba.value.copy(mezcla(a.arriba, b.arriba));
    u.medio.value.copy(mezcla(a.medio, b.medio));
    u.horizonte.value.copy(mezcla(a.horizonte, b.horizonte));
    u.abajo.value.copy(mezcla(a.abajo, b.abajo));
    const f = this.e.escena.fog as THREE.Fog;
    if (this.abajo) f.color.copy(this.original.niebla);
    else f.color.copy(u.horizonte.value).lerp(u.medio.value, 0.35);
    if (this.e.escena.background instanceof THREE.Color) this.e.escena.background.copy(f.color);
    const sol = a.sol + (b.sol - a.sol) * k,
      amb = a.amb + (b.amb - a.amb) * k;
    this.e.luces.sol.intensity = this.original.sol * sol;
    this.e.luces.ambiente.intensity = this.original.amb * amb;
    this.e.luces.borde.intensity = this.original.borde * (1 + (1 - sol) * 0.6);
    this.e.nubes.oscurecer(Math.max(0, 1 - sol));
    this.e.sol(Math.max(0, (sol - 0.4) / 0.6));
  }

  private rayo(desde: THREE.Vector3, hasta: THREE.Vector3, grosor = 0.12) {
    const pts: THREE.Vector3[] = [];
    const largo = desde.distanceTo(hasta);
    for (let i = 0; i <= 9; i++) {
      const p = desde.clone().lerp(hasta, i / 9);
      if (i > 0 && i < 9) p.add(new THREE.Vector3((Math.random() - 0.5) * largo * 0.12, 0, (Math.random() - 0.5) * largo * 0.12));
      pts.push(p);
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0), 48, grosor, 5, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 4), transparent: true, toneMapped: false }));
    this.actores.add(m);
    this.rayos.push({ m, vida: 0.35 });
    this.ui.destello();
    this.e.sonido.tocar("trueno");
    this.e.sacudir(0.7);
    const s = grosor > 0.2 ? ESC : 1;
    this.e.particulas.emitir(hasta.x, hasta.y + 0.2, hasta.z, { n: 22, color: [0xffffff, 0xd9ccff, 0xfff3a8], vel: 6 * s, arriba: 4 * s, tam: 0.3 * s, vida: 0.6, gravedad: 10 * s });
    // la tormenta se ilumina por dentro
    for (const tm of this.tormentas) (tm.m.material as THREE.ShaderMaterial).uniforms.cLuz.value.setHex(0xe8e0ff);
  }

  actualizar(dt: number) {
    if (this.terminado || this.volando) return;
    this.t += dt;
    const t = this.t;
    const e = this.e;
    const cin = this.cinnaria;
    const abajo = t >= ABAJO;
    this.lugar(abajo);
    // el cielo sigue a la cámara (es una esfera: si no, desde Cinnaria se vería desde afuera)
    e.cielo.position.copy(e.camara.position);

    // ---- música: cada parte con lo suyo ----
    this.una("m-paz", 0, () => e.sonido.cancion("cinePaz"));
    this.una("m-tormenta", 18.8, () => e.sonido.cancion("cineTormenta"));
    this.una("m-caida", 40.6, () => e.sonido.cancion("cineCaida"));
    this.una("m-esperanza", 50.2, () => e.sonido.cancion("cineEsperanza"));

    // ---- subtítulos ----
    const sub = SUBTITULOS.find(([a, b]) => t >= a && t < b)?.[2] ?? "";
    if (sub !== this.ultimoSub) {
      this.ultimoSub = sub;
      this.ui.subtitulo(sub || null);
    }

    // ---- fundidos: entra de negro, la caída termina en blanco, sale de blanco en la pradera ----
    if (t < 1.6) this.ui.fundido(1 - suave(tramo(t, 0.2, 1.6)), "#0b0a1c");
    else if (t >= 47.8 && t < ABAJO) this.ui.fundido(suave(tramo(t, 47.8, 49.2)), "#ffffff");
    else if (t >= ABAJO && t < 51.5) this.ui.fundido(1 - suave(tramo(t, ABAJO + 0.3, 51.5)), "#ffffff");
    else if (t >= 60.4) this.ui.fundido(suave(tramo(t, 60.4, DURACION)), "#0b0a1c");
    else this.ui.fundido(0);

    // ---- cielo ----
    if (!abajo) {
      const tarde = suave(tramo(t, 15, 20.5));
      const noche = suave(tramo(t, 20, 26)) * (1 - suave(tramo(t, 44, 47)) * 0.4);
      if (noche > 0) this.pintarCielo(TARDE, TORMENTA, noche);
      else this.pintarCielo(AMANECER, TARDE, tarde);
    } else this.pintarCielo(DIA, DIA, 0);

    if (!abajo) this.arriba(dt, t, cin);
    else this.abajoEnLaPradera(dt, t);

    // ---- rayos que se apagan ----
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
    for (const tm of this.tormentas) (tm.m.material as THREE.ShaderMaterial).uniforms.cLuz.value.lerp(new THREE.Color(0x7a70a8), Math.min(1, dt * 6));

    if (t >= DURACION) {
      // el final, en el mapa: el juego se queda quieto mientras tanto y el vuelo termina la cinemática
      this.volando = true;
      this.ui.subtitulo(null);
      e.sonido.cancion("cineGuarida");
      this.ui.vuelo(() => this.terminar());
    }
  }

  /* =============================== en Cinnaria =============================== */
  private arriba(dt: number, t: number, cin: Cinnaria) {
    const e = this.e;
    const C = CINNARIA;
    const W = (x: number, y: number, z: number) => this.v.set(C.x + x, C.y + y, C.z + z).clone();
    const PL = this.plaza,
      R = this.ronda;
    for (const f of this.animarCinnaria) f(t);
    const cristal = cin.lugares.cristal;
    if (t < 35.2) this.cristalBase.copy(cristal.position);

    /* ---- la tormenta: avanza desde el horizonte y rodea la ciudad ---- */
    const avanza = suave(tramo(t, 18.5, 31));
    const seVa = suave(tramo(t, 43, 48));
    for (const tm of this.tormentas) {
      tm.m.visible = t > 18 && seVa < 1;
      if (!tm.m.visible) continue;
      const d = 760 - avanza * 420 + seVa * 500;
      const a = tm.a + avanza * 0.25 * Math.sin(tm.fase);
      tm.m.position.set(C.x + Math.cos(a) * d, C.y - 130 + Math.sin(t * 0.3 + tm.fase) * 6 + avanza * 40, C.z + Math.sin(a) * d);
      tm.m.rotation.y += dt * 0.02;
    }
    // lluvia y granizo durante la tormenta (cerca de la cámara)
    if (t > 24 && t < 44 && Math.random() < 0.9) {
      const cp = e.camara.position;
      for (let n = 0; n < 3; n++)
        e.particulas.emitir(cp.x + (Math.random() - 0.5) * 60, cp.y + 20 + Math.random() * 10, cp.z + (Math.random() - 0.5) * 60, { n: 1, color: [0xbfd0ff, 0xe8eeff], vel: 0, arriba: -40, tam: 0.25, vida: 1.2, gravedad: 20 });
    }

    /* ---- el Capitán Trueno ---- */
    const cap = this.capitan.grupo;
    const sobrePlaza = PL.clone().add(new THREE.Vector3(-6, 30, -12));
    const sobreCristal = this.cristalBase.clone().add(new THREE.Vector3(0, 34, 0));
    const desdeTormenta = W(Math.cos(this.haciaCam + Math.PI) * 380, 90, Math.sin(this.haciaCam + Math.PI) * 380);
    cap.visible = t > 23.5 && t < 46;
    if (t <= 23.5) cap.position.copy(desdeTormenta);
    if (cap.visible) {
      const llega = suave(tramo(t, 23.6, 27.4));
      const alCristal = suave(tramo(t, 34.2, 36));
      const vuelve = suave(tramo(t, 40, 41.2));
      const seVaCap = suave(tramo(t, 43.4, 46));
      cap.position.lerpVectors(desdeTormenta, sobrePlaza, llega).lerp(sobreCristal, alCristal * (1 - vuelve));
      cap.position.lerp(desdeTormenta, seVaCap);
      cap.position.y += Math.sin(t * 1.6) * 1.2;
      // mira a la cámara; se ríe sacudiéndose
      cap.rotation.y = Math.atan2(e.camara.position.x - cap.position.x, e.camara.position.z - cap.position.z);
      const rie = tramo(t, 27.4, 27.6) * (1 - tramo(t, 29.4, 29.8));
      cap.rotation.z = Math.sin(t * 18) * 0.05 * rie + Math.sin(t * 0.9) * 0.04;
      cap.scale.setScalar(6 * (1 + Math.sin(t * 22) * 0.025 * rie));
    }
    this.una("ja", 27.5, () => {
      e.textos.mostrar("¡JA, JA, JA!", cap.position.x, cap.position.y + 26, cap.position.z, "#5b4bd0", 7);
      e.sonido.tocar("trueno");
      e.sacudir(0.5);
    });
    // los Nubarrones vuelan en círculos sobre la ciudad (y bajan a llevarse a la gente)
    for (const [k, s] of this.soldados.entries()) {
      const g = s.n.grupo;
      const sale = suave(tramo(t, 25 + k * 0.12, 28 + k * 0.12));
      g.visible = sale > 0 && t < 45;
      if (!g.visible) continue;
      const a = s.fase + t * (0.35 + (k % 3) * 0.08);
      const baja = t > 32.6 && t < 36 ? Math.sin(tramo(t, 32.6, 36) * Math.PI) * 14 : 0;
      const centro = W(5, s.alto - baja, 5);
      g.position.lerpVectors(desdeTormenta, new THREE.Vector3(centro.x + Math.cos(a) * s.r, centro.y + Math.sin(t * 2 + k) * 2, centro.z + Math.sin(a) * s.r), sale);
      g.rotation.y = -a;
      g.position.lerp(desdeTormenta, seVa);
    }
    // la gente de la ciudad (los animalitos) sube en remolino hacia la tormenta
    cin.bichos.forEach((b, k) => {
      if (k < 8) return;
      const sube = suave(tramo(t, 32.8 + (k % 10) * 0.12, 37.5 + (k % 10) * 0.12));
      if (sube <= 0) return;
      const a = k + sube * 6;
      b.position.y += sube * 70;
      b.position.x += Math.cos(a) * sube * 12;
      b.position.z += Math.sin(a) * sube * 12;
      b.rotation.z = sube * 6;
      b.visible = sube < 0.98;
    });

    /* ---- el Cristal: lo arranca un remolino y sube en espiral ---- */
    const roba = suave(tramo(t, 36.2, 39.6));
    const tr = this.rayoTractor;
    tr.visible = t > 35.6 && t < 40;
    if (tr.visible) {
      const sobre = cap.position.clone().add(new THREE.Vector3(0, -2, 0));
      const altura = Math.max(1, sobre.y - this.cristalBase.y + 12);
      tr.position.set(this.cristalBase.x, this.cristalBase.y - 12, this.cristalBase.z);
      tr.scale.set(1, altura, 1);
      tr.rotation.y = t * 3;
      (tr.material as THREE.MeshBasicMaterial).opacity = 0.32 * tramo(t, 35.6, 36.2) * (1 - tramo(t, 39.4, 40)) * (0.8 + 0.2 * Math.sin(t * 30));
    }
    if (roba > 0) {
      const a = roba * 10;
      cristal.position.lerpVectors(this.cristalBase, cap.position, roba);
      cristal.position.x += Math.cos(a) * (1 - roba) * 10;
      cristal.position.z += Math.sin(a) * (1 - roba) * 10;
      cristal.scale.setScalar(Math.max(0.01, 1 - roba * 0.9));
      cristal.visible = roba < 0.99;
      if (Math.random() < 0.7) e.particulas.emitir(cristal.position.x, cristal.position.y, cristal.position.z, { n: 2, color: [0xff8fab, 0xfff07a, 0x7cc8ff, 0xb9a2ff], vel: 3, arriba: 0, tam: 0.9, vida: 0.8, gravedad: 0 });
    }
    this.una("roba", 36.3, () => e.sonido.tocar("zap"));
    this.una("robado", 39.6, () => {
      e.sonido.tocar("trueno");
      e.sacudir(0.8);
      this.ui.destello();
    });
    // sin su Cristal la ciudad pierde el color
    cin.apagar(suave(tramo(t, 37.5, 41)) * 0.85);

    /* ---- rayos sobre los techos ---- */
    for (const [n, cuando] of [26.2, 30.2, 30.7, 31.2, 33.9, 38.3].entries())
      this.una(`rayo${n}`, cuando, () => {
        const a = Math.random() * Math.PI * 2,
          d = 15 + Math.random() * 45;
        const hasta = W(Math.cos(a) * d, 3, Math.sin(a) * d);
        const desde = cap.visible ? cap.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, -6, 0)) : hasta.clone().add(new THREE.Vector3(10, 80, -20));
        this.rayo(desde, hasta, 0.5);
      });

    /* ---- los amigos: bailan, se asustan, los encierran y se los llevan ---- */
    for (const [i, a] of this.amigos.entries()) {
      const g = a.bot.grupo;
      const k = 1.35 * ESC;
      if (t < 19.5) {
        const salto = Math.abs(Math.sin(t * 4 + a.fase));
        g.position.set(a.base.x, a.base.y + salto * 0.45 * ESC, a.base.z);
        g.rotation.y = Math.atan2(R.x - a.base.x, R.z - a.base.z) + Math.sin(t * 2 + a.fase) * 0.5;
        g.scale.set(k * (1 + (1 - salto) * 0.08), k * (1 - (1 - salto) * 0.1), k * (1 + (1 - salto) * 0.08));
        for (const [n, o] of a.bot.orejas.entries()) o.rotation.z = (n ? -1 : 1) * (1.2 + Math.sin(t * 9 + a.fase) * 0.35);
      } else if (t < a.tCae) {
        // se asustan y tiemblan mirando a la tormenta
        g.position.copy(a.base);
        g.scale.setScalar(k);
        if (t > 24) {
          a.bot.visor.map = this.caraTriste;
          g.position.x += Math.sin(t * 40 + i) * 0.1;
          g.rotation.y = Math.atan2(cap.position.x - a.base.x, cap.position.z - a.base.z);
          if (t > 26 + i * 0.3) g.position.y += Math.abs(Math.sin(t * 7 + i)) * 0.5;
        }
      }
      // la jaula cae del cielo, rebota, y después sube con el amigo adentro
      if (t >= a.tCae - 0.5) {
        a.jaula.visible = true;
        const cae = tramo(t, a.tCae - 0.5, a.tCae);
        const rebote = t > a.tCae ? Math.abs(Math.sin((t - a.tCae) * 14)) * Math.exp(-(t - a.tCae) * 6) * 0.8 : 0;
        a.jaula.position.set(a.base.x, a.base.y + (1 - cae * cae) * 30 + rebote, a.base.z);
        a.jaula.rotation.y = t * 0.5 + i;
        this.una(`jaula${i}`, a.tCae, () => {
          e.sonido.tocar("jaula");
          e.sacudir(0.25);
          e.particulas.emitir(a.base.x, a.base.y + 0.2, a.base.z, { n: 14, color: [0xffffff, 0xd9d2ff], vel: 6, arriba: 1, tam: 0.9, vida: 0.4, gravedad: 0, plano: true, radio: 1.4 });
        });
        if (t >= a.tCae) g.position.set(a.jaula.position.x, a.jaula.position.y + 0.3, a.jaula.position.z);
        const sube = tramo(t, 33.6 + i * 0.18, 37.2 + i * 0.18);
        if (sube > 0) {
          const s = suave(sube);
          a.jaula.position.lerpVectors(a.base, cap.position, s);
          a.jaula.position.y += Math.sin(s * Math.PI) * 12;
          a.jaula.scale.setScalar(ESC * (1 - s * 0.8));
          g.position.copy(a.jaula.position);
          g.scale.setScalar(k * (1 - s * 0.8));
          g.visible = a.jaula.visible = sube < 1;
        }
      }
    }

    /* ---- Cinnabot ---- */
    let pose: Pose = { estado: "celebra", t, rapidez: 0, vy: 0, enSuelo: true, carga: 0, invulnerable: false };
    const pos = R.clone();
    let dir = Math.atan2(e.camara.position.x - R.x, e.camara.position.z - R.z) * 0.3;
    const haciaCap = Math.atan2(cap.position.x - R.x, cap.position.z - R.z);
    const haciaBorde = Math.atan2(this.bordeVuelo.x - R.x, this.bordeVuelo.z - R.z);
    if (t >= 19.5 && t < 41) {
      // mira la tormenta, retrocede asustado, después se enoja
      pose = { ...pose, estado: "quieto", t: 0.4 + (t % 4) };
      dir = t > 24 ? haciaCap : haciaCap * 0.5;
      if (t > 31.8 && t < 34) pose = { ...pose, estado: "corre", rapidez: 6, t };
      if (t > 31.8 && t < 34) pos.addScaledVector(new THREE.Vector3(Math.cos(t * 3), 0, Math.sin(t * 3)), 0.6);
    }
    if (t >= 41 && t < 42.3) {
      // salta hacia el Capitán
      const s = tramo(t, 41, 42.3);
      pos.lerp(cap.position, s * 0.35);
      pos.y = R.y + Math.sin(s * Math.PI * 0.6) * 18;
      pose = { ...pose, estado: s < 0.5 ? "aire" : "golpe", t: t - 41, vy: 8, enSuelo: false };
      dir = haciaCap;
    } else if (t >= 42.3) {
      // el trueno lo lanza fuera de la isla, dando vueltas
      const s = tramo(t, 42.3, 45);
      const ini = R.clone().lerp(cap.position, 0.35);
      ini.y = R.y + 17;
      const fin = this.bordeVuelo.clone().add(new THREE.Vector3(this.bordeVuelo.x - R.x, 0, this.bordeVuelo.z - R.z).multiplyScalar(1.4));
      pos.lerpVectors(ini, fin, s);
      pos.y = ini.y + 10 * Math.sin(s * Math.PI * 0.5) - s * s * 40;
      if (t >= 45) {
        // cae: cada vez más rápido, atraviesa el mar de nubes
        const c = t - 45;
        pos.copy(fin);
        pos.y = ini.y + 10 - 40 - c * 10 - c * c * 4;
      }
      pose = { ...pose, estado: "mortal", t: t - 42.3, vy: -10, enSuelo: false };
      dir = haciaBorde;
    }
    e.cinnabot.animar(dt, pose, pos, dir);
    this.una("salta", 41, () => e.sonido.tocar("salto3"));
    this.una("trueno-cinnabot", 42.3, () => {
      const desde = cap.position.clone().add(new THREE.Vector3(0, -8, 0));
      this.rayo(desde, pos.clone(), 0.5);
      e.sonido.tocar("herido");
      e.sacudir(1.2);
    });
    this.una("cae", 45.2, () => e.sonido.tocar("caida"));
    // al caer pasa cerca de los copos de nube que flotan entre las islitas: se esconden (de tan cerca se cortan)
    if (t > 44.5 && !this.hecho.has("sin-copos")) {
      this.hecho.add("sin-copos");
      cin.grupo.children.forEach((o) => {
        const m = o as THREE.Mesh;
        // la neblina que pasa y las chispitas (de tan cerca tapan toda la pantalla)
        if ((o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints) o.visible = false;
        if (!(m.material instanceof THREE.ShaderMaterial)) return;
        // (los cúmulos grandes que quedan en el camino de la caída también; el mar de nubes no)
        const alfombra = (m.geometry.boundingSphere?.radius ?? 0) > 500;
        const cerca = Math.hypot(o.position.x - this.bordeVuelo.x, o.position.z - this.bordeVuelo.z) < 170;
        if (o.position.y > C.y - 60 || (cerca && !alfombra)) o.visible = false;
      });
    }
    // y las cascadas que le quedan muy cerca a la cámara (de canto se ven como tiras blancas)
    if (t > 44.5) {
      if (!this.cascadas) {
        this.cascadas = [];
        cin.grupo.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.material instanceof THREE.ShaderMaterial && m.geometry.type === "PlaneGeometry") this.cascadas!.push(m);
        });
      }
      for (const m of this.cascadas) m.visible = m.getWorldPosition(this.m).distanceTo(e.camara.position) > 110;
    }
    if (t > 45 && Math.random() < 0.8) e.particulas.emitir(pos.x + (Math.random() - 0.5) * 8, pos.y + 4, pos.z + (Math.random() - 0.5) * 8, { n: 1, color: [0xffffff, 0xe8eeff], vel: 0.5, arriba: 30, tam: 0.35, vida: 0.4, gravedad: 0 });

    /* ---- la cámara: tomas y cortes ---- */
    const cp = this.v.clone(),
      cm = this.m.clone();
    if (t < 7) {
      // 1. vuela sobre el mar de nubes hacia la ciudad, subiendo
      const s = suave(tramo(t, 0, 7));
      this.camara(cp.copy(W(330, -48, 400)).lerp(W(170, 34, 205), s), cm.copy(W(0, 14, 0)).lerp(W(-6, 22, -6), s), 40);
    } else if (t < 12.5) {
      // 2. vuelta alrededor del Cristal
      const s = tramo(t, 7, 12.5);
      const a = this.haciaCam - 0.9 + s * 1.3;
      const r = 95 - s * 15;
      const cb = this.cristalBase;
      this.camara(cp.set(cb.x + Math.cos(a) * r, cb.y + 22 + s * 6, cb.z + Math.sin(a) * r), cm.copy(cb).add(new THREE.Vector3(0, -6 - s * 10, 0)), 42);
    } else if (t < 19) {
      // 3. en la plaza, sobre la ronda (travelling lento que baja); la cámara queda sobre la plaza
      const s = suave(tramo(t, 12.5, 19));
      const haciaPlaza = Math.atan2(PL.z - R.z, PL.x - R.x);
      const a = haciaPlaza + 0.35 + s * 0.6;
      const r = 17 - s * 3;
      this.camara(cp.set(R.x + Math.cos(a) * r, R.y + 13 - s * 6, R.z + Math.sin(a) * r), cm.copy(R).add(new THREE.Vector3(0, 2.5, 0)), 46);
    } else if (t < 24) {
      // 4. plano general desde la plaza hacia el horizonte: la tormenta avanza
      const s = suave(tramo(t, 19, 24));
      const hacia = this.haciaCam + Math.PI;
      const desde = R.clone().add(new THREE.Vector3(Math.cos(this.haciaCam) * 34, 16, Math.sin(this.haciaCam) * 34));
      this.camara(cp.copy(desde).add(new THREE.Vector3(0, s * 6, 0)), cm.set(R.x + Math.cos(hacia) * 300, R.y + 40 - s * 10, R.z + Math.sin(hacia) * 300), 46 - s * 6);
    } else if (t < 30) {
      // 5. contrapicado: el Capitán sale de la tormenta (la cámara se acerca despacio)
      const s = suave(tramo(t, 24, 30));
      const a5 = this.haciaCam + 0.45;
      const desde = R.clone().add(new THREE.Vector3(Math.cos(a5) * (55 - s * 12), 5, Math.sin(a5) * (55 - s * 12)));
      this.camara(cp.copy(desde), cm.copy(cap.position).add(new THREE.Vector3(0, 6, 0)), 48 - s * 10, 0.08);
    } else if (t < 31.7) {
      // 6a. rayos sobre los techos (plano general, cámara en mano)
      this.camara(cp.copy(W(95, 46, 120)), cm.copy(W(0, 6, 0)), 44, 0.35);
    } else if (t < 33.4) {
      // 6b. las jaulas caen sobre los amigos
      const s = tramo(t, 31.7, 33.4);
      const a = Math.atan2(PL.z - R.z, PL.x - R.x) + 0.6;
      this.camara(cp.set(R.x + Math.cos(a) * (19 - s * 2), R.y + 15 - s * 2, R.z + Math.sin(a) * (19 - s * 2)), cm.copy(R).add(new THREE.Vector3(0, 2, 0)), 46, 0.2);
    } else if (t < 35.2) {
      // 6c. los Nubarrones se llevan a la gente
      const s = tramo(t, 33.4, 35.2);
      this.camara(cp.copy(W(30, 10, 95)), cm.copy(W(10, 18 + s * 20, 10)), 50, 0.25);
    } else if (t < 40.5) {
      // 7. el Cristal sube en espiral hacia el Capitán
      const s = suave(tramo(t, 35.2, 40.5));
      const cb = this.cristalBase;
      const a = this.haciaCam - 0.4 + s * 0.3;
      this.camara(cp.set(cb.x + Math.cos(a) * 95, cb.y + 2 + s * 10, cb.z + Math.sin(a) * 95), cm.copy(cb).add(new THREE.Vector3(0, 8 + s * 16, 0)), 46, 0.12);
    } else if (t < 43.2) {
      // 8a. Cinnabot salta hacia el Capitán
      // (desde el lado contrario al Capitán, abajo: se ven los dos)
      const lejos = new THREE.Vector3(R.x - cap.position.x, 0, R.z - cap.position.z).normalize();
      this.camara(cp.copy(R).addScaledVector(lejos, 22).add(new THREE.Vector3(0, 4, 0)), cm.copy(pos).lerp(cap.position, 0.5), 54, 0.15);
    } else if (t < 45) {
      // 8b. desde afuera de la isla: sale volando por la orilla
      const b = this.bordeVuelo;
      const fuera = new THREE.Vector3(b.x - C.x, 0, b.z - C.z).normalize();
      const lado = new THREE.Vector3(-fuera.z, 0, fuera.x);
      this.camara(cp.copy(b).addScaledVector(fuera, 34).addScaledVector(lado, 22).add(new THREE.Vector3(0, -4, 0)), cm.copy(pos), 46, 0.1);
    } else {
      // 9. cae hacia el mar de nubes: la cámara cae con él, desde arriba
      const fuera = new THREE.Vector3(this.bordeVuelo.x - C.x, 0, this.bordeVuelo.z - C.z).normalize();
      this.camara(cp.copy(pos).addScaledVector(fuera, 16).add(new THREE.Vector3(0, 14, 0)), cm.copy(pos).add(new THREE.Vector3(0, -8, 0)).addScaledVector(fuera, -4), 56);
    }
  }

  /* =============================== abajo, en la pradera =============================== */
  private abajoEnLaPradera(dt: number, t: number) {
    const e = this.e;
    const c = this.c;
    const V = (x: number, y: number, z: number) => new THREE.Vector3(c.x + x, c.y + y, c.z + z);
    let pose: Pose = { estado: "quieto", t: 13 + (t - ABAJO), rapidez: 0, vy: 0, enSuelo: true, carga: 0, invulnerable: false }; // tirado, como dormido
    const pos = c.clone();
    let dir = 0;
    this.una("aterriza", ABAJO + 0.05, () => {
      e.sonido.tocar("aterriza");
      e.sacudir(0.9);
      e.particulas.emitir(c.x, c.y + 0.1, c.z, { n: 40, color: [0xffffff, 0xe6f0ff, 0xd8f5c0], vel: 5, arriba: 1.5, tam: 0.6, vida: 0.8, gravedad: 0, plano: true, radio: 0.8 });
    });
    if (t >= 52.4 && t < 56.6) pose = { ...pose, t: 1.6 + (t - 52.4) * 1.1 }; // despierta y mira a los lados
    else if (t >= 56.6 && t < 57.8) {
      // ¡propulsor a todo!: sube y baja
      const s = tramo(t, 56.6, 57.8);
      pos.y += Math.sin(s * Math.PI) * 2.2;
      pose = { ...pose, estado: s < 0.5 ? "aire" : "mortal", t: t - 56.6, vy: s < 0.5 ? 6 : -4, enSuelo: false };
      if (s < 0.15) e.particulas.emitir(pos.x, pos.y, pos.z, { n: 3, color: [0x9ef0ff, 0xffffff], vel: 1.5, arriba: -3, tam: 0.3, vida: 0.4, gravedad: 0 });
    } else if (t >= 57.8) {
      // se da vuelta y mira hacia la Fortaleza Tormenta, a lo lejos
      dir = Math.PI * suave(tramo(t, 59, 60));
      pose = { ...pose, estado: t < 59 ? "celebra" : "quieto", t: t < 59 ? t : 0.5 };
    }
    e.cinnabot.animar(dt, pose, pos, dir);
    this.una("bostezo", 52.6, () => e.sonido.tocar("bostezo"));
    this.una("salta", 56.6, () => {
      e.sonido.tocar("salto3");
      e.particulas.emitir(c.x, c.y + 0.1, c.z, { n: 22, color: 0xffffff, vel: 4, arriba: 0.5, tam: 0.5, vida: 0.5, gravedad: 0, plano: true, radio: 0.4 });
    });
    this.una("yay", 57.9, () => e.textos.mostrar("¡Vamos!", c.x, c.y + 2.3, c.z, "#ff6fae", 0.32));

    if (t < 55) {
      // 10. de cerca: tirado en el pasto, despierta y mira a los lados
      const s = suave(tramo(t, ABAJO, 55));
      this.camara(V(2.6, 2.8, 4.4).lerp(V(1.8, 1.6, 3.1), s), V(0, 0.4, 0).lerp(V(0, 0.8, 0), s), 40);
    } else {
      // 11. la cámara se pone detrás, sube y mira al horizonte (después se ve la guarida, en el mapa)
      const s = suave(tramo(t, 55, 61.2));
      const a = 0.7 - s * 0.45;
      const r = 4 + s * 1.6;
      this.camara(V(Math.sin(a) * r, 1.4 + s * 0.6, Math.cos(a) * r), V(0, 1.2, 0).lerp(V(0, 6, -60), suave(tramo(t, 58.5, 61.2))), 40);
    }
  }

  private terminar() {
    if (this.terminado) return;
    this.terminado = true;
    if (this.volando) this.ui.vuelo(null);
    this.lugar(true);
    this.pintarCielo(DIA, DIA, 0);
    this.e.nubes.oscurecer(0);
    (this.e.escena.fog as THREE.Fog).color.copy(this.original.niebla);
    if (this.original.fondo && this.e.escena.background instanceof THREE.Color) this.e.escena.background.copy(this.original.fondo);
    this.e.luces.sol.intensity = this.original.sol;
    this.e.luces.ambiente.intensity = this.original.amb;
    this.e.luces.borde.intensity = this.original.borde;
    this.e.cielo.position.set(0, 0, 0);
    this.e.cinnabot.raiz.scale.setScalar(1);
    this.cinnaria.apagar(0);
    this.e.escena.remove(this.actores);
    this.e.textos.limpiar();
    this.e.sonido.cancion("aventura");
    // la geometría de las nubes se comparte (está guardada): no se libera
    this.actores.traverse((o) => {
      const g = (o as THREE.Mesh).geometry;
      if (g && !(o as THREE.Mesh).userData.compartida && !((o as THREE.Mesh).material instanceof THREE.ShaderMaterial)) g.dispose();
    });
    for (const o of this.e.ocultar) o.visible = true;
    this.e.camara.fov = 40;
    this.e.camara.updateProjectionMatrix();
    this.ui.subtitulo(null);
    this.ui.fundido(0);
    this.alTerminar();
  }
}
