/**
 * Cinnaria: la isla-ciudad de Cinnabot, muy arriba del mapa, entre las nubes. Normalmente no se ve (está
 * encima de la cámara); el botón «Cinnaria» del mapa sube la cámara hasta ella y, mientras sube, las nubes
 * que la tapan se abren.
 *
 * La isla no es pareja: tiene una isla grande, un lóbulo más bajo con un lago, y dos terrazas altas unidas
 * por escaleras.
 *  - Arriba, en la terraza grande, está el palacio: la Torre Cinnabot (rematada por su cabeza con la carita
 *    encendida), agujas de alturas distintas y una cúpula. Encima flota el CRISTAL DE CINNARIA (el poder
 *    oculto), que gira y brilla con cristalitos en órbita.
 *  - Abajo hay una plaza con la estatua gigante de Cinnabot y una fuente, calles que serpentean y unas 130
 *    casitas blancas con techos pastel, torrecitas y casas-bot (cabezas de Cinnabot), árboles de algodón y
 *    faroles. La terraza chica tiene un jardín con glorieta.
 *  - Por debajo cuelgan cristales pastel; caen cascadas por las orillas y desde las terrazas.
 *  - Alrededor:
 *    - islitas a distintas alturas, algunas unidas con puentes colgantes;
 *    - dirigibles con carita y globos;
 *    - un mar de nubes abajo, nubes enormes al fondo y neblina que pasa;
 *    - chispitas que suben.
 *  - Animales: gatitos, conejitos y perritos robot que pasean, una bandada de pajaritos que vuela junta,
 *    mariposas, ballenitas pastel y medusas que brillan.
 * La gente de la ciudad no está (el Barón Granizo se la llevó); lo de adentro viene después.
 */
import * as THREE from "three";
import { fbm, h2 } from "./mapaIsla";
import { islita } from "./mapaDecor";
import { caritaFeliz, crearBot } from "./objetos";
import { alfombraNubes, nube, type FormaNube } from "./nubesBonitas";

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
  /** Para la cinemática: dónde está cada cosa (en coordenadas del mundo). */
  lugares: {
    /** Centro de la plaza, sobre el piso. */
    plaza: THREE.Vector3;
    /** El Cristal de Cinnaria (su grupo: gira y sube y baja solo). */
    cristal: THREE.Object3D;
    /** Un punto de la orilla de la isla grande, hacia el ángulo `a` (radianes, desde el centro). */
    borde(a: number): THREE.Vector3;
    /**
     * Para entrar caminando (visitaCinnaria.ts), en coordenadas relativas al centro (x, z) y a la tapa de la
     * isla grande (y): lo que tiene volumen (casas, torres, árboles, estatua, fuente), las calles y las escaleras.
     */
    solidos: { x: number; z: number; r: number; y: number; alto: number; /** Si es un árbol: su tamaño (la copa). */ copa?: number }[];
    calles: { pts: THREE.Vector2[]; ancho: number }[];
    escaleras: { desde: THREE.Vector2; hacia: THREE.Vector2; sube: number; ancho: number }[];
  };
  /** Los animalitos que pasean (los ocho primeros dan vueltas en la plaza). */
  bichos: THREE.Object3D[];
  /** Las mariposas (para entrar caminando se esconden: a esa escala serían enormes). */
  mariposas: THREE.Object3D[];
  /** 0 = colores de siempre … 1 = la ciudad gris (cuando le roban el Cristal). */
  apagar(k: number): void;
}

const PASTEL = [0xff9ec8, 0x8ec8ff, 0xc0a0ff, 0x9fe8c8, 0xffe08a];
const PASTO = 0xbdf0cc;

/* ---- el terreno: isla grande, lóbulo bajo y dos terrazas (en coordenadas relativas al centro) ---- */
const LOBULO = { x: 52, z: 30, r: 36, baja: 7 };
const TERRAZAS = [
  { x: -24, z: -26, r: 27, alto: 11 }, // la del palacio
  { x: 30, z: -36, r: 15, alto: 5 }, // la del jardín
];
const PLAZA = { x: 6, z: 20, r: 12 };
/** La forma de Cinnaria (para entrar caminando: visitaCinnaria.ts). */
export const FORMA_CINNARIA = {
  radio: RADIO,
  lobulo: LOBULO,
  terrazas: TERRAZAS,
  plaza: PLAZA,
  /** Semillas del borde ondulado de la isla grande y del lóbulo (ver `islita`). */
  semillaIsla: 99,
  semillaLobulo: 41,
};
/** Borde ondulado (igual para el lado y la tapa de cada terraza). */
const ondaBorde = (a: number, semilla: number) => 1 + (fbm(Math.cos(a) * 1.3 + semilla, Math.sin(a) * 1.3 + semilla * 0.7, 3) - 0.5) * 0.22;
function enTerraza(x: number, z: number) {
  for (const t of TERRAZAS) {
    const a = Math.atan2(z - t.z, x - t.x);
    if (Math.hypot(x - t.x, z - t.z) < t.r * ondaBorde(a, t.r)) return t;
  }
  return null;
}
/** Altura del suelo (relativa a la tapa de la isla grande) y si ahí hay suelo. */
function suelo(x: number, z: number): number | null {
  const t = enTerraza(x, z);
  if (t) return t.alto;
  if (Math.hypot(x, z) < RADIO - 3) return 0;
  if (Math.hypot(x - LOBULO.x, z - LOBULO.z) < LOBULO.r - 3) return -LOBULO.baja;
  return null;
}

export { ondaBorde, enTerraza };

