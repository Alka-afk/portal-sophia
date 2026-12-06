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
import { CINNARIA, FORMA_CINNARIA as F, animalito, crearCinnaria, type Cinnaria } from "./mapaCinnaria";
import { PASTELES, banca, banderines, calesita, flores, jardinera, mariposa, mosaicoPlaza, puesto } from "./adornosCinnaria";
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

/** Algo que pasea: un Nubotín liberado o un animalito (gato, conejo o perro). */
interface Paseante {
  obj: THREE.Object3D;
  tipo: "nubotin" | "gato" | "conejo" | "perro";
  bot?: Bot;
  patas?: THREE.Object3D[];
  /** Calle que recorre (puntos del juego); si no tiene, pasea por la plaza. */
  camino: THREE.Vector3[] | null;
  u: number;
  sentido: 1 | -1;
  destino: THREE.Vector3;
  lado: number;
  espera: number;
  fase: number;
  salto: number;
  vel: number;
  /** pasea · sigue a Cinnabot (si está quieto cerca) · huye (si pasa corriendo) */
  modo: "pasea" | "sigue" | "huye";
  rumbo: number;
  carino: number;
}

interface Mariposa {
  grupo: THREE.Group;
  alas: THREE.Mesh[];
  centro: THREE.Vector3;
  f: number;
  susto: number;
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
  private mariposas: Mariposa[] = [];
  /** Lo que no se puede tapar con adornos (inicio, ronda, puerta, máquina, letreros, pelotas). */
  private reservados: { x: number; z: number; r: number }[] = [];
  /** Las calles en el mundo (para no poner adornos encima). */
  private callesJuego: { x: number; z: number; r: number }[] = [];
  private calesita: ReturnType<typeof calesita> | null = null;
  private puestos: ReturnType<typeof puesto>[] = [];
  private banderas: ReturnType<typeof banderines> | null = null;
  private jugAntes = new THREE.Vector3();
  private velJug = 0;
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
    // los animalitos y las mariposas del mapa son enormes a esta escala: hay otros, a la medida de Cinnabot
    this.cin.bichos.forEach((b) => (b.visible = false));
    this.cin.mariposas.forEach((m) => (m.visible = false));
    // la neblina que pasa (manchas grandes, pensadas para verla de lejos) taparía las calles
    g.traverse((o) => {
      if (o instanceof THREE.Sprite) o.visible = false;
    });
    const vueltos = avance.amigos.filter(Boolean).length;
    this.cin.apagar(0.3 * (1 - vueltos / AMIGOS.length));
    this.grupo.add(g);

