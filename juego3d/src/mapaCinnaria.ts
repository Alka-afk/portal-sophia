/**
 * Cinnaria: la isla-ciudad de Cinnabot, muy arriba del mapa, entre las nubes. Normalmente no se ve (está
 * encima de la cámara); el botón «Cinnaria» del mapa sube la cámara hasta ella y, mientras sube, las nubes
 * que la tapan se abren.
 *
 * La ciudad (todo con el estilo de Cinnabot: cabezas redondeadas con pantalla y orejitas de cápsula):
 *  - una plaza blanca al centro con una estatua gigante de Cinnabot y una fuente;
 *  - la Torre Cinnabot: una torre blanca rematada por una cabeza de Cinnabot con la carita encendida;
 *  - muchas casitas blancas con techos redondos rosa pastel, celestes, lilas y menta, y casas-bot (con forma
 *    de cabeza de Cinnabot, pantalla de ventana y orejas);
 *  - calles que salen de la plaza, faroles, árboles de algodón, un arcoíris, cascadas por la orilla e islitas
 *    alrededor;
 *  - animalitos robot como Cinnabot: gatitos, conejitos y perritos que pasean, y pajaritos que vuelan.
 * Por ahora la gente de la ciudad no está (el Barón Granizo se la llevó); lo de adentro viene después.
 */
import * as THREE from "three";
import { islita } from "./mapaDecor";
import { caritaFeliz, crearBot } from "./objetos";

type Animar = ((t: number) => void)[];

/** Dónde flota Cinnaria (muy arriba y al fondo del mapa) y de qué tamaño es. */
export const CINNARIA = new THREE.Vector3(-26, 700, -270);
const RADIO = 70;

export interface Cinnaria {
  grupo: THREE.Group;
  /** Desde dónde la mira la cámara. */
  vista: { pos: THREE.Vector3; mira: THREE.Vector3 };
  /** 0 = tapada por las nubes, 1 = las nubes ya se abrieron. */
  revelar(p: number): void;
}

const PASTEL = [0xff9ec8, 0x8ec8ff, 0xc0a0ff, 0x9fe8c8, 0xffe08a];

