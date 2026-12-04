/**
 * Enemigos nuevos (desde el PR #64), cada uno con su propia habilidad y su forma de derrotarlo:
 *  - Pajarín: pájaro de nube que revolotea alto; cuando te ve, aletea rápido (aviso) y se lanza en picada.
 *    Después queda un momento en el suelo, aturdido: ahí se le pisa o se le pega.
 *  - Champi: hongo saltarín que te sigue a saltos; al caer suelta una onda corta (salta para esquivarla).
 *  - Erizo de hielo: bolita de púas que rueda hacia ti. ¡No se pisa! Un golpe normal solo lo aturde (esconde
 *    las púas y ahí sí se pisa); el remate del combo, la picada, el giro o la bomba lo derrotan de una.
 *  - Escudero: Nubarrón con escudo de hielo que siempre te mira: los golpes de frente rebotan. Pégale por la
 *    espalda, con el giro, con la bomba o salta encima.
 */
import * as THREE from "three";
import { Enemigo, type Mundo } from "./enemigos";
import { geoBolaNube, plastico, texturaOjosEnojados } from "./geometrias";
import type { Ataque } from "./tipos";

let ojosTex: THREE.CanvasTexture | null = null;
function ojos(ancho: number): THREE.Mesh {
  ojosTex ??= texturaOjosEnojados();
  return new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho / 2), new THREE.MeshBasicMaterial({ map: ojosTex, transparent: true, depthWrite: false }));
}
function girarHacia(actual: number, meta: number, k: number) {
  let a = meta - actual;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return actual + a * k;
}

/* ============================ Pajarín ============================ */
export class Pajarin extends Enemigo {
  private home: THREE.Vector3;
  private modo: "vuela" | "aviso" | "picada" | "aturdido" | "vuelve" = "vuela";
  private t = Math.random() * 6;
  private tModo = 0;
  private desde = new THREE.Vector3();
  private hasta = new THREE.Vector3();
  private alas: THREE.Mesh[] = [];
  private cuerpo: THREE.Mesh;
  private yBase: number;