    for (const s of this.cin.lugares.solidos) {
      const p = aJuego(s.x, s.z, s.y);
      this.obstaculos.push({ x: p.x, z: p.z, r: s.r * S, y0: p.y - 0.5, y1: p.y + s.alto * S, activo: () => true });
      this.libres.push({ x: p.x, z: p.z, r: s.r * S + 0.3 });
      if (s.copa) this.tapan.push({ x: p.x, z: p.z, r: 1.4 * s.copa * S, y0: p.y + 0.9 * s.copa * S, y1: p.y + 3.4 * s.copa * S });
      else this.tapan.push({ x: p.x, z: p.z, r: s.r * S * 1.1, y0: p.y - 1, y1: p.y + s.alto * S });
    }
    this.armarMascara();
    this.armarAdornos(liviano);
    this.armarAmigos();
    this.armarPaseantes(liviano ? 24 : 48, liviano ? 14 : 24);
    this.armarMariposas(liviano ? 16 : 30);
  }

  /* ---------------- adornos: mosaico, calesita, puestos, jardineras, bancas, banderines, flores ---------------- */
  /** ¿Cabe un adorno de radio r en (x, z)? (suelo parejo, sin casas, calles ni lugares reservados) */
  libreParaAdorno(x: number, z: number, r: number): boolean {
    const h = alturaCinnaria(x, z);
    if (h == null) return false;
    for (let k = 0; k < 8; k++) {
      const hh = alturaCinnaria(x + Math.cos((k / 8) * Math.PI * 2) * r, z + Math.sin((k / 8) * Math.PI * 2) * r);
      if (hh == null || Math.abs(hh - h) > 0.05) return false;
    }
    if (this.obstaculos.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 0.5)) return false;
    if (this.reservados.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r)) return false;
    if (Math.hypot(x, z) > F.plaza.r * S - 0.5 && this.callesJuego.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + 0.3)) return false;
    return true;
  }
  /** Busca un lugar libre en la plaza, alrededor del ángulo `a` y el radio `r` (en metros desde el centro). */
  private buscarEnPlaza(a: number, rr: number, tam: number): THREE.Vector3 | null {
    for (let d = 0; d < 26; d++) {
      const da = ((d % 2 ? 1 : -1) * Math.ceil(d / 2) * 0.06) % Math.PI;
      for (const dr of [0, -1.5, 1.5, -3, 3]) {
        const x = Math.cos(a + da) * (rr + dr),
          z = Math.sin(a + da) * (rr + dr);
        if (this.libreParaAdorno(x, z, tam)) return new THREE.Vector3(x, alturaCinnaria(x, z)!, z);
      }
    }
    return null;
  }
  private ocupar(p: THREE.Vector3, r: number, alto: number, choca = true) {
    if (choca) this.obstaculos.push({ x: p.x, z: p.z, r, y0: p.y - 0.5, y1: p.y + alto, activo: () => true });
    this.libres.push({ x: p.x, z: p.z, r: r + 0.2 });
  }
  private armarAdornos(liviano: boolean) {
    // lo reservado: donde se llega, la ronda, la puerta, la máquina (y su frente), letreros y pelotas
    const res = (p: readonly [number, number, number], r: number) => {
      const q = lugar(p);
      this.reservados.push({ x: q.x, z: q.z, r });
    };
    res(L.inicio, 3);
    res(L.ronda, (L.radioRonda + 1.4) * S);
    res(L.puerta, 3.2);
    res(L.maquina, 3);
    res([L.maquina[0], L.maquina[1] + 1.6, L.maquina[2]], 2.4);
    res(L.bienvenida, 1.6);
    for (const p of L.pelotas) res(p, 2.2);
    for (const c of this.cin.lugares.calles)
      for (const p of c.pts) {
        const q = aJuego(p.x, p.y);
        this.callesJuego.push({ x: q.x, z: q.z, r: (c.ancho * S) / 2 });
      }
    const yPlaza = 0.3 * S;
    // el mosaico de colores de la plaza
    const mosaico = mosaicoPlaza(F.plaza.r * S - 0.15);
    mosaico.position.set(0, yPlaza + 0.025, 0);
    this.grupo.add(mosaico);
    // la calesita, al oeste de la plaza
    const pc = this.buscarEnPlaza(Math.PI * 1.15, 15, 3.9);
    if (pc) {
      this.calesita = calesita();
      this.calesita.grupo.position.copy(pc);
      this.grupo.add(this.calesita.grupo);
      this.ocupar(pc, 3.6, 6.8);
      this.tapan.push({ x: pc.x, z: pc.z, r: 4, y0: pc.y + 4.4, y1: pc.y + 7 });
    }
    // tres puestos en la orilla de la plaza, mirando al centro
    const tipos = ["helados", "algodon", "globos"] as const;
    tipos.forEach((t, k) => {
      const p = this.buscarEnPlaza(0.35 + k * 0.62, F.plaza.r * S - 3.2, 1.7);
      if (!p) return;
      const pu = puesto(t);
      pu.grupo.position.copy(p);
      pu.grupo.rotation.y = Math.atan2(-p.x, -p.z);
      this.grupo.add(pu.grupo);
      this.puestos.push(pu);
      this.ocupar(p, 1.45, 3.2);
    });
    // jardineras con flores (y una banca al lado de cada una), en la orilla de la plaza
    const puntosFlores: THREE.Vector3[] = [];
    const nJard = liviano ? 6 : 9;
    for (let k = 0; k < nJard; k++) {
      const a = (k / nJard) * Math.PI * 2 + 0.2;
      const p = this.buscarEnPlaza(a, F.plaza.r * S - 2.4, 1.35);
      if (!p) continue;
      const j = jardinera(1.15, PASTELES[k % PASTELES.length]);
      j.grupo.position.copy(p);
      this.grupo.add(j.grupo);
      this.ocupar(p, 1.2, 1.2);
      for (const q of j.puntos) puntosFlores.push(q.clone().add(p));
      this.centrosMariposas.push(p.clone().setY(p.y + 1));
      // la banca, al lado (mirando al centro de la plaza)
      const ang = Math.atan2(p.z, p.x) + 0.11;
      const rb = Math.hypot(p.x, p.z) - 0.2;
      const pb = new THREE.Vector3(Math.cos(ang) * rb, 0, Math.sin(ang) * rb);
      if (this.libreParaAdorno(pb.x, pb.z, 0.95)) {
        pb.y = alturaCinnaria(pb.x, pb.z)!;
        const b = banca(PASTELES[(k + 2) % PASTELES.length]);
        b.position.copy(pb);
        b.rotation.y = Math.atan2(-pb.x, -pb.z);
        this.grupo.add(b);
        this.ocupar(pb, 0.9, 1);
      }
    }
    // flores sueltas en el pasto alrededor de la plaza
    for (let i = 0; i < (liviano ? 160 : 340); i++) {
      const a = (i * 2.399) % (Math.PI * 2),
        r = F.plaza.r * S + 2 + ((i * 37) % 100) * 0.42;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const h = this.alturaPasto(x, z);
      if (h == null || this.obstaculos.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.3)) continue;
      puntosFlores.push(new THREE.Vector3(x, h, z));
      if (i % 40 === 0) this.centrosMariposas.push(new THREE.Vector3(x, h + 1, z));
    }
    this.grupo.add(flores(puntosFlores));
    // banderines: de la cabeza de la estatua a los faroles de la plaza
    const cima = aJuego(F.plaza.x - 3, F.plaza.z - 2, 2.5 + 7 * 0.82);
    const desde = new THREE.Vector3(cima.x, cima.y, cima.z);
    const cuerdas: [THREE.Vector3, THREE.Vector3][] = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const q = aJuego(F.plaza.x + Math.cos(a) * (F.plaza.r + 1.2), F.plaza.z + Math.sin(a) * (F.plaza.r + 1.2), 2.75);
      cuerdas.push([desde, new THREE.Vector3(q.x, q.y, q.z)]);
    }
    this.banderas = banderines(cuerdas, 1.2);
    this.grupo.add(this.banderas.malla, this.banderas.cuerdas);
  }
  private centrosMariposas: THREE.Vector3[] = [];

  private armarMariposas(n: number) {
    if (!this.centrosMariposas.length) return;
    for (let k = 0; k < n; k++) {
      const m = mariposa(PASTELES[k % PASTELES.length]);
      this.grupo.add(m.grupo);
      this.mariposas.push({ grupo: m.grupo, alas: m.alas, centro: this.centrosMariposas[k % this.centrosMariposas.length], f: k * 1.37, susto: 0 });
    }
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

  /* ---------------- los que pasean: Nubotines liberados y animalitos ---------------- */
  private armarPaseantes(maximo: number, animales: number) {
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
    const nuevo = (obj: THREE.Object3D, tipo: Paseante["tipo"], k: number, extra: Partial<Paseante>) => {
      const camino = k % 3 === 0 || !caminos.length ? null : caminos[k % caminos.length];
      const u = camino ? (k * 7.3) % (camino.length - 1) : 0;
      const p: Paseante = { obj, tipo, camino, u, sentido: k % 2 ? 1 : -1, destino: new THREE.Vector3(), lado: ((k * 0.37) % 1) * 2 - 1, espera: (k % 5) * 0.6, fase: k * 1.3, salto: 0, vel: 1.1 + (k % 4) * 0.15, modo: "pasea", rumbo: 0, carino: 0, ...extra };
      if (camino) p.destino.copy(camino[Math.floor(u)]);
      else this.puntoEnPlaza(p.destino, k);
      obj.position.copy(p.destino);
      this.grupo.add(obj);
      this.paseantes.push(p);
    };
    const colores = [0xffffff, 0xfff4fb, 0xf4f8ff, 0xfffbe8, 0xf2fff8];
    for (let k = 0; k < Math.min(maximo, this.avance.nubotines); k++) {
      const bot = crearBot(colores[k % colores.length], 0.8);
      bot.visor.map = caritaFeliz();
      nuevo(bot.grupo, "nubotin", k, { bot });
    }
    const tipos = ["gato", "conejo", "perro"] as const;
    for (let k = 0; k < animales; k++) {
      const tipo = tipos[k % 3];
      const a = animalito(tipo, PASTELES[(k * 2) % PASTELES.length]);
      a.cuerpo.scale.setScalar(0.62 + (k % 4) * 0.04);
      a.cuerpo.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = true;
      });
      nuevo(a.cuerpo, tipo, k + 1, { patas: a.patas, vel: tipo === "perro" ? 1.6 : tipo === "conejo" ? 1.3 : 1.1 });
    }
  }
  /** Un punto libre de la plaza (lejos de la estatua, la fuente, la ronda y los adornos). */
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
  /** El siguiente punto de un paseo (por su calle, o por la plaza). */
  private siguienteDestino(p: Paseante) {
    if (p.camino) {
      const c = p.camino;
      p.u += p.sentido * (3 + Math.random() * 6);
      if (p.u <= 0 || p.u >= c.length - 1) {
        p.u = Math.max(0, Math.min(c.length - 1, p.u));
        p.sentido = p.sentido === 1 ? -1 : 1;
      }
      const i0 = Math.floor(p.u),
        i1 = Math.min(c.length - 1, i0 + 1);
      p.destino.copy(c[i0]).lerp(c[i1], p.u - i0);
      // a un lado de la calle (no en fila india)
      const dx = c[i1].x - c[i0].x,
        dz = c[i1].z - c[i0].z;
      const l = Math.hypot(dx, dz) || 1;
      p.destino.x += (-dz / l) * p.lado * 1.4;
      p.destino.z += (dx / l) * p.lado * 1.4;
    } else this.puntoEnPlaza(p.destino, p.fase);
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

  /** Un paso de algo que pasea (y lo que hace con Cinnabot). */
  private moverPaseante(p: Paseante, dt: number, t: number, jug: THREE.Vector3, alAlegrar: (x: number, y: number, z: number) => void, tmp: THREE.Vector3) {
    const o = p.obj;
    const dx = jug.x - o.position.x,
      dz = jug.z - o.position.z;
    const dj = Math.hypot(dx, dz);
    const animal = p.tipo !== "nubotin";
    if (p.salto > 0) p.salto -= dt;
    // con Cinnabot: si pasa corriendo, los animalitos se asustan y saltan lejos; si está quieto cerca, se acercan
    if (animal && this.velJug > 4.5 && dj < 2.6 && p.modo !== "huye") {
      p.modo = "huye";
      p.salto = 0.45;
      p.espera = 0;
      const l = dj || 1;
      p.destino.set(o.position.x - (dx / l) * 3.5, 0, o.position.z - (dz / l) * 3.5);
    } else if (animal && p.modo !== "huye" && this.velJug < 1.8 && dj < 6.5) {
      if (p.modo !== "sigue") p.carino = 0;
      p.modo = "sigue";
      const a = p.lado * 2.2 + Math.atan2(-dx, -dz);
      p.destino.set(jug.x + Math.sin(a) * 1.3, 0, jug.z + Math.cos(a) * 1.3);
      p.espera = 0;
    } else if (p.modo === "sigue" && (dj > 9 || this.velJug >= 1.8)) {
      p.modo = "pasea";
      this.siguienteDestino(p);
    } else if (!animal && dj < 1.6 && p.salto <= 0) {
      p.salto = 0.5;
      alAlegrar(o.position.x, o.position.y + 1, o.position.z);
    }
    // caminar hacia el destino (sin meterse en casas ni adornos)
    let anda = false;
    if (p.espera > 0) p.espera -= dt;
    else {
      const ddx = p.destino.x - o.position.x,
        ddz = p.destino.z - o.position.z;
      const d = Math.hypot(ddx, ddz);
      const vel = p.modo === "huye" ? 3.4 : p.modo === "sigue" ? Math.min(2.4, d * 1.5) : p.vel;
      if (d < 0.12) {
        if (p.modo === "huye") p.modo = "pasea";
        if (p.modo === "pasea") {
          p.espera = 0.6 + Math.random() * 2.6;
          this.siguienteDestino(p);
        } else if (p.modo === "sigue" && p.carino <= 0) {
          // llegó al lado de Cinnabot: un corazoncito
          p.carino = 6;
          alAlegrar(o.position.x, o.position.y + 0.9, o.position.z);
        }
      } else {
        const v = Math.min(d, vel * dt);
        const nx = o.position.x + (ddx / d) * v,
          nz = o.position.z + (ddz / d) * v;
        const choca = this.obstaculos.some((ob) => Math.hypot(ob.x - nx, ob.z - nz) < ob.r + 0.3) || alturaCinnaria(nx, nz) == null;
        if (choca) {
          if (p.modo !== "sigue") {
            p.modo = "pasea";
            p.espera = 0.3;
            this.siguienteDestino(p);
          }
        } else {
          o.position.x = nx;
          o.position.z = nz;
          p.rumbo = Math.atan2(ddx, ddz);
          anda = true;
        }
      }
    }
    if (p.carino > 0) p.carino -= dt;
    // mira hacia donde va, o a Cinnabot si está quieto y cerca
    const meta = !anda && dj < 6 ? Math.atan2(dx, dz) : p.rumbo;
    let delta = meta - o.rotation.y;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    o.rotation.y += delta * Math.min(1, dt * 6);
    const suelo = alturaCinnaria(o.position.x, o.position.z) ?? o.position.y;
    p.fase += dt * (anda ? (p.modo === "huye" ? 16 : 9) : 2);
    let brinco = 0;
    if (p.salto > 0) brinco = Math.sin((1 - p.salto / 0.5) * Math.PI) * (animal ? 0.45 : 0.6);
    else if (anda) brinco = p.tipo === "conejo" ? Math.abs(Math.sin(p.fase * 0.7)) * 0.28 : Math.abs(Math.sin(p.fase)) * (animal ? 0.05 : 0.12);
    o.position.y = suelo + brinco;
    if (p.bot) p.bot.orejas.forEach((or, s) => (or.rotation.z = (s ? 1 : -1) * (1.2 + (p.salto > 0 ? 0.5 : Math.sin(p.fase) * 0.12))));
    if (p.patas) p.patas.forEach((pa, k) => (pa.rotation.x = anda ? Math.sin(p.fase + k * Math.PI) * 0.7 : 0));
    // quieto al lado de Cinnabot: mueve la cabecita (contento)
    if (animal && !anda && p.modo === "sigue") o.rotation.z = Math.sin(t * 5 + p.fase) * 0.08;
    else o.rotation.z *= 0.9;
    void tmp;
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
    /* ---- los que pasean: Nubotines y animalitos ---- */
    this.velJug = this.velJug * 0.8 + (jug.distanceTo(this.jugAntes) / Math.max(dt, 1e-3)) * 0.2;
    this.jugAntes.copy(jug);
    for (const p of this.paseantes) this.moverPaseante(p, dt, t, jug, alAlegrar, tmp);
    /* ---- adornos que se mueven ---- */
    if (this.calesita) {
      const c = this.calesita;
      c.gira.rotation.y += dt * 0.45;
      c.asientos.forEach((a) => (a.position.y = 1.6 + Math.sin(t * 2 + a.userData.fase) * 0.35));
      c.luces.forEach((l, i) => ((l.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + Math.max(0, Math.sin(t * 4 - i * 0.6)) * 1.4));
    }
    for (const pu of this.puestos) {
      pu.vendedor.grupo.position.y = 0.55 + Math.abs(Math.sin(t * 2.4 + pu.grupo.position.x)) * 0.06;
      pu.vendedor.grupo.rotation.y = Math.sin(t * 0.6 + pu.grupo.position.z) * 0.5;
      pu.vendedor.orejas.forEach((o, s) => (o.rotation.z = (s ? 1 : -1) * (1.2 + Math.sin(t * 3 + s) * 0.15)));
      for (const g of pu.globos) {
        const b = g.userData.base as THREE.Vector3;
        g.position.set(b.x + Math.sin(t * 0.9 + b.y * 3) * 0.08, b.y + Math.sin(t * 1.3 + b.x * 5) * 0.1, b.z + Math.cos(t * 0.8 + b.y * 2) * 0.08);
        g.rotation.z = Math.sin(t * 1.1 + b.x * 4) * 0.08;
      }
    }
    if (this.banderas) {
      const { malla, bases } = this.banderas;
      const m = new THREE.Matrix4(),
        r = new THREE.Matrix4();
      for (let i = 0; i < bases.length; i++) {
        r.makeRotationX(Math.sin(t * 2.6 + i * 0.7) * 0.4);
        m.multiplyMatrices(bases[i], r);
        malla.setMatrixAt(i, m);
      }
      malla.instanceMatrix.needsUpdate = true;
    }
    for (const mp of this.mariposas) {
      const d = Math.hypot(jug.x - mp.grupo.position.x, jug.z - mp.grupo.position.z);
      if (d < 1.6) mp.susto = 1.5;
      mp.susto = Math.max(0, mp.susto - dt);
      const a = t * 0.7 + mp.f;
      const sube = mp.susto * 1.6;
      mp.grupo.position.set(mp.centro.x + Math.sin(a) * 1.8 + Math.sin(a * 2.7) * 0.5, mp.centro.y + 0.2 + Math.sin(a * 3.1) * 0.35 + sube, mp.centro.z + Math.cos(a * 0.8) * 1.8);
      mp.grupo.rotation.y = a + Math.PI / 2;
      const aleteo = Math.sin(t * (mp.susto > 0 ? 30 : 18) + mp.f) * 0.9;
      mp.alas[0].rotation.z = aleteo;
      mp.alas[1].rotation.z = -aleteo;
    }
  }
}