export function crearCinnaria(animar: Animar): Cinnaria {
  const g = new THREE.Group();
  let s = 777;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const C = CINNARIA;
  const base = islita(RADIO, 0xbdf0cc, 99, RADIO * 1.2);
  base.position.copy(C);
  g.add(base);
  const arriba = C.y + 0.4;
  const sombra = (o: THREE.Object3D) => o.traverse((m) => ((m as THREE.Mesh).castShadow = (m as THREE.Mesh).receiveShadow = true));
  const mat = (c: number, o: { emisivo?: number; brillo?: number; rugosidad?: number } = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.rugosidad ?? 0.55, emissive: o.emisivo ?? 0, emissiveIntensity: o.brillo ?? 1 });
  const blanco = mat(0xfffaf6);
  const piedra = mat(0xf4eef8, { rugosidad: 0.8 });
  const brilla = (c: number, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  const ocupado: [number, number, number][] = [];
  const libre = (x: number, z: number, r: number) => Math.hypot(x, z) < RADIO - r - 3 && !ocupado.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < r + or);

  /* ---- la plaza con la estatua y la fuente ---- */
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(15, 15.5, 0.5, 48), piedra);
  plaza.position.set(C.x, arriba + 0.05, C.z);
  g.add(plaza);
  const borde = new THREE.Mesh(new THREE.TorusGeometry(15.2, 0.35, 8, 64), mat(0xffd8ec));
  borde.rotation.x = Math.PI / 2;
  borde.position.set(C.x, arriba + 0.3, C.z);
  g.add(borde);
  ocupado.push([0, 0, 15.5]);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 2.4, 24), mat(0xe8e0f4));
  pedestal.position.set(C.x, arriba + 1.3, C.z - 4);
  g.add(pedestal);
  const estatua = crearBot(0xffffff, 8);
  estatua.visor.map = caritaFeliz();
  estatua.grupo.position.set(C.x, arriba + 2.5, C.z - 4);
  g.add(estatua.grupo);
  // fuente: dos tazas y un chorro que sube y baja
  const fuente = new THREE.Group();
  const taza = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, 0.9, 32, 1, true), mat(0xffffff));
  taza.material.side = THREE.DoubleSide;
  const agua = new THREE.Mesh(new THREE.CircleGeometry(3.9, 32).rotateX(-Math.PI / 2), mat(0x8fd8ff, { emisivo: 0x4ab8ff, brillo: 0.3, rugosidad: 0.1 }));
  agua.position.y = 0.3;
  const chorro = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xc8f0ff, transparent: true, opacity: 0.7, emissive: 0x8fd8ff, emissiveIntensity: 0.3 }));
  fuente.add(taza, agua, chorro);
  fuente.position.set(C.x, arriba + 0.5, C.z + 7);
  g.add(fuente);
  animar.push((t) => {
    chorro.scale.y = 0.8 + Math.sin(t * 3) * 0.2;
    chorro.position.y = 1.6 * chorro.scale.y;
  });

  /* ---- la Torre Cinnabot (detrás de la plaza) ---- */
  {
    const tz = C.z - 26;
    const torre = new THREE.Group();
    const pisos = [
      [7, 12],
      [5.6, 10],
      [4.4, 9],
    ];
    let y = 0;
    pisos.forEach(([r, h], k) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 32), blanco);
      p.position.y = y + h / 2;
      const anillo = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, 0.35, 8, 40), mat(PASTEL[k]));
      anillo.rotation.x = Math.PI / 2;
      anillo.position.y = y + h;
      torre.add(p, anillo);
      // ventanas redondas que brillan
      for (let w = 0; w < 10; w++) {
        const a = (w / 10) * Math.PI * 2;
        const v = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14), brilla(0xffe6a8, 1.3));
        v.position.set(Math.cos(a) * r * 0.97, y + h * 0.55, Math.sin(a) * r * 0.97);
        v.lookAt(Math.cos(a) * r * 2, y + h * 0.55, Math.sin(a) * r * 2);
        torre.add(v);
      }
      y += h;
    });
    // la cabeza de Cinnabot arriba, mirando a la plaza
    const cabeza = crearBot(0xffffff, 14);
    cabeza.visor.map = caritaFeliz();
    cabeza.grupo.position.y = y - 6;
    torre.add(cabeza.grupo);
    torre.position.set(C.x, arriba, tz);
    g.add(torre);
    ocupado.push([0, -26, 9]);
    animar.push((t) => (cabeza.grupo.rotation.y = Math.sin(t * 0.4) * 0.25));
  }

  /* ---- calles que salen de la plaza ---- */
  const calle = mat(0xffffff, { rugosidad: 0.9 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const largo = RADIO - 20;
    const c = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, largo), calle);
    c.position.set(C.x + Math.cos(a) * (15 + largo / 2), arriba + 0.02, C.z + Math.sin(a) * (15 + largo / 2));
    c.rotation.y = -a + Math.PI / 2;
    g.add(c);
  }
  const anilloCalle = new THREE.Mesh(new THREE.RingGeometry(38, 41, 96).rotateX(-Math.PI / 2), calle);
  anilloCalle.position.set(C.x, arriba + 0.03, C.z);
  g.add(anilloCalle);

  /* ---- casitas y casas-bot ---- */
  const geoMuro = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const geoTecho = new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.8, 1.05);
  const geoPuerta = new THREE.CapsuleGeometry(0.14, 0.22, 4, 8).translate(0, 0.25, 0.505);
  const geoVentana = new THREE.CircleGeometry(0.12, 12);
  const casas: { x: number; z: number; ang: number; s: number; bot: boolean; techo: number }[] = [];
  for (let k = 0; k < 900 && casas.length < 110; k++) {
    const a = rnd() * Math.PI * 2,
      d = 18 + Math.sqrt(rnd()) * (RADIO - 22);
    const x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    // no encima de las calles
    const enCalle = [...Array(8)].some((_, j) => {
      const b = (j / 8) * Math.PI * 2 + Math.PI / 8;
      const proy = x * Math.cos(b) + z * Math.sin(b);
      return proy > 0 && Math.abs(-x * Math.sin(b) + z * Math.cos(b)) < 3.2;
    });
    const sz = 3 + rnd() * 2.2;
    if (enCalle || Math.abs(d - 39.5) < 3 || !libre(x, z, sz * 0.75)) continue;
    ocupado.push([x, z, sz * 0.75]);
    casas.push({ x, z, ang: Math.atan2(-x, -z), s: sz, bot: rnd() < 0.3, techo: PASTEL[Math.floor(rnd() * PASTEL.length)] });
  }
  const normales = casas.filter((c) => !c.bot);
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    v = new THREE.Vector3(),
    sv = new THREE.Vector3(),
    col = new THREE.Color();
  const muros = new THREE.InstancedMesh(geoMuro, mat(0xffffff, { rugosidad: 0.7 }), normales.length);
  const techos = new THREE.InstancedMesh(geoTecho, mat(0xffffff, { rugosidad: 0.4 }), normales.length);
  const puertas = new THREE.InstancedMesh(geoPuerta, mat(0xffffff, { rugosidad: 0.5 }), normales.length);
  normales.forEach((c, k) => {
    const alto = c.s * (0.8 + (k % 3) * 0.25);
    q.setFromEuler(e.set(0, c.ang, 0));
    m4.compose(v.set(C.x + c.x, arriba, C.z + c.z), q, sv.set(c.s, alto, c.s));
    muros.setMatrixAt(k, m4);
    puertas.setMatrixAt(k, m4);
    m4.compose(v.set(C.x + c.x, arriba + alto, C.z + c.z), q, sv.set(c.s, c.s, c.s));
    techos.setMatrixAt(k, m4);
    techos.setColorAt(k, col.set(c.techo));
    puertas.setColorAt(k, col.set(c.techo).offsetHSL(0, 0, -0.15));
    muros.setColorAt(k, col.set(k % 4 ? 0xfffaf6 : 0xf6eeff));
  });
  for (const m of [muros, techos, puertas]) {
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  // ventanitas encendidas (dos por casa, a los lados de la puerta)
  const ventanas = new THREE.InstancedMesh(geoVentana, brilla(0xffe6a8, 1.2), normales.length * 2);
  normales.forEach((c, k) => {
    const alto = c.s * (0.8 + (k % 3) * 0.25);
    for (const lado of [-1, 1]) {
      q.setFromEuler(e.set(0, c.ang, 0));
      const dx = Math.cos(c.ang) * 0.3 * lado * c.s,
        dz = -Math.sin(c.ang) * 0.3 * lado * c.s;
      m4.compose(v.set(C.x + c.x + dx + Math.sin(c.ang) * c.s * 0.505, arriba + alto * 0.62, C.z + c.z + dz + Math.cos(c.ang) * c.s * 0.505), q, sv.set(c.s, c.s, c.s));
      ventanas.setMatrixAt(k * 2 + (lado > 0 ? 1 : 0), m4);
    }
  });
  g.add(ventanas);
  // casas-bot: una cabeza de Cinnabot como casa (pantalla de ventana, orejitas y puerta)
  for (const c of casas.filter((c) => c.bot)) {
    const casa = crearBot(c.techo, c.s * 1.4);
    casa.visor.map = caritaFeliz();
    casa.grupo.position.set(C.x + c.x, arriba - 0.25 * c.s * 1.4, C.z + c.z);
    casa.grupo.rotation.y = c.ang;
    sombra(casa.grupo);
    g.add(casa.grupo);
    const puerta = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.18, 4, 8), mat(0xffffff));
    puerta.position.set(0, 0.42, 0.24);
    casa.grupo.add(puerta);
  }

  /* ---- árboles de algodón, faroles y flores ---- */
  const geoCopa = new THREE.IcosahedronGeometry(1, 1);
  const geoTronco = new THREE.CylinderGeometry(0.12, 0.18, 1.6, 6).translate(0, 0.8, 0);
  const arboles: { x: number; z: number; s: number }[] = [];
  for (let k = 0; k < 600 && arboles.length < 90; k++) {
    const a = rnd() * Math.PI * 2,
      d = 16 + Math.sqrt(rnd()) * (RADIO - 18);
    const x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    if (!libre(x, z, 1.4)) continue;
    ocupado.push([x, z, 1.4]);
    arboles.push({ x, z, s: 1 + rnd() * 0.9 });
  }
  const troncos = new THREE.InstancedMesh(geoTronco, mat(0xd8b89a), arboles.length);
  const copas = new THREE.InstancedMesh(geoCopa, mat(0xffffff, { rugosidad: 0.8 }), arboles.length * 2);
  arboles.forEach((a, k) => {
    m4.compose(v.set(C.x + a.x, arriba, C.z + a.z), q.identity(), sv.setScalar(a.s));
    troncos.setMatrixAt(k, m4);
    m4.compose(v.set(C.x + a.x, arriba + 2.2 * a.s, C.z + a.z), q, sv.setScalar(1.25 * a.s));
    copas.setMatrixAt(k * 2, m4);
    m4.compose(v.set(C.x + a.x + 0.6 * a.s, arriba + 1.8 * a.s, C.z + a.z + 0.3 * a.s), q, sv.setScalar(0.85 * a.s));
    copas.setMatrixAt(k * 2 + 1, m4);
    const c = PASTEL[k % PASTEL.length];
    copas.setColorAt(k * 2, col.set(c));
    copas.setColorAt(k * 2 + 1, col.set(c).offsetHSL(0, 0, 0.05));
  });
  for (const m of [troncos, copas]) {
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const geoPalo = new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6).translate(0, 1.3, 0);
  const geoLuz = new THREE.SphereGeometry(0.32, 12, 8).translate(0, 2.75, 0);
  const faroles: THREE.Vector3[] = [];
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    faroles.push(new THREE.Vector3(C.x + Math.cos(a) * 16.3, arriba, C.z + Math.sin(a) * 16.3));
  }
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    faroles.push(new THREE.Vector3(C.x + Math.cos(a) * 42, arriba, C.z + Math.sin(a) * 42));
  }
  const palos = new THREE.InstancedMesh(geoPalo, mat(0xffffff), faroles.length);
  const luces = new THREE.InstancedMesh(geoLuz, brilla(0xffd8f0, 1.5), faroles.length);
  faroles.forEach((p, k) => {
    m4.compose(p, q.identity(), sv.setScalar(1));
    palos.setMatrixAt(k, m4);
    luces.setMatrixAt(k, m4);
  });
  palos.castShadow = true;
  g.add(palos, luces);

  /* ---- arcoíris sobre la ciudad ---- */
  [0xff5a7a, 0xff9a3a, 0xffe04a, 0x5ad87a, 0x4ab8ff, 0x7a6aff, 0xc86aff].forEach((c, j) => {
    const a = new THREE.Mesh(new THREE.TorusGeometry(52 - j * 1.4, 0.7, 8, 96, Math.PI), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, transparent: true, opacity: 0.8, depthWrite: false }));
    a.position.set(C.x, arriba - 2, C.z - 8);
    a.rotation.y = 0.2;
    g.add(a);
  });

  /* ---- cascadas por la orilla ---- */
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.6;
    const largo = 160;
    const geo = new THREE.PlaneGeometry(5, largo, 1, 20).translate(0, -largo / 2, 0);
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { tiempo: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float tiempo; varying vec2 vUv;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          void main(){ float r = h(vec2(floor(vUv.x * 10.0), 1.0));
            float b = fract(vUv.y * 8.0 + tiempo * (1.0 + r * 0.6) + r);
            vec3 c = mix(vec3(0.62, 0.86, 1.0), vec3(1.0), smoothstep(0.6, 1.0, b) * 0.7);
            float a = (0.7 + 0.3 * r) * smoothstep(0.0, 0.6, vUv.y) * (1.0 - smoothstep(0.35, 0.5, abs(vUv.x - 0.5)));
            gl_FragColor = vec4(c, a); }`,
      }),
    );
    m.position.set(C.x + Math.cos(a) * (RADIO + 1.5), arriba, C.z + Math.sin(a) * (RADIO + 1.5));
    m.rotation.y = -a + Math.PI / 2;
    g.add(m);
    animar.push((t) => ((m.material as THREE.ShaderMaterial).uniforms.tiempo.value = t));
  }

  /* ---- islitas alrededor, con casitas ---- */
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const r = 7 + rnd() * 5;
    const is = islita(r, 0xbdf0cc, k * 13 + 5, r * 1.3);
    const d = RADIO + 22 + rnd() * 20;
    const y0 = C.y + (rnd() - 0.3) * 30;
    is.position.set(C.x + Math.cos(a) * d, y0, C.z + Math.sin(a) * d);
    const casita = crearBot(PASTEL[k % PASTEL.length], r * 0.5);
    casita.visor.map = caritaFeliz();
    casita.grupo.position.y = 0.4 - 0.25 * r * 0.5;
    is.add(casita.grupo);
    sombra(is);
    g.add(is);
    animar.push((t) => (is.position.y = y0 + Math.sin(t * 0.4 + k) * 1.2));
  }

  /* ---- animalitos robot ---- */
  const bichos: { o: THREE.Group; patas: THREE.Object3D[]; r: number; a0: number; v: number; cx: number; cz: number; salta: number }[] = [];
  const tipos = ["gato", "conejo", "perro"] as const;
  for (let k = 0; k < 24; k++) {
    const tipo = tipos[k % 3];
    const o = animalito(tipo, PASTEL[(k * 2) % PASTEL.length]);
    o.cuerpo.scale.setScalar(2.2 + rnd() * 0.6);
    sombra(o.cuerpo);
    g.add(o.cuerpo);
    // pasean en círculos por la plaza o por la calle de afuera
    const enPlaza = k < 10;
    bichos.push({
      o: o.cuerpo,
      patas: o.patas,
      r: enPlaza ? 9 + rnd() * 4 : 39.5 + (rnd() - 0.5) * 1.6,
      a0: rnd() * Math.PI * 2,
      v: (0.08 + rnd() * 0.08) * (enPlaza ? 1.6 : 1) * (rnd() < 0.5 ? 1 : -1),
      cx: C.x,
      cz: C.z,
      salta: tipo === "conejo" ? 1 : 0,
    });
  }
  // pajaritos robot que vuelan en ronda sobre la ciudad
  const pajaros: { o: THREE.Group; alas: THREE.Object3D[]; r: number; v: number; y: number; f: number }[] = [];
  for (let k = 0; k < 10; k++) {
    const p = pajarito(PASTEL[k % PASTEL.length]);
    p.cuerpo.scale.setScalar(2.4);
    sombra(p.cuerpo);
    g.add(p.cuerpo);
    pajaros.push({ o: p.cuerpo, alas: p.alas, r: 20 + rnd() * 40, v: 0.15 + rnd() * 0.15, y: arriba + 14 + rnd() * 16, f: rnd() * 6 });
  }
  animar.push((t) => {
    for (const b of bichos) {
      const a = b.a0 + t * b.v;
      const brinco = b.salta ? Math.abs(Math.sin(t * 6 + b.a0)) * 1.2 : Math.abs(Math.sin(t * 9 + b.a0)) * 0.12;
      b.o.position.set(b.cx + Math.cos(a) * b.r, arriba + 0.15 + brinco, b.cz + Math.sin(a) * b.r);
      b.o.rotation.y = -a + (b.v > 0 ? Math.PI : 0);
      b.patas.forEach((p, k) => (p.rotation.x = Math.sin(t * 9 + k * Math.PI) * 0.6));
    }
    for (const p of pajaros) {
      const a = t * p.v + p.f;
      p.o.position.set(C.x + Math.cos(a) * p.r, p.y + Math.sin(t * 2 + p.f) * 1.5, C.z + Math.sin(a) * p.r);
      p.o.rotation.y = -a;
      p.alas[0].rotation.z = Math.sin(t * 10 + p.f) * 0.7;
      p.alas[1].rotation.z = -Math.sin(t * 10 + p.f) * 0.7;
    }
    estatua.grupo.rotation.y = Math.sin(t * 0.5) * 0.15;
  });
  sombra(base);
  for (const m of [plaza, pedestal]) m.receiveShadow = m.castShadow = true;

  /* ---- las nubes que la tapan (se abren al llegar) ---- */
  const nubes: { o: THREE.Mesh; base: THREE.Vector3; dir: THREE.Vector3; mat: THREE.MeshStandardMaterial }[] = [];
  const bola = new THREE.IcosahedronGeometry(1, 2);
  for (let k = 0; k < 70; k++) {
    // un anillo alrededor y una cortina por delante (del lado de donde llega la cámara)
    const cortina = k < 30;
    const a = cortina ? Math.PI / 2 + (rnd() - 0.5) * 2.2 : rnd() * Math.PI * 2;
    const d = cortina ? 70 + rnd() * 80 : RADIO + 5 + rnd() * 40;
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xeef2ff, emissiveIntensity: 0.35, transparent: true, opacity: 1 });
    const n = new THREE.Mesh(bola, m);
    const r = 14 + rnd() * 18;
    n.scale.set(r, r * 0.6, r);
    const pos = new THREE.Vector3(C.x + Math.cos(a) * d, C.y + (rnd() - 0.4) * 30 + (cortina ? 10 : 0), C.z + Math.sin(a) * d);
    n.position.copy(pos);
    g.add(n);
    const dir = new THREE.Vector3(Math.cos(a), 0.15, Math.sin(a));
    if (cortina) dir.set(pos.x - C.x >= 0 ? 1 : -1, 0.2, 0.3);
    nubes.push({ o: n, base: pos, dir: dir.normalize(), mat: m });
  }
  let revelado = -1;
  return {
    grupo: g,
    vista: { pos: new THREE.Vector3(C.x, C.y + 75, C.z + 205), mira: new THREE.Vector3(C.x, C.y - 6, C.z - 5) },
    revelar(p: number) {
      if (Math.abs(p - revelado) < 0.001) return;
      revelado = p;
      const e = p * p * (3 - 2 * p);
      for (const n of nubes) {
        n.o.position.copy(n.base).addScaledVector(n.dir, e * 190);
        n.mat.opacity = 1 - Math.max(0, (e - 0.35) / 0.65);
        n.o.visible = n.mat.opacity > 0.01;
      }
    },
  };
}

/** Un animalito robot como Cinnabot: cuerpo redondo, cabeza con pantalla y carita, orejas según el animal. */
function animalito(tipo: "gato" | "conejo" | "perro", color: number) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const acento = new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
  const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10).scale(1, 0.85, 1.3), m);
  cuerpo.position.y = 0.32;
  const cabeza = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.36, 2, 2, 2), m);
  cabeza.position.set(0, 0.62, 0.3);
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.22), new THREE.MeshBasicMaterial({ map: caritaFeliz() }));
  pantalla.position.set(0, 0.62, 0.485);
  g.add(cuerpo, cabeza, pantalla);
  // orejas
  for (const lado of [-1, 1]) {
    let oreja: THREE.Mesh;
    if (tipo === "gato") {
      oreja = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4), acento);
      oreja.position.set(lado * 0.15, 0.86, 0.3);
    } else if (tipo === "conejo") {
      oreja = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.3, 4, 8), acento);
      oreja.position.set(lado * 0.1, 0.98, 0.26);
      oreja.rotation.z = lado * -0.15;
    } else {
      oreja = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.18, 4, 8), acento);
      oreja.position.set(lado * 0.27, 0.6, 0.3);
      oreja.rotation.z = lado * 0.4;
    }
    g.add(oreja);
  }
  // cola
  const cola = tipo === "conejo" ? new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), acento) : new THREE.Mesh(new THREE.CapsuleGeometry(0.04, tipo === "gato" ? 0.35 : 0.18, 4, 6), acento);
  cola.position.set(0, tipo === "gato" ? 0.55 : 0.42, -0.38);
  if (tipo !== "conejo") cola.rotation.x = tipo === "gato" ? -0.5 : -0.9;
  g.add(cola);
  // patitas
  const patas: THREE.Object3D[] = [];
  for (const [x, z] of [
    [0.13, 0.18],
    [-0.13, 0.18],
    [0.13, -0.2],
    [-0.13, -0.2],
  ]) {
    const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.1, 4, 6).translate(0, -0.08, 0), acento);
    p.position.set(x, 0.17, z);
    g.add(p);
    patas.push(p);
  }
  return { cuerpo: g, patas };
}

/** Pajarito robot: bolita con pantalla, alitas de color y colita. */
function pajarito(color: number) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const acento = new THREE.MeshStandardMaterial({ color, roughness: 0.45, side: THREE.DoubleSide });
  const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), m);
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.16), new THREE.MeshBasicMaterial({ map: caritaFeliz() }));
  pantalla.position.set(0, 0.06, 0.29);
  const pico = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 5).rotateX(Math.PI / 2), acento);
  pico.position.set(0, -0.06, 0.34);
  g.add(cuerpo, pantalla, pico);
  const alas: THREE.Object3D[] = [];
  for (const lado of [-1, 1]) {
    const ala = new THREE.Group();
    const pluma = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.28).rotateX(-Math.PI / 2).translate(lado * 0.3, 0, 0), acento);
    ala.add(pluma);
    ala.position.set(lado * 0.2, 0.05, 0);
    g.add(ala);
    alas.push(ala);
  }
  return { cuerpo: g, alas };
}