  constructor(x: number, y: number, z: number, color = 0xffc4dd) {
    super(x, y + 2.6, z);
    this.yBase = y;
    this.home = new THREE.Vector3(x, y + 2.6, z);
    this.radio = 0.6;
    this.altura = 0.9;
    this.cuerpo = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 14), plastico(color, { rugosidad: 0.4 }));
    this.cuerpo.scale.set(1, 0.9, 1.15);
    this.cuerpo.position.y = 0.45;
    this.cuerpo.castShadow = true;
    const pico = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 10), plastico(0xffb04a));
    pico.rotation.x = Math.PI / 2;
    pico.position.set(0, 0.45, 0.55);
    const o = ojos(0.55);
    o.position.set(0, 0.6, 0.45);
    const cresta = new THREE.Mesh(geoBolaNube(0.16, 4), plastico(0xff7fae));
    cresta.position.set(0, 0.92, 0.05);
    this.grupo.add(this.cuerpo, pico, o, cresta);
    for (const s of [-1, 1]) {
      const g = new THREE.SphereGeometry(0.3, 14, 8);
      g.scale(1.4, 0.25, 0.8);
      g.translate(0.36 * s, 0, 0);
      const ala = new THREE.Mesh(g, plastico(0xffffff, { rugosidad: 0.4 }));
      ala.position.set(0.25 * s, 0.55, 0);
      this.alas.push(ala);
      this.grupo.add(ala);
    }
  }

  actualizar(dt: number, m: Mundo) {
    if (this.animarMuerte(dt, m)) return;
    if (!this.vivo) return;
    this.t += dt;
    this.tModo += dt;
    const j = m.jugador;
    let aleteo = 10;
    this.peligroso = this.modo === "picada";
    switch (this.modo) {
      case "vuela": {
        // círculos sobre su casa
        const a = this.t * 0.9;
        this.x += (this.home.x + Math.cos(a) * 2 - this.x) * (1 - Math.exp(-dt * 2));
        this.z += (this.home.z + Math.sin(a) * 2 - this.z) * (1 - Math.exp(-dt * 2));
        this.y += (this.home.y + Math.sin(this.t * 2) * 0.3 - this.y) * (1 - Math.exp(-dt * 3));
        this.dir = girarHacia(this.dir, a + Math.PI / 2, 1 - Math.exp(-dt * 4));
        if (Math.hypot(j.pos.x - this.x, j.pos.z - this.z) < 8 && Math.abs(j.pos.y - this.yBase) < 2.5 && this.tModo > 1.5) {
          this.modo = "aviso";
          this.tModo = 0;
          m.sonido.tocar("zap");
        }
        break;
      }
      case "aviso": {
        // aletea rapidísimo y se agacha: ¡viene!
        aleteo = 34;
        this.dir = girarHacia(this.dir, Math.atan2(j.pos.x - this.x, j.pos.z - this.z), 1 - Math.exp(-dt * 8));
        this.y += 0.6 * dt;
        if (this.tModo > 0.7) {
          this.modo = "picada";
          this.tModo = 0;
          this.desde.set(this.x, this.y, this.z);
          this.hasta.set(j.pos.x, j.ultimoSueloY, j.pos.z);
        }
        break;
      }
      case "picada": {
        aleteo = 2;
        const k = Math.min(1, this.tModo / 0.55);
        this.x = THREE.MathUtils.lerp(this.desde.x, this.hasta.x, k);
        this.z = THREE.MathUtils.lerp(this.desde.z, this.hasta.z, k);
        this.y = THREE.MathUtils.lerp(this.desde.y, this.hasta.y, k * k);
        if (Math.random() < dt * 30) m.particulas.emitir(this.x, this.y + 0.5, this.z, { n: 1, color: 0xffffff, vel: 0.3, arriba: 0, tam: 0.3, vida: 0.3, gravedad: 0 });
        if (k >= 1) {
          const suelo = m.alturaSuelo(this.x, this.z, this.y + 1);
          this.y = suelo ?? this.y;
          this.modo = "aturdido";
          this.tModo = 0;
          m.sonido.tocar("pisoton");
          m.particulas.emitir(this.x, this.y + 0.2, this.z, { n: 10, color: [0xffffff, 0xffe27a], vel: 3, arriba: 1, tam: 0.3, vida: 0.4, plano: true });
        }
        break;
      }
      case "aturdido": {
        // en el suelo, mareado: momento de pisarlo
        aleteo = 1;
        this.cuerpo.rotation.z = Math.sin(this.t * 8) * 0.25;
        if (this.tModo > 1.8) {
          this.cuerpo.rotation.z = 0;
          this.modo = "vuelve";
          this.tModo = 0;
        }
        break;
      }
      case "vuelve": {
        this.x += (this.home.x - this.x) * (1 - Math.exp(-dt * 2));
        this.z += (this.home.z - this.z) * (1 - Math.exp(-dt * 2));
        this.y += (this.home.y - this.y) * (1 - Math.exp(-dt * 2.5));
        if (this.tModo > 1.6) {
          this.modo = "vuela";
          this.tModo = 0;
        }
        break;
      }
    }
    const f = Math.sin(this.t * aleteo) * 0.8;
    this.alas[0].rotation.z = f;
    this.alas[1].rotation.z = -f;
    this.grupo.position.set(this.x, this.y, this.z);
    this.grupo.rotation.y = this.dir;
    this.grupo.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 10));
    this.ponerSombra(m, 0.7);
  }
}

/* ============================ Champi ============================ */
export class Champi extends Enemigo {
  private home: { x: number; z: number };
  private tSalto = 1 + Math.random();
  private vy = 0;
  private enAire = false;
  private vx = 0;
  private vz = 0;
  private yBase: number;
  private som: THREE.Mesh;
  private onda: THREE.Mesh;
  private tOnda = -1;

