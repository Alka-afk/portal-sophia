/**
 * Nubes y neblina del Reino Nublar (reemplazan a las bolas de nube de antes).
 *
 *  - NubesSuaves: cientos de «copos» de nube dibujados (sprites que siempre miran a la cámara), con la
 *    parte de arriba iluminada por el sol, la de abajo lila y un borde plateado. Forman el mar de nubes de
 *    abajo y los bancos de nubes a los costados. Derivan despacio y se ordenan por distancia para que las
 *    transparencias se vean bien.
 *  - CapaNeblina: un velo horizontal enorme con ruido animado (fbm) que pasa entre las islas: hace que las
 *    islas «salgan» de la neblina.
 *  - HaloNeblina: un anillo de neblina que rodea la panza de cada isla y gira despacio.
 *
 * Todo usa sus propios uniformes de niebla (el color y la distancia de la escena) para fundirse con el cielo.
 */
import * as THREE from "three";
import { azar } from "./geometrias";
import { tema } from "./tema";

/* ------------------------------ textura de copos (atlas 2×2) ------------------------------ */
let atlas: THREE.CanvasTexture | null = null;
function texturaCopos(): THREE.CanvasTexture {
  if (atlas) return atlas;
  const T = 256;
  const c = document.createElement("canvas");
  c.width = c.height = T * 2;
  const g = c.getContext("2d")!;
  const rnd = azar(11);
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * T,
      oy = Math.floor(v / 2) * T;
    g.save();
    g.beginPath();
    g.rect(ox, oy, T, T);
    g.clip();
    // muchas bolitas suaves: más grandes al centro y abajo plano (como un cúmulo)
    const n = 14 + v * 3;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.7) * 0.3;
      const x = ox + T * (0.5 + Math.cos(a) * d * 1.25);
      const y = oy + T * (0.54 + Math.sin(a) * d * 0.6 - (1 - d) * 0.06);
      const r = T * (0.11 + rnd() * 0.13) * (1.2 - d);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      // bolitas de borde bastante definido: cúmulos «de dibujo», no algodón borroso
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.72, "rgba(255,255,255,0.95)");
      gr.addColorStop(0.86, "rgba(255,255,255,0.55)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // la base más plana: se borra un poco abajo
    const base = g.createLinearGradient(0, oy + T * 0.7, 0, oy + T);
    base.addColorStop(0, "rgba(0,0,0,0)");
    base.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = base;
    g.fillRect(ox, oy + T * 0.7, T, T * 0.3);
    g.globalCompositeOperation = "source-over";
    g.restore();
  }
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.NoColorSpace;
  return atlas;
}

const nieblaUniformes = () => ({
  colNiebla: { value: new THREE.Color() },
  nieblaCerca: { value: 70 },
  nieblaLejos: { value: 190 },
});
function copiarNiebla(u: ReturnType<typeof nieblaUniformes>, escena: THREE.Scene) {
  const f = escena.fog as THREE.Fog | null;
  if (!f) return;
  u.colNiebla.value.copy(f.color);
  u.nieblaCerca.value = f.near;
  u.nieblaLejos.value = f.far;
}

/* ------------------------------ nubes de sprites ------------------------------ */
interface Copo {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  v: number;
  var: number;
  alfa: number;
  fase: number;
  sube: number;
}

export class NubesSuaves {
  readonly malla: THREE.InstancedMesh;
  private copos: Copo[] = [];
  private orden: number[] = [];
  private m = new THREE.Matrix4();
  private datos: THREE.InstancedBufferAttribute;
  private u: ReturnType<typeof nieblaUniformes> & Record<string, THREE.IUniform>;
  private cuadro = 0;
  private t = 0;

