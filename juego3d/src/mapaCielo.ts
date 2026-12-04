/**
 * El cielo del mapa del mundo (siempre a la vista, aunque los reinos estén bajo la niebla):
 *  - arcoíris grandes que nacen de nubes, alrededor de la isla;
 *  - nubes altas que pasean despacio (y su sombra cruza la isla);
 *  - la BALLENA ESTELAR: una ballena enorme, azul de noche con estrellas que titilan en la piel, que nada
 *    por el cielo moviendo la cola y las aletas y deja una estela de polvo de estrellas;
 *  - tres DRAGONES largos como serpientes (jade, rojo y lavanda), con cuernos, bigotes y crin, que vuelan
 *    ondulando entre las nubes;
 *  - una bandada de grullas en V.
 * Todo se mueve en `animar` (lo llama el mapa en cada cuadro).
 */
import * as THREE from "three";
import { nube as cumulo } from "./nubesBonitas";
import { BIOMAS, ESCALA, h2, type Isla } from "./mapaIsla";

type Animar = ((t: number) => void)[];

/** Centro de la isla (los caminos del cielo dan vueltas alrededor). */
const CX = -8 * ESCALA,
  CZ = -9 * ESCALA;

export function crearCielo(isla: Isla, animar: Animar): THREE.Group {
  const g = new THREE.Group();
  let s = 4242;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sombra = (o: THREE.Object3D) => o.traverse((m) => ((m as THREE.Mesh).castShadow = true));

  /* ---- arcoíris que nacen de nubes ---- */
  const COLORES = [0xff5a7a, 0xff9a3a, 0xffe04a, 0x5ad87a, 0x4ab8ff, 0x7a6aff, 0xc86aff];
  // un grupito de cúmulos: uno grande al medio y otros más chicos a los lados
  let variante = 0;
  const nube = (n: number, ancho: number, alto: number) => {
    const c = new THREE.Group();
    for (let k = 0; k < n; k++) {
      const f = k === 0 ? 1 : 0.5 + rnd() * 0.3;
      const m = cumulo(variante++, ancho * (k === 0 ? 0.75 : 0.45) * f, alto * f * 1.6, { detalle: "alto" });
      const lado = k === 0 ? 0 : (k % 2 ? 1 : -1) * (0.28 + rnd() * 0.22);
      m.position.set(lado * ancho, -alto * 0.35 + (k === 0 ? 0 : -alto * 0.15), (rnd() - 0.5) * ancho * 0.2);
      m.rotation.y = (rnd() - 0.5) * 0.8;
      c.add(m);
    }
    return c;
  };
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.4;
    const R = 34 + rnd() * 26;
    const arco = new THREE.Group();
    COLORES.forEach((c, j) =>
      arco.add(new THREE.Mesh(new THREE.TorusGeometry(R - j * 1.6, 0.85, 8, 96, Math.PI), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, transparent: true, opacity: 0.8, roughness: 0.4, depthWrite: false }))),
    );
    for (const lado of [-1, 1]) {
      const pie = nube(3, 18, 6);
      pie.position.set(lado * (R - 5), 0, 0);
      arco.add(pie);
    }
    const d = 285 + rnd() * 45;
    arco.position.set(CX + Math.cos(a) * d, 25 + rnd() * 25, CZ + Math.sin(a) * d * 0.85);
    arco.rotation.y = -a + Math.PI / 2 + (rnd() - 0.5) * 0.6;
    g.add(arco);
  }

  /* ---- nubes altas que pasean (con sombra) ---- */
  const altas: { n: THREE.Group; a: number; d: number; v: number; y: number }[] = [];
  for (let k = 0; k < 14; k++) {
    const n = nube(2 + Math.floor(rnd() * 3), 30 + rnd() * 22, 7 + rnd() * 4);
    sombra(n);
    const d = k < 5 ? 70 + rnd() * 110 : 210 + rnd() * 140;
    altas.push({ n, a: rnd() * Math.PI * 2, d, v: 0.004 + rnd() * 0.004, y: 95 + rnd() * 45 });
    g.add(n);
  }
  animar.push((t) => {
    for (const c of altas) {
      const a = c.a + t * c.v;
      c.n.position.set(CX + Math.cos(a) * c.d, c.y + Math.sin(t * 0.2 + c.a) * 2, CZ + Math.sin(a) * c.d * 0.85);
    }
  });

  /* ---- la ballena estelar ---- */
  g.add(ballenaEstelar(animar));

  /* ---- dragones ---- */
  const dragones: [number, number, number, number, number, number][] = [
    // color, panza, R, alto, velocidad, fase
    [0x3ad08a, 0xfff0b0, 205, 70, 0.045, 0],
    [0xe8443a, 0xffd04a, 255, 92, 0.036, 2.1],
    [0xb8a8ff, 0xffffff, 175, 58, 0.055, 4.2],
  ];
  dragones.forEach(([color, panza, R, alto, v, fase], k) => g.add(dragon(color, panza, R, alto, v, fase, k, animar)));

  /* ---- grullas en V ---- */
  g.add(grullas(animar));

  void isla;
  void BIOMAS;
  return g;
}

