/**
 * La guarida del Barón Granizo (el jefe final): la Ciudadela Granizo, más allá de la orilla norte de la isla.
 * Al Barón no se lo ve (aparece recién al final del juego): solo su guarida.
 *  - Una roca oscura que flota, con carámbanos colgando y cristales de hielo que brillan.
 *  - Torres de piedra violeta oscura de alturas distintas (ninguna igual), con ventanitas celestes y agujas de
 *    hielo; la torre del centro lleva la corona de hielo del Barón y encima flota un cristal oscuro.
 *  - Alrededor, un remolino de nubarrones que gira, un torbellino oscuro abajo, rayos que caen sobre las
 *    agujas (con destello) y granizo.
 */
import * as THREE from "three";
import { nube } from "./nubesBonitas";

type Animar = ((t: number) => void)[];

/** Dónde flota la guarida (al norte, detrás de la orilla de la isla). */
export const GUARIDA = new THREE.Vector3(-30, 40, -390);

export interface Guarida {
  grupo: THREE.Group;
  /** Lo más alto (la corona), en coordenadas del mundo. */
  cima: THREE.Vector3;
}

export function crearGuarida(animar: Animar): Guarida {
  const g = new THREE.Group();
  g.position.copy(GUARIDA);
  let s = 4711;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const piedra = new THREE.MeshStandardMaterial({ color: 0x3a3352, roughness: 0.85 });
  const piedraClara = new THREE.MeshStandardMaterial({ color: 0x564c78, roughness: 0.8 });
  const hielo = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x4aa8ff, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1, flatShading: true });
  const ventana = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fe2ff).multiplyScalar(1.6), toneMapped: false });
  const sombra = (o: THREE.Object3D) => o.traverse((m) => ((m as THREE.Mesh).castShadow = (m as THREE.Mesh).receiveShadow = true));

  /* ---- la roca que flota ---- */
  const tapa = new THREE.CylinderGeometry(46, 40, 8, 26, 1);
  const pos = tapa.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + Math.sin(a * 3 + 1) * 0.08 + Math.sin(a * 7) * 0.04;
    pos.setXYZ(i, x * k, pos.getY(i), z * k * 0.9);
  }
  tapa.computeVertexNormals();
  const roca = new THREE.Mesh(tapa, piedraClara);
  const cono = new THREE.ConeGeometry(42, 95, 16, 7).rotateX(Math.PI).translate(0, -51, 0);
  const pc = cono.getAttribute("position");
  for (let i = 0; i < pc.count; i++) {
    const x = pc.getX(i),
      y = pc.getY(i),
      z = pc.getZ(i);
    const r = 1 + (Math.sin(i * 12.9898) * 43758.5453 - Math.floor(Math.sin(i * 12.9898) * 43758.5453) - 0.5) * 0.35;
    pc.setXYZ(i, x * r, y, z * r * 0.9);
  }
  cono.computeVertexNormals();
  const panza = new THREE.Mesh(cono, piedra);
  g.add(roca, panza);
  // carámbanos colgando y cristales que asoman de la roca
  for (let k = 0; k < 22; k++) {
    const a = rnd() * Math.PI * 2,
      d = 12 + rnd() * 26;
    const largo = 8 + rnd() * 18;
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.4 + rnd() * 1.6, largo, 6).rotateX(Math.PI), hielo);
    c.position.set(Math.cos(a) * d, -10 - (1 - d / 40) * 40 - largo / 2, Math.sin(a) * d * 0.9);
    g.add(c);
  }
  for (let k = 0; k < 9; k++) {
    const a = rnd() * Math.PI * 2;
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(3 + rnd() * 3, 0).scale(0.7, 1.6, 0.7), hielo);
    cr.position.set(Math.cos(a) * 41, -6 - rnd() * 14, Math.sin(a) * 37);
    cr.rotation.set(rnd(), rnd(), Math.cos(a) * 0.8);
    g.add(cr);
  }

  /* ---- la ciudadela: torres distintas, murallas, ventanas y agujas de hielo ---- */
  // [x, z, radio, alto, aguja, inclinación de la aguja]
  const torres: [number, number, number, number, number, number][] = [
    [0, 0, 8.5, 62, 34, 0],
    [15, -7, 5, 42, 20, 0.12],
    [-14, 5, 6, 50, 26, -0.08],
    [7, 14, 4, 30, 15, 0.2],
    [-8, -15, 4.5, 36, 22, -0.15],
    [22, 11, 3.4, 24, 12, 0.25],
    [-23, -6, 3, 27, 16, -0.3],
    [-3, 22, 3, 20, 10, 0.1],
  ];
  const cimas: THREE.Vector3[] = [];
  for (const [x, z, r, alto, aguja, incl] of torres) {
    const t = new THREE.Group();
    const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, alto, 14), piedra);
    cuerpo.position.y = alto / 2;
    t.add(cuerpo);
    // anillos y almenas
    for (const y of [alto * 0.35, alto * 0.7, alto]) {
      const anillo = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02 * (y === alto ? 1.15 : 1), r * 1.02, 1.6, 14), piedraClara);
      anillo.position.y = y;
      t.add(anillo);
    }
    // ventanitas celestes (no todas prendidas)
    const filas = Math.floor(alto / 9);
    for (let f = 0; f < filas; f++)
      for (let v = 0; v < 4; v++) {
        if (rnd() < 0.35) continue;
        const a = (v / 4) * Math.PI * 2 + f * 0.6;
        const w = new THREE.Mesh(new THREE.BoxGeometry(r * 0.28, 2.2, 0.4), ventana);
        w.position.set(Math.cos(a) * r * 0.92, 6 + f * 9, Math.sin(a) * r * 0.92);
        w.rotation.y = -a + Math.PI / 2;
        t.add(w);
      }
    // aguja de hielo (un poco torcida)
    const pico = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, aguja, 6), hielo);
    pico.position.set(0, alto + aguja / 2, 0);
    pico.rotation.z = incl;
    pico.position.x = Math.sin(incl) * aguja * 0.35;
    t.add(pico);
    t.position.set(x, 4, z);
    sombra(t);
    g.add(t);
    cimas.push(new THREE.Vector3(x + pico.position.x * 1.6, 4 + alto + aguja * 0.9, z));
  }
  // murallas entre las torres de afuera
  for (let k = 1; k < torres.length; k++) {
    const [x1, z1] = torres[k];
    const [x2, z2] = torres[k % (torres.length - 1) + 1];
    const largo = Math.hypot(x2 - x1, z2 - z1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(largo, 9, 2.4), piedra);
    m.position.set((x1 + x2) / 2, 8.5, (z1 + z2) / 2);
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    sombra(m);
    g.add(m);
  }
  // la corona de hielo del Barón sobre la torre del centro, y un cristal oscuro que flota encima
  const corona = new THREE.Group();
  const aro = new THREE.Mesh(new THREE.TorusGeometry(11, 1.6, 10, 40), hielo);
  aro.rotation.x = Math.PI / 2;
  corona.add(aro);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const alto = k % 2 ? 9 : 15 + (k % 3) * 3;
    const p = new THREE.Mesh(new THREE.ConeGeometry(2, alto, 6), hielo);
    p.position.set(Math.cos(a) * 11, alto / 2, Math.sin(a) * 11);
    p.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15);
    corona.add(p);
  }
  corona.position.set(0, 4 + 62 + 6, 0);
  corona.rotation.z = 0.08;
  g.add(corona);
  const oscuro = new THREE.Mesh(
    new THREE.OctahedronGeometry(7, 0).scale(1, 1.7, 1),
    new THREE.MeshStandardMaterial({ color: 0x2a1840, emissive: 0x8a3aff, emissiveIntensity: 0.9, roughness: 0.1, flatShading: true }),
  );
  oscuro.position.set(0, 4 + 62 + 52, 0);
  g.add(oscuro);
  const luzMorada = new THREE.PointLight(0xa070ff, 2500, 260, 1.4);
  luzMorada.position.copy(oscuro.position);
  g.add(luzMorada);

  /* ---- el remolino de nubarrones y el torbellino de abajo ---- */
  const remolino = new THREE.Group();
  const nubarrones: THREE.Mesh[] = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + rnd() * 0.2;
    const d = 105 + rnd() * 45;
    const ancho = 70 + rnd() * 50;
    const m = nube(k, ancho, ancho * (0.45 + rnd() * 0.35), { forma: k % 4 === 0 ? "alta" : "plana", detalle: "medio", luz: 0x6e64a0, sombra: 0x1c1834 });
    m.position.set(Math.cos(a) * d, -50 + rnd() * 70, Math.sin(a) * d);
    m.rotation.y = -a;
    remolino.add(m);
    nubarrones.push(m);
  }
  // un techo de nubarrones encima
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const m = nube(k + 20, 120, 40, { detalle: "medio", luz: 0x5a5290, sombra: 0x16132c });
    m.position.set(Math.cos(a) * 55, 150 + (k % 2) * 12, Math.sin(a) * 55);
    m.rotation.y = a;
    remolino.add(m);
    nubarrones.push(m);
  }
  // detrás de la guarida (al norte) una muralla de nubarrones altos: el fondo se ve oscuro y amenazante
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k - 3) * 0.32;
    const d = 175 + (k % 2) * 30;
    const ancho = 150 + (k % 3) * 40;
    const m = nube(k + 30, ancho, ancho * (1.1 + (k % 2) * 0.3), { forma: k % 3 === 1 ? "yunque" : "alta", detalle: "medio", luz: 0x564c86, sombra: 0x120f24 });
    m.position.set(Math.cos(a) * d, -70, Math.sin(a) * d);
    m.rotation.y = k * 1.3;
    g.add(m);
    nubarrones.push(m);
  }
  g.add(remolino);
  const torbellino = new THREE.Mesh(
    new THREE.RingGeometry(30, 190, 64, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { tiempo: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float tiempo; varying vec2 vP;
        void main(){
          float r = length(vP);
          float a = atan(vP.y, vP.x);
          // brazos en espiral que giran hacia adentro
          float brazo = sin(a * 4.0 - log(r) * 7.0 + tiempo * 1.6);
          float k = smoothstep(0.2, 1.0, brazo) * smoothstep(190.0, 120.0, r) * smoothstep(30.0, 60.0, r);
          vec3 c = mix(vec3(0.12, 0.08, 0.24), vec3(0.5, 0.36, 0.85), k);
          gl_FragColor = vec4(c, (0.25 + k * 0.45) * smoothstep(190.0, 150.0, r) * smoothstep(30.0, 48.0, r));
        }`,
    }),
  );
  torbellino.position.y = -30;
  g.add(torbellino);

  /* ---- granizo que cae alrededor ---- */
  const N = 400;
  const gran = new Float32Array(N * 3);
  const datos = Array.from({ length: N }, () => ({ a: rnd() * Math.PI * 2, r: 20 + rnd() * 150, y: rnd() * 200, v: 30 + rnd() * 30 }));
  const geoGranizo = new THREE.BufferGeometry();
  geoGranizo.setAttribute("position", new THREE.BufferAttribute(gran, 3));
  const puntos = new THREE.Points(geoGranizo, new THREE.PointsMaterial({ color: 0xd8f0ff, size: 1.4, transparent: true, opacity: 0.8, depthWrite: false }));
  puntos.frustumCulled = false;
  g.add(puntos);

  /* ---- rayos sobre las agujas ---- */
  const matRayo = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.4, 3.4), transparent: true, toneMapped: false });
  let rayo: THREE.Mesh | null = null;
  let vidaRayo = 0;
  let proximo = 1.2;
  const destello = new THREE.PointLight(0xd8ccff, 0, 400, 1.2);
  g.add(destello);
  let antes = 0;

  animar.push((t) => {
    const dt = Math.min(0.05, Math.max(0, t - antes));
    antes = t;
    remolino.rotation.y = t * 0.06;
    for (const [k, m] of nubarrones.entries()) m.position.y += Math.sin(t * 0.5 + k) * 0.02;
    (torbellino.material as THREE.ShaderMaterial).uniforms.tiempo.value = t;
    oscuro.rotation.y = t * 0.7;
    oscuro.position.y = 4 + 62 + 52 + Math.sin(t * 1.1) * 3;
    corona.rotation.y = t * 0.12;
    luzMorada.intensity = 2200 + Math.sin(t * 3) * 500;
    datos.forEach((d, k) => {
      const y = 150 - ((d.y + t * d.v) % 200);
      gran[k * 3] = Math.cos(d.a + t * 0.05) * d.r;
      gran[k * 3 + 1] = y;
      gran[k * 3 + 2] = Math.sin(d.a + t * 0.05) * d.r;
    });
    geoGranizo.attributes.position.needsUpdate = true;
    // rayos: de los nubarrones de arriba a una aguja, con destello y la tormenta que se ilumina
    proximo -= dt;
    if (proximo <= 0) {
      proximo = 1 + rnd() * 2.4;
      const hasta = cimas[Math.floor(rnd() * cimas.length)];
      const desde = new THREE.Vector3((rnd() - 0.5) * 120, 150, (rnd() - 0.5) * 120);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const p = desde.clone().lerp(hasta, i / 10);
        if (i > 0 && i < 10) p.add(new THREE.Vector3((rnd() - 0.5) * 14, 0, (rnd() - 0.5) * 14));
        pts.push(p);
      }
      if (rayo) {
        g.remove(rayo);
        rayo.geometry.dispose();
      }
      rayo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0), 40, 0.9, 5, false), matRayo);
      g.add(rayo);
      vidaRayo = 0.4;
      destello.position.copy(hasta);
    }
    if (rayo) {
      vidaRayo -= dt;
      matRayo.opacity = Math.max(0, vidaRayo / 0.4) * (0.6 + 0.4 * Math.abs(Math.sin(t * 60)));
      destello.intensity = Math.max(0, vidaRayo / 0.4) * 60000;
      for (const m of nubarrones) (m.material as THREE.ShaderMaterial).uniforms.cLuz.value.setHex(vidaRayo > 0.25 ? 0xc8bfff : 0x6e64a0);
      if (vidaRayo <= 0) {
        g.remove(rayo);
        rayo.geometry.dispose();
        rayo = null;
      }
    }
  });
  const cima = GUARIDA.clone().add(new THREE.Vector3(0, 4 + 62 + 52, 0));
  return { grupo: g, cima };
}