  constructor(opc: { zDesde: number; zHasta: number; mar: number; costados: number }) {
    const rnd = azar(42);
    const total = opc.mar + opc.costados;
    for (let i = 0; i < total; i++) {
      const mar = i < opc.mar;
      const lado = rnd() < 0.5 ? -1 : 1;
      const w = mar ? 20 + rnd() * 22 : 12 + rnd() * 14;
      this.copos.push({
        x: mar ? (rnd() - 0.5) * 200 : lado * (40 + rnd() * 45),
        y: mar ? -18 - rnd() * 14 : -9 + rnd() * 9,
        z: opc.zDesde + (opc.zHasta - opc.zDesde) * rnd(),
        w,
        h: w * (0.55 + rnd() * 0.15),
        v: (mar ? 0.4 : 0.25) + rnd() * 0.5,
        var: Math.floor(rnd() * 4),
        alfa: mar ? 0.9 : 0.85,
        fase: rnd() * 10,
        sube: mar ? 0.25 : 0.7,
      });
    }
    this.orden = this.copos.map((_, i) => i);
    this.u = {
      mapa: { value: texturaCopos() },
      luz: { value: NubesSuaves.LUZ.clone() },
      sombra: { value: NubesSuaves.SOMBRA.clone() },
      plata: { value: NubesSuaves.PLATA.clone() },
      ...nieblaUniformes(),
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 datos;
        varying vec2 vUv; varying float vAlfa; varying float vNiebla; varying float vLado; varying vec2 vUvL;
        uniform float nieblaCerca; uniform float nieblaLejos;
        void main(){
          vec4 centro = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sx = length(instanceMatrix[0].xyz);
          float sy = length(instanceMatrix[1].xyz);
          vec4 mv = centro + vec4(position.x * sx, position.y * sy, 0.0, 0.0);
          gl_Position = projectionMatrix * mv;
          float var = datos.x;
          vec2 uvl = vec2(datos.z > 0.5 ? 1.0 - uv.x : uv.x, uv.y);
          vUv = (uvl + vec2(mod(var, 2.0), floor(var / 2.0))) * 0.5;
          vLado = uv.y;
          vUvL = uv;
          float d = -mv.z;
          vNiebla = smoothstep(nieblaCerca, nieblaLejos * 1.15, d);
          // las que quedan muy cerca de la cámara se desvanecen (no tapan la vista)
          vAlfa = datos.y * smoothstep(14.0, 30.0, d);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D mapa; uniform vec3 luz; uniform vec3 sombra; uniform vec3 plata; uniform vec3 colNiebla;
        varying vec2 vUv; varying float vAlfa; varying float vNiebla; varying float vLado; varying vec2 vUvL;
        void main(){
          float dens = texture2D(mapa, vUv).a;
          if (dens < 0.01) discard;
          // arriba iluminada, abajo lila; el borde delgado se ve plateado (luz que atraviesa)
          // el sol está arriba a la izquierda: ese lado de la nube se ilumina y se entibia
          float lado = (0.5 - vUvL.x) * 0.55;
          float l = smoothstep(0.15, 0.85, vLado * 0.9 + lado + (dens - 0.6) * 0.8);
          vec3 c = mix(sombra, luz, l);
          c *= mix(vec3(1.0), vec3(1.06, 1.0, 0.9), smoothstep(0.55, 1.0, l));
          c = mix(c, plata, (1.0 - smoothstep(0.0, 0.45, dens)) * 0.6);
          c = mix(c, colNiebla, vNiebla * 0.7);
          gl_FragColor = vec4(c, smoothstep(0.25, 0.62, dens) * vAlfa);
        }`,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    this.datos = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
    geo.setAttribute("datos", this.datos);
    this.malla = new THREE.InstancedMesh(geo, mat, total);
    this.malla.frustumCulled = false;
    this.malla.renderOrder = -2;
  }

  private static LUZ = new THREE.Color(1.0, 0.99, 0.97);
  private static SOMBRA = new THREE.Color(0.58, 0.67, 0.9);
  /** Toma los colores de nube del tema del capítulo (antes de crear las nubes). */
  static deTema() {
    NubesSuaves.LUZ.setRGB(...tema.nubes.luz);
    NubesSuaves.SOMBRA.setRGB(...tema.nubes.sombra);
  }
  private static PLATA = new THREE.Color(1.0, 0.98, 0.95);
  /** Nubes de tormenta (0 = de día, 1 = tormenta): las usa la cinemática. */
  oscurecer(k: number) {
    this.u.luz.value.copy(NubesSuaves.LUZ).lerp(new THREE.Color(0.42, 0.4, 0.6), k);
    this.u.sombra.value.copy(NubesSuaves.SOMBRA).lerp(new THREE.Color(0.2, 0.18, 0.36), k);
    this.u.plata.value.copy(NubesSuaves.PLATA).lerp(new THREE.Color(0.6, 0.55, 0.8), k);
  }

  actualizar(dt: number, camara: THREE.Camera, escena: THREE.Scene) {
    this.t += dt;
    copiarNiebla(this.u, escena);
    for (const c of this.copos) {
      c.x += c.v * dt;
      if (c.x > 110) c.x -= 220;
    }
    // ordenar de lejos a cerca cada pocos cuadros (las transparencias se ven bien)
    if (this.cuadro++ % 6 === 0) {
      const cp = camara.position;
      const d = this.copos.map((c) => (c.x - cp.x) ** 2 + (c.y - cp.y) ** 2 + (c.z - cp.z) ** 2);
      this.orden.sort((a, b) => d[b] - d[a]);
    }
    const arr = this.datos.array as Float32Array;
    this.orden.forEach((ci, i) => {
      const c = this.copos[ci];
      // respiran: se inflan y suben y bajan un poquito
      const k = 1 + Math.sin(this.t * 0.35 + c.fase) * 0.04;
      this.m.makeScale(c.w * k, c.h * k, 1).setPosition(c.x, c.y + Math.sin(this.t * 0.4 + c.fase) * c.sube, c.z);
      this.malla.setMatrixAt(i, this.m);
      arr[i * 4] = c.var;
      arr[i * 4 + 1] = c.alfa;
      arr[i * 4 + 2] = ci % 2;
    });
    this.malla.instanceMatrix.needsUpdate = true;
    this.datos.needsUpdate = true;
  }
}

/* ------------------------------ ruido para la neblina ------------------------------ */
const RUIDO = /* glsl */ `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ruido(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p){
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * ruido(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return s;
  }`;

/** Velo de neblina horizontal que sigue a la cámara (el ruido va en coordenadas del mundo: no «patina»). */
export class CapaNeblina {
  readonly malla: THREE.Mesh;
  private u: ReturnType<typeof nieblaUniformes> & Record<string, THREE.IUniform>;
  constructor(
    readonly y: number,
    opacidad: number,
    escala = 0.035,
  ) {
    this.u = {
      uT: { value: 0 },
      opacidad: { value: opacidad },
      escala: { value: escala },
      color: { value: new THREE.Color(tema.niebla).lerp(new THREE.Color(0xffffff), 0.55) },
      ...nieblaUniformes(),
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vMundo; varying float vDist;
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          vMundo = w.xyz;
          vec4 mv = viewMatrix * w;
          vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT; uniform float opacidad; uniform float escala; uniform vec3 color; uniform vec3 colNiebla;
        uniform float nieblaCerca; uniform float nieblaLejos;
        varying vec3 vMundo; varying float vDist;
        ${RUIDO}
        void main(){
          vec2 p = vMundo.xz * escala;
          float n = fbm(p + vec2(uT * 0.03, uT * 0.012));
          n = n * 0.7 + 0.3 * fbm(p * 2.3 - vec2(uT * 0.05, 0.0));
          float a = smoothstep(0.38, 0.78, n) * opacidad;
          a *= smoothstep(4.0, 18.0, vDist);
          float lejos = smoothstep(nieblaCerca, nieblaLejos, vDist);
          vec3 c = mix(color, colNiebla, lejos);
          gl_FragColor = vec4(c, a * (1.0 - lejos * 0.6));
        }`,
    });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), mat);
    this.malla.rotation.x = -Math.PI / 2;
    this.malla.position.y = y;
    this.malla.renderOrder = -1;
    this.malla.userData.sinAO = true;
  }
  actualizar(t: number, foco: THREE.Vector3, escena: THREE.Scene) {
    this.u.uT.value = t;
    copiarNiebla(this.u, escena);
    this.malla.position.set(foco.x, this.y, foco.z);
  }
}