export function crearCinnaria(animar: Animar): Cinnaria {
  const g = new THREE.Group();
  let s = 777;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const C = CINNARIA;
  const arriba = C.y + 0.4;
  const P = (x: number, z: number, dy = 0) => new THREE.Vector3(C.x + x, arriba + (suelo(x, z) ?? 0) + dy, C.z + z);
  const sombra = (o: THREE.Object3D) => o.traverse((m) => ((m as THREE.Mesh).castShadow = (m as THREE.Mesh).receiveShadow = true));
  const mat = (c: number, o: { emisivo?: number; brillo?: number; rugosidad?: number; metal?: number } = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.rugosidad ?? 0.55, metalness: o.metal ?? 0, emissive: o.emisivo ?? 0, emissiveIntensity: o.brillo ?? 1 });
  const blanco = mat(0xfffaf6);
  const brilla = (c: number, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  const ocupado: [number, number, number][] = [];
  const libre = (x: number, z: number, r: number) => suelo(x, z) !== null && !ocupado.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < r + or);
  const reservar = (x: number, z: number, r: number) => ocupado.push([x, z, r]);
  // lo que tiene volumen, las calles y las escaleras (para entrar caminando; no cambia lo que se dibuja)
  const solidos: { x: number; z: number; r: number; y: number; alto: number; copa?: number }[] = [];
  const solido = (x: number, z: number, r: number, alto: number, y = suelo(x, z) ?? 0) => solidos.push({ x, z, r, y, alto });
  const escaleras: { desde: THREE.Vector2; hacia: THREE.Vector2; sube: number; ancho: number }[] = [];

  /* ---- la isla grande y el lóbulo ---- */
  const base = islita(RADIO, PASTO, 99, RADIO * 1.25);
  base.position.copy(C);
  g.add(base);
  const lob = islita(LOBULO.r, PASTO, 41, LOBULO.r * 1.2);
  lob.position.set(C.x + LOBULO.x, C.y - LOBULO.baja, C.z + LOBULO.z);
  g.add(lob);
  // terrazas: paredes de roca en capas y tapa de pasto
  const ESTRATOS = [0xf6dcd4, 0xffeede, 0xe8c8d8, 0xf0dcf0, 0xd8c0e0].map((c) => new THREE.Color(c));
  TERRAZAS.forEach((t, k) => {
    const lado = new THREE.CylinderGeometry(t.r, t.r * 1.06, t.alto + 0.6, 64, 6, true);
    const p = lado.getAttribute("position");
    const col: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const o = ondaBorde(a, t.r) * (1 + (h2(Math.round(a * 20), Math.round(p.getY(i) * 3) + k) - 0.5) * 0.04);
      p.setX(i, p.getX(i) * o);
      p.setZ(i, p.getZ(i) * o);
      c.copy(ESTRATOS[Math.floor(p.getY(i) * 0.7 + 10 + k) % 5]);
      col.push(c.r, c.g, c.b);
    }
    lado.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    lado.computeVertexNormals();
    const pared = new THREE.Mesh(lado, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
    pared.position.set(C.x + t.x, arriba + t.alto / 2 - 0.3, C.z + t.z);
    const tapaGeo = new THREE.CircleGeometry(t.r, 64).rotateX(-Math.PI / 2);
    const pt = tapaGeo.getAttribute("position");
    for (let i = 0; i < pt.count; i++) {
      const a = Math.atan2(pt.getZ(i), pt.getX(i));
      const o = ondaBorde(a, t.r);
      pt.setX(i, pt.getX(i) * o);
      pt.setZ(i, pt.getZ(i) * o);
    }
    tapaGeo.computeVertexNormals();
    const tapa = new THREE.Mesh(tapaGeo, mat(PASTO, { rugosidad: 0.85 }));
    tapa.position.set(C.x + t.x, arriba + t.alto, C.z + t.z);
    sombra(pared);
    sombra(tapa);
    g.add(pared, tapa);
  });
  // escaleras: de la plaza a la terraza del palacio, a la del jardín y bajando al lóbulo
  const piedra = mat(0xf4eef8, { rugosidad: 0.8 });
  const escalera = (desde: THREE.Vector2, hacia: THREE.Vector2, sube: number, ancho: number) => {
    escaleras.push({ desde, hacia, sube, ancho });
    const n = Math.max(4, Math.round(Math.abs(sube) * 1.4));
    const dir = hacia.clone().sub(desde);
    const ang = Math.atan2(dir.x, dir.y);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n;
      const x = desde.x + dir.x * f,
        z = desde.y + dir.y * f;
      const peldano = new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.5, dir.length() / n + 0.2), piedra);
      peldano.position.set(C.x + x, arriba + sube * f - 0.1 + (sube < 0 ? 0 : 0), C.z + z);
      peldano.rotation.y = ang;
      peldano.castShadow = peldano.receiveShadow = true;
      g.add(peldano);
      reservar(x, z, ancho * 0.7);
    }
  };
  escalera(new THREE.Vector2(-6, 2), new THREE.Vector2(-13, -6), 11, 5);
  escalera(new THREE.Vector2(22, -14), new THREE.Vector2(26, -23), 5, 4);
  escalera(new THREE.Vector2(36, 18), new THREE.Vector2(46, 24), -7, 4.5);

  /* ---- calles que serpentean ---- */
  const calles: THREE.Vector2[][] = [];
  const anchos: number[] = [];
  const calle = (pts: [number, number][], ancho: number, dy = 0) => {
    const curva = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const muestras = curva.getSpacedPoints(Math.max(20, Math.round(curva.getLength() / 1.5)));
    calles.push(muestras.map((p) => new THREE.Vector2(p.x, p.z)));
    anchos.push(ancho);
    const pos: number[] = [],
      ind: number[] = [];
    muestras.forEach((p, k) => {
      const a = muestras[Math.max(0, k - 1)],
        b = muestras[Math.min(muestras.length - 1, k + 1)];
      const d = new THREE.Vector2(b.x - a.x, b.z - a.z).normalize();
      const y = arriba + (suelo(p.x, p.z) ?? 0) + dy + 0.06;
      pos.push(C.x + p.x - d.y * ancho, y, C.z + p.z + d.x * ancho, C.x + p.x + d.y * ancho, y, C.z + p.z - d.x * ancho);
      if (k > 0) ind.push((k - 1) * 2, k * 2, (k - 1) * 2 + 1, (k - 1) * 2 + 1, k * 2, k * 2 + 1);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(ind);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat(0xfffcf8, { rugosidad: 0.9 }));
    m.receiveShadow = true;
    g.add(m);
  };
  calle(
    [
      [PLAZA.x, PLAZA.z],
      [-2, 8],
      [-6, 2],
    ],
    1.6,
  );
  calle(
    [
      [PLAZA.x + 10, PLAZA.z - 4],
      [20, 4],
      [22, -14],
    ],
    1.4,
  );
  calle(
    [
      [PLAZA.x + 10, PLAZA.z + 4],
      [26, 22],
      [36, 18],
    ],
    1.4,
  );
  calle(
    [
      [PLAZA.x - 11, PLAZA.z + 3],
      [-20, 30],
      [-38, 32],
      [-52, 18],
      [-58, 0],
      [-50, -10],
    ],
    1.3,
  );
  calle(
    [
      [PLAZA.x - 2, PLAZA.z + 12],
      [0, 44],
      [-14, 56],
    ],
    1.2,
  );
  calle(
    [
      [46, 24],
      [56, 32],
      [52, 46],
      [40, 52],
    ],
    1.2,
  );
  calle(
    [
      [-13, -6],
      [-20, -14],
      [-24, -26],
    ],
    1.4,
  );
  const cercaDeCalle = (x: number, z: number, d: number) => calles.some((c) => c.some((p) => Math.hypot(p.x - x, p.y - z) < d));

  /* ---- la plaza con la estatua y la fuente ---- */
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(PLAZA.r, PLAZA.r + 0.5, 0.5, 48), piedra);
  plaza.position.copy(P(PLAZA.x, PLAZA.z, 0.05));
  g.add(plaza);
  reservar(PLAZA.x, PLAZA.z, PLAZA.r + 1);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 2.4, 24), mat(0xe8e0f4));
  pedestal.position.copy(P(PLAZA.x - 3, PLAZA.z - 2, 1.3));
  g.add(pedestal);
  solido(PLAZA.x - 3, PLAZA.z - 2, 3, 2.5 + 7, 0.3);
  const estatua = crearBot(0xffffff, 7);
  estatua.visor.map = caritaFeliz();
  estatua.grupo.position.copy(P(PLAZA.x - 3, PLAZA.z - 2, 2.5));
  estatua.grupo.rotation.y = 0.7;
  g.add(estatua.grupo);
  const fuente = new THREE.Group();
  const taza = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 0.9, 32, 1, true), mat(0xffffff));
  taza.material.side = THREE.DoubleSide;
  const agua = new THREE.Mesh(new THREE.CircleGeometry(2.9, 32).rotateX(-Math.PI / 2), mat(0x8fd8ff, { emisivo: 0x4ab8ff, brillo: 0.3, rugosidad: 0.1 }));
  agua.position.y = 0.3;
  const chorro = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.6, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xc8f0ff, transparent: true, opacity: 0.7, emissive: 0x8fd8ff, emissiveIntensity: 0.3 }));
  fuente.add(taza, agua, chorro);
  fuente.position.copy(P(PLAZA.x + 5, PLAZA.z + 4, 0.5));
  g.add(fuente);
  solido(PLAZA.x + 5, PLAZA.z + 4, 3.3, 1.3, 0.3);

  /* ---- el palacio en la terraza alta ---- */
  const T0 = TERRAZAS[0];
  const cristal = new THREE.Group();
  {
    const torre = new THREE.Group();
    const pisos = [
      [7, 13],
      [6, 11],
      [5, 10],
      [4.2, 9],
    ];
    let y = 0;
    pisos.forEach(([r, h], k) => {
      const piso = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 32), blanco);
      piso.position.y = y + h / 2;
      const anillo = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, 0.4, 8, 40), mat(PASTEL[k]));
      anillo.rotation.x = Math.PI / 2;
      anillo.position.y = y + h;
      torre.add(piso, anillo);
      for (let w = 0; w < 10; w++) {
        const a = (w / 10) * Math.PI * 2 + k;
        const v = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14), brilla(0xffe6a8, 1.3));
        v.position.set(Math.cos(a) * r * 0.97, y + h * 0.55, Math.sin(a) * r * 0.97);
        v.lookAt(Math.cos(a) * r * 2, y + h * 0.55, Math.sin(a) * r * 2);
        torre.add(v);
      }
      y += h;
    });
    const cabeza = crearBot(0xffffff, 15);
    cabeza.visor.map = caritaFeliz();
    cabeza.grupo.position.y = y - 6.5;
    cabeza.grupo.rotation.y = 0.8;
    torre.add(cabeza.grupo);
    torre.position.copy(P(T0.x - 4, T0.z - 4));
    sombra(torre);
    g.add(torre);
    reservar(T0.x - 4, T0.z - 4, 9);
    solido(T0.x - 4, T0.z - 4, 7, y);
    // agujas de alturas distintas alrededor, y una cúpula grande
    const agujas: [number, number, number, number, number][] = [
      [T0.x + 9, T0.z - 10, 3, 26, 0],
      [T0.x - 16, T0.z + 4, 2.6, 22, 1],
      [T0.x + 12, T0.z + 6, 2.2, 17, 2],
      [T0.x - 10, T0.z - 17, 2, 14, 3],
      [T0.x + 3, T0.z + 14, 1.8, 12, 4],
      [T0.x - 19, T0.z - 8, 1.6, 10, 0],
    ];
    for (const [x, z, r, h, c] of agujas) {
      const a = new THREE.Group();
      const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 24), blanco);
      cuerpo.position.y = h / 2;
      const balcon = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, 0.25, 6, 28), mat(PASTEL[(c + 2) % 5]));
      balcon.rotation.x = Math.PI / 2;
      balcon.position.y = h * 0.7;
      const techo = rnd() < 0.5 ? new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, r * 3.2, 24), mat(PASTEL[c], { rugosidad: 0.35 })) : new THREE.Mesh(new THREE.SphereGeometry(r * 1.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(PASTEL[c], { rugosidad: 0.35 }));
      techo.position.y = h + (techo.geometry.type === "ConeGeometry" ? r * 1.6 : 0);
      const punta = new THREE.Mesh(new THREE.SphereGeometry(r * 0.25, 10, 8), mat(0xffd04a, { metal: 0.4, rugosidad: 0.3 }));
      punta.position.y = h + (techo.geometry.type === "ConeGeometry" ? r * 3.25 : r * 1.2);
      a.add(cuerpo, balcon, techo, punta);
      for (let w = 0; w < 4; w++) {
        const ang = (w / 4) * Math.PI * 2 + c;
        const v = new THREE.Mesh(new THREE.CircleGeometry(0.4, 12), brilla(0xffe6a8, 1.2));
        v.position.set(Math.cos(ang) * r * 0.93, h * 0.5, Math.sin(ang) * r * 0.93);
        v.lookAt(Math.cos(ang) * r * 2, h * 0.5, Math.sin(ang) * r * 2);
        a.add(v);
      }
      a.position.copy(P(x, z));
      sombra(a);
      g.add(a);
      reservar(x, z, r + 1.5);
      solido(x, z, r, h);
    }
    const cupula = new THREE.Group();
    const sala = new THREE.Mesh(new THREE.CylinderGeometry(8, 8.5, 6, 40), blanco);
    sala.position.y = 3;
    const domo = new THREE.Mesh(new THREE.SphereGeometry(8.2, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffb8d8, { rugosidad: 0.3 }));
    domo.position.y = 6;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 6, 10), mat(0xffffff));
      col.position.set(Math.cos(a) * 8.7, 3, Math.sin(a) * 8.7);
      cupula.add(col);
    }
    cupula.add(sala, domo);
    cupula.position.copy(P(T0.x + 6, T0.z + 8));
    sombra(cupula);
    g.add(cupula);
    reservar(T0.x + 6, T0.z + 8, 10);
    solido(T0.x + 6, T0.z + 8, 8.7, 14);
    // el Cristal de Cinnaria flota encima de la torre: gira, brilla y tiene cristalitos en órbita
    const cuerpoCristal = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0).scale(5, 10, 5), new THREE.MeshStandardMaterial({ color: 0xffd8f4, emissive: 0xff8ad8, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.2, flatShading: true }));
    const halo = new THREE.Mesh(new THREE.TorusGeometry(11, 0.35, 8, 80), brilla(0xffe0ff, 1.4));
    halo.rotation.x = Math.PI / 2.4;
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(14, 0.2, 8, 80), brilla(0xbfe8ff, 1.3));
    halo2.rotation.x = Math.PI / 1.8;
    cristal.add(cuerpoCristal, halo, halo2);
    const orbita: THREE.Mesh[] = [];
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0).scale(0.9, 1.8, 0.9), new THREE.MeshStandardMaterial({ color: PASTEL[k % 5], emissive: PASTEL[k % 5], emissiveIntensity: 0.8, flatShading: true }));
      cristal.add(m);
      orbita.push(m);
    }
    const luz = new THREE.PointLight(0xffb8f0, 900, 120, 1.6);
    cristal.add(luz);
    const yCristal = torre.position.y + y + 16;
    cristal.position.set(torre.position.x, yCristal, torre.position.z);
    g.add(cristal);
    animar.push((t) => {
      cuerpoCristal.rotation.y = t * 0.6;
      cristal.position.y = yCristal + Math.sin(t * 0.8) * 2;
      halo.rotation.z = t * 0.3;
      halo2.rotation.z = -t * 0.2;
      orbita.forEach((m, k) => {
        const a = t * (0.6 + k * 0.05) + (k / 7) * Math.PI * 2;
        m.position.set(Math.cos(a) * 16, Math.sin(a * 2 + k) * 3, Math.sin(a) * 16);
        m.rotation.y = t * 2 + k;
      });
      luz.intensity = 800 + Math.sin(t * 2) * 150;
      cabeza.grupo.rotation.y = 0.8 + Math.sin(t * 0.4) * 0.25;
    });
  }

  /* ---- el jardín de la terraza chica: glorieta, laguna y árboles ---- */
  const T1 = TERRAZAS[1];
  {
    const glorieta = new THREE.Group();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4, 8), mat(0xffffff));
      col.position.set(Math.cos(a) * 3.4, 2, Math.sin(a) * 3.4);
      glorieta.add(col);
    }
    const techo = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc0a0ff, { rugosidad: 0.35 }));
    techo.position.y = 4;
    const piso = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.3, 24), piedra);
    glorieta.add(techo, piso);
    glorieta.position.copy(P(T1.x + 3, T1.z - 2));
    sombra(glorieta);
    g.add(glorieta);
    reservar(T1.x + 3, T1.z - 2, 5);
  }
  // lago del lóbulo con su puente
  {
    const lx = LOBULO.x + 6,
      lz = LOBULO.z + 6;
    const lago = new THREE.Mesh(new THREE.CircleGeometry(11, 40).rotateX(-Math.PI / 2), mat(0x8fd8ff, { emisivo: 0x4aa8ff, brillo: 0.25, rugosidad: 0.1 }));
    lago.position.copy(P(lx, lz, 0.08));
    g.add(lago);
    reservar(lx, lz, 12);
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-12, 0, 0), new THREE.Vector3(0, 4, 0), new THREE.Vector3(12, 0, 0));
    const puente = new THREE.Group();
    for (let k = 0; k <= 14; k++) {
      const p = curva.getPoint(k / 14);
      const tabla = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 2.4), mat(0xffb8d8));
      tabla.position.copy(p);
      const tg = curva.getTangent(k / 14);
      tabla.rotation.z = Math.atan2(tg.y, tg.x);
      puente.add(tabla);
    }
    for (const z of [-1.2, 1.2]) puente.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 30, 0.1, 5).translate(0, 0.9, z), mat(0xffffff)));
    puente.position.copy(P(lx, lz, 0.1));
    puente.rotation.y = 0.5;
    sombra(puente);
    g.add(puente);
  }

  /* ---- casitas, torrecitas y casas-bot (repartidas sin orden) ---- */
  const geoMuro = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const geoTecho = new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.8, 1.05);
  const geoPuerta = new THREE.CapsuleGeometry(0.14, 0.22, 4, 8).translate(0, 0.25, 0.505);
  const geoVentana = new THREE.CircleGeometry(0.12, 12);
  const casas: { x: number; z: number; y: number; ang: number; s: number; alto: number; tipo: number; techo: number }[] = [];
  for (let k = 0; k < 3000 && casas.length < 135; k++) {
    const x = (rnd() * 2 - 1) * 95,
      z = (rnd() * 2 - 1) * 85;
    const sz = 2.6 + rnd() * 2.4;
    if (!libre(x, z, sz * 0.75) || cercaDeCalle(x, z, 2.4 + sz * 0.5)) continue;
    const y = suelo(x, z)!;
    if (suelo(x + sz, z) !== y || suelo(x - sz, z) !== y || suelo(x, z + sz) !== y || suelo(x, z - sz) !== y) continue;
    reservar(x, z, sz * 0.75);
    // miran hacia la calle más cercana (o a la plaza)
    let mejor = 1e9,
      ang = 0;
    for (const c of calles)
      for (const p of c) {
        const d = Math.hypot(p.x - x, p.y - z);
        if (d < mejor) {
          mejor = d;
          ang = Math.atan2(p.x - x, p.y - z);
        }
      }
    const r = rnd();
    casas.push({ x, z, y, ang, s: sz, alto: sz * (0.8 + rnd() * 0.9), tipo: r < 0.22 ? 1 : r < 0.36 ? 2 : 0, techo: PASTEL[Math.floor(rnd() * PASTEL.length)] });
  }
  for (const c of casas) solido(c.x, c.z, c.s * (c.tipo === 2 ? 0.45 : 0.56), c.tipo === 2 ? c.alto * 1.8 + c.s : c.alto + c.s * 0.5, c.y);
  const normales = casas.filter((c) => c.tipo === 0);
  const ARRIBA = new THREE.Vector3(0, 1, 0);
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    v = new THREE.Vector3(),
    sv = new THREE.Vector3(),
    col = new THREE.Color();
  const muros = new THREE.InstancedMesh(geoMuro, mat(0xffffff, { rugosidad: 0.7 }), normales.length);
  const techos = new THREE.InstancedMesh(geoTecho, mat(0xffffff, { rugosidad: 0.4 }), normales.length);
  const puertas = new THREE.InstancedMesh(geoPuerta, mat(0xffffff, { rugosidad: 0.5 }), normales.length);
  const ventanas = new THREE.InstancedMesh(geoVentana, brilla(0xffe6a8, 1.2), normales.length * 2);
  normales.forEach((c, k) => {
    q.setFromEuler(e.set(0, c.ang, 0));
    const pie = new THREE.Vector3(C.x + c.x, arriba + c.y, C.z + c.z);
    m4.compose(pie, q, sv.set(c.s, c.alto, c.s));
    muros.setMatrixAt(k, m4);
    m4.compose(pie, q, sv.set(c.s, c.s, c.s));
    puertas.setMatrixAt(k, m4);
    m4.compose(v.copy(pie).setY(pie.y + c.alto), q, sv.set(c.s, c.s, c.s));
    techos.setMatrixAt(k, m4);
    techos.setColorAt(k, col.set(c.techo));
    puertas.setColorAt(k, col.set(c.techo).offsetHSL(0, 0, -0.15));
    muros.setColorAt(k, col.set(k % 4 ? 0xfffaf6 : 0xf6eeff));
    for (const lado of [-1, 1]) {
      const dx = Math.cos(c.ang) * 0.3 * lado * c.s,
        dz = -Math.sin(c.ang) * 0.3 * lado * c.s;
      m4.compose(v.set(pie.x + dx + Math.sin(c.ang) * c.s * 0.505, pie.y + c.alto * 0.62, pie.z + dz + Math.cos(c.ang) * c.s * 0.505), q, sv.set(c.s, c.s, c.s));
      ventanas.setMatrixAt(k * 2 + (lado > 0 ? 1 : 0), m4);
    }
  });
  for (const m of [muros, techos, puertas]) {
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  g.add(ventanas);
  // torrecitas redondas con techo de cono
  for (const c of casas.filter((c) => c.tipo === 2)) {
    const t = new THREE.Group();
    const r = c.s * 0.42,
      h = c.alto * 1.8;
    const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, h, 20), blanco);
    cuerpo.position.y = h / 2;
    const techo = new THREE.Mesh(new THREE.ConeGeometry(r * 1.3, r * 2.6, 20), mat(c.techo, { rugosidad: 0.4 }));
    techo.position.y = h + r * 1.3;
    const v1 = new THREE.Mesh(new THREE.CircleGeometry(r * 0.3, 12), brilla(0xffe6a8, 1.2));
    v1.position.set(0, h * 0.65, r * 1.01);
    t.add(cuerpo, techo, v1);
    t.position.set(C.x + c.x, arriba + c.y, C.z + c.z);
    t.rotation.y = c.ang;
    sombra(t);
    g.add(t);
  }
  // casas-bot: una cabeza de Cinnabot como casa
  for (const c of casas.filter((c) => c.tipo === 1)) {
    const casa = crearBot(c.techo, c.s * 1.4);
    casa.visor.map = caritaFeliz();
    casa.grupo.position.set(C.x + c.x, arriba + c.y - 0.25 * c.s * 1.4, C.z + c.z);
    casa.grupo.rotation.y = c.ang;
    sombra(casa.grupo);
    g.add(casa.grupo);
  }

  /* ---- árboles de algodón y faroles ---- */
  const geoCopa = new THREE.IcosahedronGeometry(1, 1);
  const geoTronco = new THREE.CylinderGeometry(0.12, 0.18, 1.6, 6).translate(0, 0.8, 0);
  const arboles: { x: number; z: number; y: number; s: number }[] = [];
  for (let k = 0; k < 4000 && arboles.length < 160; k++) {
    const x = (rnd() * 2 - 1) * 95,
      z = (rnd() * 2 - 1) * 85;
    // en bosquecitos (manchas de ruido), no parejos
    if (fbm(x * 0.06 + 3, z * 0.06, 2) < 0.48 || !libre(x, z, 1.3) || cercaDeCalle(x, z, 2.2)) continue;
    reservar(x, z, 1.3);
    arboles.push({ x, z, y: suelo(x, z)!, s: 0.9 + rnd() * 1.1 });
  }
  for (const a of arboles) solidos.push({ x: a.x, z: a.z, r: 0.16 * a.s, y: a.y, alto: 1.6 * a.s, copa: a.s });
  const troncos = new THREE.InstancedMesh(geoTronco, mat(0xd8b89a), arboles.length);
  const copas = new THREE.InstancedMesh(geoCopa, mat(0xffffff, { rugosidad: 0.8 }), arboles.length * 2);
  arboles.forEach((a, k) => {
    const pie = new THREE.Vector3(C.x + a.x, arriba + a.y, C.z + a.z);
    m4.compose(pie, q.identity(), sv.setScalar(a.s));
    troncos.setMatrixAt(k, m4);
    m4.compose(v.copy(pie).setY(pie.y + 2.2 * a.s), q, sv.setScalar(1.25 * a.s));
    copas.setMatrixAt(k * 2, m4);
    m4.compose(v.set(pie.x + 0.6 * a.s, pie.y + 1.8 * a.s, pie.z + 0.3 * a.s), q, sv.setScalar(0.85 * a.s));
    copas.setMatrixAt(k * 2 + 1, m4);
    const c = PASTEL[Math.floor(h2(Math.round(a.x * 0.15), Math.round(a.z * 0.15)) * 5)];
    copas.setColorAt(k * 2, col.set(c));
    copas.setColorAt(k * 2 + 1, col.set(c).offsetHSL(0, 0, 0.05));
  });
  for (const m of [troncos, copas]) {
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const faroles: THREE.Vector3[] = [];
  for (const c of calles)
    for (let k = 3; k < c.length; k += 7) {
      const a = c[k - 1],
        b = c[k];
      const d = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
      const lado = k % 14 < 7 ? 1 : -1;
      const x = b.x - d.y * 2.4 * lado,
        z = b.y + d.x * 2.4 * lado;
      if (suelo(x, z) === null) continue;
      faroles.push(P(x, z));
    }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    faroles.push(P(PLAZA.x + Math.cos(a) * (PLAZA.r + 1.2), PLAZA.z + Math.sin(a) * (PLAZA.r + 1.2)));
  }
  const palos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6).translate(0, 1.3, 0), mat(0xffffff), faroles.length);
  const luces = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 12, 8).translate(0, 2.75, 0), brilla(0xffd8f0, 1.5), faroles.length);
  faroles.forEach((p, k) => {
    m4.compose(p, q.identity(), sv.setScalar(1));
    palos.setMatrixAt(k, m4);
    luces.setMatrixAt(k, m4);
  });
  palos.castShadow = true;
  g.add(palos, luces);

  /* ---- arcoíris (de lado, sobre el lóbulo) ---- */
  [0xff5a7a, 0xff9a3a, 0xffe04a, 0x5ad87a, 0x4ab8ff, 0x7a6aff, 0xc86aff].forEach((c, j) => {
    const a = new THREE.Mesh(new THREE.TorusGeometry(40 - j * 1.2, 0.6, 8, 96, Math.PI), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, transparent: true, opacity: 0.8, depthWrite: false }));
    a.position.set(C.x + 55, arriba - 12, C.z + 10);
    a.rotation.y = 1.25;
    g.add(a);
  });

  /* ---- cristales que cuelgan por debajo ---- */
  for (let k = 0; k < 16; k++) {
    const a = rnd() * Math.PI * 2,
      d = Math.sqrt(rnd()) * RADIO * 0.7;
    const largo = 6 + rnd() * 12;
    const m = new THREE.Mesh(new THREE.ConeGeometry(1 + rnd() * 1.2, largo, 6).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: PASTEL[k % 5], emissive: PASTEL[k % 5], emissiveIntensity: 0.6, roughness: 0.2, flatShading: true }));
    // justo bajo la roca (la roca se angosta hacia abajo)
    const bajo = 6 + (d / RADIO) * -4 + (1 - d / RADIO) * RADIO * 0.9;
    m.position.set(C.x + Math.cos(a) * d, C.y - bajo - largo / 2 + 4, C.z + Math.sin(a) * d);
    g.add(m);
  }

  /* ---- cascadas: desde las orillas al vacío, desde la terraza y hacia el lóbulo ---- */
  const cascada = (x: number, y: number, z: number, ang: number, ancho: number, largo: number) => {
    const geo = new THREE.PlaneGeometry(ancho, largo, 1, 24).translate(0, -largo / 2, 0);
    const p = geo.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sqrt(Math.max(0, -p.getY(i))) * 0.5 + 0.5);
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { tiempo: { value: 0 }, largo: { value: largo } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float tiempo; uniform float largo; varying vec2 vUv;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          void main(){ float r = h(vec2(floor(vUv.x * 10.0), 1.0));
            float b = fract(vUv.y * largo * 0.06 + tiempo * (1.0 + r * 0.6) + r);
            vec3 c = mix(vec3(0.62, 0.86, 1.0), vec3(1.0), smoothstep(0.6, 1.0, b) * 0.7);
            float a = (0.7 + 0.3 * r) * smoothstep(0.0, min(0.6, 20.0 / largo), vUv.y) * (1.0 - smoothstep(0.35, 0.5, abs(vUv.x - 0.5)));
            gl_FragColor = vec4(c, a); }`,
      }),
    );
    m.position.set(x, y, z);
    m.rotation.y = ang;
    g.add(m);
    animar.push((t) => ((m.material as THREE.ShaderMaterial).uniforms.tiempo.value = t));
  };
  for (const a of [0.35, 1.9, 2.6, 3.7, 4.4, 5.6]) {
    const r = RADIO * ondaBorde(a, 99) * 0.98;
    cascada(C.x + Math.cos(a) * r, arriba - 0.2, C.z + Math.sin(a) * r, -a + Math.PI / 2, 3 + (a % 1) * 3, 180);
  }
  for (const a of [0.9, 2.2]) {
    const r = T0.r * ondaBorde(a, T0.r);
    cascada(C.x + T0.x + Math.cos(a) * r, arriba + T0.alto, C.z + T0.z + Math.sin(a) * r, -a + Math.PI / 2, 2.6, T0.alto);
  }
  cascada(C.x + LOBULO.x + 30, arriba - LOBULO.baja, C.z + LOBULO.z - 12, -0.4 + Math.PI / 2, 4, 170);

  /* ---- islitas alrededor (a distintas alturas), algunas con puente colgante ---- */
  const madera = mat(0xd8b89a, { rugosidad: 0.85 });
  const puenteColgante = (a: THREE.Vector3, b: THREE.Vector3) => {
    const medio = a.clone().lerp(b, 0.5);
    medio.y -= a.distanceTo(b) * 0.12;
    const curva = new THREE.QuadraticBezierCurve3(a, medio, b);
    const n = Math.round(a.distanceTo(b) / 1.3);
    for (let k = 1; k < n; k++) {
      const p = curva.getPoint(k / n);
      const tg = curva.getTangent(k / n);
      const tabla = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 0.9), madera);
      tabla.position.copy(p);
      tabla.lookAt(p.clone().add(tg));
      tabla.castShadow = true;
      g.add(tabla);
    }
    const lado = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(1.2);
    for (const sgn of [-1, 1]) {
      const off = lado.clone().multiplyScalar(sgn).add(new THREE.Vector3(0, 1, 0));
      const cuerda = new THREE.QuadraticBezierCurve3(a.clone().add(off), medio.clone().add(off), b.clone().add(off));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(cuerda, 30, 0.07, 4), mat(0xfff0e0)));
    }
  };
  const islitas: { is: THREE.Group; y0: number; f: number }[] = [];
  const sitiosIslitas: [number, number, number, number, boolean][] = [
    // ángulo, distancia, altura, radio, con puente
    [0.2, 105, 8, 12, true],
    [1.2, 120, 26, 8, false],
    [2.0, 110, -6, 14, true],
    [2.8, 150, 40, 7, false],
    [3.4, 115, 14, 10, true],
    [4.1, 170, -30, 16, false],
    [4.7, 118, 30, 9, false],
    [5.3, 112, 4, 11, true],
    [5.9, 190, 52, 6, false],
    [3.0, 215, -48, 12, false],
    [3.9, 205, 60, 8, false],
  ];
  sitiosIslitas.forEach(([a, d, y, r, conPuente], k) => {
    const is = islita(r, PASTO, k * 13 + 5, r * 1.4);
    const p = new THREE.Vector3(C.x + Math.cos(a) * d, C.y + y, C.z + Math.sin(a) * d);
    is.position.copy(p);
    // casita-bot, torrecita o árboles encima
    if (k % 3 === 0) {
      const casita = crearBot(PASTEL[k % 5], r * 0.45);
      casita.visor.map = caritaFeliz();
      casita.grupo.position.y = 0.4 - 0.25 * r * 0.45;
      is.add(casita.grupo);
    } else if (k % 3 === 1) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.25, r * 1.4, 16), blanco);
      t.position.y = r * 0.7 + 0.4;
      const techo = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, r * 0.7, 16), mat(PASTEL[k % 5]));
      techo.position.y = r * 1.4 + r * 0.35 + 0.4;
      is.add(t, techo);
    }
    for (let j = 0; j < Math.round(r / 3); j++) {
      const ar = new THREE.Mesh(geoCopa, mat(PASTEL[(k + j) % 5], { rugosidad: 0.8 }));
      const aa = j * 2.1 + k,
        dd = r * 0.55;
      ar.position.set(Math.cos(aa) * dd, 2 + j * 0.2, Math.sin(aa) * dd);
      ar.scale.setScalar(1.3 + (j % 2) * 0.4);
      const tr = new THREE.Mesh(geoTronco, mat(0xd8b89a));
      tr.position.set(Math.cos(aa) * dd, 0.4, Math.sin(aa) * dd);
      is.add(ar, tr);
    }
    if (k % 2 === 0 && !conPuente) {
      const geo = new THREE.PlaneGeometry(1.6, 70, 1, 10).translate(0, -35, 0);
      const caida = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      caida.position.set(r * 0.95, 0.2, 0);
      caida.rotation.y = Math.PI / 2;
      is.add(caida);
    }
    sombra(is);
    g.add(is);
    if (conPuente) {
      // puente desde la orilla de la isla grande hasta esta islita (fijo: la islita no se mece)
      const orilla = new THREE.Vector3(C.x + Math.cos(a) * RADIO * 0.95, arriba, C.z + Math.sin(a) * RADIO * 0.95);
      const llega = new THREE.Vector3(p.x - Math.cos(a) * r * 0.9, p.y + 0.4, p.z - Math.sin(a) * r * 0.9);
      puenteColgante(orilla, llega);
    } else islitas.push({ is, y0: p.y, f: k });
  });

  /* ---- dirigibles con carita y globos ---- */
  const dirigibles: { o: THREE.Group; r: number; v: number; y: number; f: number }[] = [];
  for (let k = 0; k < 3; k++) {
    const o = new THREE.Group();
    const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16).scale(4.5, 2.2, 2.2), mat(k === 1 ? 0xffd8ec : 0xffffff, { rugosidad: 0.4 }));
    cuerpo.rotation.y = Math.PI / 2;
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ map: caritaFeliz() }));
    cara.position.set(0, 0.3, 4.35);
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 2.6), mat(PASTEL[k + 1]));
    gondola.position.y = -2.6;
    for (const lado of [-1, 1]) {
      const aleta = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.6, 1.4), mat(PASTEL[k]));
      aleta.position.set(lado * 1.3, 0.6, -4);
      aleta.rotation.z = lado * 0.5;
      o.add(aleta);
    }
    const helice = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 0.1), mat(0xffffff));
    helice.position.set(0, -2.6, -1.6);
    o.add(cuerpo, cara, gondola, helice);
    o.scale.setScalar(2.6);
    sombra(o);
    g.add(o);
    dirigibles.push({ o, r: 120 + k * 45, v: 0.05 - k * 0.012, y: C.y + 34 + k * 18, f: k * 2.1 });
    animar.push((t) => (helice.rotation.z = t * 12));
  }
  for (let k = 0; k < 5; k++) {
    const globo = new THREE.Group();
    const tela = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 12).scale(1, 1.15, 1), mat(PASTEL[k], { rugosidad: 0.5 }));
    tela.position.y = 3.2;
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: caritaFeliz() }));
    cara.position.set(0, 3.2, 2.2);
    const canasta = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.6, 8), mat(0xd8b89a));
    globo.add(tela, cara, canasta);
    globo.scale.setScalar(1.6);
    sombra(globo);
    g.add(globo);
    const r = 85 + k * 22,
      v = 0.04 + k * 0.008,
      y = C.y + 20 + k * 9;
    animar.push((t) => {
      const a = t * v + k * 1.3;
      globo.position.set(C.x + Math.cos(a) * r, y + Math.sin(t * 0.5 + k) * 2, C.z + Math.sin(a) * r * 0.85);
      globo.rotation.y = -a;
    });
  }

  /* ---- animalitos que pasean, bandada, mariposas, ballenitas y medusas ---- */
  const bichos: { o: THREE.Group; patas: THREE.Object3D[]; camino: THREE.Vector2[]; v: number; f: number; salta: number }[] = [];
  const tipos = ["gato", "conejo", "perro"] as const;
  for (let k = 0; k < 30; k++) {
    const tipo = tipos[k % 3];
    const o = animalito(tipo, PASTEL[(k * 2) % PASTEL.length]);
    o.cuerpo.scale.setScalar(2.1 + rnd() * 0.7);
    sombra(o.cuerpo);
    g.add(o.cuerpo);
    // pasean por una calle (ida y vuelta), o dan vueltas en la plaza
    const camino = k < 8 ? Array.from({ length: 40 }, (_, i) => new THREE.Vector2(PLAZA.x + Math.cos((i / 40) * Math.PI * 2) * (6 + (k % 3) * 2), PLAZA.z + Math.sin((i / 40) * Math.PI * 2) * (6 + (k % 3) * 2))) : calles[k % calles.length];
    bichos.push({ o: o.cuerpo, patas: o.patas, camino, v: 1.4 + rnd() * 1.2, f: rnd() * 200, salta: tipo === "conejo" ? 1 : 0 });
  }
  const bandada: { o: THREE.Group; alas: THREE.Object3D[]; off: THREE.Vector3; f: number }[] = [];
  for (let k = 0; k < 34; k++) {
    const p = pajarito(PASTEL[k % PASTEL.length]);
    p.cuerpo.scale.setScalar(2.2);
    sombra(p.cuerpo);
    g.add(p.cuerpo);
    bandada.push({ o: p.cuerpo, alas: p.alas, off: new THREE.Vector3((rnd() - 0.5) * 22, (rnd() - 0.5) * 8, (rnd() - 0.5) * 22), f: rnd() * 6 });
  }
  const mariposas: { o: THREE.Group; alas: THREE.Mesh[]; centro: THREE.Vector3; f: number }[] = [];
  for (let k = 0; k < 40; k++) {
    const o = new THREE.Group();
    const alas: THREE.Mesh[] = [];
    for (const lado of [-1, 1]) {
      const ala = new THREE.Mesh(new THREE.CircleGeometry(0.5, 10).scale(1, 0.7, 1).translate(lado * 0.45, 0, 0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: PASTEL[k % 5], emissive: PASTEL[k % 5], emissiveIntensity: 0.3, side: THREE.DoubleSide }));
      o.add(ala);
      alas.push(ala);
    }
    o.scale.setScalar(1.4);
    g.add(o);
    const zonas = [P(T1.x, T1.z, 2), P(LOBULO.x, LOBULO.z, 2), P(PLAZA.x, PLAZA.z, 2), P(-50, 20, 2)];
    mariposas.push({ o, alas, centro: zonas[k % zonas.length], f: rnd() * 10 });
  }
  const ballenitas: { o: THREE.Group; cola: THREE.Object3D; r: number; v: number; y: number; f: number }[] = [];
  for (let k = 0; k < 4; k++) {
    const o = new THREE.Group();
    const color = [0xffb8d8, 0xb8a8ff, 0x9ad8ff, 0xffd8a8][k];
    const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16).scale(2.2, 1.6, 4.4), mat(color, { rugosidad: 0.4 }));
    const panza = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12).scale(1.9, 1.1, 3.8), mat(0xffffff, { rugosidad: 0.5 }));
    panza.position.y = -0.55;
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1), new THREE.MeshBasicMaterial({ map: caritaFeliz() }));
    cara.position.set(0, 0.5, 4.25);
    cara.rotation.x = -0.2;
    const cola = new THREE.Group();
    for (const lado of [-1, 1]) {
      const lob = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(1.8, 0.25, 0.9).translate(lado * 1.4, 0, 0), mat(color));
      lob.rotation.y = lado * 0.4;
      cola.add(lob);
    }
    cola.position.z = -4.4;
    for (const lado of [-1, 1]) {
      const aleta = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(1.6, 0.2, 0.8).translate(lado * 1.6, 0, 0), mat(color));
      aleta.position.set(lado * 1.6, -0.6, 1);
      o.add(aleta);
    }
    o.add(cuerpo, panza, cara, cola);
    o.scale.setScalar(2.4 + k * 0.3);
    sombra(o);
    g.add(o);
    ballenitas.push({ o, cola, r: 150 + k * 35, v: (0.035 + k * 0.006) * (k % 2 ? -1 : 1), y: C.y - 20 + k * 22, f: k * 1.6 });
  }
  const medusas: { o: THREE.Group; base: THREE.Vector3; f: number }[] = [];
  for (let k = 0; k < 10; k++) {
    const o = new THREE.Group();
    const color = PASTEL[k % 5];
    const domo = new THREE.Mesh(new THREE.SphereGeometry(2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    o.add(domo);
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.02, 4 + (j % 3), 4), brilla(color, 1.3));
      t.position.set(Math.cos(a) * 1.2, -2, Math.sin(a) * 1.2);
      o.add(t);
    }
    g.add(o);
    const a = rnd() * Math.PI * 2,
      d = 90 + rnd() * 120;
    medusas.push({ o, base: new THREE.Vector3(C.x + Math.cos(a) * d, C.y - 10 + rnd() * 50, C.z + Math.sin(a) * d), f: rnd() * 6 });
  }
  const pos = new THREE.Vector3();
  animar.push((t) => {
    chorro.scale.y = 0.8 + Math.sin(t * 3) * 0.2;
    chorro.position.y = 1.4 * chorro.scale.y;
    estatua.grupo.rotation.y = 0.7 + Math.sin(t * 0.5) * 0.15;
    for (const b of bichos) {
      // ida y vuelta por su camino
      const n = b.camino.length - 1;
      const s2 = (t * b.v + b.f) % (n * 2);
      const i = s2 < n ? s2 : n * 2 - s2;
      const i0 = Math.floor(i),
        i1 = Math.min(n, i0 + 1);
      const p0 = b.camino[i0],
        p1 = b.camino[i1];
      const x = p0.x + (p1.x - p0.x) * (i - i0),
        z = p0.y + (p1.y - p0.y) * (i - i0);
      const brinco = b.salta ? Math.abs(Math.sin(t * 6 + b.f)) * 1.2 : Math.abs(Math.sin(t * 9 + b.f)) * 0.12;
      b.o.position.set(C.x + x, arriba + (suelo(x, z) ?? 0) + 0.15 + brinco, C.z + z);
      const ida = s2 < n ? 1 : -1;
      b.o.rotation.y = Math.atan2((p1.x - p0.x) * ida, (p1.y - p0.y) * ida);
      b.patas.forEach((p, k) => (p.rotation.x = Math.sin(t * 9 + k * Math.PI) * 0.6));
    }
    // la bandada sigue un punto que da vueltas y se estira, como una sola nube de pajaritos
    const u = t * 0.12;
    pos.set(C.x + Math.cos(u) * 95 + Math.sin(u * 2.3) * 30, C.y + 30 + Math.sin(u * 1.7) * 14, C.z + Math.sin(u) * 80 + Math.cos(u * 1.9) * 25);
    const ad = new THREE.Vector3(-Math.sin(u) * 95, 0, Math.cos(u) * 80).normalize();
    for (const b of bandada) {
      const o = b.off;
      b.o.position.set(pos.x + o.x + Math.sin(t * 0.7 + b.f) * 5, pos.y + o.y + Math.sin(t * 1.1 + b.f) * 2, pos.z + o.z + Math.cos(t * 0.6 + b.f) * 5);
      b.o.rotation.y = Math.atan2(ad.x, ad.z);
      b.alas[0].rotation.z = Math.sin(t * 12 + b.f) * 0.8;
      b.alas[1].rotation.z = -Math.sin(t * 12 + b.f) * 0.8;
    }
    for (const m of mariposas) {
      const a = t * 0.6 + m.f;
      m.o.position.set(m.centro.x + Math.sin(a) * 9 + Math.sin(a * 2.7) * 3, m.centro.y + 1 + Math.sin(a * 3.1) * 1.5, m.centro.z + Math.cos(a * 0.8) * 9);
      m.o.rotation.y = a;
      m.alas[0].rotation.z = Math.sin(t * 16 + m.f) * 0.9;
      m.alas[1].rotation.z = -Math.sin(t * 16 + m.f) * 0.9;
    }
    for (const w of ballenitas) {
      const a = t * w.v + w.f;
      w.o.position.set(C.x + Math.cos(a) * w.r, w.y + Math.sin(t * 0.5 + w.f) * 6, C.z + Math.sin(a) * w.r * 0.85);
      w.o.rotation.y = -a + (w.v > 0 ? 0 : Math.PI);
      w.o.rotation.z = Math.sin(t * 0.6 + w.f) * 0.08;
      w.cola.rotation.x = Math.sin(t * 2 + w.f) * 0.4;
    }
    for (const m of medusas) {
      m.o.position.set(m.base.x + Math.sin(t * 0.2 + m.f) * 6, m.base.y + Math.sin(t * 0.9 + m.f) * 4, m.base.z + Math.cos(t * 0.25 + m.f) * 6);
      const latido = 1 + Math.sin(t * 2.4 + m.f) * 0.12;
      m.o.scale.set(latido, 2 - latido, latido);
    }
    for (const d of dirigibles) {
      const a = t * d.v + d.f;
      // al pasar por delante de la cámara se meten hacia la isla y suben (así nunca la tapan)
      const frente = Math.pow(Math.max(0, Math.cos(a - haciaCam)), 2);
      const r = d.r * (1 - 0.45 * frente);
      d.o.position.set(C.x + Math.cos(a) * r, d.y + 6 * frente + Math.sin(t * 0.4 + d.f) * 3, C.z + Math.sin(a) * r * 0.85);
      d.o.rotation.y = -a + (d.v > 0 ? Math.PI : 0);
    }
    for (const i of islitas) i.is.position.y = i.y0 + Math.sin(t * 0.35 + i.f) * 1.4;
  });
  sombra(base);
  sombra(lob);

  /* ---- nubes alrededor ----
   * - abajo, un MAR DE NUBES continuo (cúpulas sobre cúpulas) que recibe la sombra de la isla;
   * - cúmulos grandes que salen de ese mar, con sombra propia;
   * - al fondo, torres y cumulonimbos con yunque, con la cima tibia (se ven detrás de la ciudad);
   * - unos pocos copos que flotan entre las islitas. */
  const haciaCam = Math.atan2(178, 155); // por donde llega la cámara (la vista está más abajo)
  const delante = (a: number, margen: number) => Math.abs(Math.atan2(Math.sin(a - haciaCam), Math.cos(a - haciaCam))) < margen;
  const PISO = C.y - 100; // altura del mar de nubes
  const alfombra = alfombraNubes(1100, 34, 7, { luz: 0xfffaf4, sombra: 0xaeaade });
  alfombra.position.set(C.x, PISO, C.z);
  g.add(alfombra);
  const matAlfombra = alfombra.material as THREE.ShaderMaterial;
  const nubesGrandes: THREE.Mesh[] = [];
  const conSombra = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    nubesGrandes.push(m);
    return m;
  };
  // cúmulos que salen del mar (la base queda hundida en él)
  for (let k = 0, intento = 0; k < 15 && intento < 200; intento++) {
    const a = rnd() * Math.PI * 2;
    const d = 170 + rnd() * 380;
    if (delante(a, 0.5) && d < 420) continue;
    k++;
    const ancho = 70 + rnd() * 80 + d * 0.08;
    const c = conSombra(nube(k, ancho, ancho * (0.45 + rnd() * 0.3), { luz: 0xfffaf3, sombra: 0xaeaade, detalle: d < 320 ? "alto" : "medio" }));
    c.position.set(C.x + Math.cos(a) * d, PISO + 8 - rnd() * 6, C.z + Math.sin(a) * d);
    c.rotation.y = rnd() * Math.PI * 2;
    g.add(c);
  }
  // al fondo (del otro lado de donde mira la cámara): torres y cumulonimbos con yunque
  for (let k = 0; k < 4; k++) {
    const a = haciaCam + Math.PI + (k - 1.5) * 0.62 + (rnd() - 0.5) * 0.12;
    const d = 640 + rnd() * 140;
    const yunque = k === 2;
    const ancho = yunque ? 230 + rnd() * 40 : 170 + rnd() * 50;
    const t = conSombra(nube(k, ancho, ancho * (yunque ? 1.2 : 0.95 + rnd() * 0.3), { forma: yunque ? "yunque" : "alta", luz: 0xfff4ee, sombra: 0xbcb3e4 }));
    t.position.set(C.x + Math.cos(a) * d, PISO - 12, C.z + Math.sin(a) * d);
    t.rotation.y = rnd() * Math.PI * 2;
    g.add(t);
  }
  // copos que flotan entre las islitas (pocos, sin taparlas ni tapar la vista)
  const flotan: { o: THREE.Mesh; base: THREE.Vector3; f: number; giro: number }[] = [];
  const sitiosOcupados = sitiosIslitas.map(([a, d, y, r]) => ({ p: new THREE.Vector3(C.x + Math.cos(a) * d, C.y + y, C.z + Math.sin(a) * d), r }));
  for (let k = 0, intento = 0; k < 9 && intento < 300; intento++) {
    const a = rnd() * Math.PI * 2;
    const d = RADIO + 40 + rnd() * 140;
    if (delante(a, 0.7)) continue;
    const ancho = 18 + rnd() * 20;
    const p2 = new THREE.Vector3(C.x + Math.cos(a) * d, C.y - 25 + rnd() * 90, C.z + Math.sin(a) * d);
    if (sitiosOcupados.some((i) => i.p.distanceTo(p2) < i.r * 2 + ancho)) continue;
    if (flotan.some((f) => f.base.distanceTo(p2) < 60)) continue;
    k++;
    const o = nube(k, ancho, ancho * (0.6 + rnd() * 0.25), { detalle: "medio", luz: 0xfffbf6, sombra: 0xb4aedf });
    o.position.copy(p2);
    o.castShadow = true;
    const giro = rnd() * Math.PI * 2;
    g.add(o);
    flotan.push({ o, base: p2, f: rnd() * 6, giro });
  }
  const textura = manchita();
  const neblinas: { s: THREE.Sprite; a: number; r: number; y: number; v: number }[] = [];
  for (let k = 0; k < 16; k++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura, color: 0xfff6fb, transparent: true, opacity: 0.45, depthWrite: false }));
    sp.scale.set(60 + rnd() * 50, 22 + rnd() * 16, 1);
    g.add(sp);
    neblinas.push({ s: sp, a: rnd() * Math.PI * 2, r: 60 + rnd() * 120, y: C.y - 10 + rnd() * 40, v: 0.01 + rnd() * 0.012 });
  }
  // chispitas que suben alrededor
  const N = 500;
  const chispas = new Float32Array(N * 3);
  const datosChispa = Array.from({ length: N }, () => ({ a: rnd() * Math.PI * 2, r: 20 + rnd() * 130, y: rnd() * 90, v: 1 + rnd() * 2 }));
  const geoChispa = new THREE.BufferGeometry();
  geoChispa.setAttribute("position", new THREE.BufferAttribute(chispas, 3));
  const puntos = new THREE.Points(geoChispa, new THREE.PointsMaterial({ color: 0xffe0f4, size: 1.2, map: textura, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  puntos.frustumCulled = false;
  g.add(puntos);
  animar.push((t) => {
    // el mar de nubes gira muy despacito; los copos se mecen
    alfombra.rotation.y = t * 0.004;
    for (const f of flotan) {
      f.o.position.set(f.base.x + Math.sin(t * 0.15 + f.f) * 4, f.base.y + Math.sin(t * 0.4 + f.f) * 2.5, f.base.z + Math.cos(t * 0.12 + f.f) * 4);
      f.o.rotation.y = f.giro + Math.sin(t * 0.08 + f.f) * 0.4;
    }
    for (const n of neblinas) {
      const a = n.a + t * n.v;
      n.s.position.set(C.x + Math.cos(a) * n.r, n.y + Math.sin(t * 0.2 + n.a) * 4, C.z + Math.sin(a) * n.r);
    }
    datosChispa.forEach((d, k) => {
      const y = (d.y + t * d.v) % 90;
      chispas[k * 3] = C.x + Math.cos(d.a + t * 0.02) * d.r;
      chispas[k * 3 + 1] = C.y - 30 + y;
      chispas[k * 3 + 2] = C.z + Math.sin(d.a + t * 0.02) * d.r;
    });
    geoChispa.attributes.position.needsUpdate = true;
  });

  /* ---- las nubes que la tapan (se abren al llegar) ---- */
  const vista = { pos: new THREE.Vector3(C.x + 155, C.y + 84, C.z + 178), mira: new THREE.Vector3(C.x - 8, C.y + 16, C.z - 10) };
  const haciaCamara = Math.atan2(vista.pos.z - C.z, vista.pos.x - C.x);
  const nubes: { o: THREE.Mesh; base: THREE.Vector3; dir: THREE.Vector3; mat: THREE.ShaderMaterial; esc: THREE.Vector3 }[] = [];
  for (let k = 0; k < 34; k++) {
    // un anillo alrededor y una cortina del lado por donde llega la cámara: cúmulos grandes y bien formados
    const cortina = k < 16;
    const a = cortina ? haciaCamara + (k / 15 - 0.5) * 2 + (rnd() - 0.5) * 0.15 : (k / 18) * Math.PI * 2 + rnd() * 0.3;
    const d = cortina ? 95 + rnd() * 60 : RADIO + 25 + rnd() * 35;
    const forma: FormaNube = k % 5 === 4 ? "redonda" : "plana";
    const ancho = forma === "redonda" ? 45 + rnd() * 20 : 70 + rnd() * 45;
    const n = nube(k, ancho, ancho * (forma === "redonda" ? 0.8 : 0.5 + rnd() * 0.25), { forma, detalle: "medio", luz: 0xfffaf4, sombra: 0xb0acdf });
    const mat = n.material as THREE.ShaderMaterial;
    n.rotation.y = rnd() * Math.PI * 2;
    const p = new THREE.Vector3(C.x + Math.cos(a) * d, C.y - 30 + rnd() * 26 + (cortina ? 8 : 0), C.z + Math.sin(a) * d);
    n.position.copy(p);
    g.add(n);
    const dir = new THREE.Vector3(Math.cos(a), 0.15, Math.sin(a));
    if (cortina) {
      // la cortina se abre hacia los lados (como un telón)
      const lado = Math.sin(a - haciaCamara) >= 0 ? 1 : -1;
      dir.set(Math.cos(haciaCamara + (lado * Math.PI) / 2), 0.2, Math.sin(haciaCamara + (lado * Math.PI) / 2));
    }
    nubes.push({ o: n, base: p, dir: dir.normalize(), mat, esc: n.scale.clone() });
  }
  let revelado = -1;
  // para apagar la ciudad: los materiales con color (no las nubes), con su color de siempre
  let colores: { m: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; color: THREE.Color; brillo: number }[] | null = null;
  const gris = new THREE.Color();
  return {
    grupo: g,
    vista,
    lugares: {
      plaza: P(PLAZA.x, PLAZA.z, 0.3),
      cristal,
      borde: (a: number) => P(Math.cos(a) * (RADIO - 5), Math.sin(a) * (RADIO - 5)),
      solidos,
      calles: calles.map((pts, k) => ({ pts, ancho: anchos[k] })),
      escaleras,
    },
    bichos: bichos.map((b) => b.o),
    mariposas: mariposas.map((m) => m.o),
    apagar(k: number) {
      if (!colores) {
        colores = [];
        const vistos = new Set<THREE.Material>();
        g.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.Material | undefined;
          if (!m || vistos.has(m) || !(m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshBasicMaterial)) return;
          vistos.add(m);
          colores!.push({ m, color: m.color.clone(), brillo: m instanceof THREE.MeshStandardMaterial ? m.emissiveIntensity : 1 });
        });
      }
      for (const c of colores) {
        const l = c.color.r * 0.3 + c.color.g * 0.59 + c.color.b * 0.11;
        gris.setRGB(l * 0.8, l * 0.8, l * 0.9);
        c.m.color.copy(c.color).lerp(gris, k);
        if (c.m instanceof THREE.MeshStandardMaterial) c.m.emissiveIntensity = c.brillo * (1 - k * 0.85);
      }
    },
    revelar(p: number) {
      if (Math.abs(p - revelado) < 0.001) return;
      revelado = p;
      const e = p * p * (3 - 2 * p);
      // el mar de nubes y las nubes grandes aparecen recién cuando la cámara las cruza (desde abajo
      // taparían la subida); en el mapa del mundo no se dibujan
      const o0 = THREE.MathUtils.smoothstep(p, 0.02, 0.3);
      matAlfombra.uniforms.opacidad.value = o0;
      alfombra.visible = o0 > 0.001;
      for (const m of nubesGrandes) {
        (m.material as THREE.ShaderMaterial).uniforms.opacidad.value = o0;
        m.visible = o0 > 0.001;
      }
      for (const n of nubes) {
        n.o.position.copy(n.base).addScaledVector(n.dir, e * 190);
        const o = 1 - Math.max(0, (e - 0.35) / 0.65);
        n.mat.uniforms.opacidad.value = o;
        // al disolverse también se achican un poco (como si se deshicieran)
        n.o.scale.copy(n.esc).multiplyScalar(0.75 + 0.25 * o);
        n.o.visible = o > 0.01;
      }
    },
  };
}

/** Mancha redonda suave (neblina y chispitas). */
function manchita() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.5, "rgba(255,255,255,0.5)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = r;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Un animalito robot como Cinnabot: cuerpo redondo, cabeza con pantalla y carita, orejas según el animal. */
export function animalito(tipo: "gato" | "conejo" | "perro", color: number) {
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
export function pajarito(color: number) {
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
