/**
 * El escenario del Reino Nublar: cielo (con sol), niebla, luces y la Fortaleza
 * Tormenta del Barón Granizo a lo lejos (con relámpagos), más el pasto y las flores que se mecen con el
 * viento y se apartan cuando Cinnabot pasa por encima.
 */
import * as THREE from "three";
import { tema } from "./tema";
import { geoNube } from "./geometrias";

export const COLOR_NIEBLA = 0xcfe0ff;

export function crearCielo(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      arriba: { value: new THREE.Color(tema.cielo.arriba) },
      medio: { value: new THREE.Color(tema.cielo.medio) },
      horizonte: { value: new THREE.Color(tema.cielo.horizonte) },
      abajo: { value: new THREE.Color(tema.cielo.abajo) },
      estrellas: { value: tema.estrellas },
      tiempo: { value: 0 },
    },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 arriba; uniform vec3 medio; uniform vec3 horizonte; uniform vec3 abajo;
      uniform float estrellas; uniform float tiempo;
      varying vec3 vDir;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 c = y > 0.0 ? mix(horizonte, mix(medio, arriba, smoothstep(0.25, 0.9, y)), smoothstep(0.0, 0.25, y)) : mix(horizonte, abajo, smoothstep(0.0, -0.45, y));
        if (estrellas > 0.0) {
          // estrellas: una por celda (en dos tamaños), que titilan; más hacia arriba
          for (int k = 0; k < 2; k++) {
            float esc = k == 0 ? 180.0 : 70.0;
            vec3 q = d * esc;
            vec3 celda = floor(q);
            float h = hash(celda + float(k) * 13.0);
            if (h > (k == 0 ? 0.86 : 0.93)) {
              vec3 centro = celda + 0.5 + (vec3(hash(celda + 1.7), hash(celda + 2.9), hash(celda + 4.1)) - 0.5) * 0.6;
              float dist = length(q - centro);
              float tam = k == 0 ? 0.16 : 0.22;
              float brillo = smoothstep(tam, 0.0, dist) * (0.6 + 0.4 * sin(tiempo * (1.5 + h * 4.0) + h * 40.0));
              vec3 tinte = mix(vec3(1.0, 0.92, 0.8), vec3(0.8, 0.9, 1.0), hash(celda + 7.3));
              c += tinte * brillo * estrellas * smoothstep(-0.1, 0.25, y) * (k == 0 ? 1.4 : 2.2);
            }
          }
          // nebulosa suave
          float neb = sin(d.x * 3.1 + d.z * 1.7) * sin(d.y * 4.3 - d.x * 2.2) * 0.5 + 0.5;
          c += mix(vec3(0.5, 0.2, 0.7), vec3(0.2, 0.4, 0.8), d.x * 0.5 + 0.5) * pow(neb, 3.0) * 0.18 * estrellas * smoothstep(0.0, 0.5, y);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), mat);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

export interface Luces {
  sol: THREE.DirectionalLight;
  ambiente: THREE.HemisphereLight;
  borde: THREE.DirectionalLight;
}
export function crearLuces(escena: THREE.Scene, sombras: boolean, tamSombra = 4096): Luces {
  const ambiente = new THREE.HemisphereLight(tema.relleno.cielo, tema.relleno.suelo, tema.relleno.intensidad);
  escena.add(ambiente);
  const sol = new THREE.DirectionalLight(tema.sol.color, tema.sol.intensidad);
  sol.position.set(-9, 22, 12);
  if (sombras) {
    sol.castShadow = true;
    sol.shadow.mapSize.set(tamSombra, tamSombra);
    const c = sol.shadow.camera;
    c.left = -22;
    c.right = 22;
    c.top = 22;
    c.bottom = -22;
    c.near = 1;
    c.far = 70;
    sol.shadow.bias = -0.0005;
    sol.shadow.normalBias = 0.035;
    sol.shadow.radius = 2.2;
  }
  escena.add(sol, sol.target);
  // luz de borde (fría, desde atrás): dibuja el contorno de los personajes como en las películas
  const borde = new THREE.DirectionalLight(tema.borde, 0.9);
  borde.position.set(6, 10, -16);
  escena.add(borde, borde.target);
  return { sol, ambiente, borde };
}

/**
 * Material para lo que está muy lejos: se ilumina de verdad (tiene volumen), pero se mezcla con el color
 * del cielo según `bruma` (perspectiva aérea), en vez de la niebla normal que lo borraría.
 */
export function lejano(color: number, bruma: number, o: { emisivo?: number; brillo?: number; rugosidad?: number; vertices?: boolean; plano?: boolean } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rugosidad ?? 0.85, fog: false, vertexColors: o.vertices ?? false, flatShading: o.plano ?? false });
  if (o.emisivo != null) {
    m.emissive = new THREE.Color(o.emisivo);
    m.emissiveIntensity = o.brillo ?? 1;
  }
  const c = new THREE.Color(tema.niebla).lerp(new THREE.Color(0xffffff), 0.15);
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <dithering_fragment>",
      `#include <dithering_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}), ${bruma.toFixed(2)});`,
    );
  };
  m.customProgramCacheKey = () => `lejano-${bruma}-${c.getHexString()}`;
  return m;
}

/**
 * La Fortaleza Tormenta del Barón Granizo, a lo lejos: un castillo de piedra violeta sobre una roca que
 * flota, con ventanas encendidas, rodeado de nubarrones que giran y relámpagos que iluminan las nubes.
 */
