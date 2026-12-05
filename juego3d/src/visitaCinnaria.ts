/**
 * Cinnaria por dentro (lo que se dibuja y se mueve): la misma ciudad del mapa, agrandada para caminarla
 * (sueloCinnaria.ts), con las nubes abiertas y sin el Cristal (se lo llevó el Capitán Trueno).
 *  - Los amigos rescatados bailan en ronda en la plaza, con su nombre encima: miran a Cinnabot cuando se
 *    acerca, lo saludan con un salto y, al lado, cuentan algo (como un letrero). Cada uno a ratos salta,
 *    gira o mueve las orejas.
 *  - Donde falta un amigo hay un pedestal con un «?» que dice dónde sigue atrapado.
 *  - Los Nubotines liberados pasean por las calles y la plaza; si Cinnabot pasa cerca, saltan de alegría.
 *  - La ciudad está gris y recupera su color con cada amigo que vuelve.
 * El avance (quién volvió) llega en `NivelDef.cinnaria` (ver nivelCinnaria.ts).
 */
import * as THREE from "three";
import { CINNARIA, FORMA_CINNARIA as F, crearCinnaria, type Cinnaria } from "./mapaCinnaria";
import { caritaFeliz, crearBot } from "./objetos";
import { AMIGOS, LUGARES_CINNARIA as L, lugar, type AvanceCinnaria } from "./nivelCinnaria";
import { ESC_CINNARIA as S, SueloCinnaria, aCinnaria, aJuego, alturaCinnaria } from "./sueloCinnaria";
import type { LetreroDef } from "./tipos";

type Bot = ReturnType<typeof crearBot>;

interface Amigo {
  grupo: THREE.Group;
  bot: Bot | null;
  base: THREE.Vector3;
  cartel: LetreroDef;
  fase: number;
  /** Lo que está haciendo ahora («salta», «gira», «orejas») y cuánto le queda. */
  accion: "nada" | "salta" | "gira" | "orejas";
  tAccion: number;
  proxima: number;
  saludo: number;
  mira: number;
  signo?: THREE.Sprite;
}

interface Paseante {
  bot: Bot;
  /** Camino que recorre (puntos del juego); si no tiene, pasea por la plaza. */
  camino: THREE.Vector3[] | null;
  u: number;
  objetivo: number;
  destino: THREE.Vector3;
  lado: number;
  espera: number;
  fase: number;
  salto: number;
  vel: number;
}

