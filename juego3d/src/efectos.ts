/**
 * Efectos: partículas (chispas, polvo, estrellitas) en un solo objeto de puntos —barato aunque haya
 * cientos— y ondas expansivas (Bomba de nube, saltos del jefe).
 */
import * as THREE from "three";

const N = 1600;

export interface Emision {
  n?: number;
  color?: number | number[];
  /** Velocidad base hacia arriba y dispersión. */
  vel?: number;
  arriba?: number;
  tam?: number;
  vida?: number;
  gravedad?: number;
  /** Dispersión del punto de salida. */
  radio?: number;
  /** Solo hacia los lados (anillo de polvo). */
  plano?: boolean;
  /** Deriva constante hacia +x que no se frena (pétalos llevados por el viento), con aleteo. */
  viento?: number;
}

export class Particulas {
  readonly puntos: THREE.Points;
  private pos = new Float32Array(N * 3);
  private col = new Float32Array(N * 3);
  private tam = new Float32Array(N);
  private alfa = new Float32Array(N);
  private vel = new Float32Array(N * 3);
  private vida = new Float32Array(N);
  private vidaMax = new Float32Array(N);
  private tam0 = new Float32Array(N);
  private grav = new Float32Array(N);
  private viento = new Float32Array(N);
  private i = 0;
  private geo = new THREE.BufferGeometry();
  private c = new THREE.Color();