  constructor(x: number, y: number, z: number, color = 0xff7a6a) {
    super(x, y, z);
    this.yBase = y;
    this.home = { x, z };
    this.radio = 0.7;
    this.altura = 1.3;
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.7, 16), plastico(0xfff3e0));
    pie.position.y = 0.35;
    pie.castShadow = true;
    this.som = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), plastico(color, { rugosidad: 0.3 }));
    this.som.scale.set(1, 0.75, 1);
    this.som.position.y = 0.65;
    this.som.castShadow = true;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), plastico(0xffffff));
      p.position.set(Math.cos(a) * 0.45, 0.45, Math.sin(a) * 0.45);
      this.som.add(p);
    }
    const o = ojos(0.6);
    o.position.set(0, 0.45, 0.36);
    this.grupo.add(pie, this.som, o);
    this.onda = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd04a, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.onda.rotation.x = -Math.PI / 2;
    this.onda.visible = false;
  }

  actualizar(dt: number, m: Mundo) {
    if (!this.onda.parent) m.escena.add(this.onda);
    this.moverOnda(dt, m);
    if (this.animarMuerte(dt, m)) return;
    if (!this.vivo) return;
    const j = m.jugador;
    const ve = Math.hypot(j.pos.x - this.x, j.pos.z - this.z) < 9 && Math.abs(j.pos.y - this.yBase) < 2.5;
    if (!this.enAire) {
      this.tSalto -= dt;
      // se agacha antes de saltar (aviso)
      const agacha = Math.max(0, 1 - this.tSalto / 0.4);
      this.som.scale.set(1 + agacha * 0.25, 0.75 * (1 - agacha * 0.35), 1 + agacha * 0.25);
      if (this.tSalto <= 0) {
        const mx = ve ? j.pos.x : this.home.x + (Math.random() - 0.5) * 4;
        const mz = ve ? j.pos.z : this.home.z + (Math.random() - 0.5) * 4;
        const dx = mx - this.x,
          dz = mz - this.z;
        const l = Math.hypot(dx, dz) || 1;
        const paso = Math.min(l, 3);
        // no salta hacia el vacío ni se aleja demasiado de casa
        const nx = this.x + (dx / l) * paso,
          nz = this.z + (dz / l) * paso;
        const ok = m.alturaSuelo(nx, nz, this.yBase + 0.5) != null && Math.hypot(nx - this.home.x, nz - this.home.z) < 6;
        this.vx = ok ? ((dx / l) * paso) / 0.75 : 0;
        this.vz = ok ? ((dz / l) * paso) / 0.75 : 0;
        this.vy = 9;
        this.enAire = true;
        this.dir = Math.atan2(dx, dz);
        m.sonido.tocar("salto");
      }
    } else {
      this.vy -= 24 * dt;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.y += this.vy * dt;
      this.som.scale.lerp(new THREE.Vector3(0.9, 0.85, 0.9), 1 - Math.exp(-dt * 10));
      if (this.y <= this.yBase) {
        this.y = this.yBase;
        this.enAire = false;
        this.tSalto = ve ? 1.3 : 2;
        this.som.scale.set(1.3, 0.5, 1.3);
        // onda corta al caer
        this.tOnda = 0;
        this.onda.position.set(this.x, this.y + 0.08, this.z);
        this.onda.visible = true;
        m.particulas.emitir(this.x, this.y + 0.1, this.z, { n: 12, color: [0xffffff, 0xffe27a], vel: 4, arriba: 0.5, tam: 0.35, vida: 0.4, plano: true });
      }
    }
    this.grupo.position.set(this.x, this.y, this.z);
    this.grupo.rotation.y = this.dir;
    this.grupo.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 10));
    this.ponerSombra(m, 0.9);
  }

  private moverOnda(dt: number, m: Mundo) {
    if (this.tOnda < 0) return;
    this.tOnda += dt;
    const r = 0.6 + this.tOnda * 5;
    this.onda.scale.setScalar(r);
    (this.onda.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - this.tOnda / 0.5);
    const j = m.jugador;
    const d = Math.hypot(j.pos.x - this.onda.position.x, j.pos.z - this.onda.position.z);
    if (this.tOnda < 0.45 && Math.abs(d - r) < 0.4 && j.enSuelo && Math.abs(j.pos.y - this.onda.position.y) < 0.6) j.herir({ x: this.onda.position.x, z: this.onda.position.z });
    if (this.tOnda > 0.5) {
      this.tOnda = -1;
      this.onda.visible = false;
    }
  }
}

/* ============================ Erizo de hielo ============================ */
export class Erizo extends Enemigo {
  private home: { x: number; z: number };
  private modo: "espera" | "rueda" | "aturdido" = "espera";
  private tModo = 0;
  private vx = 0;
  private vz = 0;
  private puas: THREE.Group;
  private cuerpo: THREE.Mesh;