/** Anillo de neblina alrededor de la panza de una isla. */
export class HaloNeblina {
  readonly malla: THREE.Mesh;
  private static mat: THREE.ShaderMaterial | null = null;
  private static u: (ReturnType<typeof nieblaUniformes> & Record<string, THREE.IUniform>) | null = null;
  private giro: number;
  constructor(x: number, y: number, z: number, w: number, d: number, semilla: number) {
    if (!HaloNeblina.mat) {
      HaloNeblina.u = { uT: { value: 0 }, colHalo: { value: new THREE.Color() }, ...nieblaUniformes() };
      HaloNeblina.mat = new THREE.ShaderMaterial({
        uniforms: HaloNeblina.u,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          varying vec2 vUv; varying float vDist; varying vec3 vMundo;
          void main(){
            vUv = uv;
            vec4 w = modelMatrix * vec4(position, 1.0);
            vMundo = w.xyz;
            vec4 mv = viewMatrix * w;
            vDist = -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uT; uniform vec3 colNiebla; uniform vec3 colHalo; uniform float nieblaCerca; uniform float nieblaLejos;
          varying vec2 vUv; varying float vDist; varying vec3 vMundo;
          ${RUIDO}
          void main(){
            vec2 q = vUv - 0.5;
            float r = length(q) * 2.0;
            float ang = atan(q.y, q.x);
            // anillo suave: nada en el centro (ahí está la isla) y se apaga hacia afuera
            float anillo = smoothstep(0.38, 0.62, r) * (1.0 - smoothstep(0.72, 1.0, r));
            float n = fbm(vec2(ang * 1.6 + uT * 0.05, r * 3.0 - uT * 0.08) + vMundo.xz * 0.05);
            float a = anillo * smoothstep(0.3, 0.75, n) * 0.75 * smoothstep(5.0, 16.0, vDist);
            float lejos = smoothstep(nieblaCerca, nieblaLejos, vDist);
            vec3 c = mix(colHalo, colNiebla, lejos);
            gl_FragColor = vec4(c, a);
          }`,
      });
    }
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), HaloNeblina.mat);
    this.malla.rotation.x = -Math.PI / 2;
    this.malla.scale.set(w * 1.9, d * 1.9, 1);
    this.malla.position.set(x, y, z);
    this.malla.renderOrder = -1;
    this.malla.userData.sinAO = true;
    (HaloNeblina.u!.colHalo.value as THREE.Color).set(tema.niebla).lerp(new THREE.Color(0xfaf6ff), tema.estrellas > 0.5 || tema.mar === "lava" ? 0.25 : 0.85);
    this.giro = (semilla % 2 ? 1 : -1) * (0.03 + (semilla % 5) * 0.008);
  }
  static actualizarTodos(t: number, escena: THREE.Scene) {
    if (!HaloNeblina.u) return;
    HaloNeblina.u.uT.value = t;
    copiarNiebla(HaloNeblina.u, escena);
  }
  actualizar(dt: number) {
    this.malla.rotation.z += this.giro * dt;
  }
}