  constructor(pixeles: number) {
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("tam", new THREE.BufferAttribute(this.tam, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("alfa", new THREE.BufferAttribute(this.alfa, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { escala: { value: pixeles * 340 } },
      vertexShader: /* glsl */ `
        attribute float tam; attribute float alfa; attribute vec3 color;
        varying vec3 vColor; varying float vAlfa;
        uniform float escala;
        void main(){
          vColor = color; vAlfa = alfa;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = tam * escala / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlfa;
        void main(){
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d);
          if (r > 0.5) discard;
          float borde = smoothstep(0.5, 0.18, r);
          vec3 c = mix(vColor, vec3(1.0), smoothstep(0.25, 0.0, r) * 0.6);
          gl_FragColor = vec4(c, vAlfa * borde);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.puntos = new THREE.Points(this.geo, mat);
    this.puntos.frustumCulled = false;
    this.puntos.renderOrder = 5;
  }

  emitir(x: number, y: number, z: number, o: Emision = {}) {
    const n = o.n ?? 10;
    const colores = Array.isArray(o.color) ? o.color : [o.color ?? 0xffffff];
    for (let k = 0; k < n; k++) {
      const i = this.i;
      this.i = (this.i + 1) % N;
      const r = o.radio ?? 0;
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * r;
      this.pos[i * 3] = x + Math.cos(a) * rr;
      this.pos[i * 3 + 1] = y;
      this.pos[i * 3 + 2] = z + Math.sin(a) * rr;
      const v = (o.vel ?? 3) * (0.5 + Math.random() * 0.7);
      const b = Math.random() * Math.PI * 2;
      const subida = o.plano ? Math.random() * 0.3 : Math.random();
      this.vel[i * 3] = Math.cos(b) * v * (o.plano ? 1 : Math.sqrt(1 - subida * subida));
      this.vel[i * 3 + 1] = (o.arriba ?? 2) * (0.5 + Math.random()) + (o.plano ? 0 : subida * v * 0.5);
      this.vel[i * 3 + 2] = Math.sin(b) * v * (o.plano ? 1 : Math.sqrt(1 - subida * subida));
      this.c.setHex(colores[k % colores.length]);
      this.col[i * 3] = this.c.r;
      this.col[i * 3 + 1] = this.c.g;
      this.col[i * 3 + 2] = this.c.b;
      const vida = (o.vida ?? 0.6) * (0.7 + Math.random() * 0.6);
      this.vida[i] = vida;
      this.vidaMax[i] = vida;
      this.tam0[i] = (o.tam ?? 0.25) * (0.7 + Math.random() * 0.6);
      this.grav[i] = o.gravedad ?? 6;
      this.viento[i] = o.viento ?? 0;
    }
  }

  actualizar(dt: number) {
    for (let i = 0; i < N; i++) {
      if (this.vida[i] <= 0) {
        if (this.alfa[i] !== 0) this.alfa[i] = 0;
        continue;
      }
      this.vida[i] -= dt;
      const k = Math.max(0, this.vida[i] / this.vidaMax[i]);
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      const fr = Math.exp(-dt * 2.5);
      this.vel[i * 3] *= fr;
      this.vel[i * 3 + 2] *= fr;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      if (this.viento[i]) {
        this.pos[i * 3] += this.viento[i] * dt;
        this.pos[i * 3 + 1] += Math.sin(this.vida[i] * 3 + i) * 0.4 * dt;
        this.pos[i * 3 + 2] += Math.cos(this.vida[i] * 2.3 + i) * 0.5 * dt;
      }
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alfa[i] = Math.min(1, k * 1.6);
      this.tam[i] = this.tam0[i] * (0.4 + 0.6 * Math.sqrt(k));
    }
    for (const n of ["position", "color", "tam", "alfa"]) (this.geo.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
  }
}

interface Onda {
  malla: THREE.Mesh;
  t: number;
  dur: number;
  radio: number;
}
/** Anillos que se agrandan y desaparecen. */
export class Ondas {
  readonly grupo = new THREE.Group();
  private lista: Onda[] = [];
  private geo = new THREE.RingGeometry(0.82, 1, 48);

  constructor() {
    this.geo.rotateX(-Math.PI / 2);
  }

  lanzar(x: number, y: number, z: number, radio: number, color = 0xffffff, dur = 0.45) {
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, y + 0.06, z);
    m.scale.setScalar(0.1);
    this.grupo.add(m);
    this.lista.push({ malla: m, t: 0, dur, radio });
  }

  actualizar(dt: number) {
    for (let i = this.lista.length - 1; i >= 0; i--) {
      const o = this.lista[i];
      o.t += dt;
      const k = o.t / o.dur;
      o.malla.scale.setScalar(0.1 + (1 - Math.pow(1 - Math.min(1, k), 2)) * o.radio);
      (o.malla.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k);
      if (k >= 1) {
        this.grupo.remove(o.malla);
        (o.malla.material as THREE.Material).dispose();
        this.lista.splice(i, 1);
      }
    }
  }
}

/* ============================ textos que flotan ============================ */
/** Letreritos 3D que saltan y se desvanecen («¡x2!», «¡Genial!»): siempre miran a la cámara. */
export class Textos {
  readonly grupo = new THREE.Group();
  private vivos: { s: THREE.Sprite; t: number; y0: number; tam: number; ancho: number }[] = [];

  mostrar(texto: string, x: number, y: number, z: number, color = "#ff6fae", tam = 1) {
    const c = document.createElement("canvas");
    const fuente = "800 84px 'Baloo 2', 'Nunito', system-ui, sans-serif";
    const medir = c.getContext("2d")!;
    medir.font = fuente;
    // el lienzo crece con el texto (antes se cortaban los textos largos)
    c.width = Math.max(256, Math.ceil(medir.measureText(texto).width + 48));
    c.height = 128;
    const g = c.getContext("2d")!;
    g.font = fuente;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 16;
    g.strokeStyle = "#ffffff";
    g.strokeText(texto, c.width / 2, 68);
    g.fillStyle = color;
    g.fillText(texto, c.width / 2, 68);
    // brillo arriba: como un caramelo
    const brillo = g.createLinearGradient(0, 30, 0, 70);
    brillo.addColorStop(0, "rgba(255,255,255,0.55)");
    brillo.addColorStop(1, "rgba(255,255,255,0)");
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = brillo;
    g.fillRect(0, 0, c.width, 70);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    s.renderOrder = 10;
    s.position.set(x, y, z);
    s.scale.set(0, 0, 0);
    this.grupo.add(s);
    this.vivos.push({ s, t: 0, y0: y, tam, ancho: c.width / 256 });
  }

  /** Borra todos los textos que haya. */
  limpiar() {
    for (const v of this.vivos) {
      this.grupo.remove(v.s);
      v.s.material.map?.dispose();
      v.s.material.dispose();
    }
    this.vivos.length = 0;
  }

  actualizar(dt: number) {
    for (let i = this.vivos.length - 1; i >= 0; i--) {
      const v = this.vivos[i];
      v.t += dt;
      // salta con un rebote y después sube despacito mientras se desvanece
      const pop = v.t < 0.18 ? (v.t / 0.18) * 1.25 : 1 + 0.25 * Math.exp(-(v.t - 0.18) * 9) * Math.cos((v.t - 0.18) * 30);
      const w = 3.4 * v.tam * pop;
      v.s.scale.set(w * v.ancho, w / 2, 1);
      v.s.position.y = v.y0 + v.t * 1.1;
      const m = v.s.material as THREE.SpriteMaterial;
      m.opacity = v.t < 0.8 ? 1 : Math.max(0, 1 - (v.t - 0.8) / 0.4);
      if (v.t > 1.2) {
        this.grupo.remove(v.s);
        m.map?.dispose();
        m.dispose();
        this.vivos.splice(i, 1);
      }
    }
  }
}