  constructor(x: number, y: number, z: number) {
    super(x, y, z);
    this.home = { x, z };
    this.radio = 0.65;
    this.altura = 1.2;
    this.pinchudo = true;
    this.cuerpo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), plastico(0xbfe6ff, { rugosidad: 0.2 }));
    this.cuerpo.position.y = 0.6;
    this.cuerpo.castShadow = true;
    const o = ojos(0.65);
    o.position.set(0, 0.12, 0.5);
    this.cuerpo.add(o);
    this.puas = new THREE.Group();
    const geo = new THREE.ConeGeometry(0.11, 0.42, 6);
    geo.translate(0, 0.62, 0);
    const mat = plastico(0xeaf8ff, { emisivo: 0x9fdcff, brillo: 0.4 });
    for (let i = 0; i < 18; i++) {
      const y = 1 - (i / 17) * 1.6;
      if (y < -0.5) continue;
      const r = Math.sqrt(1 - y * y);
      const th = i * 2.4;
      const p = new THREE.Mesh(geo, mat);
      p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
      this.puas.add(p);
    }
    this.cuerpo.add(this.puas);
    this.grupo.add(this.cuerpo);
  }

  recibir(a: Ataque, m: Mundo) {
    if (a.fuerte || a.tipo === "giro" || a.tipo === "bomba" || this.modo === "aturdido") {
      this.derrotar(m, m.jugador.pos.x, m.jugador.pos.z);
      m.pausaGolpe(0.08);
      return;
    }
    // golpe normal: rebota y queda aturdido (esconde las púas)
    this.modo = "aturdido";
    this.tModo = 0;
    this.pinchudo = false;
    const dx = this.x - m.jugador.pos.x,
      dz = this.z - m.jugador.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    this.vx = (dx / l) * 5;
    this.vz = (dz / l) * 5;
    m.sonido.tocar("pisoton");
    m.texto3D("¡Clink!", this.x, this.y + 2, this.z, "#6fc3ff", 0.6);
  }

  actualizar(dt: number, m: Mundo) {
    if (this.animarMuerte(dt, m)) return;
    if (!this.vivo) return;
    this.tModo += dt;
    const j = m.jugador;
    const mover = (k: number) => {
      const nx = this.x + this.vx * dt * k,
        nz = this.z + this.vz * dt * k;
      if (m.alturaSuelo(nx, nz, this.y + 0.5) == null || Math.hypot(nx - this.home.x, nz - this.home.z) > 7) {
        this.vx *= -0.4;
        this.vz *= -0.4;
        return;
      }
      this.x = nx;
      this.z = nz;
    };
    if (this.modo === "espera") {
      this.cuerpo.rotation.y += dt;
      if (this.tModo > 1 && Math.hypot(j.pos.x - this.x, j.pos.z - this.z) < 8 && Math.abs(j.pos.y - this.y) < 2) {
        const dx = j.pos.x - this.x,
          dz = j.pos.z - this.z;
        const l = Math.hypot(dx, dz) || 1;
        this.vx = (dx / l) * 6.5;
        this.vz = (dz / l) * 6.5;
        this.dir = Math.atan2(dx, dz);
        this.modo = "rueda";
        this.tModo = 0;
        m.sonido.tocar("derrape");
      }
    } else if (this.modo === "rueda") {
      mover(1);
      this.cuerpo.rotation.x += dt * 12;
      if (Math.random() < dt * 20) m.particulas.emitir(this.x, this.y + 0.1, this.z, { n: 1, color: 0xeaf8ff, vel: 1, arriba: 1, tam: 0.25, vida: 0.3 });
      if (this.tModo > 1.6) {
        this.modo = "espera";
        this.tModo = 0;
      }
    } else {
      // aturdido: púas adentro, se lo puede pisar
      this.vx *= Math.exp(-dt * 4);
      this.vz *= Math.exp(-dt * 4);
      mover(1);
      this.cuerpo.rotation.z = Math.sin(this.tModo * 14) * 0.2;
      if (this.tModo > 2.2) {
        this.modo = "espera";
        this.tModo = 0;
        this.pinchudo = true;
        this.cuerpo.rotation.z = 0;
      }
    }
    const meta = this.modo === "aturdido" ? 0.25 : 1;
    this.puas.scale.lerp(new THREE.Vector3(meta, meta, meta), 1 - Math.exp(-dt * 10));
    this.peligroso = this.modo !== "aturdido";
    this.grupo.position.set(this.x, this.y, this.z);
    this.grupo.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 10));
    this.ponerSombra(m, 0.8);
  }
}