/** La ballena estelar: piel de noche con estrellas, panza clarita, aletas y cola que se mueven, y una estela. */
function ballenaEstelar(animar: Animar): THREE.Group {
  const g = new THREE.Group();
  const cuerpo = new THREE.Group();
  g.add(cuerpo);
  const LARGO = 40;
  // perfil (radio a lo largo del cuerpo): cabeza grande y redonda, cola angosta
  const perfil: THREE.Vector2[] = [];
  // de la cola (abajo) a la cabeza (arriba): después se acuesta con la cabeza hacia +z
  for (let i = 0; i <= 40; i++) {
    const t = 1 - i / 40; // 1 = cola, 0 = cabeza
    // cabeza redonda y grande, cuerpo que se angosta hacia la cola
    const r = t < 0.3 ? 6 * Math.sqrt(Math.max(0, 1 - Math.pow((0.3 - t) / 0.3, 2))) : t > 0.985 ? 0 : 6 * (1 - Math.pow((t - 0.3) / 0.7, 1.4) * 0.88);
    perfil.push(new THREE.Vector2(Math.max(0.02, r), (0.45 - t) * LARGO));
  }
  const geo = new THREE.LatheGeometry(perfil, 40);
  geo.rotateX(Math.PI / 2); // y → z: la cabeza queda en +z, la cola en −z
  geo.scale(1, 0.82, 1);
  const uniforms = { tiempo: { value: 0 } };
  const piel = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float tiempo; varying vec3 vN; varying vec3 vP; varying vec3 vL;
      void main(){
        vec3 p = position;
        // la cola sube y baja (más hacia atrás)
        float atras = clamp((-p.z + 4.0) / 26.0, 0.0, 1.0);
        p.y += sin(tiempo * 1.4 - atras * 2.5) * atras * atras * 5.0;
        vL = p;
        vN = normalize(normalMatrix * normal);
        vec4 m = modelMatrix * vec4(p, 1.0); vP = m.xyz;
        gl_Position = projectionMatrix * viewMatrix * m;
      }`,
    fragmentShader: /* glsl */ `
      uniform float tiempo; varying vec3 vN; varying vec3 vP; varying vec3 vL;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){
        vec3 luz = normalize(vec3(-0.55, 0.72, 0.42));
        vec3 n = gl_FrontFacing ? vN : -vN;
        float d = max(dot(n, luz), 0.0);
        float panza = smoothstep(0.5, -1.5, vL.y);
        vec3 c = mix(vec3(0.07, 0.08, 0.3), vec3(0.22, 0.2, 0.62), d);
        c = mix(c, vec3(0.62, 0.78, 1.0), panza * 0.75);
        // rayas de la garganta
        c += vec3(0.25, 0.35, 0.7) * panza * step(0.5, fract(vL.x * 0.7)) * smoothstep(0.0, 14.0, vL.z) * 0.4;
        // estrellas que titilan en el lomo
        vec3 q = vL * 1.6; vec3 id = floor(q); float s = h(id);
        float e = step(0.86, s) * smoothstep(0.32, 0.0, length(fract(q) - 0.5)) * (1.0 - panza) * (0.55 + 0.45 * sin(tiempo * (2.0 + s * 5.0) + s * 40.0));
        c += vec3(1.0, 0.95, 0.75) * e * 1.6;
        // borde que brilla
        float borde = pow(1.0 - abs(dot(n, normalize(cameraPosition - vP))), 3.0);
        c += vec3(0.4, 0.75, 1.0) * borde * 0.8;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const malla = new THREE.Mesh(geo, piel);
  malla.castShadow = true;
  cuerpo.add(malla);
  // aletas de los lados y cola
  const aleta = new THREE.MeshStandardMaterial({ color: 0x3a3a9a, emissive: 0x4a6aff, emissiveIntensity: 0.35, roughness: 0.4, side: THREE.DoubleSide });
  const geoAleta = new THREE.SphereGeometry(1, 16, 8).scale(3.6, 0.4, 1.6).translate(3.4, 0, 0);
  const aletas: THREE.Mesh[] = [];
  for (const lado of [-1, 1]) {
    const a = new THREE.Mesh(geoAleta, aleta);
    a.position.set(lado * 4.4, -2.4, 6);
    a.rotation.y = lado > 0 ? -0.6 : Math.PI + 0.6;
    a.castShadow = true;
    cuerpo.add(a);
    aletas.push(a);
  }
  const cola = new THREE.Group();
  for (const lado of [-1, 1]) {
    const lobulo = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8).scale(4.6, 0.4, 1.8).translate(4, 0, 0), aleta);
    lobulo.rotation.y = lado > 0 ? 0.55 : Math.PI - 0.55;
    lobulo.castShadow = true;
    cola.add(lobulo);
  }
  cola.position.set(0, 0, -LARGO * 0.55 + 0.5);
  cuerpo.add(cola);
  // ojos que brillan
  for (const lado of [-1, 1]) {
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfeaff).multiplyScalar(1.8), toneMapped: false }));
    ojo.position.set(lado * 4.85, 0.2, 10);
    cuerpo.add(ojo);
  }
  // estela de polvo de estrellas
  const N = 260;
  const pos = new Float32Array(N * 3);
  const estela = new THREE.BufferGeometry();
  estela.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const puntos = new THREE.Points(estela, new THREE.PointsMaterial({ color: 0xcfe6ff, size: 1.6, map: puntito(), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  puntos.frustumCulled = false;
  g.add(puntos);
  let cabeza = 0;
  const cola2 = new THREE.Vector3();
  const R1 = 310,
    R2 = 260;
  const donde = (u: number, out: THREE.Vector3) => out.set(CX + Math.cos(u) * R1, 118 + Math.sin(u * 3) * 10, CZ + Math.sin(u) * R2);
  const a = new THREE.Vector3(),
    b = new THREE.Vector3();
  animar.push((t) => {
    uniforms.tiempo.value = t;
    const u = t * 0.018 + 1;
    donde(u, a);
    donde(u + 0.01, b);
    cuerpo.position.copy(a);
    cuerpo.lookAt(b);
    cuerpo.rotation.z += Math.sin(t * 0.5) * 0.06;
    aletas.forEach((f, k) => (f.rotation.z = Math.sin(t * 1.4 + k * Math.PI) * 0.25));
    // la cola sigue al cuerpo (misma onda que el shader, en la punta)
    cola.position.y = Math.sin(t * 1.4 - 2.5) * 5;
    cola.rotation.x = -Math.cos(t * 1.4 - 2.5) * 0.45;
    // la estela sale de atrás
    cola2.set(0, 0, -LARGO * 0.5).applyMatrix4(cuerpo.matrixWorld);
    for (let k = 0; k < 3; k++) {
      cabeza = (cabeza + 1) % N;
      pos.set([cola2.x + (Math.random() - 0.5) * 5, cola2.y + (Math.random() - 0.5) * 3, cola2.z + (Math.random() - 0.5) * 5], cabeza * 3);
    }
    estela.attributes.position.needsUpdate = true;
  });
  return g;
}

/** Un dragón largo como serpiente: cuerpo de muchas bolitas que siguen un camino que ondula, cabeza con cuernos y bigotes. */
function dragon(color: number, panza: number, R: number, alto: number, v: number, fase: number, semilla: number, animar: Animar): THREE.Group {
  const g = new THREE.Group();
  const N = 52;
  const PASO = 1.55;
  const cuerpo = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1 }), N);
  const pancita = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: panza, roughness: 0.5 }), N);
  const crin = new THREE.InstancedMesh(new THREE.ConeGeometry(0.45, 1.6, 6).translate(0, 0.8, 0), new THREE.MeshStandardMaterial({ color: 0xffd04a, roughness: 0.35, metalness: 0.3, emissive: 0xffa000, emissiveIntensity: 0.15 }), N);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    c.set(color).offsetHSL(0, 0, (h2(i, semilla) - 0.5) * 0.06 + (i % 2) * 0.03);
    cuerpo.setColorAt(i, c);
  }
  for (const m of [cuerpo, pancita, crin]) {
    m.castShadow = true;
    m.frustumCulled = false;
    g.add(m);
  }
  // cabeza
  const cab = new THREE.Group();
  const mCuerpo = new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
  const craneo = new THREE.Mesh(new THREE.SphereGeometry(2, 18, 12).scale(1, 0.85, 1.1), mCuerpo);
  const hocico = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 2, 6, 12).rotateX(Math.PI / 2).scale(1, 0.75, 1), mCuerpo);
  hocico.position.set(0, -0.3, 2.3);
  const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshStandardMaterial({ color: panza, roughness: 0.5 }));
  nariz.position.set(0, 0, 3.8);
  const boca = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 1.6, 4, 10).rotateX(Math.PI / 2).scale(1, 0.5, 1), new THREE.MeshStandardMaterial({ color: panza, roughness: 0.5 }));
  boca.position.set(0, -1.1, 2);
  cab.add(craneo, hocico, nariz, boca);
  const oro = new THREE.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.3, metalness: 0.4 });
  for (const lado of [-1, 1]) {
    // cuernos como ramitas
    const cuerno = new THREE.Mesh(new THREE.ConeGeometry(0.28, 3.2, 6), oro);
    cuerno.position.set(lado * 0.9, 1.9, -0.9);
    cuerno.rotation.set(-0.9, 0, lado * -0.3);
    const ramita = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.2, 5), oro);
    ramita.position.set(lado * 1.2, 2.3, -0.4);
    ramita.rotation.set(-0.3, 0, lado * -0.9);
    // ojos
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }));
    ojo.position.set(lado * 1.15, 0.75, 1.1);
    const pupila = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1420 }));
    pupila.position.set(lado * 1.3, 0.78, 1.38);
    // bigotes largos y curvos
    const bigote = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(lado * 0.7, -0.2, 3.4), new THREE.Vector3(lado * 2.2, -0.6, 3.6), new THREE.Vector3(lado * 3.6, -1.6, 2.6), new THREE.Vector3(lado * 4.4, -2.8, 0.8)]), 20, 0.1, 5),
      oro,
    );
    cab.add(cuerno, ramita, ojo, pupila, bigote);
  }
  // crin de la nuca
  for (let k = 0; k < 6; k++) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.2, 5), new THREE.MeshStandardMaterial({ color: 0xffd04a, roughness: 0.35 }));
    p.position.set(((k % 3) - 1) * 0.7, 1 + Math.random() * 0.4, -1.6 - Math.floor(k / 3) * 0.6);
    p.rotation.x = -1.2;
    cab.add(p);
  }
  sombraDe(cab);
  g.add(cab);
  // patitas (cuatro)
  const patas: THREE.Group[] = [];
  for (let k = 0; k < 4; k++) {
    const pata = new THREE.Group();
    const muslo = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 2.2, 6).translate(0, -1.1, 0), mCuerpo);
    const garra = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), oro);
    garra.position.y = -2.3;
    pata.add(muslo, garra);
    sombraDe(pata);
    g.add(pata);
    patas.push(pata);
  }
  // camino: vueltas alrededor de la isla que suben y bajan (y se tuercen), así el cuerpo ondula
  const donde = (u: number, out: THREE.Vector3) =>
    out.set(CX + Math.cos(u) * R + Math.sin(u * 5 + fase) * 14, alto + Math.sin(u * 4 + fase) * 16 + Math.sin(u * 9) * 5, CZ + Math.sin(u) * R * 0.85 + Math.cos(u * 6 + fase) * 12);
  const largoU = PASO / R;
  const p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    m4 = new THREE.Matrix4(),
    qt = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    arriba = new THREE.Vector3(0, 1, 0),
    dir = new THREE.Vector3();
  const grosor = (i: number) => (i < 4 ? 1.55 + i * 0.08 : 1.85 * Math.pow(1 - (i - 4) / (N - 4), 0.75) + 0.25);
  animar.push((t) => {
    const u0 = t * v + fase;
    for (let i = 0; i < N; i++) {
      donde(u0 - i * largoU, p);
      const r = grosor(i);
      m4.compose(p, qt.identity(), sc.set(r, r, r));
      cuerpo.setMatrixAt(i, m4);
      q.copy(p);
      q.y -= r * 0.35;
      m4.compose(q, qt, sc.set(r * 0.82, r * 0.7, r * 0.82));
      pancita.setMatrixAt(i, m4);
      // crin dorada en el lomo (cada dos bolitas)
      donde(u0 - i * largoU + 0.001, q);
      dir.subVectors(q, p).normalize();
      qt.setFromUnitVectors(arriba, arriba.clone().addScaledVector(dir, -0.8).normalize());
      const sCrin = i % 2 ? 0.0001 : r * 0.55;
      m4.compose(q.copy(p).addScaledVector(arriba, r * 0.85), qt, sc.set(sCrin, sCrin, sCrin));
      crin.setMatrixAt(i, m4);
    }
    cuerpo.instanceMatrix.needsUpdate = pancita.instanceMatrix.needsUpdate = crin.instanceMatrix.needsUpdate = true;
    // la cabeza mira hacia donde va
    donde(u0 + largoU * 1.2, p);
    donde(u0 + largoU * 2.4, q);
    cab.position.copy(p);
    cab.lookAt(q);
    cab.rotateX(Math.sin(t * 2 + fase) * 0.08);
    // patitas en los segmentos 8 y 24, que reman
    patas.forEach((pt, k) => {
      const i = k < 2 ? 8 : 24;
      donde(u0 - i * largoU, p);
      donde(u0 - (i - 1) * largoU, q);
      dir.subVectors(q, p).normalize();
      const lado = new THREE.Vector3().crossVectors(dir, arriba).normalize().multiplyScalar(k % 2 ? 1 : -1);
      pt.position.copy(p).addScaledVector(lado, grosor(i) * 0.8);
      pt.lookAt(q.copy(pt.position).add(dir));
      pt.rotateX(-1 + Math.sin(t * 4 + k) * 0.5);
    });
  });
  return g;
}
function sombraDe(o: THREE.Object3D) {
  o.traverse((m) => ((m as THREE.Mesh).castShadow = true));
}