export class Fortaleza {
  readonly grupo = new THREE.Group();
  private anillo = new THREE.Group();
  private rayos: THREE.Mesh[] = [];
  private luz: THREE.PointLight;
  private ventanas: THREE.MeshStandardMaterial;
  private t = 0;
  private proximo = 2;
  private destello = 0;
  constructor(x: number, y: number, z: number) {
    const piedra = lejano(0x6b5f96, 0.42);
    const piedraOsc = lejano(0x4c4278, 0.42);
    const techo = lejano(0x3d2f66, 0.38, { rugosidad: 0.5 });
    this.ventanas = lejano(0xffd27a, 0.1, { emisivo: 0xffb84a, brillo: 2.2 });
    const roca = lejano(0x5b5384, 0.45);
    // roca flotante (cono invertido con bultos)
    const base = new THREE.Mesh(new THREE.ConeGeometry(36, 30, 14, 3), roca);
    base.rotation.x = Math.PI;
    base.position.y = -15;
    const tapa = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 3, 14), piedraOsc);
    tapa.position.y = 1.5;
    this.grupo.add(base, tapa);
    // muralla
    const muro = new THREE.Mesh(new THREE.CylinderGeometry(24, 25, 7, 24, 1, true), piedra);
    muro.position.y = 6.5;
    (muro.material as THREE.Material).side = THREE.DoubleSide;
    this.grupo.add(muro);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const almena = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 1.4), piedra);
      almena.position.set(Math.cos(a) * 24.2, 10.6, Math.sin(a) * 24.2);
      almena.rotation.y = -a;
      this.grupo.add(almena);
    }
    // torres con techo en punta y ventanas
    const torres: [number, number, number, number][] = [
      [0, 0, 7, 40],
      [-15, 6, 4.5, 28],
      [15, 4, 4.5, 30],
      [-24, -6, 3.5, 20],
      [24, -4, 3.5, 22],
      [-8, -14, 3.2, 18],
      [9, -15, 3.2, 17],
    ];
    for (const [tx, tz, r, alto] of torres) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, alto, 14), piedra);
      t.position.set(tx, alto / 2 + 3, tz);
      const anillo = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 0.9, 1.4, 14), piedraOsc);
      anillo.position.set(tx, alto + 3, tz);
      const c = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, alto * 0.55, 14), techo);
      c.position.set(tx, alto + 3.7 + alto * 0.27, tz);
      const punta = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.25, 0), this.ventanas);
      punta.position.set(tx, alto + 4 + alto * 0.55, tz);
      this.grupo.add(t, anillo, c, punta);
      for (let k = 0; k < 3; k++) {
        const v = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.14, r * 0.25, 2, 6), this.ventanas);
        const h = 3 + alto * (0.35 + k * 0.2);
        v.position.set(tx + Math.sin(k * 2.1) * 0.1, h, tz + r * 0.86);
        this.grupo.add(v);
      }
    }
    // anillo de nubarrones que gira y el nubarrón de arriba
    const matNube = lejano(0x5d5486, 0.36, { rugosidad: 1 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const n = new THREE.Mesh(geoNube(26, 7, i + 40, 1), matNube);
      n.position.set(Math.cos(a) * 46, -2 + Math.sin(i * 1.7) * 4, Math.sin(a) * 46);
      n.rotation.y = -a + Math.PI / 2;
      this.anillo.add(n);
    }
    const arriba = new THREE.Mesh(geoNube(100, 14, 31, 1), lejano(0x4a4272, 0.3, { rugosidad: 1 }));
    arriba.position.set(0, 62, -14);
    this.grupo.add(this.anillo, arriba);
    // relámpagos (rayas brillantes en zigzag) y la luz que los acompaña
    for (let i = 0; i < 3; i++) {
      const pts: THREE.Vector3[] = [];
      let px = 0,
        py = 0;
      for (let k = 0; k < 8; k++) {
        pts.push(new THREE.Vector3(px, py, 0));
        px += (Math.random() - 0.5) * 7;
        py -= 5 + Math.random() * 3;
      }
      const r = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0), 40, 0.45, 5, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 4), transparent: true, opacity: 0, fog: false, toneMapped: false }));
      r.position.set(0, 58, 0);
      this.grupo.add(r);
      this.rayos.push(r);
    }
    this.luz = new THREE.PointLight(0xd9c8ff, 0, 220, 0);
    this.luz.position.set(0, 40, 20);
    this.grupo.add(this.luz);
    this.grupo.position.set(x, y, z);
  }
  actualizar(dt: number): boolean {
    this.t += dt;
    this.proximo -= dt;
    this.anillo.rotation.y += dt * 0.03;
    let trueno = false;
    if (this.proximo <= 0) {
      this.proximo = 3 + Math.random() * 4;
      const r = this.rayos[Math.floor(Math.random() * this.rayos.length)];
      r.position.x = (Math.random() - 0.5) * 60;
      r.rotation.z = (Math.random() - 0.5) * 0.4;
      (r.material as THREE.MeshBasicMaterial).opacity = 1;
      this.destello = 1;
      trueno = true;
    }
    for (const r of this.rayos) {
      const m = r.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, m.opacity - dt * 3.5);
    }
    this.destello = Math.max(0, this.destello - dt * 3);
    // parpadeo doble del relámpago
    const f = this.destello * (0.6 + 0.4 * Math.abs(Math.sin(this.t * 40)));
    this.luz.intensity = f * 9;
    this.ventanas.emissiveIntensity = 2.2 + Math.sin(this.t * 1.3) * 0.3;
    return trueno;
  }
}
