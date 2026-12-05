/**
 * La Máquina de la Suerte en la plaza de Cinnaria (desde el PR #66): el aparato que se ve por fuera (base
 * rosada, vidrio, esferas de colores, garra dorada, letrero y lucecitas). Al usarla (E frente al tablero)
 * se abre la pantalla de la garra (pantallaGarra.ts), con la vista dentro de la máquina; esta solo adorna
 * y dice dónde pararse.
 */
import * as THREE from "three";
import { RAREZAS, rarezaAlAzar } from "./canje";
import { plastico } from "./geometrias";

/** Medidas de la máquina (metros, en su propio espacio). */
export const MAQ = {
  ancho: 2,
  piso: 1.0,
  /** Las esferas y la garra se mueven dentro de ±interior. */
  interior: 0.82,
  techo: 2.62,
  /** El riel de la garra. */
  riel: 2.48,
  radio: 0.15,
  /** El hoyo de salida (esquina de adelante a la derecha). */
  salida: { x: 0.58, z: 0.58, r: 0.24 },
  /** Lo que dura un tiro moviendo la garra. */
  tiempo: 15,
  vel: 0.7,
};

/** Textura del letrero de arriba. */
function texturaLetrero(): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  const fondo = g.createLinearGradient(0, 0, 512, 0);
  fondo.addColorStop(0, "#ff9ec8");
  fondo.addColorStop(0.5, "#b9a2ff");
  fondo.addColorStop(1, "#8ec8ff");
  g.fillStyle = fondo;
  g.fillRect(0, 0, 512, 128);
  g.font = "800 56px 'Baloo 2', 'Nunito', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 10;
  g.lineJoin = "round";
  g.strokeStyle = "#5a3f9e";
  g.strokeText("Máquina de la Suerte", 256, 66);
  g.fillStyle = "#fff";
  g.fillText("Máquina de la Suerte", 256, 66);
  g.fillStyle = "#fff8c2";
  for (let i = 0; i < 9; i++) g.fillRect(14 + i * 60, 10, 6, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class MaquinaPlaza {
  readonly grupo = new THREE.Group();
  private carro = new THREE.Group();
  private puente = new THREE.Group();
  private soga!: THREE.Mesh;
  private cabeza = new THREE.Group();
  private dedos: THREE.Group[] = [];
  private luces: THREE.Mesh[] = [];
  private t = 0;
  /** ¿Alguien está jugando? (las luces corren más rápido) */
  activa = false;

  constructor(azar: () => number = Math.random) {
    this.armarCaja();
    this.armarGarra();
    this.armarEsferas(azar);
    this.soga = this.carro.children.find((c) => c.name === "soga") as THREE.Mesh;
  }

  /* ---------------- el aparato ---------------- */
  private armarCaja() {
    const g = this.grupo;
    const A = MAQ.ancho;
    const sombra = <T extends THREE.Object3D>(o: T) => {
      o.traverse((m) => {
        if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = true;
      });
      return o;
    };
    // la base rosada, con una franja y la puertita de los premios
    const base = new THREE.Mesh(new THREE.BoxGeometry(A, MAQ.piso, A), plastico(0xffb3d4, { rugosidad: 0.4 }));
    base.position.y = MAQ.piso / 2;
    g.add(sombra(base));
    const franja = new THREE.Mesh(new THREE.BoxGeometry(A + 0.02, 0.12, A + 0.02), plastico(0xfff1a8, { rugosidad: 0.35 }));
    franja.position.y = MAQ.piso - 0.2;
    g.add(franja);
    const puerta = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.06), plastico(0x5a3f9e, { rugosidad: 0.6 }));
    puerta.position.set(MAQ.salida.x, 0.3, A / 2 + 0.01);
    g.add(puerta);
    const marco = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 24), plastico(0xffffff, { rugosidad: 0.3 }));
    marco.scale.set(1, 0.78, 1);
    marco.position.set(MAQ.salida.x, 0.3, A / 2 + 0.04);
    g.add(marco);
    // el tablero de mandos: palanca y botón
    const tablero = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.42), plastico(0xb9a2ff, { rugosidad: 0.4 }));
    tablero.position.set(-0.3, MAQ.piso - 0.04, A / 2 + 0.16);
    tablero.rotation.x = 0.28;
    g.add(sombra(tablero));
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), plastico(0x3b3f5c));
    palo.position.set(-0.55, MAQ.piso + 0.1, A / 2 + 0.17);
    palo.name = "palanca";
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), plastico(0xff5f9e, { rugosidad: 0.25 }));
    bola.position.y = 0.11;
    palo.add(bola);
    g.add(palo);
    const boton = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 20), plastico(0xffd65a, { emisivo: 0xffb000, brillo: 0.4 }));
    boton.position.set(-0.05, MAQ.piso + 0.05, A / 2 + 0.15);
    boton.rotation.x = 0.28;
    boton.name = "boton";
    g.add(boton);
    // el vidrio y las columnas
    const vidrio = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0, depthWrite: false });
    const alto = MAQ.techo - MAQ.piso;
    for (const [x, z, ry] of [
      [0, A / 2 - 0.02, 0],
      [0, -A / 2 + 0.02, 0],
      [A / 2 - 0.02, 0, Math.PI / 2],
      [-A / 2 + 0.02, 0, Math.PI / 2],
    ]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(A - 0.1, alto), vidrio);
      p.position.set(x, MAQ.piso + alto / 2, z);
      p.rotation.y = ry;
      p.renderOrder = 2;
      g.add(p);
    }
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, alto, 12), plastico(0xb9a2ff, { rugosidad: 0.35 }));
        c.position.set((sx * A) / 2, MAQ.piso + alto / 2, (sz * A) / 2);
        g.add(sombra(c));
      }
    // el piso de las esferas (mullido) y el hoyo de salida con su vallita de vidrio
    const piso = new THREE.Mesh(new THREE.BoxGeometry(A - 0.1, 0.04, A - 0.1), plastico(0xfff4fb, { rugosidad: 0.8 }));
    piso.position.y = MAQ.piso + 0.02;
    g.add(piso);
    const hoyo = new THREE.Mesh(new THREE.CircleGeometry(MAQ.salida.r, 24), new THREE.MeshBasicMaterial({ color: 0x3a2c6e }));
    hoyo.rotation.x = -Math.PI / 2;
    hoyo.position.set(MAQ.salida.x, MAQ.piso + 0.045, MAQ.salida.z);
    g.add(hoyo);
    const valla = new THREE.Mesh(new THREE.CylinderGeometry(MAQ.salida.r + 0.04, MAQ.salida.r + 0.04, 0.3, 24, 1, true), vidrio);
    valla.position.set(MAQ.salida.x, MAQ.piso + 0.15, MAQ.salida.z);
    g.add(valla);
    const borde = new THREE.Mesh(new THREE.TorusGeometry(MAQ.salida.r + 0.04, 0.02, 8, 28), plastico(0xffd65a, { rugosidad: 0.3 }));
    borde.rotation.x = Math.PI / 2;
    borde.position.set(MAQ.salida.x, MAQ.piso + 0.3, MAQ.salida.z);
    g.add(borde);
    // el techo, el letrero y las lucecitas
    const techo = new THREE.Mesh(new THREE.BoxGeometry(A + 0.14, 0.42, A + 0.14), plastico(0xffb3d4, { rugosidad: 0.4 }));
    techo.position.y = MAQ.techo + 0.21;
    g.add(sombra(techo));
    const tex = texturaLetrero();
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(A, 0.5), tex ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : plastico(0xb9a2ff));
    letrero.position.set(0, MAQ.techo + 0.22, A / 2 + 0.075);
    g.add(letrero);
    const colores = [0xff9ec8, 0xfff07a, 0x9fe3ff, 0xb9a2ff];
    for (let i = 0; i < 12; i++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: colores[i % 4], emissive: colores[i % 4], emissiveIntensity: 0.8 }));
      l.position.set(-A / 2 + 0.08 + (i / 11) * (A - 0.16), MAQ.techo + 0.47, A / 2 + 0.07);
      g.add(l);
      this.luces.push(l);
    }
    // arriba, una nube con una estrella
    const nube = new THREE.Group();
    for (const [x, y, r] of [
      [-0.28, 0, 0.26],
      [0.05, 0.08, 0.34],
      [0.34, 0, 0.24],
    ]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), plastico(0xffffff, { rugosidad: 0.9 }));
      b.position.set(x, y, 0);
      nube.add(b);
    }
    const estrella = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), plastico(0xffd65a, { emisivo: 0xffb000, brillo: 0.5 }));
    estrella.position.y = 0.5;
    estrella.name = "estrella";
    nube.add(estrella);
    nube.position.y = MAQ.techo + 0.62;
    g.add(sombra(nube));
  }

  private armarGarra() {
    // el puente se mueve en x (por los rieles de los lados); el carro, en z por el puente
    const riel = plastico(0xd8dcef, { rugosidad: 0.3, metal: 0.4 });
    for (const sz of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(MAQ.ancho - 0.1, 0.05, 0.05), riel);
      r.position.set(0, MAQ.riel + 0.06, sz * (MAQ.ancho / 2 - 0.08));
      this.grupo.add(r);
    }
    const viga = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, MAQ.ancho - 0.12), riel);
    this.puente.add(viga);
    this.puente.position.y = MAQ.riel + 0.06;
    this.grupo.add(this.puente);
    const caja = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), plastico(0xff8fc3, { rugosidad: 0.35 }));
    this.carro.add(caja);
    const soga = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), plastico(0x8a8fae, { metal: 0.5, rugosidad: 0.3 }));
    soga.name = "soga";
    this.carro.add(soga);
    this.puente.add(this.carro);
    // la cabeza de la garra (dorada) con tres dedos
    const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.1, 14), plastico(0xffd65a, { metal: 0.6, rugosidad: 0.25 }));
    this.cabeza.add(cubo);
    const nudo = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), plastico(0xffd65a, { metal: 0.6, rugosidad: 0.25 }));
    nudo.position.y = 0.07;
    this.cabeza.add(nudo);
    for (let k = 0; k < 3; k++) {
      const giro = new THREE.Group();
      giro.rotation.y = (k / 3) * Math.PI * 2;
      const bisagra = new THREE.Group();
      bisagra.position.set(0, -0.04, 0.06);
      const largo = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.03), plastico(0xd8dcef, { metal: 0.5, rugosidad: 0.3 }));
      largo.position.y = -0.1;
      bisagra.add(largo);
      const punta = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.09), plastico(0xd8dcef, { metal: 0.5, rugosidad: 0.3 }));
      punta.position.set(0, -0.2, -0.035);
      bisagra.add(punta);
      giro.add(bisagra);
      this.cabeza.add(giro);
      this.dedos.push(bisagra);
    }
    this.carro.add(this.cabeza);
  }

  /** Las esferas de adentro (quietas: dos capas, de todos los colores). */
  private armarEsferas(azar: () => number) {
    const r = MAQ.radio;
    const paso = 0.32;
    const n = Math.floor((MAQ.interior * 2) / paso);
    const inicio = -((n - 1) * paso) / 2;
    const enSalida = (x: number, z: number) => Math.hypot(x - MAQ.salida.x, z - MAQ.salida.z) < MAQ.salida.r + r + 0.06;
    const pon = (x: number, y: number, z: number) => {
      const color = RAREZAS[rarezaAlAzar(azar())].color;
      const g = new THREE.Group();
      const tapa = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastico(color, { rugosidad: 0.2 }));
      const fondo = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), plastico(0xffffff, { rugosidad: 0.25 }));
      g.add(tapa, fondo);
      g.position.set(x, y, z);
      g.rotation.set(azar() * 0.6 - 0.3, azar() * 6.28, azar() * 0.6 - 0.3);
      this.grupo.add(g);
    };
    for (let i = 0; i < n; i++)
      for (let k = 0; k < n; k++) {
        const x = inicio + i * paso,
          z = inicio + k * paso;
        if (!enSalida(x, z)) pon(x, MAQ.piso + 0.04 + r, z);
      }
    for (let i = 0; i < n - 1; i++)
      for (let k = 0; k < n - 1; k++) {
        const x = inicio + (i + 0.5) * paso,
          z = inicio + (k + 0.5) * paso;
        if (!enSalida(x, z) && Math.hypot(x - MAQ.salida.x, z - MAQ.salida.z) > 0.5 && azar() < 0.55) pon(x, MAQ.piso + 0.04 + r + 0.2, z);
      }
  }

  /** Cada cuadro: lucecitas que corren, la estrella que gira y la garra que pasea sola. */
  actualizar(dt: number) {
    this.t += dt;
    const t = this.t;
    this.luces.forEach((l, i) => ((l.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25 + 0.9 * Math.max(0, Math.sin(t * (this.activa ? 9 : 3) - i * 0.8))));
    const estrella = this.grupo.getObjectByName("estrella");
    if (estrella) estrella.rotation.y += dt * 1.5;
    // la garra pasea despacio por arriba (para que se note que está viva)
    this.puente.position.x = Math.sin(t * 0.37) * 0.55;
    this.carro.position.z = Math.sin(t * 0.29 + 1) * 0.5;
    const cable = 0.15 + Math.max(0, Math.sin(t * 0.5)) * 0.05;
    this.soga.scale.y = cable;
    this.soga.position.y = -cable / 2;
    this.cabeza.position.y = -cable - 0.06;
    this.cabeza.rotation.z = Math.sin(t * 1.3) * 0.06;
    for (const d of this.dedos) d.rotation.x = 0.35 + Math.sin(t * 0.8) * 0.1;
  }

  /** Dónde se para Cinnabot para jugar (frente al tablero), en el mundo. */
  frente(): THREE.Vector3 {
    return this.grupo.localToWorld(new THREE.Vector3(-0.3, 0, MAQ.ancho / 2 + 0.75));
  }
}