/** Un nombre flotando (sprite de texto con borde blanco). */
function etiqueta(texto: string, color: string, alto = 0.55): THREE.Sprite {
  const c = document.createElement("canvas");
  const fuente = "800 64px 'Baloo 2', 'Nunito', system-ui, sans-serif";
  const m = c.getContext("2d")!;
  m.font = fuente;
  c.width = Math.max(128, Math.ceil(m.measureText(texto).width + 40));
  c.height = 96;
  const g = c.getContext("2d")!;
  g.font = fuente;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 14;
  g.strokeStyle = "#ffffff";
  g.strokeText(texto, c.width / 2, 52);
  g.fillStyle = color;
  g.fillText(texto, c.width / 2, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set((alto * c.width) / c.height, alto, 1);
  return s;
}

const colorCss = (c: number) => `#${new THREE.Color(c).offsetHSL(0, 0.15, -0.28).getHexString()}`;

export class VisitaCinnaria {
  readonly grupo = new THREE.Group();
  readonly suelo = new SueloCinnaria();
  /** Casas, torres, árboles, estatua y fuente (para chocar). */
  readonly obstaculos: { x: number; z: number; r: number; y0: number; y1: number; activo: () => boolean }[] = [];
  /** Lo que tapa la cámara (cilindros: casas, torres y las copas de los árboles). */
  private tapan: { x: number; z: number; r: number; y0: number; y1: number }[] = [];
  /** Donde no va pasto (casas, torres, árboles…). */
  readonly libres: { x: number; z: number; r: number }[] = [];
  readonly amigos: Amigo[] = [];
  private paseantes: Paseante[] = [];
  private cin: Cinnaria;
  private animar: ((t: number) => void)[] = [];
  /** Máscara de calles, plaza y escaleras (sin pasto), en celdas de medio metro de Cinnaria. */
  private sinPasto = new Uint8Array(400 * 400);

  constructor(
    readonly avance: AvanceCinnaria,
    liviano: boolean,
  ) {
    // la ciudad: la misma del mapa, agrandada; la plaza queda en (0, 0) y la tapa de la isla a la altura 0
    this.cin = crearCinnaria(this.animar);
    const g = this.cin.grupo;
    g.scale.setScalar(S);
    g.position.set(-S * (CINNARIA.x + F.plaza.x), -S * (CINNARIA.y + 0.4), -S * (CINNARIA.z + F.plaza.z));
    this.cin.revelar(1);
    // el Cristal no está (se lo llevaron), y los animalitos que daban vueltas en la plaza dejan lugar a la ronda
    this.cin.lugares.cristal.visible = false;
    this.cin.bichos.slice(0, 8).forEach((b) => (b.visible = false));
    // la neblina que pasa (manchas grandes, pensadas para verla de lejos) taparía las calles
    g.traverse((o) => {
      if (o instanceof THREE.Sprite) o.visible = false;
    });
    const vueltos = avance.amigos.filter(Boolean).length;
    this.cin.apagar(0.62 * (1 - vueltos / AMIGOS.length));
    this.grupo.add(g);

    for (const s of this.cin.lugares.solidos) {
      const p = aJuego(s.x, s.z, s.y);
      this.obstaculos.push({ x: p.x, z: p.z, r: s.r * S, y0: p.y - 0.5, y1: p.y + s.alto * S, activo: () => true });
      this.libres.push({ x: p.x, z: p.z, r: s.r * S + 0.3 });
      if (s.copa) this.tapan.push({ x: p.x, z: p.z, r: 1.4 * s.copa * S, y0: p.y + 0.9 * s.copa * S, y1: p.y + 3.4 * s.copa * S });
      else this.tapan.push({ x: p.x, z: p.z, r: s.r * S * 1.1, y0: p.y - 1, y1: p.y + s.alto * S });
    }
    this.armarMascara();
    this.armarAmigos();
    this.armarPaseantes(liviano ? 24 : 48);
  }

  /* ---------------- el pasto: no en calles, plaza ni escaleras, y solo en lo plano ---------------- */
  private armarMascara() {
    const marcar = (x: number, z: number, r: number) => {
      for (let i = Math.floor((x - r + 100) * 2); i <= Math.ceil((x + r + 100) * 2); i++)
        for (let k = Math.floor((z - r + 100) * 2); k <= Math.ceil((z + r + 100) * 2); k++) {
          if (i < 0 || k < 0 || i >= 400 || k >= 400) continue;
          if (Math.hypot(i / 2 - 100 - x, k / 2 - 100 - z) <= r) this.sinPasto[k * 400 + i] = 1;
        }
    };
    for (const c of this.cin.lugares.calles) for (const p of c.pts) marcar(p.x, p.y, c.ancho + 0.5);
    marcar(F.plaza.x, F.plaza.z, F.plaza.r + 0.8);
    for (const e of this.cin.lugares.escaleras) {
      const n = Math.ceil(e.hacia.distanceTo(e.desde) * 2);
      for (let k = 0; k <= n; k++) marcar(e.desde.x + ((e.hacia.x - e.desde.x) * k) / n, e.desde.y + ((e.hacia.y - e.desde.y) * k) / n, e.ancho / 2 + 0.5);
    }
  }
  /** Altura del pasto en (x, z) del juego, o null donde no va (calles, plaza, paredes, escaleras). */
  alturaPasto(x: number, z: number): number | null {
    const h = alturaCinnaria(x, z);
    if (h == null) return null;
    const c = aCinnaria(x, z);
    const i = Math.round((c.x + 100) * 2),
      k = Math.round((c.z + 100) * 2);
    if (i >= 0 && k >= 0 && i < 400 && k < 400 && this.sinPasto[k * 400 + i]) return null;
    const rel = h / S;
    const plano = [0, -F.lobulo.baja, ...F.terrazas.map((t) => t.alto)].some((v) => Math.abs(rel - v) < 0.01);
    return plano ? h : null;
  }

  /* ---------------- los amigos, en ronda en la plaza ---------------- */
  private armarAmigos() {
    const centro = lugar(L.ronda);
    const n = AMIGOS.length;
    AMIGOS.forEach((a, i) => {
      // el primero queda hacia donde llega Cinnabot (al sur de la ronda)
      const ang = Math.PI / 2 + (i / n) * Math.PI * 2;
      const base = new THREE.Vector3(centro.x + Math.cos(ang) * L.radioRonda * S, centro.y, centro.z + Math.sin(ang) * L.radioRonda * S);
      const grupo = new THREE.Group();
      grupo.position.copy(base);
      this.grupo.add(grupo);
      const vuelto = this.avance.amigos[i];
      let bot: Bot | null = null;
      let signo: THREE.Sprite | undefined;
      let cartel: LetreroDef;
      if (vuelto) {
        bot = crearBot(a.color, 1.3);
        bot.visor.map = caritaFeliz();
        grupo.add(bot.grupo);
        const nom = etiqueta(a.nombre, colorCss(a.color));
        nom.position.y = 1.85;
        grupo.add(nom);
        cartel = { x: base.x, y: base.y, z: base.z, titulo: a.nombre, texto: a.frase };
      } else {
        // un pedestal con un «?» que flota
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.22, 20), new THREE.MeshStandardMaterial({ color: 0xd8cff0, roughness: 0.6 }));
        ped.position.y = 0.11;
        ped.castShadow = ped.receiveShadow = true;
        grupo.add(ped);
        signo = etiqueta("?", "#8a7cc8", 0.7);
        signo.position.y = 0.9;
        grupo.add(signo);
        const reino = this.avance.reinos[i] ?? "otro reino";
        cartel = {
          x: base.x,
          y: base.y,
          z: base.z,
          titulo: "¿Quién falta?",
          texto: this.avance.abiertos[i] ? `${a.nombre} sigue atrapado en el ${reino}. ¡Ve a rescatarlo!` : "Un amigo sigue atrapado en un reino que todavía no descubres.",
        };
      }
      this.obstaculos.push({ x: base.x, z: base.z, r: 0.42, y0: base.y - 0.5, y1: base.y + 1.4, activo: () => true });
      this.amigos.push({ grupo, bot, base, cartel, fase: i * 1.7, accion: "nada", tAccion: 0, proxima: 2 + i * 0.9, saludo: 0, mira: ang + Math.PI, signo });
    });
  }

  /* ---------------- los Nubotines: pasean por las calles y la plaza ---------------- */
  private armarPaseantes(maximo: number) {
    const n = Math.min(maximo, this.avance.nubotines);
    if (!n) return;
    // los tramos de calle al nivel de la isla grande (sin subir a las terrazas)
    const caminos: THREE.Vector3[][] = [];
    for (const c of this.cin.lugares.calles) {
      let tramo: THREE.Vector3[] = [];
      for (const p of c.pts) {
        const q = aJuego(p.x, p.y);
        const h = alturaCinnaria(q.x, q.z);
        if (h != null && h < 0.3 * S + 0.05 && h > -0.05) tramo.push(new THREE.Vector3(q.x, h, q.z));
        else {
          if (tramo.length > 6) caminos.push(tramo);
          tramo = [];
        }
      }
      if (tramo.length > 6) caminos.push(tramo);
    }
    const colores = [0xffffff, 0xfff4fb, 0xf4f8ff, 0xfffbe8, 0xf2fff8];
    for (let k = 0; k < n; k++) {
      const bot = crearBot(colores[k % colores.length], 0.8);
      bot.visor.map = caritaFeliz();
      this.grupo.add(bot.grupo);
      // uno de cada tres pasea por la plaza; los demás, por las calles
      const camino = k % 3 === 0 || !caminos.length ? null : caminos[k % caminos.length];
      const u = camino ? ((k * 7.3) % (camino.length - 1)) : 0;
      const p: Paseante = { bot, camino, u, objetivo: u, destino: new THREE.Vector3(), lado: ((k * 0.37) % 1) * 2 - 1, espera: (k % 5) * 0.6, fase: k * 1.3, salto: 0, vel: 1.1 + (k % 4) * 0.15 };
      if (!camino) this.puntoEnPlaza(p.destino, k);
      bot.grupo.position.copy(camino ? camino[Math.floor(u)] : p.destino);
      this.paseantes.push(p);
    }
  }
  /** Un punto libre de la plaza (lejos de la estatua, la fuente y la ronda). */
  private puntoEnPlaza(out: THREE.Vector3, semilla: number) {
    const ronda = lugar(L.ronda);
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2,
        r = (3 + Math.random() * 7.5) * S;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (this.obstaculos.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.8)) continue;
      if (Math.hypot(ronda.x - x, ronda.z - z) < (L.radioRonda + 1.2) * S) continue;
      return out.set(x, alturaCinnaria(x, z) ?? 0.3 * S, z);
    }
    return out.set(Math.cos(semilla) * 4 * S, 0.3 * S, Math.sin(semilla) * 4 * S);
  }

  /**
   * La cámara no se mete en las casas ni en las copas: qué fracción del camino desde `foco` hasta `cam`
   * está libre (1 = todo; nunca menos de 0,3).
   */
  libreHastaCamara(foco: THREE.Vector3, cam: THREE.Vector3): number {
    const largo = foco.distanceTo(cam);
    const cerca = this.tapan.filter((o) => Math.hypot(o.x - foco.x, o.z - foco.z) < largo + o.r + 1);
    if (!cerca.length) return 1;
    let libre = 1;
    for (let t = 0.3; t <= 1.0001; t += 0.05) {
      const x = foco.x + (cam.x - foco.x) * t,
        y = foco.y + (cam.y - foco.y) * t,
        z = foco.z + (cam.z - foco.z) * t;
      if (cerca.some((o) => y > o.y0 && y < o.y1 && Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) {
        libre = Math.max(0.3, t - 0.08);
        break;
      }
    }
    return libre;
  }

  /** El cartel del amigo (o del «?») más cercano a (x, z), si está a menos de `max`. */
  cercano(x: number, y: number, z: number, max: number): { def: LetreroDef; d: number } | null {
    let mejor: { def: LetreroDef; d: number } | null = null;
    for (const a of this.amigos) {
      const d = Math.hypot(a.base.x - x, a.base.z - z);
      if (d < max && Math.abs(a.base.y - y) < 2 && (!mejor || d < mejor.d)) mejor = { def: a.cartel, d };
    }
    return mejor;
  }

  /**
   * Cada cuadro: la ciudad (animalitos, dirigibles, chispas), los amigos y los Nubotines. `alSaludar` se
   * llama cuando un amigo saluda a Cinnabot (para el texto y el sonido).
   */
  actualizar(dt: number, t: number, jug: THREE.Vector3, alSaludar: (a: { nombre: string; x: number; y: number; z: number }) => void, alAlegrar: (x: number, y: number, z: number) => void) {
    for (const f of this.animar) f(t);
    const tmp = new THREE.Vector3();
    /* ---- los amigos ---- */
    this.amigos.forEach((a, i) => {
      const dx = jug.x - a.base.x,
        dz = jug.z - a.base.z;
      const d = Math.hypot(dx, dz);
      if (!a.bot) {
        // el «?» flota y gira despacio
        if (a.signo) a.signo.position.y = 0.95 + Math.sin(t * 1.6 + a.fase) * 0.12;
        return;
      }
      a.saludo = Math.max(0, a.saludo - dt);
      a.proxima -= dt;
      // saluda cuando Cinnabot llega cerca (y de nuevo después de un rato)
      if (d < 2.8 && a.saludo <= 0 && a.accion !== "salta") {
        a.accion = "salta";
        a.tAccion = 0.55;
        a.saludo = 9;
        alSaludar({ nombre: AMIGOS[i].nombre, x: a.base.x, y: a.base.y, z: a.base.z });
      } else if (a.proxima <= 0 && a.accion === "nada") {
        const r = (Math.sin(t * 12.9898 + i * 78.233) * 43758.5453) % 1;
        a.accion = Math.abs(r) < 0.4 ? "salta" : Math.abs(r) < 0.7 ? "gira" : "orejas";
        a.tAccion = a.accion === "gira" ? 0.8 : a.accion === "salta" ? 0.55 : 1.2;
        a.proxima = 3.5 + Math.abs(r) * 5;
      }
      // a quién mira: a Cinnabot si está cerca; si no, baila mirando hacia afuera de la ronda
      const haciaJug = Math.atan2(dx, dz);
      const ronda = lugar(L.ronda);
      const afuera = Math.atan2(a.base.x - ronda.x, a.base.z - ronda.z) + Math.sin(t * 0.7 + a.fase) * 0.5;
      const quiere = d < 7 ? haciaJug : afuera;
      let delta = quiere - a.mira;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      a.mira += delta * Math.min(1, dt * 4);
      const b = a.bot.grupo;
      let y = Math.abs(Math.sin(t * 2.2 + a.fase)) * 0.06;
      let giro = 0;
      if (a.accion !== "nada") {
        a.tAccion -= dt;
        if (a.accion === "salta") {
          const k = 1 - Math.max(0, a.tAccion) / 0.55;
          y += Math.sin(k * Math.PI) * 0.75;
        } else if (a.accion === "gira") {
          const k = 1 - Math.max(0, a.tAccion) / 0.8;
          giro = k * k * (3 - 2 * k) * Math.PI * 2;
        }
        if (a.tAccion <= 0) a.accion = "nada";
      }
      b.position.y = y;
      b.rotation.y = a.mira + giro;
      // las orejas: se mecen, y aletean cuando le toca
      const aleteo = a.accion === "orejas" ? Math.sin(t * 22) * 0.45 : a.accion === "salta" ? 0.4 : Math.sin(t * 2 + a.fase) * 0.08;
      a.bot.orejas.forEach((o, s) => (o.rotation.z = (s ? 1 : -1) * (1.2 + aleteo)));
      // se aplasta un poquito al caer (resorte)
      const aplasta = a.accion === "salta" && a.tAccion < 0.1 ? 0.9 : 1;
      b.scale.set(1.3 * (2 - aplasta), 1.3 * aplasta, 1.3 * (2 - aplasta));
    });
    /* ---- los Nubotines ---- */
    for (const p of this.paseantes) {
      const b = p.bot.grupo;
      const dj = Math.hypot(jug.x - b.position.x, jug.z - b.position.z);
      if (dj < 1.6 && p.salto <= 0) {
        p.salto = 0.5;
        alAlegrar(b.position.x, b.position.y + 1, b.position.z);
      }
      if (p.salto > 0) p.salto -= dt;
      let anda = false;
      if (p.espera > 0) p.espera -= dt;
      else if (p.camino) {
        const c = p.camino;
        const paso = (p.vel * dt) / Math.max(0.5, c[Math.min(c.length - 1, Math.floor(p.u) + 1)].distanceTo(c[Math.floor(p.u)]));
        if (Math.abs(p.objetivo - p.u) <= paso) {
          p.u = p.objetivo;
          p.espera = 0.8 + Math.random() * 2.4;
          p.objetivo = Math.max(0, Math.min(c.length - 1.001, p.u + (Math.random() - 0.5) * 24));
        } else {
          p.u += Math.sign(p.objetivo - p.u) * paso;
          anda = true;
        }
        const i0 = Math.floor(p.u),
          i1 = Math.min(c.length - 1, i0 + 1);
        tmp.copy(c[i0]).lerp(c[i1], p.u - i0);
        // a un lado de la calle (no en fila india)
        const dirx = c[i1].x - c[i0].x,
          dirz = c[i1].z - c[i0].z;
        const l = Math.hypot(dirx, dirz) || 1;
        tmp.x += (-dirz / l) * p.lado * 1.4;
        tmp.z += (dirx / l) * p.lado * 1.4;
        if (anda) b.rotation.y = Math.atan2(Math.sign(p.objetivo - p.u) * dirx, Math.sign(p.objetivo - p.u) * dirz);
      } else {
        tmp.copy(b.position);
        const dx = p.destino.x - tmp.x,
          dz = p.destino.z - tmp.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.1) {
          p.espera = 1 + Math.random() * 2.5;
          this.puntoEnPlaza(p.destino, p.fase);
        } else {
          const v = Math.min(d, p.vel * dt);
          tmp.x += (dx / d) * v;
          tmp.z += (dz / d) * v;
          b.rotation.y = Math.atan2(dx, dz);
          anda = true;
        }
      }
      // mira a Cinnabot si está cerca y quieto
      if (!anda && dj < 5) b.rotation.y += (Math.atan2(jug.x - tmp.x, jug.z - tmp.z) - b.rotation.y) * Math.min(1, dt * 3);
      const suelo = alturaCinnaria(tmp.x, tmp.z) ?? tmp.y;
      p.fase += dt * (anda ? 9 : 2);
      const brinco = p.salto > 0 ? Math.sin((1 - p.salto / 0.5) * Math.PI) * 0.6 : anda ? Math.abs(Math.sin(p.fase)) * 0.12 : 0;
      b.position.set(tmp.x, suelo + brinco, tmp.z);
      p.bot.orejas.forEach((o, s) => (o.rotation.z = (s ? 1 : -1) * (1.2 + (p.salto > 0 ? 0.5 : Math.sin(p.fase) * 0.12))));
    }
  }
}
