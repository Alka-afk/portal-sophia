/**
 * El escenario del Reino Nublar: cielo, niebla, luces, mar de nubes, nubes decorativas y la Fortaleza
 * Tormenta del Barón Granizo a lo lejos (con relámpagos), más el pasto y las flores que se mecen con el
 * viento y se apartan cuando Cinnabot pasa por encima.
 */
import * as THREE from "three";
import { azar, geoNube, nubeMat } from "./geometrias";

export const COLOR_NIEBLA = 0xe6e3ff;

export function crearCielo(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      arriba: { value: new THREE.Color(0x6db3ff) },
      medio: { value: new THREE.Color(0xbfe0ff) },
      horizonte: { value: new THREE.Color(0xffe4f1) },
      abajo: { value: new THREE.Color(COLOR_NIEBLA) },
    },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 arriba; uniform vec3 medio; uniform vec3 horizonte; uniform vec3 abajo;
      varying vec3 vDir;
      void main(){
        float y = vDir.y;
        vec3 c = y > 0.0 ? mix(horizonte, mix(medio, arriba, smoothstep(0.25, 0.9, y)), smoothstep(0.0, 0.25, y)) : mix(horizonte, abajo, smoothstep(0.0, -0.18, y));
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
}
export function crearLuces(escena: THREE.Scene, sombras: boolean): Luces {
  const ambiente = new THREE.HemisphereLight(0xdce9ff, 0xffd3ea, 0.6);
  escena.add(ambiente);
  const sol = new THREE.DirectionalLight(0xfff0d8, 1.75);
  sol.position.set(-9, 22, 12);
  if (sombras) {
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    const c = sol.shadow.camera;
    c.left = -20;
    c.right = 20;
    c.top = 20;
    c.bottom = -20;
    c.near = 1;
    c.far = 70;
    sol.shadow.bias = -0.0005;
    sol.shadow.normalBias = 0.035;
    sol.shadow.radius = 3;
  }
  escena.add(sol, sol.target);
  return { sol, ambiente };
}

/** Mar de nubes muy abajo, que deriva despacio. */
export class MarDeNubes {
  readonly malla: THREE.InstancedMesh;
  private datos: { x: number; y: number; z: number; s: number; v: number }[] = [];
  private m = new THREE.Matrix4();
  constructor(zDesde: number, zHasta: number, cantidad: number) {
    const rnd = azar(42);
    this.malla = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), nubeMat(0xfbfaff), cantidad);
    for (let i = 0; i < cantidad; i++) {
      const d = {
        x: (rnd() - 0.5) * 120,
        y: -20 - rnd() * 6,
        z: zDesde + (zHasta - zDesde) * rnd(),
        s: 5 + rnd() * 7,
        v: 0.3 + rnd() * 0.5,
      };
      this.datos.push(d);
    }
    this.malla.frustumCulled = false;
    this.actualizar(0);
  }
  actualizar(dt: number) {
    this.datos.forEach((d, i) => {
      d.x += d.v * dt;
      if (d.x > 60) d.x -= 120;
      this.m.makeScale(d.s, d.s * 0.55, d.s).setPosition(d.x, d.y, d.z);
      this.malla.setMatrixAt(i, this.m);
    });
    this.malla.instanceMatrix.needsUpdate = true;
  }
}

/** Nubes sueltas que flotan a los lados del camino (decoración). */
export function nubesSueltas(zDesde: number, zHasta: number, cantidad: number): THREE.Group {
  const g = new THREE.Group();
  const rnd = azar(7);
  for (let i = 0; i < cantidad; i++) {
    const lado = rnd() < 0.5 ? -1 : 1;
    const n = new THREE.Mesh(geoNube(3 + rnd() * 4, 1 + rnd() * 0.8, i + 3, 1), nubeMat(rnd() < 0.3 ? 0xf3ecff : 0xffffff));
    n.position.set(lado * (16 + rnd() * 26), -6 + rnd() * 10, zDesde + (zHasta - zDesde) * rnd());
    n.userData.fase = rnd() * 10;
    n.userData.y0 = n.position.y;
    g.add(n);
  }
  return g;
}

/** La Fortaleza Tormenta del Barón Granizo: se ve a lo lejos, entre nubes oscuras y relámpagos. */
export class Fortaleza {
  readonly grupo = new THREE.Group();
  private rayo: THREE.Mesh;
  private matNube: THREE.MeshBasicMaterial;
  private t = 0;
  private proximo = 2;
  constructor(x: number, y: number, z: number) {
    this.matNube = new THREE.MeshBasicMaterial({ color: 0x6d6a9c, fog: false });
    const matTorre = new THREE.MeshBasicMaterial({ color: 0x4a4677, fog: false });
    const matTecho = new THREE.MeshBasicMaterial({ color: 0x37335f, fog: false });
    const base = new THREE.Mesh(geoNube(70, 14, 99, 1), this.matNube);
    this.grupo.add(base);
    const torres: [number, number, number, number][] = [
      [0, 30, 6, 0],
      [-14, 22, 4.5, 4],
      [14, 24, 4.5, -2],
      [-26, 15, 3.5, 6],
      [26, 16, 3.5, 3],
    ];
    for (const [tx, alto, r, tz] of torres) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, alto, 10), matTorre);
      t.position.set(tx, alto / 2 + 2, tz);
      const c = new THREE.Mesh(new THREE.ConeGeometry(r * 1.3, alto * 0.45, 10), matTecho);
      c.position.set(tx, alto + 2 + alto * 0.22, tz);
      this.grupo.add(t, c);
    }
    const nubarron = new THREE.Mesh(geoNube(90, 12, 31, 1), new THREE.MeshBasicMaterial({ color: 0x57547f, fog: false }));
    nubarron.position.set(0, 48, -8);
    this.grupo.add(nubarron);
    const forma = new THREE.Shape();
    forma.moveTo(0, 0);
    forma.lineTo(3, -8);
    forma.lineTo(0.5, -8);
    forma.lineTo(4, -18);
    forma.lineTo(-1.5, -6);
    forma.lineTo(1, -6);
    forma.lineTo(-2, 0);
    forma.closePath();
    this.rayo = new THREE.Mesh(new THREE.ShapeGeometry(forma), new THREE.MeshBasicMaterial({ color: 0xfff6b0, fog: false, transparent: true, opacity: 0 }));
    this.rayo.position.set(8, 44, 4);
    this.rayo.scale.setScalar(1.6);
    this.grupo.add(this.rayo);
    this.grupo.position.set(x, y, z);
  }
  actualizar(dt: number): boolean {
    this.t += dt;
    this.proximo -= dt;
    let trueno = false;
    if (this.proximo <= 0) {
      this.proximo = 3 + Math.random() * 4;
      this.rayo.position.x = (Math.random() - 0.5) * 50;
      (this.rayo.material as THREE.MeshBasicMaterial).opacity = 1;
      trueno = true;
    }
    const m = this.rayo.material as THREE.MeshBasicMaterial;
    m.opacity = Math.max(0, m.opacity - dt * 4);
    const f = m.opacity;
    this.matNube.color.setRGB(0.43 + f * 0.4, 0.42 + f * 0.4, 0.61 + f * 0.3);
    return trueno;
  }
}
