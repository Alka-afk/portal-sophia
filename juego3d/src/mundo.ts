/**
 * El escenario del Reino Nublar: cielo, niebla, luces, mar de nubes, nubes decorativas y la Fortaleza
 * Tormenta del Barón Granizo a lo lejos (con relámpagos), más el pasto y las flores que se mecen con el
 * viento y se apartan cuando Cinnabot pasa por encima.
 */
import * as THREE from "three";
import { azar, geoNube, toon } from "./geometrias";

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
  const ambiente = new THREE.HemisphereLight(0xe3eeff, 0xffd7ec, 1.35);
  escena.add(ambiente);
  const sol = new THREE.DirectionalLight(0xfff4e2, 1.9);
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
    sol.shadow.bias = -0.0008;
    sol.shadow.normalBias = 0.04;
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
    this.malla = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toon(0xfbfaff), cantidad);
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
    const n = new THREE.Mesh(geoNube(3 + rnd() * 4, 1 + rnd() * 0.8, i + 3, 1), toon(rnd() < 0.3 ? 0xf3ecff : 0xffffff));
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

/** Pasto y flores (instanciados) que se mecen y se apartan al paso de Cinnabot. */
export class Pradera {
  readonly grupo = new THREE.Group();
  private uniformes = { uT: { value: 0 }, uJ: { value: new THREE.Vector3(0, -99, 0) } };
  constructor(puntos: { x: number; y: number; z: number; flor: boolean; color: number; s: number; giro: number }[]) {
    const pasto = puntos.filter((p) => !p.flor);
    const flores = puntos.filter((p) => p.flor);
    // mechón de pasto: tres hojitas
    const hojas: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.ConeGeometry(0.07, 0.45, 4, 1).toNonIndexed();
      c.deleteAttribute("uv");
      c.translate(0, 0.22, 0);
      c.rotateZ((i - 1) * 0.35);
      c.rotateY(i * 2.1);
      hojas.push(c);
    }
    const geoPasto = unirSimple(hojas);
    const tallo = new THREE.CylinderGeometry(0.025, 0.03, 0.42, 4).toNonIndexed();
    tallo.deleteAttribute("uv");
    tallo.translate(0, 0.21, 0);
    const cabeza = new THREE.IcosahedronGeometry(0.11, 0);
    cabeza.deleteAttribute("uv");
    cabeza.translate(0, 0.46, 0);
    const geoFlor = unirSimple([tallo, cabeza]);

    const matPasto = this.material(0x86d79a);
    const matFlor = this.material(0xffffff);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Vector3();
    const arriba = new THREE.Vector3(0, 1, 0);
    const iPasto = new THREE.InstancedMesh(geoPasto, matPasto, Math.max(1, pasto.length));
    pasto.forEach((p, i) => {
      q.setFromAxisAngle(arriba, p.giro);
      e.setScalar(p.s);
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, e);
      iPasto.setMatrixAt(i, m);
    });
    iPasto.count = pasto.length;
    const iFlor = new THREE.InstancedMesh(geoFlor, matFlor, Math.max(1, flores.length));
    const c = new THREE.Color();
    flores.forEach((p, i) => {
      q.setFromAxisAngle(arriba, p.giro);
      e.setScalar(p.s);
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, e);
      iFlor.setMatrixAt(i, m);
      iFlor.setColorAt(i, c.setHex(p.color));
    });
    iFlor.count = flores.length;
    for (const im of [iPasto, iFlor]) {
      im.receiveShadow = true;
      im.frustumCulled = false;
      this.grupo.add(im);
    }
  }

  private material(color: number) {
    const mat = toon(color).clone();
    mat.onBeforeCompile = (s) => {
      s.uniforms.uT = this.uniformes.uT;
      s.uniforms.uJ = this.uniformes.uJ;
      s.vertexShader = "uniform float uT;\nuniform vec3 uJ;\n" + s.vertexShader.replace(
        "#include <project_vertex>",
        /* glsl */ `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 mundo = modelMatrix * mvPosition;
        float alto = max(0.0, transformed.y);
        float viento = sin(uT * 2.3 + mundo.x * 0.6 + mundo.z * 0.45) * 0.09 * alto;
        vec3 d = mundo.xyz - uJ;
        float dist = length(d.xz);
        float empuje = smoothstep(1.25, 0.15, dist) * step(abs(d.y), 1.2) * alto * 1.1;
        vec2 hacia = dist > 0.001 ? d.xz / dist : vec2(0.0);
        mundo.x += viento + hacia.x * empuje;
        mundo.z += viento * 0.5 + hacia.y * empuje;
        mundo.y -= empuje * 0.35;
        mvPosition = viewMatrix * mundo;
        gl_Position = projectionMatrix * mvPosition;
        `,
      );
    };
    mat.customProgramCacheKey = () => "pradera";
    return mat;
  }

  actualizar(t: number, jugador: THREE.Vector3) {
    this.uniformes.uT.value = t;
    this.uniformes.uJ.value.copy(jugador);
  }
}

function unirSimple(partes: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const p of partes) {
    const g = p.index ? p.toNonIndexed() : p;
    pos.push(...(g.getAttribute("position").array as Float32Array));
    nor.push(...(g.getAttribute("normal").array as Float32Array));
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  r.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return r;
}