/** Bandada de grullas en V que da una vuelta grande por el cielo. */
function grullas(animar: Animar): THREE.Group {
  const g = new THREE.Group();
  const blanco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide });
  const negro = new THREE.MeshStandardMaterial({ color: 0x2a2a34, roughness: 0.6, side: THREE.DoubleSide });
  const rojo = new THREE.MeshStandardMaterial({ color: 0xe8343a, roughness: 0.5 });
  const aves: { o: THREE.Group; alas: THREE.Object3D[]; dx: number; dz: number }[] = [];
  for (let k = 0; k < 9; k++) {
    const o = new THREE.Group();
    const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.8, 4, 10).rotateX(Math.PI / 2), blanco);
    const cuello = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.2, 6).rotateX(Math.PI / 2), blanco);
    cuello.position.set(0, 0.1, 2.2);
    const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), blanco);
    cabeza.position.set(0, 0.15, 3.35);
    const gorro = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), rojo);
    gorro.position.set(0, 0.38, 3.35);
    const pico = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.7, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a8a7a }));
    pico.position.set(0, 0.1, 3.85);
    const patas = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 4).rotateX(Math.PI / 2), negro);
    patas.position.set(0, -0.1, -2.1);
    o.add(cuerpo, cuello, cabeza, gorro, pico, patas);
    const alas: THREE.Object3D[] = [];
    for (const lado of [-1, 1]) {
      const ala = new THREE.Group();
      const pluma = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.5).rotateX(-Math.PI / 2).translate(lado * 1.8, 0, 0), blanco);
      const punta = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2).rotateX(-Math.PI / 2).translate(lado * 4.2, 0, -0.1), negro);
      ala.add(pluma, punta);
      o.add(ala);
      alas.push(ala);
    }
    sombraDe(o);
    g.add(o);
    // en V: la primera adelante, las otras atrás a los lados
    const fila = Math.ceil(k / 2);
    aves.push({ o, alas, dx: k === 0 ? 0 : (k % 2 ? 1 : -1) * fila * 5, dz: -fila * 5 });
  }
  const R = 235;
  const centro = new THREE.Vector3(),
    adelante = new THREE.Vector3();
  animar.push((t) => {
    const u = t * 0.03 + 3;
    centro.set(CX + Math.cos(u) * R, 78 + Math.sin(u * 2) * 8, CZ + Math.sin(u) * R * 0.8);
    adelante.set(CX + Math.cos(u + 0.01) * R, 78 + Math.sin((u + 0.01) * 2) * 8, CZ + Math.sin(u + 0.01) * R * 0.8);
    const giro = Math.atan2(adelante.x - centro.x, adelante.z - centro.z);
    const cs = Math.cos(giro),
      sn = Math.sin(giro);
    aves.forEach((a, k) => {
      a.o.position.set(centro.x + a.dx * cs + a.dz * sn, centro.y + Math.sin(t * 1.3 + k) * 0.6, centro.z - a.dx * sn + a.dz * cs);
      a.o.rotation.y = giro;
      const aleteo = Math.sin(t * 3.2 + k * 0.7) * 0.45;
      a.alas[0].rotation.z = -aleteo;
      a.alas[1].rotation.z = aleteo;
    });
  });
  return g;
}

/** Puntito redondo y suave (polvo de estrellas). */
function puntito() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.4, "rgba(255,255,255,0.6)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