/* ============================ Escudero ============================ */
export class Escudero extends Enemigo {
  private home: { x: number; z: number };
  private cuerpo: THREE.Mesh;
  private escudo: THREE.Mesh;
  private t = Math.random() * 5;
  private tEmpuje = 0;

  constructor(x: number, y: number, z: number) {
    super(x, y, z);
    this.home = { x, z };
    this.radio = 0.85;
    this.altura = 1.6;
    this.cuerpo = new THREE.Mesh(geoBolaNube(0.75, 12), plastico(0x9aa3d6));
    this.cuerpo.position.y = 0.85;
    this.cuerpo.castShadow = true;
    const o = ojos(0.8);
    o.position.set(0, 0.1, 0.7);
    this.cuerpo.add(o);
    const casco = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), plastico(0x6f7ac0, { metal: 0.5, rugosidad: 0.3 }));
    casco.position.y = 0.45;
    this.cuerpo.add(casco);
    const g = new THREE.CylinderGeometry(0.75, 0.75, 0.12, 6);
    g.rotateX(Math.PI / 2);
    this.escudo = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xcdeeff, roughness: 0.1, emissive: 0x6fc4ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.85, clearcoat: 1 }));
    this.escudo.position.set(0, 0.8, 0.95);
    this.escudo.castShadow = true;
    this.grupo.add(this.cuerpo, this.escudo);
  }

  /** ¿El ataque viene de frente (donde está el escudo)? */
  private deFrente(a: Ataque, m: Mundo) {
    const dx = m.jugador.pos.x - this.x,
      dz = m.jugador.pos.z - this.z;
    const l = Math.hypot(dx, dz) || 1;
    return (dx / l) * Math.sin(this.dir) + (dz / l) * Math.cos(this.dir) > 0.35;
  }

  recibir(a: Ataque, m: Mundo) {
    if (a.tipo === "golpe" && !a.fuerte && this.deFrente(a, m)) {
      // ¡el escudo lo para! y empuja a Cinnabot
      m.sonido.tocar("pisoton");
      this.tEmpuje = 0.25;
      this.escudo.scale.set(1.2, 1.2, 1.2);
      m.particulas.emitir(this.x + Math.sin(this.dir), this.y + 0.9, this.z + Math.cos(this.dir), { n: 10, color: [0xcdeeff, 0xffffff], vel: 4, arriba: 1, tam: 0.25, vida: 0.3 });
      const j = m.jugador;
      j.vel.x += Math.sin(this.dir) * 8;
      j.vel.z += Math.cos(this.dir) * 8;
      m.texto3D("¡Bloqueo!", this.x, this.y + 2.4, this.z, "#6f8cff", 0.6);
      return;
    }
    super.recibir(a, m);
  }

  actualizar(dt: number, m: Mundo) {
    if (this.animarMuerte(dt, m)) return;
    if (!this.vivo) return;
    this.t += dt;
    const j = m.jugador;
    const dx = j.pos.x - this.x,
      dz = j.pos.z - this.z;
    const ve = Math.hypot(dx, dz) < 9 && Math.abs(j.pos.y - this.y) < 2.5;
    // siempre te da la cara (con el escudo) y se acerca despacito
    if (ve) {
      this.dir = girarHacia(this.dir, Math.atan2(dx, dz), 1 - Math.exp(-dt * 2.2));
      const l = Math.hypot(dx, dz) || 1;
      const nx = this.x + (dx / l) * 1.3 * dt,
        nz = this.z + (dz / l) * 1.3 * dt;
      if (l > 1.6 && m.alturaSuelo(nx, nz, this.y + 0.5) != null && Math.hypot(nx - this.home.x, nz - this.home.z) < 5) {
        this.x = nx;
        this.z = nz;
      }
    } else this.dir = girarHacia(this.dir, Math.sin(this.t * 0.5) * 2, 1 - Math.exp(-dt));
    this.tEmpuje = Math.max(0, this.tEmpuje - dt);
    this.escudo.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 8));
    this.cuerpo.position.y = 0.85 + Math.abs(Math.sin(this.t * 4)) * 0.06;
    this.grupo.position.set(this.x, this.y, this.z);
    this.grupo.rotation.y = this.dir;
    this.grupo.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 10));
    this.ponerSombra(m, 1);
  }
}
